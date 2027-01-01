/*
 * leaderboard.js: remembers how long each finished quest took, and shows the
 * times with the fastest at the top. Starting over never clears it.
 */
(function () {
  "use strict";

  const { helpers, browserStorage } = GemPlane;

  const RECORD_NAME = "leaderboard";
  const ROWS_SHOWN = 8;

  /* Lists every finished quest, fastest first. */
  function listTimes() {
    const times = browserStorage.read(RECORD_NAME) || [];
    return times.sort((first, second) => first.seconds - second.seconds);
  }

  /* Adds a finished quest. Every quest has its own id, and one that is already
     on the list is not added again. */
  function addTime(questId, initials, seconds) {
    const times = listTimes();
    if (times.some((time) => time.questId === questId)) return;
    browserStorage.write(RECORD_NAME, [...times, { questId, initials, seconds }]);
  }

  /* Finds where a quest came, such as place 3 of 12. Gives null if it is not on
     the leaderboard. */
  function findPlace(questId) {
    const times = listTimes();
    const position = times.findIndex((time) => time.questId === questId);
    return position < 0 ? null : { place: position + 1, outOf: times.length };
  }

  /* Makes one row: the place, the initials and the time. */
  function createRow({ questId, initials, seconds }, place, chosenQuestId) {
    const row = document.createElement("tr");
    row.classList.toggle("is-chosen", questId === chosenQuestId);

    for (const text of [place, initials, helpers.formatTime(seconds, true)]) {
      const cell = document.createElement("td");
      cell.textContent = text;
      row.append(cell);
    }
    return row;
  }

  /* Makes a row with one message that goes right across the table. */
  function createMessageRow(message) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 3;
    cell.textContent = message;
    row.append(cell);
    return row;
  }

  /*
   * Fills a table on the page with the fastest times. "chosenQuestId" is the
   * row to pick out in yellow. If it is too slow for the top rows, it is added
   * at the bottom with its real place, so every player can see how they did.
   */
  function showIn(tableBody, chosenQuestId = null) {
    const times = listTimes();
    const rows = times.slice(0, ROWS_SHOWN).map((time, position) => createRow(time, position + 1, chosenQuestId));
    if (rows.length === 0) rows.push(createMessageRow("No times yet. Be the first!"));

    const chosenPosition = times.findIndex((time) => time.questId === chosenQuestId);
    if (chosenPosition > ROWS_SHOWN) rows.push(createMessageRow("\u22ee"));
    if (chosenPosition >= ROWS_SHOWN) rows.push(createRow(times[chosenPosition], chosenPosition + 1, chosenQuestId));
    tableBody.replaceChildren(...rows);
  }

  GemPlane.leaderboard = { addTime, findPlace, showIn };
})();
