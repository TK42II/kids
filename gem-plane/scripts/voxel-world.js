/*
 * voxel-world.js: the grid of blocks that makes up one biome.
 *
 * This file only knows which block is where. Drawing the blocks happens in
 * world-mesh.js, and choosing where they go happens in world-builder.js.
 *
 * x runs left to right, y runs upwards and z runs front to back.
 */
(function () {
  "use strict";

  const { config, blocks } = GemPlane;

  const EMPTY = blocks.blockNumbers.empty;
  const WATER = blocks.blockNumbers.water;
  const NO_STRUCTURE = -1;

  class VoxelWorld {
    /* "shape" is the island's outline, made by island-shape.js. */
    constructor(shape) {
      this.shape = shape;
      this.width = shape.width;
      this.depth = shape.depth;
      this.height = config.world.height;

      const cellCount = this.width * this.depth * this.height;
      this.cells = new Uint8Array(cellCount);

      // Which tree or building each block belongs to, or NO_STRUCTURE.
      this.structureOfCell = new Int16Array(cellCount).fill(NO_STRUCTURE);

      // The height of the ground in each column when the biome was new.
      // Zero means there is no land there, only sea.
      this.groundHeights = new Uint8Array(this.width * this.depth);

      // Columns that nothing may damage, such as the landing pad.
      this.protectedColumns = new Uint8Array(this.width * this.depth);

      this.structures = [];
      this.changedCells = [];
    }

    /* ----- Finding and changing blocks ----- */

    /* Says whether a position is inside the grid at all. */
    isInside(x, y, z) {
      return x >= 0 && z >= 0 && y >= 0 && x < this.width && z < this.depth && y < this.height;
    }

    /* Turns a position into its place in the long lists of cells. */
    cellIndex(x, y, z) {
      return (y * this.depth + z) * this.width + x;
    }

    /* Turns a column into its place in the lists of columns. */
    columnIndex(x, z) {
      return z * this.width + x;
    }

    /* Tells which block is at a position. Outside the grid is always empty. */
    blockAt(x, y, z) {
      return this.isInside(x, y, z) ? this.cells[this.cellIndex(x, y, z)] : EMPTY;
    }

    /* Water can be walked through, so it does not count as solid. */
    isSolid(x, y, z) {
      const block = this.blockAt(x, y, z);
      return block !== EMPTY && block !== WATER;
    }

    /* Puts a block somewhere, and notes the change so that part is drawn
       again. */
    setBlock(x, y, z, blockNumber, structureNumber = NO_STRUCTURE) {
      if (!this.isInside(x, y, z)) return;

      const index = this.cellIndex(x, y, z);
      this.cells[index] = blockNumber;
      this.structureOfCell[index] = structureNumber;
      this.changedCells.push([x, y, z]);
    }

    /* ----- The land ----- */

    /* Tells how high the ground was in a column when the biome was new. */
    groundHeightAt(x, z) {
      if (x < 0 || z < 0 || x >= this.width || z >= this.depth) return 0;
      return this.groundHeights[this.columnIndex(x, z)];
    }

    /* Says whether there is land at a point, so players stay on the island. */
    isLand(x, z) {
      return this.groundHeightAt(Math.floor(x), Math.floor(z)) > 0;
    }

    /* Says whether there is land at a point and at the edges of a square round
       it. "distance" is how far the square reaches each way. */
    isLandAllRound(x, z, distance) {
      const steps = [-distance, 0, distance];
      return steps.every((across) => steps.every((along) => this.isLand(x + across, z + along)));
    }

    /* Says whether something moving would bump into this cell. Players cannot
       walk off the edge of the island, however high up they are. */
    blocksMovement(x, y, z) {
      if (y < 0 || this.groundHeightAt(x, z) === 0) return true;
      return this.isSolid(x, y, z);
    }

    /*
     * Finds the height to stand at in a column: the top of the ground, ignoring
     * trees and buildings. Gives null when something is standing there already.
     */
    standingHeight(x, z) {
      let y = this.groundHeightAt(x, z);
      if (y === 0) return null;

      while (y > 0 && !this.isSolid(x, y, z)) y -= 1;

      const hasHeadroom = !this.isSolid(x, y + 1, z) && !this.isSolid(x, y + 2, z);
      return hasHeadroom ? y + 1 : null;
    }

    /*
     * Finds every column a player could walk or climb to, starting from the
     * landing pad and spreading outwards. Gems only land in these columns, so
     * none can end up sealed inside a building.
     * Gives a list with a 1 for each column that can be reached.
     */
    findReachableColumns() {
      const { plane } = this.places;
      const isReachable = new Uint8Array(this.width * this.depth);
      const columnsToSpreadFrom = [[Math.floor(plane.x), Math.floor(plane.z)]];
      isReachable[this.columnIndex(...columnsToSpreadFrom[0])] = 1;

      while (columnsToSpreadFrom.length > 0) {
        const [x, z] = columnsToSpreadFrom.pop();
        const height = this.standingHeight(x, z);

        for (const [nextX, nextZ] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
          const nextHeight = this.standingHeight(nextX, nextZ);
          if (nextHeight === null || isReachable[this.columnIndex(nextX, nextZ)]) continue;
          if (nextHeight - height > config.player.highestClimb) continue;
          isReachable[this.columnIndex(nextX, nextZ)] = 1;
          columnsToSpreadFrom.push([nextX, nextZ]);
        }
      }
      return isReachable;
    }

    /* Finds the first floor below a height, for things that rest or fall. */
    floorBelow(x, y, z) {
      const column = Math.floor(x);
      const row = Math.floor(z);
      let level = Math.min(this.height - 1, Math.floor(y));

      while (level > 0 && !this.isSolid(column, level, row)) level -= 1;
      return level + 1;
    }

    /* ----- Damage ----- */

    /* Protects a square of ground from damage. */
    protectArea(centreX, centreZ, radius) {
      for (let x = Math.floor(centreX - radius); x <= centreX + radius; x += 1) {
        for (let z = Math.floor(centreZ - radius); z <= centreZ + radius; z += 1) {
          if (x < 0 || z < 0 || x >= this.width || z >= this.depth) continue;
          this.protectedColumns[this.columnIndex(x, z)] = 1;
        }
      }
    }

    /*
     * Says whether a blast may remove a block. The ground can only be dug a few
     * blocks deep, so nobody can dig a hole too deep to climb out of.
     */
    canDestroy(x, y, z) {
      if (this.blockAt(x, y, z) === EMPTY) return false;
      if (this.protectedColumns[this.columnIndex(x, z)]) return false;

      const structureNumber = this.structureOfCell[this.cellIndex(x, y, z)];
      if (structureNumber !== NO_STRUCTURE) return !this.structures[structureNumber].isProtected;

      return y > this.groundHeightAt(x, z) - config.world.diggableDepth;
    }

    /* Empties a cell, and tells what was there so it can be thrown in the air. */
    removeBlock(x, y, z) {
      const index = this.cellIndex(x, y, z);
      const removed = {
        x,
        y,
        z,
        blockNumber: this.cells[index],
        structureNumber: this.structureOfCell[index],
      };

      if (removed.structureNumber !== NO_STRUCTURE) {
        this.structures[removed.structureNumber].blocksLeft -= 1;
      }
      this.setBlock(x, y, z, EMPTY);
      return removed;
    }

    /* Removes every block in a ball shape. Gives a list of what was removed. */
    removeBall(centre, radius) {
      const removedBlocks = [];

      for (let x = Math.floor(centre.x - radius); x <= centre.x + radius; x += 1) {
        for (let y = Math.floor(centre.y - radius); y <= centre.y + radius; y += 1) {
          for (let z = Math.floor(centre.z - radius); z <= centre.z + radius; z += 1) {
            const distance = Math.hypot(x + 0.5 - centre.x, y + 0.5 - centre.y, z + 0.5 - centre.z);
            if (distance > radius || !this.isInside(x, y, z)) continue;
            if (this.canDestroy(x, y, z)) removedBlocks.push(this.removeBlock(x, y, z));
          }
        }
      }
      return removedBlocks;
    }

    /* Removes everything that is left of one tree or building. */
    removeStructure(structureNumber) {
      const structure = this.structures[structureNumber];
      const removedBlocks = [];

      for (const [x, y, z] of structure.cells) {
        const isStillThere = this.structureOfCell[this.cellIndex(x, y, z)] === structureNumber;
        if (isStillThere) removedBlocks.push(this.removeBlock(x, y, z));
      }
      structure.isDestroyed = true;
      return removedBlocks;
    }

    /*
     * Takes away everything the mech suit destroyed on an earlier visit.
     * "damage" is the saved record: the percent, and which structures are gone.
     */
    removeDestroyedStructures({ percent, structures }) {
      if (percent < 100 && !structures) {
        this.removeStructuresUntil(percent);
        return;
      }
      this.structures.forEach((structure, structureNumber) => {
        const isGone = percent >= 100 || structures.includes(structureNumber);
        if (isGone) this.removeStructure(structureNumber);
      });
    }

    /* Removes structures, smallest first, until this much is destroyed. This is
       for games saved on the old, smaller islands. Their trees and buildings no
       longer exist, but the player keeps the percent they had earned. */
    removeStructuresUntil(percent) {
      const smallestFirst = this.structures
        .map((structure, structureNumber) => ({ structureNumber, size: structure.cells.length }))
        .sort((first, second) => first.size - second.size);

      for (const { structureNumber } of smallestFirst) {
        if (this.destructionPercent() >= percent) return;
        this.removeStructure(structureNumber);
      }
    }

    /* Works out how much of everything built or grown here has been destroyed. */
    destructionPercent() {
      let blocksAtStart = 0;
      let blocksLeft = 0;

      for (const structure of this.structures) {
        if (structure.isProtected) continue;
        blocksAtStart += structure.cells.length;
        blocksLeft += structure.blocksLeft;
      }
      return blocksAtStart === 0 ? 100 : (1 - blocksLeft / blocksAtStart) * 100;
    }

    /* ----- Looking along a line ----- */

    /*
     * Follows a straight line and stops at the first solid block. Bombs,
     * blasters and the camera all use this. It steps from one cell to the next,
     * always crossing whichever cell wall is nearest.
     * Gives { distance, point } or null when nothing is in the way.
     */
    castRay(origin, direction, longestDistance) {
      const cell = { x: Math.floor(origin.x), y: Math.floor(origin.y), z: Math.floor(origin.z) };
      const stepTo = {};
      const distanceBetweenWalls = {};
      const distanceToNextWall = {};

      for (const axis of ["x", "y", "z"]) {
        const speed = direction[axis];
        stepTo[axis] = speed > 0 ? 1 : -1;
        distanceBetweenWalls[axis] = speed === 0 ? Infinity : Math.abs(1 / speed);

        const gap = speed > 0 ? cell[axis] + 1 - origin[axis] : origin[axis] - cell[axis];
        distanceToNextWall[axis] = speed === 0 ? Infinity : gap * distanceBetweenWalls[axis];
      }

      let distance = 0;
      while (distance <= longestDistance) {
        if (this.isSolid(cell.x, cell.y, cell.z)) {
          return {
            distance,
            point: new THREE.Vector3(
              origin.x + direction.x * distance,
              origin.y + direction.y * distance,
              origin.z + direction.z * distance
            ),
          };
        }

        const { x: wallX, y: wallY, z: wallZ } = distanceToNextWall;
        const nearestAxis = wallX < wallY && wallX < wallZ ? "x" : wallY < wallZ ? "y" : "z";
        distance = distanceToNextWall[nearestAxis];
        cell[nearestAxis] += stepTo[nearestAxis];
        distanceToNextWall[nearestAxis] += distanceBetweenWalls[nearestAxis];
      }
      return null;
    }
  }

  VoxelWorld.NO_STRUCTURE = NO_STRUCTURE;
  GemPlane.VoxelWorld = VoxelWorld;
})();
