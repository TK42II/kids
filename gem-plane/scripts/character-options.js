/*
 * character-options.js: all the choices in the character creator, and the
 * starting outfits. How the choices look in 3D is in character-model.js.
 */
(function () {
  "use strict";

  const { config, helpers, clothingPatterns } = GemPlane;

  /* The ten tops. "sleeves" is none, short or long. "secondColourName" is what
     the second colour picker is called for that top. */
  const tops = {
    magicShirt: { label: "Magic shirt", sleeves: "long", secondColourName: "Magic lights and pattern" },
    tShirt: { label: "T-shirt", sleeves: "short" },
    longSleeve: { label: "Long-sleeve shirt", sleeves: "long" },
    hoodie: { label: "Hoodie", sleeves: "long" },
    tankTop: { label: "Tank top", sleeves: "none" },
    jacket: { label: "Zip jacket", sleeves: "long" },
    explorerVest: { label: "Explorer vest", sleeves: "short" },
    jersey: { label: "Sports jersey", sleeves: "short" },
    sweater: { label: "Cosy sweater", sleeves: "long" },
    heroTop: { label: "Hero cape", sleeves: "long" },
  };

  const bottoms = {
    trousers: { label: "Trousers" },
    shorts: { label: "Shorts" },
    cargo: { label: "Cargo trousers" },
    skirt: { label: "Skirt" },
  };

  const shoes = {
    trainers: { label: "Trainers" },
    boots: { label: "Boots" },
  };

  /*
   * Hair is a list of boxes: [width, height, depth, x, y, z]. The head's middle
   * is at y 0.31 and the face looks towards negative z.
   */
  const HAIR_TOP = [0.78, 0.14, 0.68, 0, 0.63, 0];
  const HAIR_BACK = [0.78, 0.44, 0.12, 0, 0.41, 0.3];
  const HAIR_LEFT = [0.08, 0.3, 0.46, -0.37, 0.48, 0.1];
  const HAIR_RIGHT = [0.08, 0.3, 0.46, 0.37, 0.48, 0.1];
  const HAIR_FRINGE = [0.78, 0.13, 0.08, 0, 0.58, -0.32];
  const SHORT_HAIR = [HAIR_TOP, HAIR_BACK, HAIR_LEFT, HAIR_RIGHT, HAIR_FRINGE];

  const hairStyles = {
    none: { label: "No hair", boxes: [] },
    short: { label: "Short", boxes: SHORT_HAIR },
    spiky: {
      label: "Spiky",
      boxes: [
        ...SHORT_HAIR,
        [0.18, 0.2, 0.18, -0.26, 0.74, -0.2], [0.18, 0.26, 0.18, 0, 0.77, -0.22], [0.18, 0.2, 0.18, 0.26, 0.74, -0.2],
        [0.18, 0.22, 0.18, -0.14, 0.76, 0.06], [0.18, 0.22, 0.18, 0.14, 0.76, 0.06], [0.18, 0.18, 0.18, 0, 0.72, 0.26],
      ],
    },
    sweep: {
      label: "Side sweep",
      boxes: [...SHORT_HAIR, [0.5, 0.16, 0.2, 0.12, 0.72, -0.24], [0.26, 0.14, 0.1, 0.27, 0.48, -0.33]],
    },
    bob: {
      label: "Bob",
      boxes: [HAIR_TOP, HAIR_FRINGE, [0.82, 0.62, 0.14, 0, 0.34, 0.31], [0.12, 0.56, 0.5, -0.39, 0.34, 0.08], [0.12, 0.56, 0.5, 0.39, 0.34, 0.08]],
    },
    long: {
      label: "Long",
      boxes: [HAIR_TOP, HAIR_FRINGE, [0.8, 1.04, 0.13, 0, 0.14, 0.33], [0.11, 0.72, 0.44, -0.39, 0.32, 0.12], [0.11, 0.72, 0.44, 0.39, 0.32, 0.12]],
    },
    ponytail: {
      label: "Ponytail",
      boxes: [...SHORT_HAIR, [0.24, 0.2, 0.2, 0, 0.56, 0.44], [0.2, 0.5, 0.16, 0, 0.28, 0.52], [0.14, 0.16, 0.12, 0, -0.04, 0.52]],
    },
    pigtails: {
      label: "Pigtails",
      boxes: [...SHORT_HAIR, [0.18, 0.18, 0.2, -0.48, 0.52, 0.1], [0.16, 0.42, 0.18, -0.52, 0.24, 0.1], [0.18, 0.18, 0.2, 0.48, 0.52, 0.1], [0.16, 0.42, 0.18, 0.52, 0.24, 0.1]],
    },
    curly: {
      label: "Big curls",
      boxes: [
        [0.96, 0.34, 0.84, 0, 0.74, 0.04], [0.74, 0.16, 0.62, 0, 0.94, 0.04], [0.96, 0.5, 0.3, 0, 0.42, 0.32],
        [0.18, 0.44, 0.56, -0.43, 0.46, 0.1], [0.18, 0.44, 0.56, 0.43, 0.46, 0.1], HAIR_FRINGE,
      ],
    },
    mohawk: {
      label: "Mohawk",
      boxes: [[0.18, 0.28, 0.2, 0, 0.74, -0.24], [0.18, 0.36, 0.24, 0, 0.78, 0], [0.18, 0.28, 0.2, 0, 0.7, 0.24], [0.18, 0.4, 0.1, 0, 0.42, 0.34]],
    },
    bun: {
      label: "Top bun",
      boxes: [...SHORT_HAIR, [0.32, 0.26, 0.32, 0, 0.82, 0.12]],
    },
  };

  /* Makes the outfit a new character starts in. Everybody begins in the magic
     shirt, because it is the best one. */
  function createDefaultCharacter(body) {
    const isGirl = body === "girl";
    return {
      body,
      skin: config.skinColours[isGirl ? 3 : 2],
      eyes: config.eyeColours[isGirl ? 2 : 0],
      hairStyle: isGirl ? "ponytail" : "spiky",
      hairColour: isGirl ? "#7a3b1c" : "#4a2c1a",
      top: {
        type: "magicShirt",
        colour: isGirl ? "#6a3fc2" : "#2b4fc4",
        pattern: "plain",
        patternColour: isGirl ? "#ffd84d" : "#5df2ff",
      },
      bottoms: { type: "trousers", colour: "#2c3a5e", pattern: "plain", patternColour: "#8fa6d9" },
      shoes: { type: "trainers", colour: "#e8483f", pattern: "plain", patternColour: "#ffffff" },
    };
  }

  /* Picks a random colour from the colour families. */
  function randomColour() {
    const family = helpers.pickFrom(config.colourFamilies);
    const lightness = helpers.pickFrom(config.shadeLightness.slice(1, 7));
    return colourFromFamily(family, lightness);
  }

  /* Mixes one shade of a colour family. Gives a code such as #ff8800. */
  function colourFromFamily(family, lightness) {
    const colour = new THREE.Color().setHSL(family.hue / 360, family.saturation / 100, lightness / 100);
    return "#" + colour.getHexString();
  }

  /* Picks random clothes of one kind. */
  function randomClothing(choices) {
    return {
      type: helpers.pickFrom(Object.keys(choices)),
      colour: randomColour(),
      pattern: helpers.pickFrom(Object.keys(clothingPatterns.patterns)),
      patternColour: randomColour(),
    };
  }

  /* Makes a surprise character for the "Surprise me" button. */
  function createRandomCharacter() {
    return {
      body: helpers.pickFrom(["boy", "girl"]),
      skin: helpers.pickFrom(config.skinColours),
      eyes: helpers.pickFrom(config.eyeColours),
      hairStyle: helpers.pickFrom(Object.keys(hairStyles)),
      hairColour: randomColour(),
      top: randomClothing(tops),
      bottoms: randomClothing(bottoms),
      shoes: randomClothing(shoes),
    };
  }

  GemPlane.characterOptions = {
    tops,
    bottoms,
    shoes,
    hairStyles,
    createDefaultCharacter,
    createRandomCharacter,
    colourFromFamily,
  };
})();
