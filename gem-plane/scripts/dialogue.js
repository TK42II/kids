/*
 * dialogue.js: the boss's speech box at the bottom of the screen.
 */
(function () {
  "use strict";

  const { sound } = GemPlane;

  const LETTERS_PER_SECOND = 48;

  /* The boss's face as pixels, matching the 3D model. */
  const PORTRAIT_COLOURS = {
    y: "#ffc629", o: "#e0a51c", b: "#6fe9ff", s: "#e0a27c", d: "#c4845e",
    w: "#ffffff", k: "#1c1a20", g: "#a4a7b1", m: "#7c2f2f", n: "#33457a", t: "#ffb300",
  };
  const PORTRAIT = [
    "................",
    "....yyyyyyyy....",
    "...yyyybbyyyy...",
    "...yyyybbyyyy...",
    "..oooooooooooo..",
    "...ggssssssgg...",
    "...sggssssggs...",
    "...swksssswks...",
    "...swksssswks...",
    "...ssssddssss...",
    "...sggggggggs...",
    "...sgsmmmmsgs...",
    "....ssssssss....",
    "..nnnwwttwwnnn..",
    ".nnnnnwttwnnnnn.",
    ".nnnnnnttnnnnnn.",
  ];

  class Dialogue {
    constructor() {
      this.box = document.getElementById("dialogue");
      this.text = document.getElementById("dialogue-text");
      this.isOpen = false;
      this.lines = [];
      this.lettersShown = 0;
      this.drawPortrait(document.getElementById("dialogue-portrait"));
    }

    /* Draws the boss's face from the letters in PORTRAIT, one square each. */
    drawPortrait(canvas) {
      const pen = canvas.getContext("2d");
      PORTRAIT.forEach((row, down) => {
        for (let across = 0; across < row.length; across += 1) {
          const colour = PORTRAIT_COLOURS[row[across]];
          if (!colour) continue;
          pen.fillStyle = colour;
          pen.fillRect(across, down, 1, 1);
        }
      });
    }

    /* Shows some lines one at a time. "onDone" runs after the last one. */
    show(lines, onDone = () => {}) {
      this.lines = lines.slice();
      this.onDone = onDone;
      this.isOpen = true;
      this.box.hidden = false;
      this.startLine();
    }

    /* Clears the box, ready to type out the next line. */
    startLine() {
      this.lettersShown = 0;
      this.text.textContent = "";
    }

    /* Types the line out letter by letter, with a little mumble. */
    update(seconds) {
      if (!this.isOpen) return;

      const line = this.lines[0];
      if (this.lettersShown >= line.length) return;

      const wordsBefore = Math.floor(this.lettersShown / 4);
      this.lettersShown = Math.min(line.length, this.lettersShown + LETTERS_PER_SECOND * seconds);
      this.text.textContent = line.slice(0, Math.floor(this.lettersShown));
      if (Math.floor(this.lettersShown / 4) !== wordsBefore) sound.play("talk");
    }

    /* The first press finishes the line, and the next press moves on. */
    advance() {
      const line = this.lines[0];
      if (this.lettersShown < line.length) {
        this.lettersShown = line.length;
        this.text.textContent = line;
        return;
      }

      sound.play("click");
      this.lines.shift();
      if (this.lines.length > 0) {
        this.startLine();
        return;
      }
      this.close();
      this.onDone();
    }

    /* Hides the speech box. */
    close() {
      this.isOpen = false;
      this.box.hidden = true;
    }
  }

  GemPlane.Dialogue = Dialogue;
})();
