/*
 * gem-models.js: builds the rocks and gems that bombs turn up, and draws the
 * little gem pictures used on screen.
 *
 * Each kind has its own shape as well as its own colour, so they are easy to
 * tell apart: a rock is a grey lump, a small gem is one little crystal, a medium
 * gem is a bunch of crystals on a gold base, and the rare gem is huge, spins,
 * and shines a beam of light into the sky.
 */
(function () {
  "use strict";

  const { config, boxMaker } = GemPlane;
  const { addBox, paint, glowPaint } = boxMaker;

  /* Makes a shiny gem material that still shows its edges. */
  function gemPaint(colour, glow) {
    return new THREE.MeshPhongMaterial({
      color: colour,
      emissive: new THREE.Color(colour).multiplyScalar(glow),
      specular: "#ffffff",
      shininess: 60,
      flatShading: true,
    });
  }

  /* Builds a plain grey lump, which is worth nothing. */
  function createRock() {
    const group = new THREE.Group();
    const greys = [paint("#8e929c"), paint("#737884"), paint("#a5a8b0")];
    addBox(group, [0.5, 0.36, 0.44], [0, 0.18, 0], greys[0]);
    addBox(group, [0.3, 0.26, 0.3], [0.24, 0.13, 0.14], greys[1]);
    addBox(group, [0.26, 0.2, 0.28], [-0.1, 0.4, 0.04], greys[2]);
    return group;
  }

  /* Builds a single little crystal. */
  function createSmallGem(colours) {
    const group = new THREE.Group();
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.26), gemPaint(colours.small, 0.35));
    crystal.scale.set(0.8, 1.2, 0.8);
    crystal.position.y = 0.45;
    crystal.castShadow = true;
    group.add(crystal);
    return group;
  }

  /* Builds a bunch of crystals standing on a gold base. */
  function createMediumGem(colours) {
    const group = new THREE.Group();
    const crystalPaint = gemPaint(colours.medium, 0.4);
    const gold = paint("#ffc629");
    addBox(group, [0.62, 0.14, 0.62], [0, 0.12, 0], gold);
    addBox(group, [0.42, 0.12, 0.42], [0, 0.24, 0], gold);

    const crystals = [[0, 0.72, 0, 0.42], [0.22, 0.5, 0.08, 0.26], [-0.2, 0.52, -0.08, 0.28], [0.02, 0.46, 0.22, 0.22]];
    for (const [x, y, z, radius] of crystals) {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(radius), crystalPaint);
      crystal.scale.set(0.62, 1.15, 0.62);
      crystal.position.set(x, y, z);
      crystal.castShadow = true;
      group.add(crystal);
    }
    return group;
  }

  /* Builds the classic cut-gem shape from layers of boxes. */
  function createRareGem(colours) {
    const group = new THREE.Group();
    const main = gemPaint(colours.rare, 0.5);
    const pale = gemPaint(new THREE.Color(colours.rare).lerp(new THREE.Color("#ffffff"), 0.55), 0.45);

    // Each layer is [width, height above the ground].
    const layers = [[0.28, 0.4], [0.64, 0.6], [1.0, 0.8], [1.34, 1.0], [1.34, 1.2], [0.96, 1.4]];
    layers.forEach(([width, height], layerNumber) => {
      addBox(group, [width, 0.2, width], [0, height, 0], layerNumber >= 4 ? pale : main);
    });
    for (const [x, z] of [[0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45]]) {
      addBox(group, [0.24, 0.24, 0.24], [x, 1.32, z], glowPaint("#ffffff"));
    }
    return group;
  }

  /* Makes the tall beam of light that marks a rare gem or a target. */
  function createLightBeam(colour, height, width) {
    const material = new THREE.MeshBasicMaterial({
      color: colour,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(width, height, width), material);
    beam.position.y = height / 2;
    return beam;
  }

  /* Builds whichever thing was found. */
  function createFind(kind, biomeKey) {
    const colours = config.biomes[biomeKey].gemColours;
    if (kind === "rock") return createRock();
    if (kind === "small") return createSmallGem(colours);
    if (kind === "medium") return createMediumGem(colours);
    return createRareGem(colours);
  }

  /* The rare gem as pixels, for the slots at the top of the screen.
     1 is the gem's colour, 2 is a shine and 3 is a shadow. */
  const GEM_PICTURE = [
    "..11111111..",
    ".1221111113.",
    "122111111133",
    "121111111113",
    ".1111111113.",
    "..11111113..",
    "...111113...",
    "....1113....",
    ".....13.....",
  ];

  /* Draws a gem picture. Gems not found yet are drawn as a dark outline. */
  function drawGemPicture(canvas, colour, isFound) {
    canvas.width = 12;
    canvas.height = 9;
    const pen = canvas.getContext("2d");
    pen.clearRect(0, 0, 12, 9);

    const main = new THREE.Color(isFound ? colour : "#49536b");
    const shades = {
      1: main,
      2: main.clone().lerp(new THREE.Color("#ffffff"), isFound ? 0.7 : 0.12),
      3: main.clone().multiplyScalar(0.65),
    };

    GEM_PICTURE.forEach((row, down) => {
      for (let across = 0; across < row.length; across += 1) {
        const shade = shades[row[across]];
        if (!shade) continue;
        pen.fillStyle = "#" + shade.getHexString();
        pen.fillRect(across, down, 1, 1);
      }
    });
  }

  GemPlane.gemModels = { createFind, createLightBeam, drawGemPicture };
})();
