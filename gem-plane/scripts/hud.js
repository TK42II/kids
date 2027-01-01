/*
 * hud.js: the information shown over the game: money, gems, the objective,
 * the warm-o-meter, the destruction bar and pop-up messages.
 * ("HUD" is short for "heads-up display".)
 */
(function () {
  "use strict";

  const { config, helpers, gemModels } = GemPlane;

  const POPUP_SECONDS = 1.6;
  const BANNER_SECONDS = 3.4;

  class Hud {
    constructor() {
      this.elements = {};
      const names = [
        "hud", "money", "timer", "small-count", "medium-count", "small-picture", "medium-picture",
        "gem-slots", "objective-text", "objective-arrow", "objective-distance", "prompt",
        "warmth", "warmth-label", "warmth-fill", "destruction", "destruction-label",
        "destruction-fill", "rocket", "rocket-label", "rocket-fill", "popups", "banner", "banner-title", "banner-text",
        "crosshair", "controls-list", "mute-button",
      ];
      for (const name of names) this.elements[name] = document.getElementById(name);
      this.bannerTimer = null;
      this.promptShown = null;
    }

    /* Shows or hides everything. Menus hide it. */
    setVisible(isVisible) {
      this.elements.hud.hidden = !isVisible;
    }

    /* Shows or hides the cross in the middle that shows where you are aiming. */
    setCrosshairVisible(isVisible) {
      this.elements.crosshair.hidden = !isVisible;
    }

    /* Updates the money, the gem counts and the five rare gem slots. */
    showProgress(progress, biomeKey) {
      this.elements.money.textContent = helpers.formatMoney(progress.money);
      this.elements["small-count"].textContent = progress.gemCounts.small;
      this.elements["medium-count"].textContent = progress.gemCounts.medium;

      const { gemColours } = config.biomes[biomeKey];
      gemModels.drawGemPicture(this.elements["small-picture"], gemColours.small, true);
      gemModels.drawGemPicture(this.elements["medium-picture"], gemColours.medium, true);

      const slots = Object.keys(config.biomes).map((slotBiome) => {
        const { gemColours: slotColours, gemName } = config.biomes[slotBiome];
        const isFound = Boolean(progress.raresFound[slotBiome]);
        const item = document.createElement("li");
        const picture = document.createElement("canvas");
        gemModels.drawGemPicture(picture, slotColours.rare, isFound);

        picture.setAttribute("role", "img");
        picture.setAttribute("aria-label", `Rare ${gemName}: ${isFound ? "found" : "not found yet"}`);
        item.className = isFound ? "gem-slot is-found" : "gem-slot";
        item.append(picture);
        return item;
      });
      this.elements["gem-slots"].replaceChildren(...slots);
    }

    /* Changes the text that says what to do next. */
    setObjective(text) {
      this.elements["objective-text"].textContent = text;
    }

    /* Turns the small arrow towards the target. Hidden when there is no target.
       "angle" is measured from straight ahead, turning clockwise. */
    pointTo(angle, distance) {
      const isHidden = angle === null;
      this.elements["objective-arrow"].hidden = isHidden;
      this.elements["objective-distance"].hidden = isHidden;
      if (isHidden) return;
      this.elements["objective-arrow"].style.transform = `rotate(${angle}rad)`;
      this.elements["objective-distance"].textContent = `${Math.round(distance)} blocks`;
    }

    /*
     * Shows what keys will do here, or hides the message. "hints" is a list of
     * [key, what it does], or null. A quiet message is small and grey, for when
     * it is on screen for a long time.
     */
    setPrompt(hints, isQuiet = false) {
      const description = JSON.stringify([hints, isQuiet]);
      if (description === this.promptShown) return;
      this.promptShown = description;

      const { prompt } = this.elements;
      prompt.hidden = !hints;
      prompt.classList.toggle("is-quiet", isQuiet);
      prompt.replaceChildren();

      for (const [keyName, meaning] of hints || []) {
        const hint = document.createElement("span");
        const key = document.createElement("kbd");
        key.textContent = keyName;
        hint.append(key, " " + meaning);
        prompt.append(hint);
      }
    }

    /* Shows the quest timer. Null hides it, for a quest that is not timed. */
    showTime(seconds) {
      this.elements.timer.hidden = seconds === null;
      const text = seconds === null ? "" : helpers.formatTime(seconds);
      if (this.elements.timer.textContent !== text) this.elements.timer.textContent = text;
    }

    /* Shows how close the last bomb was to the rare gem. */
    showWarmth(distance, previousDistance) {
      this.elements.warmth.hidden = distance === null;
      if (distance === null) return;

      const level = config.warmthLevels.find((candidate) => distance <= candidate.within);
      const isCloser = previousDistance !== null && distance < previousDistance - 0.5;
      const isFurther = previousDistance !== null && distance > previousDistance + 0.5;
      const change = isCloser ? "Getting warmer!" : isFurther ? "Getting colder..." : "";

      this.elements["warmth-label"].textContent = change ? `${level.label.replace("!", "")} - ${change}` : level.label;
      this.elements["warmth-fill"].style.width = level.fill + "%";
      this.elements["warmth-fill"].style.background = level.colour;
    }

    /* Shows the empty meter, before the first bomb in a biome. */
    showWarmthReady() {
      this.elements.warmth.hidden = false;
      this.elements["warmth-label"].textContent = "Throw a bomb to start!";
      this.elements["warmth-fill"].style.width = "0%";
    }

    /* Hides the warm-o-meter when there is no gem to look for. */
    hideWarmth() {
      this.elements.warmth.hidden = true;
    }

    /* Shows how much of this biome is destroyed. Null hides the bar. */
    showDestruction(percent) {
      this.elements.destruction.hidden = percent === null;
      if (percent === null) return;
      this.elements["destruction-label"].textContent = `${Math.floor(percent)}% destroyed`;
      this.elements["destruction-fill"].style.width = percent + "%";
    }

    /* Shows how close the shoulder rocket is to being ready, from 0 to 1. Null
       hides the meter. */
    showRocketCharge(amount) {
      this.elements.rocket.hidden = amount === null;
      if (amount === null) return;

      const isReady = amount >= 1;
      const secondsLeft = Math.ceil((1 - amount) * config.mech.rocket.rechargeSeconds);
      const label = isReady ? "READY! Right click or R" : `Loading... ${secondsLeft}`;
      if (this.elements["rocket-label"].textContent !== label) this.elements["rocket-label"].textContent = label;
      this.elements["rocket-fill"].style.width = amount * 100 + "%";
      this.elements.rocket.classList.toggle("is-ready", isReady);
    }

    /* Shows a short message that floats up and fades, such as "+$1,000". */
    showPopup(text, colour) {
      const popup = document.createElement("p");
      popup.className = "popup";
      popup.textContent = text;
      popup.style.color = colour;
      popup.style.marginLeft = helpers.randomWhole(-90, 90) + "px";
      this.elements.popups.append(popup);
      window.setTimeout(() => popup.remove(), POPUP_SECONDS * 1000);
    }

    /* Shows a big message across the screen for a few seconds. */
    showBanner(title, text, colour) {
      this.elements["banner-title"].textContent = title;
      this.elements["banner-text"].textContent = text;
      this.elements["banner-title"].style.color = colour;
      this.elements.banner.hidden = false;

      window.clearTimeout(this.bannerTimer);
      this.bannerTimer = window.setTimeout(() => {
        this.elements.banner.hidden = true;
      }, BANNER_SECONDS * 1000);
    }

    /* Lists the keys. "rows" is a list of [key, what it does]. */
    showControls(rows) {
      const items = rows.map(([keyName, meaning]) => {
        const item = document.createElement("li");
        const key = document.createElement("kbd");
        key.textContent = keyName;
        item.append(key, " " + meaning);
        return item;
      });
      this.elements["controls-list"].replaceChildren(...items);
    }

    /* Makes the menu button say if the sound is on or off. */
    showMuted(isMuted) {
      this.elements["mute-button"].textContent = isMuted ? "Sound is off (M)" : "Sound is on (M)";
      this.elements["mute-button"].setAttribute("aria-pressed", String(isMuted));
    }
  }

  GemPlane.Hud = Hud;
})();
