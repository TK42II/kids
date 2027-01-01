/*
 * world-mesh.js: turns the grid of blocks into something that can be drawn.
 *
 * Drawing every block as its own cube would be far too slow. Instead we only
 * draw the block faces that touch air, and join them into large pieces called
 * chunks. When a bomb changes a chunk, only that chunk is made again.
 */
(function () {
  "use strict";

  const { config, helpers, blocks } = GemPlane;

  const EMPTY = blocks.blockNumbers.empty;
  const WATER = blocks.blockNumbers.water;
  const CAP_STARTS_AT = 0.75;
  const WATER_SURFACE_DROP = 0.18;

  /* Blocks lower than this are never drawn. They are under the sea, and deeper
     than any hole can be dug, so nobody could ever see them. */
  const { seaLevel, groundLevel, diggableDepth } = config.world;
  const LOWEST_VISIBLE_LEVEL = Math.floor(Math.min(seaLevel, groundLevel - diggableDepth));

  /* The six sides of a block. "across" and "up" run along the face's edges. */
  const FACES = [
    { normal: [1, 0, 0], across: [0, 0, -1], up: [0, 1, 0], light: 0.92 },
    { normal: [-1, 0, 0], across: [0, 0, 1], up: [0, 1, 0], light: 0.92 },
    { normal: [0, 1, 0], across: [1, 0, 0], up: [0, 0, -1], light: 1 },
    { normal: [0, -1, 0], across: [1, 0, 0], up: [0, 0, 1], light: 0.75 },
    { normal: [0, 0, 1], across: [1, 0, 0], up: [0, 1, 0], light: 0.97 },
    { normal: [0, 0, -1], across: [-1, 0, 0], up: [0, 1, 0], light: 0.97 },
  ];

  /* How bright a corner is with 0, 1, 2 or 3 blocks crowding it. This gives the
     soft shadows in the nooks where blocks meet. */
  const CORNER_LIGHT = [1, 0.82, 0.68, 0.55];

  /* Colours ready to use, worked out once for each block type. */
  const blockColours = blocks.blockNames.map((blockName) => {
    const type = blocks.blockTypes[blockName];
    return {
      side: new THREE.Color(type.side),
      top: new THREE.Color(type.top || type.side),
      cap: type.cap ? new THREE.Color(type.cap) : null,
      variety: type.variety || 0,
      surfaceNumber: blocks.surfaceNames.indexOf(type.surface),
      glows: type.surface === "glow",
    };
  });

  class WorldMesh {
    constructor(world) {
      this.world = world;
      this.group = new THREE.Group();
      this.chunks = new Map();
      this.chunksToRebuild = new Set();
      this.chunkSize = config.world.chunkSize;

      for (let chunkX = 0; chunkX < world.width / this.chunkSize; chunkX += 1) {
        for (let chunkZ = 0; chunkZ < world.depth / this.chunkSize; chunkZ += 1) {
          this.chunksToRebuild.add(chunkX + "," + chunkZ);
        }
      }
      world.changedCells.length = 0;
      this.update(Infinity);
    }

    /* Makes the changed chunks again, a few at a time so the game stays smooth. */
    update(mostChunks = 5) {
      this.noteChangedChunks();

      let chunksDone = 0;
      for (const chunkName of this.chunksToRebuild) {
        if (chunksDone >= mostChunks) break;
        this.rebuildChunk(chunkName);
        this.chunksToRebuild.delete(chunkName);
        chunksDone += 1;
      }
    }

    /* Works out which chunks need making again. A block on the edge of a chunk
       also changes how the chunk next door looks. */
    noteChangedChunks() {
      for (const [x, , z] of this.world.changedCells) {
        for (const nearbyX of [x - 1, x + 1]) {
          for (const nearbyZ of [z - 1, z + 1]) {
            const chunkX = Math.floor(nearbyX / this.chunkSize);
            const chunkZ = Math.floor(nearbyZ / this.chunkSize);
            const isOutside =
              nearbyX < 0 || nearbyZ < 0 || nearbyX >= this.world.width || nearbyZ >= this.world.depth;
            if (!isOutside) this.chunksToRebuild.add(chunkX + "," + chunkZ);
          }
        }
      }
      this.world.changedCells.length = 0;
    }

    /* Collects the visible faces of one chunk and builds its mesh. */
    rebuildChunk(chunkName) {
      const [chunkX, chunkZ] = chunkName.split(",").map(Number);
      const firstX = chunkX * this.chunkSize;
      const firstZ = chunkZ * this.chunkSize;

      // Faces are collected separately for each texture.
      const collectors = blocks.surfaceNames.map(() => ({
        positions: [],
        normals: [],
        colours: [],
        textureSpots: [],
        corners: [],
      }));

      for (let y = LOWEST_VISIBLE_LEVEL; y < this.world.height; y += 1) {
        for (let z = firstZ; z < firstZ + this.chunkSize; z += 1) {
          for (let x = firstX; x < firstX + this.chunkSize; x += 1) {
            const blockNumber = this.world.blockAt(x, y, z);
            if (blockNumber !== EMPTY) this.collectBlock(collectors, blockNumber, x, y, z);
          }
        }
      }
      this.replaceChunkMesh(chunkName, this.joinCollectors(collectors));
    }

    /* Adds the faces of one block that are open to the air. */
    collectBlock(collectors, blockNumber, x, y, z) {
      const colours = blockColours[blockNumber];
      const collector = collectors[colours.surfaceNumber];
      const change = (helpers.numberForPosition(x, y, z) - 0.5) * 2 * colours.variety;

      for (const face of FACES) {
        const neighbour = this.world.blockAt(x + face.normal[0], y + face.normal[1], z + face.normal[2]);
        const isHidden = neighbour !== EMPTY && (neighbour !== WATER || blockNumber === WATER);
        if (isHidden) continue;

        const isTopFace = face.normal[1] === 1;
        const isSideFace = face.normal[1] === 0;
        const hasOpenTop = colours.cap && isSideFace && !this.world.isSolid(x, y + 1, z);

        if (hasOpenTop) {
          this.addFace(collector, face, x, y, z, 0, CAP_STARTS_AT, colours.side, change, colours.glows);
          this.addFace(collector, face, x, y, z, CAP_STARTS_AT, 1, colours.cap, change, colours.glows);
        } else {
          const colour = isTopFace ? colours.top : colours.side;
          this.addFace(collector, face, x, y, z, 0, 1, colour, change, colours.glows);
        }

        if (blockNumber === WATER && isTopFace) this.lowerLastFace(collector);
      }
    }

    /* Adds one rectangle. "bottom" and "top" pick a strip of the block's side. */
    addFace(collector, face, x, y, z, bottom, top, colour, change, glows) {
      const { normal, across, up } = face;
      const firstCorner = collector.positions.length / 3;
      const corners = [[0, bottom], [1, bottom], [1, top], [0, top]];

      const cornerLight = glows
        ? [1, 1, 1, 1]
        : corners.map(([alongAcross, alongUp]) =>
            this.lightAtCorner(face, x, y, z, alongAcross === 1 ? 1 : -1, alongUp > 0.5 ? 1 : -1)
          );

      corners.forEach(([alongAcross, alongUp], cornerNumber) => {
        for (let axis = 0; axis < 3; axis += 1) {
          const blockCentre = [x, y, z][axis] + 0.5;
          collector.positions.push(
            blockCentre +
              normal[axis] * 0.5 +
              across[axis] * (alongAcross - 0.5) +
              up[axis] * (alongUp - 0.5)
          );
        }

        const brightness = cornerLight[cornerNumber] * face.light * (1 + change);
        collector.normals.push(...normal);
        collector.colours.push(colour.r * brightness, colour.g * brightness, colour.b * brightness);
        collector.textureSpots.push(alongAcross, alongUp);
      });

      // Split the rectangle along its lighter diagonal, so shading looks even.
      const splitsOtherWay = cornerLight[0] + cornerLight[2] < cornerLight[1] + cornerLight[3];
      const order = splitsOtherWay ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3];
      for (const corner of order) collector.corners.push(firstCorner + corner);
    }

    /* Finds how crowded a face's corner is by looking at the three blocks round it. */
    lightAtCorner(face, x, y, z, acrossSide, upSide) {
      const { normal, across, up } = face;
      const isFilled = (acrossSteps, upSteps) =>
        this.world.isSolid(
          x + normal[0] + across[0] * acrossSteps + up[0] * upSteps,
          y + normal[1] + across[1] * acrossSteps + up[1] * upSteps,
          z + normal[2] + across[2] * acrossSteps + up[2] * upSteps
        );

      const besideAcross = isFilled(acrossSide, 0);
      const besideUp = isFilled(0, upSide);
      if (besideAcross && besideUp) return CORNER_LIGHT[3];

      return CORNER_LIGHT[Number(besideAcross) + Number(besideUp) + Number(isFilled(acrossSide, upSide))];
    }

    /* Moves the newest face down a little, so water sits lower than its banks. */
    lowerLastFace(collector) {
      const positions = collector.positions;
      for (let corner = 1; corner <= 4; corner += 1) {
        positions[positions.length - corner * 3 + 1] -= WATER_SURFACE_DROP;
      }
    }

    /* Joins the faces of every texture into one shape with a part for each. */
    joinCollectors(collectors) {
      const joined = { positions: [], normals: [], colours: [], textureSpots: [], corners: [] };
      const geometry = new THREE.BufferGeometry();

      collectors.forEach((collector, surfaceNumber) => {
        if (collector.corners.length === 0) return;

        const cornersBefore = joined.positions.length / 3;
        geometry.addGroup(joined.corners.length, collector.corners.length, surfaceNumber);

        for (const value of collector.positions) joined.positions.push(value);
        for (const value of collector.normals) joined.normals.push(value);
        for (const value of collector.colours) joined.colours.push(value);
        for (const value of collector.textureSpots) joined.textureSpots.push(value);
        for (const value of collector.corners) joined.corners.push(value + cornersBefore);
      });

      geometry.setAttribute("position", new THREE.Float32BufferAttribute(joined.positions, 3));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(joined.normals, 3));
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(joined.colours, 3));
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(joined.textureSpots, 2));
      geometry.setIndex(joined.corners);
      return geometry;
    }

    /* Swaps the old version of a chunk for the new one. */
    replaceChunkMesh(chunkName, geometry) {
      const oldMesh = this.chunks.get(chunkName);
      if (oldMesh) {
        this.group.remove(oldMesh);
        oldMesh.geometry.dispose();
        this.chunks.delete(chunkName);
      }

      // A chunk of open sea has nothing in it to draw.
      if (geometry.index.count === 0) return;

      const mesh = new THREE.Mesh(geometry, blocks.getSurfaceMaterials());
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.chunks.set(chunkName, mesh);
    }
  }

  GemPlane.WorldMesh = WorldMesh;
})();
