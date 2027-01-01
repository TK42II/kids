/*
 * block-types.js: the kinds of block the worlds are built from, and the small
 * pixel textures drawn on them.
 */
(function () {
  "use strict";

  const { helpers } = GemPlane;

  /*
   * Each block has a colour for its sides, and can have a different "top"
   * colour. "cap" paints a strip along the top edge of the sides, like grass
   * hanging over dirt. "surface" picks the texture. "variety" is how much the
   * colour changes from one block to the next.
   */
  const blockTypes = {
    empty: { side: "#000000", surface: "speckle" },

    bedrock: { side: "#3a3d46", surface: "speckle", variety: 0.12 },
    dirt: { side: "#8a5f3f", surface: "speckle", variety: 0.1 },
    stone: { side: "#8b909b", surface: "speckle", variety: 0.08 },
    paleStone: { side: "#d6d9e4", surface: "speckle", variety: 0.06 },
    darkStone: { side: "#626875", surface: "bricks", variety: 0.08 },

    grass: { side: "#8a5f3f", top: "#6cbf45", cap: "#5cab3a", surface: "speckle", variety: 0.08 },
    meadow: { side: "#8a5f3f", top: "#93cf4d", cap: "#7fba40", surface: "speckle", variety: 0.08 },
    tealGrass: { side: "#7d6a63", top: "#58c4a4", cap: "#46ab8d", surface: "speckle", variety: 0.07 },
    snow: { side: "#dbe8f4", top: "#f7fbff", cap: "#f7fbff", surface: "speckle", variety: 0.025 },
    ice: { side: "#9ed3f2", top: "#b5e2fa", surface: "smooth", variety: 0.05 },
    deepIce: { side: "#6fb2e8", top: "#93cbf5", surface: "smooth", variety: 0.12 },
    ash: { side: "#4b3f45", top: "#5d4f55", surface: "speckle", variety: 0.12 },
    basalt: { side: "#3d353d", top: "#4a4049", surface: "speckle", variety: 0.14 },
    obsidian: { side: "#2d2240", top: "#3b2d55", surface: "smooth", variety: 0.2 },
    sand: { side: "#e3c27c", top: "#efd28d", surface: "speckle", variety: 0.04 },
    redSand: { side: "#d79a58", top: "#e3a862", surface: "speckle", variety: 0.05 },
    sandstone: { side: "#d8b069", top: "#e5c07a", surface: "bricks", variety: 0.06 },

    lava: { side: "#ff6a14", top: "#ff8a1f", surface: "glow", variety: 0.25 },
    water: { side: "#3fa2e0", top: "#4db2ee", surface: "water", variety: 0.03 },

    oakLog: { side: "#7a5232", surface: "bark", variety: 0.08 },
    paleLog: { side: "#d9d2c4", surface: "bark", variety: 0.08 },
    pineLog: { side: "#5b4030", surface: "bark", variety: 0.08 },
    charredLog: { side: "#2b2529", surface: "bark", variety: 0.15 },
    palmLog: { side: "#a97f4e", surface: "bark", variety: 0.1 },
    greenLeaves: { side: "#4f9f3a", surface: "leaves", variety: 0.16 },
    limeLeaves: { side: "#8cc543", surface: "leaves", variety: 0.14 },
    pineLeaves: { side: "#2f6b56", surface: "leaves", variety: 0.12 },
    snowyLeaves: { side: "#7fa9a5", top: "#f7fbff", cap: "#f7fbff", surface: "leaves", variety: 0.05 },
    palmLeaves: { side: "#5da843", surface: "leaves", variety: 0.14 },
    pinkLeaves: { side: "#f49cc4", surface: "leaves", variety: 0.1 },
    lilacLeaves: { side: "#b99af0", surface: "leaves", variety: 0.1 },
    emberLeaves: { side: "#ff7b2e", surface: "glow", variety: 0.3 },
    cactus: { side: "#4d9a48", surface: "bark", variety: 0.07 },
    cactusFlower: { side: "#ff6fa3", surface: "leaves", variety: 0.05 },

    planks: { side: "#c1935a", surface: "planks", variety: 0.05 },
    darkPlanks: { side: "#7b5436", surface: "planks", variety: 0.05 },
    whiteWall: { side: "#f3ead8", surface: "speckle", variety: 0.02 },
    redRoof: { side: "#d1493f", surface: "bricks", variety: 0.07 },
    blueRoof: { side: "#3f77c9", surface: "bricks", variety: 0.07 },
    brownRoof: { side: "#8d5533", surface: "bricks", variety: 0.07 },
    brick: { side: "#b5604a", surface: "bricks", variety: 0.07 },
    window: { side: "#ffe9a0", surface: "glow", variety: 0.02 },
    hay: { side: "#e0b64a", surface: "planks", variety: 0.06 },
    bone: { side: "#efe6cf", surface: "speckle", variety: 0.04 },
    coal: { side: "#23252c", surface: "speckle", variety: 0.1 },
    carrot: { side: "#ff8a2a", surface: "speckle", variety: 0.02 },
    redCloth: { side: "#d63c3c", surface: "speckle", variety: 0.04 },
    mushroomRed: { side: "#e2453c", surface: "smooth", variety: 0.05 },
    mushroomSpot: { side: "#fff6e6", surface: "smooth", variety: 0.02 },
    mushroomStem: { side: "#f0e2c6", surface: "bark", variety: 0.03 },

    cyanCrystal: { side: "#5fe3f5", surface: "glow", variety: 0.18 },
    violetCrystal: { side: "#b48cf7", surface: "glow", variety: 0.16 },
    whiteCrystal: { side: "#e4fbff", surface: "glow", variety: 0.06 },

    metal: { side: "#aab4c4", surface: "panels", variety: 0.04 },
    darkMetal: { side: "#525c6e", surface: "panels", variety: 0.05 },
    hazardYellow: { side: "#ffc629", surface: "smooth", variety: 0.02 },
    hazardBlack: { side: "#2a2c33", surface: "smooth", variety: 0.02 },
    padLight: { side: "#d5dae3", surface: "panels", variety: 0.03 },
    padDark: { side: "#7c8696", surface: "panels", variety: 0.03 },
    redLight: { side: "#ff4b3e", surface: "glow", variety: 0.02 },
  };

  /* The world stores blocks as numbers, because numbers take little memory. */
  const blockNames = Object.keys(blockTypes);
  const blockNumbers = {};
  blockNames.forEach((blockName, blockNumber) => {
    blockNumbers[blockName] = blockNumber;
  });

  const TEXTURE_PIXELS = 16;

  /*
   * Decides how bright one pixel of a block texture is (1 = full brightness).
   * The textures are only light and dark; the colour comes from the block type.
   */
  function brightnessOfPixel(surfaceName, across, down) {
    const grain = helpers.numberForPosition(across, 7, down);

    if (surfaceName === "speckle") return 0.88 + grain * 0.12;

    if (surfaceName === "leaves") return grain > 0.75 ? 0.82 : 0.9 + grain * 0.12;

    if (surfaceName === "bark") {
      const stripe = helpers.numberForPosition(across, 3, 0);
      return 0.76 + stripe * 0.18 + grain * 0.06;
    }

    if (surfaceName === "planks") {
      const isGap = down % 8 === 7 || (across === (down < 8 ? 4 : 12) && down % 8 !== 7);
      return isGap ? 0.68 : 0.92 + helpers.numberForPosition(0, down, 5) * 0.06 + grain * 0.03;
    }

    if (surfaceName === "bricks") {
      const brickRow = Math.floor(down / 4);
      const isGap = down % 4 === 3 || (across + (brickRow % 2) * 4) % 8 === 7;
      return isGap ? 0.76 : 0.94 + grain * 0.06;
    }

    if (surfaceName === "panels") {
      const isEdge = across === 0 || down === 0 || across === 15 || down === 15;
      const isRivet = (across === 2 || across === 13) && (down === 2 || down === 13);
      return isEdge ? 0.8 : isRivet ? 0.74 : 0.96 + grain * 0.04;
    }

    if (surfaceName === "glow") return 0.9 + grain * 0.1;

    // "smooth" and "water": plain, with a faint shine across one corner.
    return (across + down) % 11 < 2 ? 1 : 0.95;
  }

  /* Draws one of the block textures. */
  function drawSurfaceTexture(surfaceName) {
    const canvas = document.createElement("canvas");
    canvas.width = TEXTURE_PIXELS;
    canvas.height = TEXTURE_PIXELS;
    const pen = canvas.getContext("2d");

    for (let down = 0; down < TEXTURE_PIXELS; down += 1) {
      for (let across = 0; across < TEXTURE_PIXELS; across += 1) {
        const level = Math.round(Math.min(1, brightnessOfPixel(surfaceName, across, down)) * 255);
        pen.fillStyle = `rgb(${level}, ${level}, ${level})`;
        pen.fillRect(across, down, 1, 1);
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.anisotropy = 4;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.userData.isShared = true;
    return texture;
  }

  const surfaceNames = ["speckle", "smooth", "leaves", "bark", "planks", "bricks", "panels", "glow", "water"];
  let surfaceMaterials = null;

  /*
   * Gives the materials for drawing blocks, in the same order as surfaceNames.
   * They are made once and shared by every world.
   */
  function getSurfaceMaterials() {
    if (surfaceMaterials) return surfaceMaterials;

    surfaceMaterials = surfaceNames.map((surfaceName) => {
      const settings = { map: drawSurfaceTexture(surfaceName), vertexColors: true };
      const isWater = surfaceName === "water";
      if (isWater) Object.assign(settings, { transparent: true, opacity: 0.72, depthWrite: false });

      // Glowing blocks ignore light and shadow, so they shine in the dark.
      const material =
        surfaceName === "glow"
          ? new THREE.MeshBasicMaterial(settings)
          : new THREE.MeshLambertMaterial(settings);
      material.userData.isShared = true;
      return material;
    });
    return surfaceMaterials;
  }

  GemPlane.blocks = { blockTypes, blockNames, blockNumbers, surfaceNames, getSurfaceMaterials };
})();
