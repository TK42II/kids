/*
 * helpers.js: small sums and random-number tools that many files share.
 */
(function () {
  "use strict";

  /* Keeps a number between a lowest and a highest value. */
  function clamp(value, lowest, highest) {
    return Math.max(lowest, Math.min(highest, value));
  }

  /* Finds a point part of the way between two numbers (0 = start, 1 = end). */
  function blend(start, end, amount) {
    return start + (end - start) * amount;
  }

  /* Moves a value smoothly towards a target. Works the same at any frame rate. */
  function easeTowards(current, target, quickness, seconds) {
    return blend(current, target, 1 - Math.exp(-quickness * seconds));
  }

  /* Starts and stops gently instead of at full speed. Takes and gives 0 to 1. */
  function smoothStep(amount) {
    const limited = clamp(amount, 0, 1);
    return limited * limited * (3 - 2 * limited);
  }

  /*
   * Makes a random-number function that always gives the same numbers for the
   * same seed. We use it to rebuild a biome exactly as the player left it.
   */
  function createSeededRandom(seed) {
    let state = seed >>> 0;

    return function nextRandom() {
      state = (state + 0x6d2b79f5) >>> 0;
      let mixed = state;
      mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
      mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Gives a number from 0 to 1 that never changes for the same grid position. */
  function numberForPosition(x, y, z) {
    let mixed = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177);
    mixed = Math.imul(mixed ^ (mixed >>> 13), 1103515245);
    return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296;
  }

  /*
   * Gives gently rolling values from 0 to 1 across a flat area. The ground's
   * hills are made from this: nearby places get nearly the same value.
   */
  function rollingNoise(x, z, seed) {
    const left = Math.floor(x);
    const back = Math.floor(z);
    const acrossAmount = smoothStep(x - left);
    const forwardAmount = smoothStep(z - back);

    const backEdge = blend(
      numberForPosition(left, seed, back),
      numberForPosition(left + 1, seed, back),
      acrossAmount
    );
    const frontEdge = blend(
      numberForPosition(left, seed, back + 1),
      numberForPosition(left + 1, seed, back + 1),
      acrossAmount
    );
    return blend(backEdge, frontEdge, forwardAmount);
  }

  /* Picks a random number between two values. */
  function randomBetween(lowest, highest, random = Math.random) {
    return lowest + random() * (highest - lowest);
  }

  /* Picks a random whole number between two values, including both ends. */
  function randomWhole(lowest, highest, random = Math.random) {
    return Math.floor(randomBetween(lowest, highest + 1, random));
  }

  /* Picks one item from a list. */
  function pickFrom(list, random = Math.random) {
    return list[Math.floor(random() * list.length)];
  }

  /* Returns a copy of a list in a random order. */
  function shuffled(list) {
    const copy = list.slice();

    for (let position = copy.length - 1; position > 0; position -= 1) {
      const other = randomWhole(0, position);
      [copy[position], copy[other]] = [copy[other], copy[position]];
    }
    return copy;
  }

  /* Writes an amount of money the usual way, such as $100,000. */
  function formatMoney(amount) {
    return "$" + Math.round(amount).toLocaleString("en-US");
  }

  /* Writes a length of time, such as 12:07 or 1:02:45. Tenths are for the
     leaderboard, where two players can be very close. */
  function formatTime(totalSeconds, showTenths = false) {
    const wholeSeconds = Math.floor(totalSeconds);
    const hours = Math.floor(wholeSeconds / 3600);
    const minutes = Math.floor(wholeSeconds / 60) % 60;
    const twoDigits = (amount) => String(amount).padStart(2, "0");

    let text = `${hours > 0 ? twoDigits(minutes) : minutes}:${twoDigits(wholeSeconds % 60)}`;
    if (hours > 0) text = `${hours}:${text}`;
    if (showTenths) text += "." + Math.floor((totalSeconds * 10) % 10);
    return text;
  }

  /* Writes a place in a race, such as 1st, 2nd, 3rd or 11th. */
  function formatPlace(place) {
    const isTeen = place % 100 >= 11 && place % 100 <= 13;
    const ending = isTeen ? "th" : { 1: "st", 2: "nd", 3: "rd" }[place % 10] || "th";
    return place + ending;
  }

  /*
   * Frees the graphics memory used by a 3D object and everything inside it.
   * Browsers do not do this by themselves when a scene is thrown away.
   */
  function disposeObject(rootObject) {
    rootObject.traverse((part) => {
      if (part.geometry) part.geometry.dispose();
      if (part.isInstancedMesh) part.dispose();
      if (!part.material) return;

      const materials = Array.isArray(part.material) ? part.material : [part.material];
      for (const material of materials) {
        if (material.map && !material.map.userData.isShared) material.map.dispose();
        if (!material.userData.isShared) material.dispose();
      }
    });
  }

  GemPlane.helpers = {
    clamp,
    blend,
    easeTowards,
    smoothStep,
    createSeededRandom,
    numberForPosition,
    rollingNoise,
    randomBetween,
    randomWhole,
    pickFrom,
    shuffled,
    formatMoney,
    formatTime,
    formatPlace,
    disposeObject,
  };
})();
