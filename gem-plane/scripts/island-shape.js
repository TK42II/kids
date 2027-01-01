/*
 * island-shape.js: draws the outline of an island. Every outline is uneven, with
 * its own bulges and bays, but always holds the amount of land asked for.
 *
 * The outline is stored as "how far is the coast from the middle, looking this
 * way?" Directions are angles, and a full turn is 2 x pi.
 */
(function () {
  "use strict";

  const { config, helpers } = GemPlane;

  const FULL_TURN = Math.PI * 2;

  /* An outline is a circle pushed in and out by a few waves. "bulges" is how
     many times a wave pushes out on its way round, and "strength" is how far it
     pushes, as a share of the circle. */
  const OUTLINE_WAVES = [
    { bulges: 2, strength: 0.17 },
    { bulges: 3, strength: 0.14 },
    { bulges: 4, strength: 0.07 },
    { bulges: 5, strength: 0.06 },
  ];

  /* No bay comes closer to the middle than this share of the circle, so the
     boss, the factory and the landing pad are always on dry land. */
  const DEEPEST_BAY = 0.7;

  /* How many blocks small nooks push the coast in or out. */
  const COAST_ROUGHNESS = 2.1;

  /* How many blocks of sea to keep round the island inside its grid. */
  const SEA_MARGIN = 4;

  /* How many directions to look in when measuring an outline. */
  const DIRECTIONS_TO_MEASURE = 360;

  /* Makes the function that gives the outline's shape before it has a size. A
     plain circle would give 1 in every direction. */
  function createOutline(random) {
    const waves = OUTLINE_WAVES.map(({ bulges, strength }) => ({
      bulges,
      strength: strength * helpers.randomBetween(0.6, 1, random),
      turn: random() * FULL_TURN,
    }));

    return function outlineTowards(angle) {
      const push = waves.reduce((total, wave) => total + wave.strength * Math.sin(wave.bulges * angle + wave.turn), 0);
      return Math.max(DEEPEST_BAY, 1 + push);
    };
  }

  /* Lists evenly spaced directions all the way round. */
  function listDirections() {
    return Array.from({ length: DIRECTIONS_TO_MEASURE }, (_, step) => (step / DIRECTIONS_TO_MEASURE) * FULL_TURN);
  }

  /* Adds up the area inside an outline, as thin slices like a cut cake. */
  function measureArea(outlineTowards) {
    const sliceAngle = FULL_TURN / DIRECTIONS_TO_MEASURE;
    return listDirections().reduce((total, angle) => total + 0.5 * outlineTowards(angle) ** 2 * sliceAngle, 0);
  }

  /* Works out a grid just big enough for the island, and where the island's
     middle is in it. The grid is a whole number of chunks each way. */
  function fitGrid(radiusTowards) {
    const coast = listDirections().map((angle) => ({
      x: Math.cos(angle) * radiusTowards(angle),
      z: Math.sin(angle) * radiusTowards(angle),
    }));
    const margin = COAST_ROUGHNESS + SEA_MARGIN;
    const wholeChunks = (blocks) => Math.ceil(blocks / config.world.chunkSize) * config.world.chunkSize;

    const middle = {
      x: Math.ceil(margin - Math.min(...coast.map((point) => point.x))),
      z: Math.ceil(margin - Math.min(...coast.map((point) => point.z))),
    };
    return {
      middle,
      width: wholeChunks(middle.x + Math.max(...coast.map((point) => point.x)) + margin),
      depth: wholeChunks(middle.z + Math.max(...coast.map((point) => point.z)) + margin),
    };
  }

  /*
   * Makes the shape of one island. "landArea" is how many blocks of ground it
   * should have, and the same seed always gives the same shape.
   */
  function createIslandShape(landArea, seed) {
    const outlineTowards = createOutline(helpers.createSeededRandom(seed));
    const sizeNeeded = Math.sqrt(landArea / measureArea(outlineTowards));
    const radiusTowards = (angle) => outlineTowards(angle) * sizeNeeded;
    const { middle, width, depth } = fitGrid(radiusTowards);

    /* Tells how many blocks inland a column is. Below zero is out at sea. */
    function distanceInland(x, z) {
      const across = x + 0.5 - middle.x;
      const along = z + 0.5 - middle.z;
      const nooks = (helpers.rollingNoise(x / 6, z / 6, seed) - 0.5) * 2 * COAST_ROUGHNESS;
      return radiusTowards(Math.atan2(along, across)) - Math.hypot(across, along) + nooks;
    }

    return {
      landArea,
      middle,
      width,
      depth,
      averageRadius: Math.sqrt(landArea / Math.PI),
      radiusTowards,
      distanceInland,
    };
  }

  GemPlane.createIslandShape = createIslandShape;
})();
