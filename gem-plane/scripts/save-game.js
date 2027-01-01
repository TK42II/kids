/*
 * save-game.js: remembers the saved characters in the browser. Each one has
 * their own initials, gems, money, timer and damaged islands.
 */
(function () {
  "use strict";

  const { config, helpers, browserStorage } = GemPlane;
  const { testStage } = browserStorage;

  const RECORD_NAME = "characters";

  /* Before characters had initials, the game kept one save under this name. */
  const OLD_RECORD_NAME = "save";

  /* Goes up when the islands are built differently, so a game saved on the old
     islands can be moved over to the new ones. Version 2 made the islands bigger
     and uneven. */
  const ISLANDS_VERSION = 2;

  /* Picks a new random map: what the islands look like, and which corner each
     biome is towards. */
  function createRandomMap() {
    return { worldSeed: helpers.randomWhole(1, 1000000), cornerOrder: helpers.shuffled(config.cornerBiomes) };
  }

  /* Makes the progress record for a brand new quest. */
  function createNewProgress() {
    return {
      // Who is playing. "saveId" stays empty until the character is saved.
      saveId: null,
      initials: null,
      character: null,

      ...createRandomMap(),
      islandsVersion: ISLANDS_VERSION,
      stage: "meet-boss",
      money: 0,
      gemCounts: { small: 0, medium: 0, rare: 0 },
      raresFound: {},
      destruction: {},
      currentBiome: "diamond",

      // Which biome each vehicle is in, and where the mech suit was left.
      parkedAt: { jet: "diamond", mech: "diamond" },
      mechSpot: null,

      // The quest timer. "finalSeconds" is filled in when everything is flat.
      questId: Date.now() + Math.random(),
      secondsPlayed: 0,
      finalSeconds: null,
      isTimed: true,

      // The map the boss makes at the end, ready for playing again.
      nextMap: null,
    };
  }

  /*
   * Brings over the one saved game from before characters had initials. The old
   * record is left where it is, as a spare copy. Its timer was never running,
   * so unless it had only just begun, it cannot have a fair time.
   */
  function carryOverOldSave() {
    const roster = { characters: [], isMuted: false };
    const oldProgress = browserStorage.read(OLD_RECORD_NAME);
    if (!oldProgress || !oldProgress.character) return roster;

    const { isMuted, ...progressFields } = oldProgress;
    const progress = Object.assign(createNewProgress(), progressFields, { saveId: 1, islandsVersion: 1 });
    progress.isTimed = progress.stage === "meet-boss";

    const hasMech = ["destroy", "finished"].includes(progress.stage);
    progress.parkedAt = { jet: hasMech ? "diamond" : progress.currentBiome, mech: progress.currentBiome };

    roster.characters.push(progress);
    roster.isMuted = Boolean(isMuted);
    return roster;
  }

  /* Reads everything that is saved: the characters and the sound setting. */
  function readRoster() {
    const roster = browserStorage.read(RECORD_NAME);
    if (roster) return roster;

    const newRoster = carryOverOldSave();
    browserStorage.write(RECORD_NAME, newRoster);
    return newRoster;
  }

  /*
   * Fills in anything a save from an older version does not have. A game saved on
   * the old islands moves to the new ones: the character, gems, money and time
   * stay, and so does how much of each biome is destroyed. Only the places of
   * single trees and of the parked mech suit are forgotten.
   */
  function bringUpToDate(saved) {
    const progress = Object.assign(createNewProgress(), saved);
    if (saved.islandsVersion === ISLANDS_VERSION) return progress;

    progress.islandsVersion = ISLANDS_VERSION;
    progress.mechSpot = null;
    for (const damage of Object.values(progress.destruction)) damage.structures = null;
    return progress;
  }

  /* Lists the saved characters. The one played last comes first. */
  function listCharacters() {
    return readRoster().characters.map(bringUpToDate);
  }

  /* Saves a character for the first time, with their initials. */
  function addCharacter(progress, initials) {
    progress.saveId = Date.now();
    progress.initials = initials;

    const roster = readRoster();
    roster.characters.unshift(progress);
    browserStorage.write(RECORD_NAME, roster);
  }

  /* Updates a saved character and moves them to the front of the list. Does
     nothing for a character the player chose not to save. */
  function store(progress) {
    const roster = readRoster();
    const isSaved = roster.characters.some((saved) => saved.saveId === progress.saveId);
    if (!isSaved) return;

    const others = roster.characters.filter((saved) => saved.saveId !== progress.saveId);
    roster.characters = [progress, ...others];
    browserStorage.write(RECORD_NAME, roster);
  }

  /* Deletes one saved character. Their leaderboard times stay. */
  function removeCharacter(saveId) {
    const roster = readRoster();
    roster.characters = roster.characters.filter((saved) => saved.saveId !== saveId);
    browserStorage.write(RECORD_NAME, roster);
  }

  /* Says whether the player switched the sound off last time. */
  function isMuted() {
    return readRoster().isMuted;
  }

  /* Remembers whether the sound is off. It is the same for every character. */
  function storeMuted(shouldMute) {
    browserStorage.write(RECORD_NAME, { ...readRoster(), isMuted: shouldMute });
  }

  /* Gives a list with the rare gems marked as found, for the testing shortcut. */
  function markRaresFound(progress, biomeKeys) {
    for (const biomeKey of biomeKeys) {
      progress.raresFound[biomeKey] = true;
      progress.gemCounts.rare += 1;
      progress.money += config.finds.rare.value;
    }
  }

  /*
   * The hidden testing shortcut: index.html?stage=NAME starts further on in the
   * story. The README lists the names. Gives null when there is no shortcut.
   */
  function createTestProgress() {
    if (!testStage || testStage === "new") return null;

    const progress = createNewProgress();
    progress.character = GemPlane.characterOptions.createDefaultCharacter("girl");
    const everyBiome = Object.keys(config.biomes);

    if (testStage === "dig") progress.stage = "find-gem";

    if (testStage === "return") {
      progress.stage = "return-diamond";
      markRaresFound(progress, ["diamond"]);
    }

    if (testStage === "plane") {
      progress.stage = "collect-gems";
      markRaresFound(progress, ["diamond"]);
    }

    if (testStage === "all-gems") {
      progress.stage = "return-home";
      markRaresFound(progress, everyBiome);
    }

    if (testStage === "factory") {
      progress.stage = "craft-mech";
      markRaresFound(progress, everyBiome);
    }

    if (testStage === "mech" || testStage === "finale") {
      progress.stage = "destroy";
      markRaresFound(progress, everyBiome);
    }

    if (testStage === "finale") {
      for (const biomeKey of config.cornerBiomes) {
        progress.destruction[biomeKey] = { percent: 100, structures: [] };
      }
    }
    return progress;
  }

  GemPlane.saveGame = {
    createRandomMap,
    createNewProgress,
    listCharacters,
    addCharacter,
    store,
    removeCharacter,
    isMuted,
    storeMuted,
    createTestProgress,
  };
})();
