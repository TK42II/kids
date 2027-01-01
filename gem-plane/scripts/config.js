/*
 * config.js: every number and colour you might want to change lives here.
 *
 * All the other files read their values from GemPlane.config, so changing a
 * value here changes it everywhere in the game.
 *
 * GemPlane is the one shared box that every script puts its work into.
 * Sizes are measured in blocks (one block is about half as tall as the player).
 * Times are in seconds.
 */
window.GemPlane = {};

GemPlane.config = {
  /* What a bomb can turn up. "odds" are compared with each other: rocks at 68
     and small gems at 23 means rocks are about three times as common. The rare
     gem has no odds, because there is exactly one, buried in a secret spot. */
  finds: {
    rock: { odds: 68, value: 0 },
    small: { odds: 23, value: 100 },
    medium: { odds: 9, value: 1000 },
    rare: { value: 100000 },
  },

  /* How many things one bomb turns up, from fewest to most. */
  findsPerBomb: { fewest: 2, most: 4 },

  bomb: {
    craterRadius: 2.5,
    secondsBeforeBang: 0.55,
    secondsBetweenThrows: 0.38,
    longestThrow: 30,
    gravity: 24,
  },

  /* Where the rare gem hides, and how close a bomb must land to turn it up. */
  rareGem: {
    closestToStart: 28,
    distanceFromCoast: 6,
    bombMustLandWithin: 3.6,
  },

  /* The "warmer / colder" hint. Each row covers bombs that land within that
     many blocks of the rare gem. "fill" is how full the meter looks. */
  warmthLevels: [
    { within: 7, label: "BURNING HOT!", colour: "#ff4d2e", fill: 100 },
    { within: 15, label: "Hot", colour: "#ff8a1f", fill: 78 },
    { within: 27, label: "Warm", colour: "#ffc629", fill: 56 },
    { within: 44, label: "Cold", colour: "#6cc6f0", fill: 34 },
    { within: 999, label: "Freezing", colour: "#a9b8ff", fill: 14 },
  ],

  player: {
    walkSpeed: 7.5,
    runSpeed: 11,
    jumpSpeed: 10.6,
    gravity: 24,
    halfWidth: 0.36,
    height: 1.9,
    canStepUp: 1,

    // The tallest wall a jump and a step can clear together. If you lower the
    // jump, lower this too, so gems only land where the player can reach.
    highestClimb: 3,
    gemPullDistance: 2.8,
  },

  mech: {
    walkSpeed: 10,
    runSpeed: 15,
    jetSpeed: 9,
    highestFlight: 24,
    gravity: 26,
    halfWidth: 1.25,
    height: 4.4,
    canStepUp: 2,
    shotsPerSecond: 15,
    shotRadius: 1.9,
    shotRange: 75,
    shotSpeed: 130,

    // Flying between the islands: how long and how fast the suit shoots up
    // before the map appears (the jet takes as long), and how high above the
    // landing pad it arrives.
    blastOffSeconds: 0.9,
    blastOffSpeed: 24,
    arrivalHeight: 12,

    // Flying past the shore above this height also leaves for the map.
    seaCrossingHeight: 15,

    // A gap in the coast up to this wide is a bay, and flying at it does not
    // leave for the map.
    widestBay: 16,

    // The big shoulder rocket. A whole island is about 100 blocks across.
    rocket: {
      rechargeSeconds: 8,
      blastRadius: 12,
      range: 90,
      speed: 60,
      mostFlyingBlocks: 320,
    },
  },

  /* Destruction. A tree or building falls down completely once this share of
     its blocks is gone, and the last scraps of a biome go at "finishAtPercent",
     so nobody has to hunt for the last shrub. */
  destruction: {
    structureCollapsesAfterLosing: 0.4,
    finishAtPercent: 94,
    showBeaconsFromPercent: 55,
  },

  camera: {
    mouseSpeed: 0.0024,
    fieldOfView: 62,
    behindPlayer: 5.6,
    behindMech: 10.5,
    behindJet: 13,
    lowestPitch: -1.25,
    highestPitch: 0.9,
  },

  world: {
    height: 32,
    groundLevel: 8,

    // Keep the sea below the deepest hole (groundLevel + 1 - diggableDepth),
    // or water will show at the bottom of craters.
    seaLevel: 5.8,
    diggableDepth: 3,
    chunkSize: 12,
  },

  /* The keys for each action, using the browser's names for keys. */
  controls: {
    forward: ["KeyW", "ArrowUp"],
    backward: ["KeyS", "ArrowDown"],
    left: ["KeyA", "ArrowLeft"],
    right: ["KeyD", "ArrowRight"],
    jump: ["Space"],
    run: ["ShiftLeft", "ShiftRight"],
    use: ["KeyE", "Enter"],
    rocket: ["KeyR"],
    fly: ["KeyF"],
    mute: ["KeyM"],
    pause: ["KeyP"],
  },

  /* How often the game saves by itself, so the timer survives a reload. */
  secondsBetweenSaves: 5,

  sound: { musicVolume: 0.3, effectsVolume: 0.7 },

  /*
   * The five biomes. "landArea" is the size of the island: how many blocks of
   * ground it has. Its outline is different in every new game.
   *
   * "structures" lists what is scattered around, and how many there are for
   * every 4,000 blocks of ground. "ponds" counts the same way. A bigger island
   * gets more of everything, so it never looks empty. The names match the
   * functions in structures.js.
   */
  biomes: {
    diamond: {
      name: "Diamond Plane",
      landArea: 8100,
      gemName: "diamond",
      gemPlural: "diamonds",
      gemColours: { small: "#c9f3f7", medium: "#6fdcf0", rare: "#35e6ff" },
      ground: { surface: "tealGrass", under: "dirt", deep: "stone", patch: "paleStone" },
      hilliness: 3,
      ponds: 0,
      pondBlock: "water",
      sky: { top: "#4f9df2", horizon: "#cdeeff" },
      sea: { colour: "#2f8fd0", glows: false },
      sunlight: "#fff3da",
      sunlightStrength: 0.59,
      skylight: "#bcd8ff",
      weather: "sparkles",
      plantColours: ["#5fd3c0", "#8be0b0", "#f3f7ff", "#b79cf2"],
      music: { semitonesUp: 0, beatsPerMinute: 116 },
      structures: {
        crystalCluster: 10,
        boulder: 8,
        blossomTree: 9,
        mineTower: 3,
        mineEntrance: 2,
        stonePillar: 5,
      },
    },
    snow: {
      name: "Snow Plane",
      landArea: 7300,
      gemName: "sapphire",
      gemPlural: "sapphires",
      gemColours: { small: "#a9bfff", medium: "#4f7bf5", rare: "#1f4bff" },
      ground: { surface: "snow", under: "dirt", deep: "stone", patch: "ice" },
      hilliness: 4,
      ponds: 4,
      pondBlock: "ice",
      sky: { top: "#7fa8d9", horizon: "#e9f3fb" },
      sea: { colour: "#6fa9cf", glows: false },
      sunlight: "#fff6ec",
      sunlightStrength: 0.50,
      skylight: "#c4d6f5",
      weather: "snow",
      plantColours: ["#dfeefa", "#9fc4d8", "#c4463f"],
      music: { semitonesUp: 5, beatsPerMinute: 108 },
      structures: {
        snowyPine: 17,
        iceSpire: 8,
        igloo: 3,
        snowman: 5,
        logCabin: 2,
        boulder: 3,
      },
    },
    lava: {
      name: "Lava Plane",
      landArea: 6900,
      gemName: "ruby",
      gemPlural: "rubies",
      gemColours: { small: "#ff9fae", medium: "#f0395a", rare: "#ff0f3c" },
      ground: { surface: "ash", under: "basalt", deep: "basalt", patch: "obsidian" },
      hilliness: 4,
      ponds: 7,
      pondBlock: "lava",
      sky: { top: "#2a1422", horizon: "#c2502a" },
      sea: { colour: "#ff6a1c", glows: true },
      sunlight: "#ffc9a0",
      sunlightStrength: 0.54,
      skylight: "#c58a8a",
      weather: "embers",
      plantColours: ["#ff7a2e", "#5a4a50", "#ffb347"],
      music: { semitonesUp: -3, beatsPerMinute: 124 },
      structures: {
        volcano: 3,
        basaltColumns: 9,
        burntTree: 11,
        obsidianArch: 3,
        giantRibs: 2,
        lavaFountain: 4,
      },
    },
    grass: {
      name: "Grass Plane",
      landArea: 9700,
      gemName: "emerald",
      gemPlural: "emeralds",
      gemColours: { small: "#a8f0bd", medium: "#2fc765", rare: "#00e060" },
      ground: { surface: "grass", under: "dirt", deep: "stone", patch: "meadow" },
      hilliness: 5,
      ponds: 5,
      pondBlock: "water",
      sky: { top: "#3f97ee", horizon: "#d8f2ff" },
      sea: { colour: "#2b86c5", glows: false },
      sunlight: "#fff1cf",
      sunlightStrength: 0.61,
      skylight: "#c4e0ff",
      weather: "pollen",
      plantColours: ["#ff6f91", "#ffd23f", "#ffffff", "#67b83c", "#67b83c"],
      music: { semitonesUp: 2, beatsPerMinute: 118 },
      structures: {
        roundTree: 18,
        tallTree: 8,
        giantMushroom: 5,
        cottage: 2,
        windmill: 1,
        hayBales: 4,
      },
    },
    desert: {
      name: "Desert Plane",
      landArea: 8900,
      gemName: "yellow gem",
      gemPlural: "yellow gems",
      gemColours: { small: "#fff0a3", medium: "#ffcf26", rare: "#ffb300" },
      ground: { surface: "sand", under: "sand", deep: "sandstone", patch: "redSand" },
      hilliness: 4,
      ponds: 1,
      pondBlock: "water",
      sky: { top: "#4fa3dd", horizon: "#ffe6b5" },
      sea: { colour: "#e2c078", glows: false },
      sunlight: "#ffeabf",
      sunlightStrength: 0.63,
      skylight: "#ffe2bd",
      weather: "dust",
      plantColours: ["#b9a24c", "#d9c06a", "#8a9a4a"],
      music: { semitonesUp: -2, beatsPerMinute: 112 },
      structures: {
        cactus: 15,
        palmTree: 7,
        pyramid: 3,
        sandstoneArch: 3,
        ruinedPillars: 5,
        desertTower: 2,
      },
    },
  },

  /* How much ground the numbers in "structures" and "ponds" are for. */
  landPerStructureList: 4000,

  /* The biomes that sit towards the corners of the map. */
  cornerBiomes: ["snow", "lava", "grass", "desert"],

  /* The colour families in the clothing and hair pickers. Each one is opened
     out into a range of shades. "hue" is 0 to 360 round the colour wheel. */
  colourFamilies: [
    { name: "Red", hue: 356, saturation: 78 },
    { name: "Orange", hue: 24, saturation: 90 },
    { name: "Yellow", hue: 47, saturation: 94 },
    { name: "Lime", hue: 82, saturation: 62 },
    { name: "Green", hue: 138, saturation: 55 },
    { name: "Teal", hue: 176, saturation: 62 },
    { name: "Sky blue", hue: 200, saturation: 82 },
    { name: "Blue", hue: 224, saturation: 76 },
    { name: "Purple", hue: 268, saturation: 62 },
    { name: "Pink", hue: 326, saturation: 78 },
    { name: "Brown", hue: 24, saturation: 42 },
    { name: "Grey", hue: 220, saturation: 6 },
  ],

  /* How light each shade in a range is, from palest to darkest (percent). */
  shadeLightness: [92, 80, 69, 58, 48, 38, 28, 18, 9],

  skinColours: [
    "#ffe0cb", "#f7cba8", "#e8b088", "#d19468", "#b57748",
    "#965b33", "#744225", "#4f2c1a", "#8fd0ff", "#9be08a",
  ],

  eyeColours: ["#3a2417", "#6b4a2b", "#2f7a4f", "#2a6fd6", "#5b4bb0", "#4a5560"],
};
