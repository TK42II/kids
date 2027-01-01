/*
 * world-builder.js: builds a whole biome: hills, ponds, landing pad, and trees
 * and buildings dotted about. The same seed always builds the same biome.
 */
(function () {
  "use strict";

  const { config, helpers, blocks, VoxelWorld, structureRecipes } = GemPlane;
  const { blockNumbers } = blocks;
  const { groundLevel } = config.world;

  const MIDDLE = config.world.width / 2;

  /* Where the important places are. The diamond plane has more of them. */
  const DIAMOND_PLACES = {
    start: { x: MIDDLE + 0.5, z: MIDDLE + 10.5 },
    boss: { x: MIDDLE + 0.5, z: MIDDLE + 3.5 },
    office: { x: MIDDLE, z: MIDDLE - 4 },
    plane: { x: MIDDLE + 14.5, z: MIDDLE + 6.5 },
    factory: { x: MIDDLE - 15, z: MIDDLE },
  };
  const CORNER_PLACES = {
    start: { x: MIDDLE + 0.5, z: MIDDLE + 6.5 },
    plane: { x: MIDDLE + 0.5, z: MIDDLE + 0.5 },
  };

  const PAD_RADIUS = 4;

  /* Turns a biome's name into a number, so each biome gets its own layout. */
  function seedForBiome(worldSeed, biomeKey) {
    return worldSeed + Object.keys(config.biomes).indexOf(biomeKey) * 7919;
  }

  /*
   * Says how far out a column is: under 1 is on the island. Raising to a high
   * power gives a square with rounded corners, and the noise roughens the coast.
   */
  function distanceFromMiddle(x, z, seed) {
    const across = Math.abs((x + 0.5 - MIDDLE) / (MIDDLE - 1));
    const along = Math.abs((z + 0.5 - MIDDLE) / (MIDDLE - 1));
    const roughness = helpers.rollingNoise(x / 6, z / 6, seed + 5) * 0.12;
    return Math.pow(Math.pow(across, 4) + Math.pow(along, 4), 1 / 4) + roughness;
  }

  /* Lists the flat areas: around the start, boss, factory and landing pad. */
  function findFlatAreas(places) {
    const areas = [
      { ...places.start, radius: 4 },
      { ...places.plane, radius: PAD_RADIUS + 2 },
    ];
    if (places.boss) areas.push({ ...places.boss, radius: 5 });
    if (places.office) areas.push({ ...places.office, radius: 7 });
    if (places.factory) areas.push({ ...places.factory, radius: 12 });
    return areas;
  }

  /* Decides how high the ground is at one column. */
  function chooseGroundHeight(x, z, biome, seed, flatAreas) {
    const bigHills = helpers.rollingNoise(x / 14, z / 14, seed);
    const smallBumps = helpers.rollingNoise(x / 6, z / 6, seed + 1);
    let extraHeight = (bigHills * 0.78 + smallBumps * 0.22) * biome.hilliness;

    // Fade the hills out near the places that must be flat.
    for (const area of flatAreas) {
      const distance = Math.hypot(x + 0.5 - area.x, z + 0.5 - area.z);
      extraHeight *= helpers.smoothStep((distance - area.radius) / 5);
    }

    // Slope down to a beach at the coast.
    const coast = distanceFromMiddle(x, z, seed);
    if (coast > 0.93) extraHeight = Math.min(extraHeight, 0);
    return groundLevel + Math.round(extraHeight);
  }

  /* Fills in the land, one column at a time. */
  function buildGround(world, biome, seed, flatAreas) {
    for (let x = 0; x < world.width; x += 1) {
      for (let z = 0; z < world.depth; z += 1) {
        if (distanceFromMiddle(x, z, seed) > 1) continue;

        const height = chooseGroundHeight(x, z, biome, seed, flatAreas);
        const isPatch = helpers.rollingNoise(x / 5, z / 5, seed + 2) > 0.74;
        world.groundHeights[world.columnIndex(x, z)] = height;

        for (let y = 0; y <= height; y += 1) {
          let blockName = biome.ground.deep;
          if (y === height) blockName = isPatch ? biome.ground.patch : biome.ground.surface;
          else if (y > height - 3) blockName = biome.ground.under;
          else if (y === 0) blockName = "bedrock";
          world.setBlock(x, y, z, blockNumbers[blockName]);
        }
      }
    }
  }

  /* Checks that a spot is on land and clear of everything placed so far. */
  function isSpotFree(world, spot, radius, takenAreas) {
    const edges = [[-radius, -radius], [radius, -radius], [-radius, radius], [radius, radius]];
    const isOnLand = edges.every(([across, along]) => world.isLand(spot.x + across, spot.z + along));
    if (!isOnLand) return false;

    return takenAreas.every(
      (area) => Math.hypot(area.x - spot.x, area.z - spot.z) > area.radius + radius
    );
  }

  /* Tries random spots until one is free. Gives null if it runs out of tries. */
  function findFreeSpot(world, radius, takenAreas, random) {
    for (let attempt = 0; attempt < 160; attempt += 1) {
      const spot = {
        x: helpers.randomWhole(5, world.width - 6, random),
        z: helpers.randomWhole(5, world.depth - 6, random),
      };
      if (isSpotFree(world, spot, radius, takenAreas)) return spot;
    }
    return null;
  }

  /* Swaps the top of the ground for a small pool of water, ice or lava. */
  function buildPond(world, spot, radius, blockName) {
    const height = world.groundHeightAt(spot.x, spot.z);

    for (let x = spot.x - radius; x <= spot.x + radius; x += 1) {
      for (let z = spot.z - radius; z <= spot.z + radius; z += 1) {
        const wobble = helpers.numberForPosition(x, 1, z) * 0.8;
        if (Math.hypot(x - spot.x, z - spot.z) + wobble > radius) continue;

        // Only fill level ground with banks all round, so nothing pours out.
        const nearby = [[x, z], [x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]];
        const hasBanks = nearby.every(([nearX, nearZ]) => world.groundHeightAt(nearX, nearZ) >= height);
        const isLevel = world.groundHeightAt(x, z) === height;
        if (isLevel && hasBanks) world.setBlock(x, height, z, blockNumbers[blockName]);
      }
    }
  }

  /*
   * Builds one structure from its recipe. The world remembers which blocks
   * belong to it, so the whole thing can fall down when it is badly damaged.
   */
  function addStructure(world, recipeName, spot, random, settings = {}) {
    const structureNumber = world.structures.length;
    const baseHeight = world.groundHeightAt(spot.x, spot.z) + 1;
    const cellsUsed = new Map();

    const structure = {
      name: recipeName,
      x: spot.x + 0.5,
      z: spot.z + 0.5,
      cells: [],
      blocksLeft: 0,
      isDestroyed: false,
      isProtected: Boolean(settings.isProtected),
    };
    world.structures.push(structure);

    /* Puts one block of the structure into the world. */
    function place(across, up, along, blockName) {
      const x = spot.x + across;
      const y = baseHeight + up;
      const z = spot.z + along;
      if (!world.isInside(x, y, z)) return;

      const isGround = world.isSolid(x, y, z) && world.structureOfCell[world.cellIndex(x, y, z)] !== structureNumber;
      if (isGround) return;

      world.setBlock(x, y, z, blockNumbers[blockName], structureNumber);
      cellsUsed.set(world.cellIndex(x, y, z), [x, y, z]);

      // On a slope, carry the bottom layer down until it meets the ground.
      const needsSupport = up === 0 && y > 1 && !world.isSolid(x, y - 1, z) && world.isLand(x, z);
      if (needsSupport) place(across, -1, along, blockName);
      if (up < 0 && !world.isSolid(x, y - 1, z)) place(across, up - 1, along, blockName);
    }

    structureRecipes[recipeName].build(place, random);
    structure.cells = Array.from(cellsUsed.values());
    structure.blocksLeft = structure.cells.length;
    structure.height = Math.max(...structure.cells.map((cell) => cell[1])) - baseHeight + 1;
    return structure;
  }

  /* Draws the round landing pad for the plane into the ground. */
  function buildLandingPad(world, place) {
    for (let across = -PAD_RADIUS; across <= PAD_RADIUS; across += 1) {
      for (let along = -PAD_RADIUS; along <= PAD_RADIUS; along += 1) {
        const distance = Math.hypot(across, along);
        if (distance > PAD_RADIUS + 0.4) continue;

        const x = Math.floor(place.x) + across;
        const z = Math.floor(place.z) + along;
        const isRing = distance > PAD_RADIUS - 0.8;
        const isStripe = (across + along) % 2 === 0;
        const ringBlock = isStripe ? "hazardYellow" : "hazardBlack";
        world.setBlock(x, groundLevel, z, blockNumbers[isRing ? ringBlock : isStripe ? "padLight" : "padDark"]);
      }
    }
    world.protectArea(place.x, place.z, PAD_RADIUS);
  }

  /* Marks out the empty building site with a striped border. */
  function markFactorySite(world, place) {
    for (let across = -6; across <= 6; across += 1) {
      for (let along = -5; along <= 5; along += 1) {
        const isBorder = Math.abs(across) === 6 || Math.abs(along) === 5;
        const stripe = (across + along) % 2 === 0 ? "hazardYellow" : "hazardBlack";
        world.setBlock(place.x + across, groundLevel, place.z + along, blockNumbers[isBorder ? stripe : "padDark"]);
      }
    }
    world.protectArea(place.x + 0.5, place.z + 0.5, 6);
  }

  /* Dots a biome's trees, rocks and buildings around the free land. */
  function scatterStructures(world, biome, takenAreas, random) {
    // The largest go first, while there is still plenty of space.
    const names = Object.keys(biome.structures).sort(
      (first, second) => structureRecipes[second].room - structureRecipes[first].room
    );

    for (const name of names) {
      const radius = structureRecipes[name].room;
      for (let count = 0; count < biome.structures[name]; count += 1) {
        const spot = findFreeSpot(world, radius, takenAreas, random);
        if (!spot) continue;
        addStructure(world, name, spot, random);
        takenAreas.push({ ...spot, radius: radius * 0.8 });
      }
    }
  }

  /*
   * Builds a biome. Settings:
   *   worldSeed        the number that decides the layout
   *   hasFactory       true once the factory is standing
   *   isMechTime       true in the finale, when buildings lose their protection
   */
  function buildWorld(biomeKey, { worldSeed, hasFactory, isMechTime }) {
    const biome = config.biomes[biomeKey];
    const seed = seedForBiome(worldSeed, biomeKey);
    const random = helpers.createSeededRandom(seed);
    const places = biomeKey === "diamond" ? DIAMOND_PLACES : CORNER_PLACES;
    const flatAreas = findFlatAreas(places);
    const world = new VoxelWorld();
    world.places = places;

    buildGround(world, biome, seed, flatAreas);
    buildLandingPad(world, places.plane);

    // Keep tall things well away from the landing pad and the factory's front,
    // so there is room for the camera behind the plane and the mech suit.
    const takenAreas = flatAreas.slice();
    takenAreas.push({ ...places.plane, radius: PAD_RADIUS + 5 });

    if (places.office) {
      addStructure(world, "bossOffice", places.office, random, { isProtected: !isMechTime });
      world.protectArea(places.boss.x, places.boss.z, 2);
      markFactorySite(world, places.factory);
    }

    for (let count = 0; count < biome.ponds; count += 1) {
      const radius = helpers.randomWhole(2, 4, random);
      const spot = findFreeSpot(world, radius, takenAreas, random);
      if (!spot) continue;
      buildPond(world, spot, radius, biome.pondBlock);
      takenAreas.push({ ...spot, radius });
    }

    scatterStructures(world, biome, takenAreas, random);
    if (hasFactory) addFactory(world, isMechTime);
    return world;
  }

  /* Adds the factory. It is always last, so the other structures keep their
     numbers, which the saved game uses to remember what was destroyed. */
  function addFactory(world, isMechTime) {
    const random = helpers.createSeededRandom(1);
    const factory = addStructure(world, "factory", world.places.factory, random, { isProtected: !isMechTime });

    // Protected ground would also protect the factory's walls in the finale.
    if (isMechTime) world.protectedColumns.fill(0);
    if (isMechTime) world.protectArea(world.places.plane.x, world.places.plane.z, PAD_RADIUS);
    if (isMechTime) world.protectArea(world.places.boss.x, world.places.boss.z, 1);
    return factory;
  }

  GemPlane.worldBuilder = { buildWorld, addFactory };
})();
