/*
 * initials-picker.js: the arcade-style box for choosing three initials. It works
 * with the arrow keys, by typing, or by clicking the arrows.
 */
(function () {
  "use strict";

  const { sound } = GemPlane;

  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const LETTER_NAMES = ["First letter", "Second letter", "Third letter"];

  class InitialsPicker {
    constructor() {
      this.dialog = document.getElementById("initials-dialog");
      this.confirmButton = document.getElementById("initials-confirm");
      this.skipButton = document.getElementById("initials-skip");
      this.letters = ["A", "A", "A"];
      this.chosenPosition = 0;

      this.createColumns();
      this.confirmButton.addEventListener("click", () => this.finish(this.onConfirm));
      this.skipButton.addEventListener("click", () => this.finish(this.onSkip));

      // This listens before the rest of the game does, so that typing an M
      // chooses the letter and does not switch the sound off.
      window.addEventListener("keydown", (event) => this.handleKey(event), true);
    }

    /* Makes the three columns: an up arrow, the letter and a down arrow. */
    createColumns() {
      this.letterBoxes = LETTER_NAMES.map((letterName, position) => {
        const column = document.createElement("div");
        const letterBox = document.createElement("button");
        letterBox.type = "button";
        letterBox.className = "initial";
        letterBox.addEventListener("click", () => this.choosePosition(position));

        column.append(
          this.createArrow("\u25b2", `${letterName}: previous`, position, -1),
          letterBox,
          this.createArrow("\u25bc", `${letterName}: next`, position, 1)
        );
        document.getElementById("initials-columns").append(column);
        return letterBox;
      });
    }

    /* Makes an arrow button that changes one letter. */
    createArrow(symbol, label, position, change) {
      const arrow = document.createElement("button");
      arrow.type = "button";
      arrow.textContent = symbol;
      arrow.setAttribute("aria-label", label);
      arrow.addEventListener("click", () => {
        this.choosePosition(position);
        this.changeLetter(change);
      });
      return arrow;
    }

    /*
     * Opens the box. "onConfirm" is given the three initials. "onSkip" runs when
     * the player presses the second button. Escape just closes the box.
     */
    ask({ heading, text, confirmText, skipText, onConfirm, onSkip = () => {} }) {
      document.getElementById("initials-heading").textContent = heading;
      document.getElementById("initials-text").textContent = text;
      this.confirmButton.textContent = confirmText;
      this.skipButton.textContent = skipText;
      this.onConfirm = onConfirm;
      this.onSkip = onSkip;

      this.letters = ["A", "A", "A"];
      this.dialog.showModal();
      this.choosePosition(0);
    }

    /* Closes the box, then does what the pressed button is for. */
    finish(job) {
      sound.play("click");
      this.dialog.close();
      job(this.letters.join(""));
    }

    /* Moves to one of the three letters. It is the yellow one. */
    choosePosition(position) {
      this.chosenPosition = Math.max(0, Math.min(LETTER_NAMES.length - 1, position));
      this.showLetters();
      this.letterBoxes[this.chosenPosition].focus();
    }

    /* Steps through the alphabet. After Z it goes round to A again. */
    changeLetter(change) {
      const letterNumber = LETTERS.indexOf(this.letters[this.chosenPosition]);
      this.letters[this.chosenPosition] = LETTERS[(letterNumber + change + LETTERS.length) % LETTERS.length];
      this.showLetters();
      sound.play("click");
    }

    /* Puts in a typed letter and moves along to the next one. */
    typeLetter(letter) {
      this.letters[this.chosenPosition] = letter;
      this.choosePosition(this.chosenPosition + 1);
      sound.play("click");
    }

    /* Brings the letters on screen up to date. */
    showLetters() {
      this.letterBoxes.forEach((letterBox, position) => {
        letterBox.textContent = this.letters[position];
        letterBox.setAttribute("aria-label", `${LETTER_NAMES[position]}: ${this.letters[position]}`);
        letterBox.setAttribute("aria-pressed", String(position === this.chosenPosition));
      });
    }

    /* Uses the keyboard while the box is open. */
    handleKey(event) {
      if (!this.dialog.open) return;
      event.stopPropagation();

      const typedLetter = event.key.toUpperCase();
      const isTyping = typedLetter.length === 1 && LETTERS.includes(typedLetter);
      const isShortcut = event.metaKey || event.ctrlKey || event.altKey;
      const isOnLetter = this.letterBoxes.includes(document.activeElement);

      const jobs = {
        ArrowUp: () => this.changeLetter(-1),
        ArrowDown: () => this.changeLetter(1),
        ArrowLeft: () => this.choosePosition(this.chosenPosition - 1),
        ArrowRight: () => this.choosePosition(this.chosenPosition + 1),
      };

      let job = jobs[event.key];
      if (isTyping && !isShortcut) job = () => this.typeLetter(typedLetter);
      if (event.key === "Enter" && isOnLetter) job = () => this.finish(this.onConfirm);
      if (!job) return;

      event.preventDefault();
      job();
    }
  }

  GemPlane.InitialsPicker = InitialsPicker;
})();
