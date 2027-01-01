/*
 * map-layout.js: decides where each island sits on the map. The diamond biome is
 * always in the middle. The others are spread unevenly around it, one towards
 * each corner, and every new game spreads them differently.
 */
(function () {
  "use strict";

  const { helpers } = GemPlane;

  /* Roughly where each corner is. The islands never sit exactly here. */
  const CORNERS = [
    { x: -78, z: -51 }, { x: 78, z: -51 }, { x: -78, z: 51 }, { x: 78, z: 51 },
  ];

  /* How far an island may be moved from its corner. With more than this, two
     big islands could touch. */
  const MOST_MOVED = { across: 20, along: 14 };

  /*
   * Lists the place of every island. "cornerOrder" says which biome goes towards
   * which corner. The seed gives the same places every time, so they do not need
   * to be saved.
   */
  function chooseIslandPlaces({ worldSeed, cornerOrder }) {
    const random = helpers.createSeededRandom(worldSeed + 1);
    const places = { diamond: { x: 0, z: 0 } };

    cornerOrder.forEach((biomeKey, cornerNumber) => {
      const corner = CORNERS[cornerNumber];
      places[biomeKey] = {
        x: corner.x + helpers.randomBetween(-MOST_MOVED.across, MOST_MOVED.across, random),
        z: corner.z + helpers.randomBetween(-MOST_MOVED.along, MOST_MOVED.along, random),
      };
    });
    return places;
  }

  GemPlane.chooseIslandPlaces = chooseIslandPlaces;
})();
