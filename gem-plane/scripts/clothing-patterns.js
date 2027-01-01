/*
 * clothing-patterns.js: plaid, stripes, stars and the other clothing patterns.
 *
 * Every pattern is a rule that looks at one pixel of a 32 by 32 square and says
 * how much of the pattern colour to use there: 0 is all clothing colour, 1 is
 * all pattern colour, and 0.5 is half of each.
 */
(function () {
  "use strict";

  const { helpers } = GemPlane;

  const TILE_PIXELS = 32;

  /* How wide the 32 by 32 square is when worn, in blocks. */
  const TILE_SIZE = 0.64;

  /* Small pictures repeated by some patterns. A # is a coloured pixel. */
  const STAR = ["...##...", "...##...", "########", ".######.", "..####..", ".######.", ".##..##.", "........"];
  const HEART = [".##..##.", "########", "########", "########", ".######.", "..####..", "...##...", "........"];
  const LIGHTNING = ["....###.", "...###..", "..###...", ".######.", "...###..", "..###...", "..##....", "..#....."];

  /* Repeats a small picture, moving every other row across by half a step. */
  function repeatPicture(picture, across, down) {
    const isOddRow = Math.floor(down / 16) % 2 === 1;
    const pictureAcross = ((across + (isOddRow ? 8 : 0)) % 16) - 4;
    const pictureDown = (down % 16) - 4;
    const row = picture[pictureDown];
    return row && row[pictureAcross] === "#" ? 1 : 0;
  }

  const patterns = {
    plain: { label: "Plain", rule: () => 0 },
    stripesAcross: { label: "Stripes", rule: (across, down) => (down % 8 < 4 ? 1 : 0) },
    stripesDown: { label: "Pinstripes", rule: (across) => (across % 8 < 2 ? 1 : 0) },
    diagonal: { label: "Candy cane", rule: (across, down) => ((across + down) % 16 < 7 ? 1 : 0) },
    plaid: {
      label: "Plaid",
      rule(across, down) {
        const isThinLine = across % 16 === 11 || down % 16 === 11;
        const bandCount = Number(across % 16 < 6) + Number(down % 16 < 6);
        return isThinLine ? 0.8 : bandCount * 0.45;
      },
    },
    checks: {
      label: "Checks",
      rule: (across, down) => (Math.floor(across / 8) + Math.floor(down / 8)) % 2,
    },
    dots: {
      label: "Polka dots",
      rule(across, down) {
        const shift = Math.floor(down / 16) % 2 === 1 ? 8 : 0;
        return Math.hypot(((across + shift) % 16) - 7.5, (down % 16) - 7.5) < 4.2 ? 1 : 0;
      },
    },
    zigzag: {
      label: "Zigzag",
      rule: (across, down) => ((down + Math.abs((across % 16) - 8)) % 16 < 6 ? 1 : 0),
    },
    stars: { label: "Stars", rule: (across, down) => repeatPicture(STAR, across, down) },
    hearts: { label: "Hearts", rule: (across, down) => repeatPicture(HEART, across, down) },
    lightning: { label: "Lightning", rule: (across, down) => repeatPicture(LIGHTNING, across, down) },
    camo: {
      label: "Camo",
      rule(across, down) {
        const patch = helpers.numberForPosition(Math.floor(across / 4), 11, Math.floor(down / 4));
        return patch > 0.66 ? 1 : patch > 0.4 ? 0.5 : 0;
      },
    },
    sprinkles: {
      label: "Sprinkles",
      rule(across, down) {
        const column = Math.floor(across / 4);
        const row = Math.floor(down / 4);
        const luck = helpers.numberForPosition(column, 23, row);
        if (luck < 0.45) return 0;
        return luck < 0.72 ? Number(down % 4 === 1 && across % 4 < 3) : Number(across % 4 === 1 && down % 4 < 3);
      },
    },
  };

  /* Paints one square of a pattern onto a new canvas. */
  function drawPattern(patternName, clothingColour, patternColour) {
    const canvas = document.createElement("canvas");
    canvas.width = TILE_PIXELS;
    canvas.height = TILE_PIXELS;
    const pen = canvas.getContext("2d");

    const baseColour = new THREE.Color(clothingColour);
    const inkColour = new THREE.Color(patternColour);
    const { rule } = patterns[patternName];

    for (let down = 0; down < TILE_PIXELS; down += 1) {
      for (let across = 0; across < TILE_PIXELS; across += 1) {
        const pixelColour = baseColour.clone().lerp(inkColour, rule(across, down));

        // A little grain makes it look like cloth.
        pixelColour.multiplyScalar(0.94 + helpers.numberForPosition(across, 2, down) * 0.06);
        pen.fillStyle = "#" + pixelColour.getHexString();
        pen.fillRect(across, down, 1, 1);
      }
    }
    return canvas;
  }

  /* Makes the material for a piece of clothing. */
  function createClothMaterial({ colour, pattern, patternColour }) {
    const texture = new THREE.CanvasTexture(drawPattern(pattern, colour, patternColour));
    texture.magFilter = THREE.NearestFilter;
    texture.anisotropy = 4;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshLambertMaterial({ map: texture });
  }

  GemPlane.clothingPatterns = { patterns, drawPattern, createClothMaterial, TILE_SIZE };
})();
