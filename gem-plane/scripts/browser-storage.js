/*
 * browser-storage.js: keeps records in the browser, so they are still there
 * after the page is closed. Saved characters and the leaderboard use this.
 */
(function () {
  "use strict";

  /* The testing shortcut (?stage=NAME in the address) gets its own records, so
     testing never spoils a real game or the real leaderboard. */
  const testStage = new URLSearchParams(window.location.search).get("stage");
  const namePrefix = testStage ? "the-gem-plane-testing-" : "the-gem-plane-";

  /* Reads a record. Gives null when there is none, or it cannot be read. */
  function read(recordName) {
    try {
      return JSON.parse(window.localStorage.getItem(namePrefix + recordName));
    } catch (problem) {
      return null;
    }
  }

  /* Writes a record. The game still works if the browser blocks saving. */
  function write(recordName, record) {
    try {
      window.localStorage.setItem(namePrefix + recordName, JSON.stringify(record));
    } catch (problem) {
      console.warn("The Gem Plane could not save:", problem.message);
    }
  }

  GemPlane.browserStorage = { read, write, testStage };
})();
