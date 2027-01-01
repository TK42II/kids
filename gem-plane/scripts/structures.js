/*
 * structures.js: recipes for everything that stands on the ground: trees,
 * houses, volcanoes, pyramids and so on.
 *
 * Each recipe is given two things:
 *   place(across, up, along, blockName) puts one block near the structure's
 *     middle. "up" is 0 for the first block above the ground.
 *   random() gives a number from 0 to 1, so no two trees are quite the same.
 *
 * "room" is how much space to keep clear, measured from the middle.
 */
(function () {
  "use strict";

  const { helpers } = GemPlane;
  const { randomWhole, pickFrom } = helpers;

  /* ----- Shapes used by several recipes ----- */

  /* Fills a box from one corner to the opposite corner. */
  function fillBox(place, from, to, blockName) {
    for (let across = from[0]; across <= to[0]; across += 1) {
      for (let up = from[1]; up <= to[1]; up += 1) {
        for (let along = from[2]; along <= to[2]; along += 1) place(across, up, along, blockName);
      }
    }
  }

  /* Fills a flat circle. "radius" can be a part number, such as 2.5. */
  function fillCircle(place, centreAcross, up, centreAlong, radius, blockName) {
    const reach = Math.ceil(radius);
    for (let across = -reach; across <= reach; across += 1) {
      for (let along = -reach; along <= reach; along += 1) {
        if (Math.hypot(across, along) > radius) continue;
        place(centreAcross + across, up, centreAlong + along, blockName);
      }
    }
  }

  /* Fills a rough ball, used for leaves. Some outer blocks are left out. */
  function fillBall(place, centreUp, radius, blockName, random) {
    const reach = Math.ceil(radius);
    for (let up = -reach; up <= reach; up += 1) {
      for (let across = -reach; across <= reach; across += 1) {
        for (let along = -reach; along <= reach; along += 1) {
          const distance = Math.hypot(across, up * 1.15, along);
          const isRaggedEdge = distance > radius - 0.6 && random() < 0.3;
          if (distance <= radius && !isRaggedEdge) place(across, centreUp + up, along, blockName);
        }
      }
    }
  }

  /* Stacks blocks straight up. */
  function fillColumn(place, across, along, bottom, top, blockName) {
    for (let up = bottom; up <= top; up += 1) place(across, up, along, blockName);
  }

  /*
   * Builds a simple house: walls, a door, glowing windows and a sloping roof.
   * The door faces the front (positive "along").
   */
  function buildHouse(place, { halfWidth, halfDepth, wallHeight, wall, corner, roof }) {
    for (let across = -halfWidth; across <= halfWidth; across += 1) {
      for (let along = -halfDepth; along <= halfDepth; along += 1) {
        const isSideWall = Math.abs(across) === halfWidth;
        const isEndWall = Math.abs(along) === halfDepth;
        if (!isSideWall && !isEndWall) continue;

        const isDoor = along === halfDepth && across === 0;
        const isWindow =
          (isEndWall && !isSideWall && Math.abs(across) === 2) || (isSideWall && !isEndWall && along === 0);

        for (let up = 0; up < wallHeight; up += 1) {
          if (isDoor && up < 2) continue;
          const isCorner = isSideWall && isEndWall;
          place(across, up, along, isWindow && up === 1 ? "window" : isCorner ? corner : wall);
        }
      }
    }

    // Each layer of the roof is one block narrower than the layer below.
    for (let layer = 0; layer <= halfWidth + 1; layer += 1) {
      const roofEdge = halfWidth + 1 - layer;
      for (let along = -halfDepth - 1; along <= halfDepth + 1; along += 1) {
        place(-roofEdge, wallHeight + layer, along, roof);
        place(roofEdge, wallHeight + layer, along, roof);
      }
      if (roofEdge > 0) {
        for (let across = -roofEdge + 1; across < roofEdge; across += 1) {
          place(across, wallHeight + layer, halfDepth, wall);
          place(across, wallHeight + layer, -halfDepth, wall);
        }
      }
    }
  }

  /* Builds a pine tree out of circles that get smaller towards the top. */
  function buildPine(place, random, leavesName, tipName) {
    const trunkHeight = randomWhole(2, 3, random);
    const layerCount = randomWhole(3, 4, random);
    const treeTop = trunkHeight + layerCount * 2;

    fillColumn(place, 0, 0, 0, treeTop - 1, "pineLog");
    for (let layer = 0; layer < layerCount; layer += 1) {
      const radius = 1.2 + (layerCount - 1 - layer) * 0.75;
      fillCircle(place, 0, trunkHeight + layer * 2, 0, radius + 0.35, leavesName);
      fillCircle(place, 0, trunkHeight + layer * 2 + 1, 0, radius - 0.45, leavesName);
    }
    place(0, treeTop, 0, leavesName);
    place(0, treeTop + 1, 0, tipName);
  }

  /* Builds a round-topped tree. */
  function buildRoundTree(place, random, logName, leavesName, trunkHeight, leafRadius) {
    fillColumn(place, 0, 0, 0, trunkHeight, logName);
    fillBall(place, trunkHeight + 1, leafRadius, leavesName, random);
  }

  const structureRecipes = {
    /* ----- Several biomes ----- */

    boulder: {
      room: 3,
      build(place, random) {
        const radius = 1.4 + random() * 0.9;
        for (let up = 0; up <= 2; up += 1) {
          fillCircle(place, 0, up, 0, radius - up * 0.55, random() < 0.4 ? "paleStone" : "stone");
        }
      },
    },

    /* ----- Diamond Plane ----- */

    crystalCluster: {
      room: 3,
      build(place, random) {
        const crystal = pickFrom(["cyanCrystal", "violetCrystal", "cyanCrystal"], random);
        const height = randomWhole(4, 7, random);
        fillCircle(place, 0, 0, 0, 1.5, "paleStone");
        fillColumn(place, 0, 0, 1, height, crystal);
        fillColumn(place, 1, 0, 1, height - 2, crystal);
        fillColumn(place, 0, -1, 1, height - 3, crystal);
        fillColumn(place, -1, 1, 0, randomWhole(1, 2, random), crystal);
        fillColumn(place, 2, 1, 0, randomWhole(0, 2, random), crystal);
        place(0, height + 1, 0, "whiteCrystal");
      },
    },

    blossomTree: {
      room: 4,
      build(place, random) {
        const leaves = pickFrom(["pinkLeaves", "lilacLeaves"], random);
        buildRoundTree(place, random, "paleLog", leaves, randomWhole(3, 4, random), 2.6);
      },
    },

    mineTower: {
      room: 4,
      build(place) {
        for (const across of [-2, 2]) {
          for (const along of [-2, 2]) fillColumn(place, across, along, 0, 7, "darkPlanks");
        }
        for (let step = -2; step <= 2; step += 1) {
          for (const side of [-2, 2]) {
            place(step, 3, side, "darkPlanks");
            place(side, 3, step, "darkPlanks");
          }
        }
        fillBox(place, [-2, 6, -2], [2, 6, 2], "planks");
        fillBox(place, [-3, 8, -3], [3, 8, 3], "redRoof");
        fillBox(place, [-2, 9, -2], [2, 9, 2], "redRoof");
        fillBox(place, [-1, 10, -1], [1, 10, 1], "redRoof");
        fillColumn(place, 0, 0, 1, 5, "metal");
        fillBox(place, [-1, 0, -1], [1, 0, 1], "darkStone");
      },
    },

    mineEntrance: {
      room: 5,
      build(place) {
        for (let up = 0; up <= 4; up += 1) {
          fillCircle(place, 0, up, -1, 4.2 - up * 0.75, up % 2 ? "stone" : "paleStone");
        }
        // The dark doorway, held up by a wooden frame.
        fillBox(place, [-1, 0, 2], [1, 2, 2], "coal");
        fillColumn(place, -2, 3, 0, 3, "darkPlanks");
        fillColumn(place, 2, 3, 0, 3, "darkPlanks");
        fillBox(place, [-2, 3, 3], [2, 3, 3], "planks");
        place(0, 4, 3, "window");
      },
    },

    stonePillar: {
      room: 3,
      build(place, random) {
        const height = randomWhole(5, 8, random);
        for (let up = 0; up <= height; up += 1) {
          const radius = up === 0 ? 1.6 : up > height - 2 ? 1.5 : 1;
          fillCircle(place, 0, up, 0, radius, up % 3 === 2 ? "paleStone" : "stone");
        }
        place(0, height + 1, 0, "tealGrass");
      },
    },

    bossOffice: {
      room: 6,
      build(place) {
        buildHouse(place, {
          halfWidth: 4,
          halfDepth: 3,
          wallHeight: 4,
          wall: "whiteWall",
          corner: "planks",
          roof: "blueRoof",
        });
        // A big gem on the roof, so everyone knows whose office it is.
        fillColumn(place, 0, 0, 10, 10, "metal");
        place(0, 11, 0, "cyanCrystal");
        fillBox(place, [-1, 12, 0], [1, 12, 0], "cyanCrystal");
        fillBox(place, [-1, 13, 0], [1, 13, 0], "whiteCrystal");
      },
    },

    factory: {
      room: 7,
      build(place) {
        // Walls with a wide door at the front, edged in yellow and black.
        for (let across = -5; across <= 5; across += 1) {
          for (let along = -4; along <= 4; along += 1) {
            const isWall = Math.abs(across) === 5 || Math.abs(along) === 4;
            if (!isWall) continue;
            const isDoorway = along === 4 && Math.abs(across) <= 1;
            const isDoorEdge = along === 4 && Math.abs(across) === 2;

            for (let up = 0; up <= 5; up += 1) {
              if (isDoorway && up <= 3) continue;
              const isStriped = isDoorEdge || (isDoorway && up === 4);
              const stripe = (across + up) % 2 === 0 ? "hazardYellow" : "hazardBlack";
              const isWindow = up === 3 && Math.abs(along) !== 4 && along % 2 === 0;
              place(across, up, along, isStriped ? stripe : isWindow ? "window" : up === 0 ? "darkMetal" : "metal");
            }
          }
        }

        // A zigzag factory roof.
        for (let across = -5; across <= 5; across += 1) {
          for (let along = -4; along <= 4; along += 1) {
            const ridge = (along + 4) % 3;
            for (let up = 6; up <= 6 + ridge; up += 1) {
              place(across, up, along, up === 6 + ridge && ridge === 2 ? "window" : "redRoof");
            }
          }
        }

        // Two tall chimneys.
        for (const along of [-3, 0]) {
          fillBox(place, [3, 6, along], [4, 12, along + 1], "brick");
          fillBox(place, [3, 13, along], [4, 13, along + 1], "hazardBlack");
        }
      },
    },

    /* ----- Snow Plane ----- */

    snowyPine: {
      room: 4,
      build(place, random) {
        buildPine(place, random, "snowyLeaves", "snow");
      },
    },

    iceSpire: {
      room: 4,
      build(place, random) {
        const height = randomWhole(7, 12, random);
        for (let up = 0; up <= height; up += 1) {
          const radius = 2.3 * (1 - up / (height + 1));
          fillCircle(place, 0, up, 0, radius, random() < 0.35 ? "ice" : "deepIce");
        }
        fillColumn(place, 2, 1, 0, randomWhole(2, 4, random), "deepIce");
        fillColumn(place, -2, -1, 0, randomWhole(1, 3, random), "ice");
      },
    },

    igloo: {
      room: 5,
      build(place) {
        for (let up = 0; up <= 3; up += 1) {
          const radius = Math.sqrt(Math.max(0.4, 13.5 - up * up * 1.25));
          for (let across = -4; across <= 4; across += 1) {
            for (let along = -4; along <= 4; along += 1) {
              const distance = Math.hypot(across, along);
              const isShell = distance <= radius && (distance > radius - 1.25 || up === 3);
              const isDoor = along > 0 && across === 0 && up < 2;
              if (isShell && !isDoor) place(across, up, along, (across + up + along) % 3 ? "snow" : "ice");
            }
          }
        }
        for (const across of [-1, 1]) fillBox(place, [across, 0, 4], [across, 1, 5], "ice");
        fillBox(place, [-1, 2, 4], [1, 2, 5], "snow");
      },
    },

    snowman: {
      room: 3,
      build(place) {
        fillBox(place, [-1, 0, -1], [1, 2, 1], "snow");
        fillBox(place, [-1, 3, -1], [1, 3, 1], "redCloth");
        place(1, 2, 2, "redCloth");
        fillBox(place, [-1, 4, -1], [1, 5, 1], "snow");
        place(-1, 5, 1, "coal");
        place(1, 5, 1, "coal");
        place(0, 4, 2, "carrot");
        fillBox(place, [-1, 6, -1], [1, 6, 1], "coal");
        place(0, 7, 0, "coal");
        place(-2, 2, 0, "pineLog");
        place(-3, 3, 0, "pineLog");
        place(2, 2, 0, "pineLog");
        place(3, 3, 0, "pineLog");
      },
    },

    logCabin: {
      room: 6,
      build(place) {
        buildHouse(place, {
          halfWidth: 3,
          halfDepth: 3,
          wallHeight: 3,
          wall: "darkPlanks",
          corner: "pineLog",
          roof: "snow",
        });
        fillColumn(place, 2, -2, 4, 8, "darkStone");
      },
    },

    /* ----- Lava Plane ----- */

    volcano: {
      room: 8,
      build(place, random) {
        const height = randomWhole(7, 9, random);
        for (let up = 0; up <= height; up += 1) {
          const radius = 6.6 - up * 0.56;
          for (let across = -7; across <= 7; across += 1) {
            for (let along = -7; along <= 7; along += 1) {
              const distance = Math.hypot(across, along) + random() * 0.35;
              if (distance > radius) continue;

              // The middle is full of lava, and lava streams run down the sides.
              const isCrater = distance < 2 && up > height - 3;
              const isStream = (across === 0 || along === 1) && distance > radius - 1.4;
              if (isCrater && up === height) continue;
              place(across, up, along, isCrater || isStream ? "lava" : random() < 0.2 ? "obsidian" : "basalt");
            }
          }
        }
      },
    },

    basaltColumns: {
      room: 4,
      build(place, random) {
        for (let across = -2; across <= 2; across += 1) {
          for (let along = -2; along <= 2; along += 1) {
            const distance = Math.hypot(across, along);
            if (distance > 2.5) continue;
            const height = Math.round(6 - distance * 1.8 + random() * 3);
            fillColumn(place, across, along, 0, height, "basalt");
            if (random() < 0.25) place(across, height + 1, along, "ash");
          }
        }
      },
    },

    burntTree: {
      room: 3,
      build(place, random) {
        const height = randomWhole(4, 6, random);
        fillColumn(place, 0, 0, 0, height, "charredLog");
        fillBox(place, [1, height - 1, 0], [2, height - 1, 0], "charredLog");
        place(2, height, 0, "charredLog");
        fillBox(place, [-2, height - 2, 0], [-1, height - 2, 0], "charredLog");
        place(-2, height - 1, 0, "emberLeaves");
        place(0, height - 1, 1, "charredLog");
        place(0, height, 2, "charredLog");
        place(0, height + 1, 0, "emberLeaves");
        place(2, height + 1, 0, "emberLeaves");
        place(0, height + 1, 2, "emberLeaves");
      },
    },

    obsidianArch: {
      room: 6,
      build(place) {
        for (const side of [-4, 3]) fillBox(place, [side, 0, -1], [side + 1, 6, 0], "obsidian");
        fillBox(place, [-4, 7, -1], [4, 8, 0], "obsidian");
        fillBox(place, [-2, 6, -1], [2, 6, 0], "obsidian");
        fillBox(place, [-1, 9, -1], [1, 9, 0], "obsidian");
        for (const across of [-3, 0, 3]) place(across, 7, 1, "lava");
      },
    },

    giantRibs: {
      room: 6,
      build(place) {
        fillBox(place, [0, 0, -5], [0, 0, 5], "bone");
        for (const along of [-4, -2, 0, 2]) {
          for (const side of [-1, 1]) {
            fillBox(place, [Math.min(side, side * 2), 0, along], [Math.max(side, side * 2), 0, along], "bone");
            fillColumn(place, side * 3, along, 0, 3, "bone");
            place(side * 2, 4, along, "bone");
            place(side, 5, along, "bone");
          }
        }
        // The skull at the front.
        fillBox(place, [-1, 0, 5], [1, 2, 7], "bone");
        place(-1, 1, 8, "coal");
        place(1, 1, 8, "coal");
      },
    },

    lavaFountain: {
      room: 3,
      build(place, random) {
        fillCircle(place, 0, 0, 0, 2.3, "basalt");
        fillCircle(place, 0, 1, 0, 1.5, "obsidian");
        fillColumn(place, 0, 0, 2, randomWhole(3, 4, random), "lava");
        for (const [across, along] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          fillColumn(place, across, along, 1, 2, "lava");
        }
      },
    },

    /* ----- Grass Plane ----- */

    roundTree: {
      room: 4,
      build(place, random) {
        const leaves = pickFrom(["greenLeaves", "greenLeaves", "limeLeaves"], random);
        buildRoundTree(place, random, "oakLog", leaves, randomWhole(3, 5, random), 2.7);
      },
    },

    tallTree: {
      room: 4,
      build(place, random) {
        buildPine(place, random, "pineLeaves", "pineLeaves");
      },
    },

    giantMushroom: {
      room: 4,
      build(place, random) {
        const height = randomWhole(3, 5, random);
        fillColumn(place, 0, 0, 0, height, "mushroomStem");
        fillCircle(place, 0, height + 1, 0, 3.2, "mushroomRed");
        fillCircle(place, 0, height + 2, 0, 2.3, "mushroomRed");
        for (const [across, along] of [[2, 1], [-2, 0], [0, -2], [-1, 2]]) {
          place(across, height + 2, along, "mushroomSpot");
        }
        place(0, height + 3, 0, "mushroomSpot");
      },
    },

    cottage: {
      room: 6,
      build(place) {
        buildHouse(place, {
          halfWidth: 3,
          halfDepth: 4,
          wallHeight: 3,
          wall: "whiteWall",
          corner: "oakLog",
          roof: "redRoof",
        });
        fillColumn(place, 2, -2, 4, 8, "brick");
      },
    },

    windmill: {
      room: 6,
      build(place) {
        for (let up = 0; up <= 9; up += 1) {
          const radius = 2.9 - up * 0.13;
          fillCircle(place, 0, up, 0, radius, up % 4 === 3 ? "planks" : "whiteWall");
        }
        fillCircle(place, 0, 10, 0, 2.4, "redRoof");
        fillCircle(place, 0, 11, 0, 1.5, "redRoof");
        place(0, 12, 0, "redRoof");
        fillBox(place, [0, 0, 3], [0, 1, 3], "darkPlanks");

        // Four sails in a cross, on the front.
        place(0, 8, 3, "darkPlanks");
        for (let step = 1; step <= 5; step += 1) {
          place(step, 8 + step, 4, "darkPlanks");
          place(-step, 8 + step, 4, "darkPlanks");
          place(step, 8 - step, 4, "darkPlanks");
          place(-step, 8 - step, 4, "darkPlanks");
          if (step === 1) continue;
          place(step - 1, 8 + step, 4, "whiteWall");
          place(-step, 7 + step, 4, "whiteWall");
          place(step, 9 - step, 4, "whiteWall");
          place(1 - step, 8 - step, 4, "whiteWall");
        }
        place(0, 8, 4, "metal");
      },
    },

    hayBales: {
      room: 3,
      build(place, random) {
        fillBox(place, [-2, 0, -1], [1, 1, 0], "hay");
        fillBox(place, [-1, 2, -1], [0, 2, 0], "hay");
        if (random() < 0.6) fillBox(place, [0, 0, 2], [1, 1, 2], "hay");
      },
    },

    /* ----- Desert Plane ----- */

    cactus: {
      room: 3,
      build(place, random) {
        const height = randomWhole(4, 6, random);
        const lowArm = randomWhole(1, 2, random);
        fillColumn(place, 0, 0, 0, height, "cactus");
        place(1, lowArm, 0, "cactus");
        fillColumn(place, 2, 0, lowArm, lowArm + 2, "cactus");
        place(-1, lowArm + 1, 0, "cactus");
        fillColumn(place, -2, 0, lowArm + 1, lowArm + 2, "cactus");
        place(0, height + 1, 0, "cactusFlower");
        place(2, lowArm + 3, 0, "cactusFlower");
      },
    },

    palmTree: {
      room: 4,
      build(place, random) {
        const height = randomWhole(5, 7, random);
        const lean = pickFrom([-1, 1], random);
        for (let up = 0; up <= height; up += 1) {
          place(up > height / 2 ? lean : 0, up, 0, "palmLog");
        }
        const topAcross = lean;
        for (const [across, along] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          place(topAcross + across, height + 1, along, "palmLeaves");
          place(topAcross + across * 2, height + 1, along * 2, "palmLeaves");
          place(topAcross + across * 3, height, along * 3, "palmLeaves");
        }
        for (const [across, along] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          place(topAcross + across, height + 1, along, "palmLeaves");
          place(topAcross + across * 2, height, along * 2, "palmLeaves");
        }
        place(topAcross, height + 1, 0, "palmLeaves");
      },
    },

    pyramid: {
      room: 8,
      build(place) {
        for (let layer = 0; layer <= 6; layer += 1) {
          const edge = 6 - layer;
          fillBox(place, [-edge, layer, -edge], [edge, layer, edge], layer % 3 === 2 ? "redSand" : "sandstone");
        }
        place(0, 7, 0, "window");
        fillBox(place, [-1, 0, 6], [1, 2, 6], "sandstone");
        fillBox(place, [0, 0, 7], [0, 1, 7], "coal");
        for (const across of [-1, 1]) fillColumn(place, across, 7, 0, 2, "sandstone");
        place(0, 2, 7, "sandstone");
      },
    },

    sandstoneArch: {
      room: 6,
      build(place) {
        fillBox(place, [-5, 0, -1], [-3, 4, 1], "redSand");
        fillBox(place, [3, 0, -1], [5, 5, 1], "redSand");
        fillBox(place, [-4, 5, -1], [4, 6, 1], "sandstone");
        fillBox(place, [-2, 7, -1], [3, 7, 0], "redSand");
      },
    },

    ruinedPillars: {
      room: 5,
      build(place, random) {
        for (const across of [-3, 0, 3]) {
          for (const along of [-2, 2]) {
            const height = randomWhole(1, 5, random);
            fillBox(place, [across - 1, 0, along - 1], [across, 0, along], "sandstone");
            fillColumn(place, across, along, 1, height, "paleStone");
            if (height > 3) fillBox(place, [across - 1, height + 1, along - 1], [across, height + 1, along], "sandstone");
          }
        }
      },
    },

    desertTower: {
      room: 5,
      build(place) {
        for (let up = 0; up <= 8; up += 1) {
          for (let across = -2; across <= 2; across += 1) {
            for (let along = -2; along <= 2; along += 1) {
              if (Math.abs(across) !== 2 && Math.abs(along) !== 2) continue;
              const isDoor = along === 2 && across === 0 && up < 2;
              const isWindow = up === 5 && (across === 0 || along === 0);
              if (!isDoor) place(across, up, along, isWindow ? "window" : "sandstone");
            }
          }
        }
        fillBox(place, [-3, 9, -3], [3, 9, 3], "redSand");
        for (const across of [-3, -1, 1, 3]) {
          for (const along of [-3, 3]) {
            place(across, 10, along, "sandstone");
            place(along, 10, across, "sandstone");
          }
        }
        fillCircle(place, 0, 10, 0, 1.6, "blueRoof");
        place(0, 11, 0, "blueRoof");
        place(0, 12, 0, "hazardYellow");
      },
    },
  };

  GemPlane.structureRecipes = structureRecipes;
})();
