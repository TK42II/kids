/*
 * main.js: starts the game, runs it many times a second, and switches between
 * the screens: title, character creator, world, map, factory and ending.
 */
(function () {
  "use strict";

  const {
    config, helpers, saveGame, browserStorage, leaderboard, characterList, sound, Input, Hud, Dialogue,
    InitialsPicker, WorldScreen, CreatorScreen, MapScreen, FactoryScreen, EndingScreen,
  } = GemPlane;

  const FADE_MILLISECONDS = 280;

  /* If the computer stalls, pretend only this much time has passed. */
  const LONGEST_FRAME_SECONDS = 0.05;

  /* The quest timer uses real time, even on a slow computer. A gap longer than
     this means the computer was asleep, so the gap is not counted. */
  const LONGEST_TIMED_GAP_SECONDS = 1;

  /* The screens where the quest timer runs. */
  const TIMED_SCREENS = ["world", "map", "factory"];

  /* The pages that open on top of a screen, and close when it changes. */
  const PAGE_NAMES = ["characters", "leaderboard", "pause-menu", "victory", "play-again"];

  const findElement = (elementId) => document.getElementById(elementId);

  class Game {
    constructor() {
      this.canvas = findElement("game-canvas");
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      this.input = new Input(this.canvas);
      this.hud = new Hud();
      this.dialogue = new Dialogue();
      this.initialsPicker = new InitialsPicker();
      this.secondsUntilSave = config.secondsBetweenSaves;
      this.screen = null;
      this.isChangingScreen = false;
      this.lastFrameTime = performance.now();

      this.connectInput();
      this.connectMenus();
      this.saveWhenLeaving();
      this.applyMute(saveGame.isMuted());
      window.addEventListener("resize", () => this.resize());
      this.resize();

      this.begin();
      window.requestAnimationFrame(() => this.runFrame());
    }

    /* Decides what to show first: a testing shortcut, or the title. */
    begin() {
      const testProgress = saveGame.createTestProgress();
      if (testProgress) {
        this.progress = testProgress;
        this.startScreen("world", { biomeKey: "diamond" });
        return;
      }
      this.startScreen("title", {});
    }

    /* ----- Switching screens ----- */

    /* Fades to black, changes the screen, and fades back. Building a world
       takes a moment, and the fade hides the pause. */
    goTo(screenName, settings = {}) {
      if (this.isChangingScreen) return;
      this.isChangingScreen = true;
      findElement("fade").classList.add("is-dark");

      window.setTimeout(() => {
        this.startScreen(screenName, settings);
        this.isChangingScreen = false;
        findElement("fade").classList.remove("is-dark");
      }, FADE_MILLISECONDS);
    }

    /* Leaves the old screen and starts a new one. */
    startScreen(screenName, settings) {
      if (this.screen) this.screen.leave();
      for (const pageName of PAGE_NAMES) findElement(pageName).hidden = true;
      if (screenName === "title") this.prepareTitle();

      this.dialogue.close();
      this.hud.setPrompt(null);
      findElement("title").hidden = screenName !== "title";

      const needsMousePointer = screenName !== "world";
      if (needsMousePointer) this.input.releaseMouse();

      const createScreen = {
        title: () => new WorldScreen(this, { biomeKey: "diamond", isTitleView: true }),
        creator: () => new CreatorScreen(this, settings),
        world: () => new WorldScreen(this, settings),
        map: () => new MapScreen(this, settings),
        factory: () => new FactoryScreen(this),
        ending: () => new EndingScreen(this, settings),
      }[screenName];

      this.screenName = screenName;
      this.screen = createScreen();
      this.lastFrameTime = performance.now();
    }

    /* Sets up the title, with the character who played last ready to go on. New
       players only see the buttons they need. */
    prepareTitle() {
      const lastPlayed = saveGame.listCharacters()[0];
      this.progress = lastPlayed || saveGame.createNewProgress();

      findElement("continue-button").hidden = !lastPlayed;
      findElement("characters-button").hidden = !lastPlayed;
      findElement("new-game-button").textContent = lastPlayed ? "New character" : "Play";
      findElement("new-game-button").classList.toggle("main-button", !lastPlayed);

      const hasInitials = Boolean(lastPlayed && lastPlayed.initials);
      findElement("continue-button").textContent = hasInitials ? `Continue as ${lastPlayed.initials}` : "Continue";
    }

    /* ----- Starting and saving ----- */

    /* Begins a new quest with the character creator. Other saved characters are
       not touched. */
    startNewGame() {
      this.progress = saveGame.createNewProgress();

      this.goTo("creator", {
        character: null,
        onCancel: () => this.goTo("title"),
        onDone: (character) => {
          this.progress.character = character;
          this.offerToSave();
        },
      });
    }

    /* Asks for three initials to save a new character under, then plays. */
    offerToSave() {
      this.initialsPicker.ask({
        heading: "Save your character?",
        text: "Pick your three initials. They go on the leaderboard too!",
        confirmText: "Save and play",
        skipText: "Play without saving",
        onConfirm: (initials) => {
          saveGame.addCharacter(this.progress, initials);
          this.enterWorld();
        },
        onSkip: () => this.enterWorld(),
      });
    }

    /* Saves a character in the middle of a quest, from the menu. */
    saveFromMenu() {
      this.initialsPicker.ask({
        heading: "Save your character",
        text: "Pick your three initials.",
        confirmText: "Save",
        skipText: "Not now",
        onConfirm: (initials) => {
          saveGame.addCharacter(this.progress, initials);
          this.showPauseButtons();
        },
      });
    }

    /* Carries on with a saved character. One from before there were initials is
       asked for theirs first. */
    continueAs(progress) {
      this.progress = progress;
      if (progress.initials) {
        this.enterWorld();
        return;
      }

      this.initialsPicker.ask({
        heading: "Pick your initials",
        text: "Your saved game is safe. Now it needs three initials!",
        confirmText: "Save and play",
        skipText: "Back",
        onConfirm: (initials) => {
          progress.initials = initials;
          this.saveProgress();
          this.enterWorld();
        },
      });
    }

    /* Goes into the biome the player was last in. Someone who has finished goes
       to the ending instead, because there is nothing left standing. */
    enterWorld() {
      if (this.progress.stage === "finished") {
        this.goToEnding({ showsScore: true });
        return;
      }
      this.input.captureMouse();
      this.goTo("world", { biomeKey: this.progress.currentBiome });
    }

    /* Begins the quest again, on a new map, with the same character and
       initials. After an ending it is the map the boss has just made. */
    startQuestAgain() {
      const { saveId, initials, character, nextMap } = this.progress;
      this.progress = Object.assign(saveGame.createNewProgress(), { saveId, initials, character }, nextMap);
      this.saveProgress();
      this.enterWorld();
    }

    /* Saves the game. Other files call this whenever something important
       happens. */
    saveProgress() {
      saveGame.store(this.progress);
    }

    /* Saves when the page is hidden or closed. Time spent hidden is kept off the
       clock by starting the next frame afresh. */
    saveWhenLeaving() {
      window.addEventListener("pagehide", () => this.saveProgress());
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) this.saveProgress();
        this.lastFrameTime = performance.now();
      });
    }

    /* Opens the "are you sure?" box. "onYes" runs if the player agrees. */
    askFirst({ heading, text, yesText, noText, onYes }) {
      findElement("question-heading").textContent = heading;
      findElement("question-text").textContent = text;
      findElement("question-yes").textContent = yesText;
      findElement("question-no").textContent = noText;
      this.onQuestionYes = onYes;
      findElement("question-dialog").showModal();
    }

    /* Asks before starting this character's quest again. */
    askToStartOver() {
      this.askFirst({
        heading: "Start over?",
        text: "Your gems, money and time go back to zero. You keep your character, and the leaderboard stays.",
        yesText: "Yes, start over",
        noText: "No, keep going",
        onYes: () => this.startQuestAgain(),
      });
    }

    /* Goes back to the title. A character who is not saved would be lost, so
       ask first. */
    leaveForTitle() {
      if (this.progress.saveId) {
        this.saveProgress();
        this.goTo("title");
        return;
      }
      this.askFirst({
        heading: "Leave without saving?",
        text: "This character is not saved, so they will be gone for good.",
        yesText: "Yes, leave",
        noText: "No, go back",
        onYes: () => this.goTo("title"),
      });
    }

    /* ----- The quest timer ----- */

    /* Says whether the clock should be running right now. */
    isTimerRunning() {
      const isPlaying = TIMED_SCREENS.includes(this.screenName) && !this.screen.isPaused && !document.hidden;
      return isPlaying && this.progress.finalSeconds === null;
    }

    /* Adds real time to the clock, and saves every few seconds. */
    updateTimer(realSeconds) {
      const isCounting = this.isTimerRunning() && realSeconds < LONGEST_TIMED_GAP_SECONDS;
      if (!isCounting) return;

      this.progress.secondsPlayed += realSeconds;
      this.hud.showTime(this.progress.isTimed ? this.progress.secondsPlayed : null);

      this.secondsUntilSave -= realSeconds;
      if (this.secondsUntilSave > 0) return;
      this.secondsUntilSave = config.secondsBetweenSaves;
      this.saveProgress();
    }

    /* ----- The end of the quest ----- */

    /* Says whether this quest may go on the leaderboard. Testing may not, and
       neither may a quest that began before the timer existed. */
    canGoOnLeaderboard() {
      return this.progress.isTimed && !browserStorage.testStage;
    }

    /* Runs the moment the last biome is flat. It stops the clock and puts the
       time on the leaderboard straight away, so leaving early loses nothing. */
    finishQuest() {
      this.progress.finalSeconds = this.progress.secondsPlayed;
      this.progress.nextMap = saveGame.createRandomMap();
      this.saveProgress();
      if (this.progress.initials) this.addToLeaderboard();
    }

    /* Puts the finished quest on the leaderboard. Doing it twice is harmless,
       because the leaderboard keeps one time for each quest. */
    addToLeaderboard() {
      const { questId, initials, finalSeconds } = this.progress;
      if (this.canGoOnLeaderboard()) leaderboard.addTime(questId, initials, finalSeconds);
    }

    /* Shows the score and the leaderboard. A player without initials is asked
       for them, to put their time on it. */
    showVictory() {
      this.showVictoryDetails();
      this.hud.setVisible(false);
      findElement("victory").hidden = false;
      this.input.releaseMouse();
      findElement("victory-next").focus();

      const needsInitials = this.canGoOnLeaderboard() && !this.progress.initials;
      if (!needsInitials) return;
      this.initialsPicker.ask({
        heading: "New time!",
        text: "Pick three initials for the leaderboard.",
        confirmText: "Add my time",
        skipText: "No thanks",
        onConfirm: (initials) => {
          this.progress.initials = initials;
          this.addToLeaderboard();
          this.showVictoryDetails();
        },
      });
    }

    /* Fills in the winning screen. It explains when a time does not count. */
    showVictoryDetails() {
      const { money, gemCounts, finalSeconds, isTimed, questId } = this.progress;
      findElement("victory-time").textContent = isTimed ? helpers.formatTime(finalSeconds, true) : "Not timed";
      findElement("victory-money").textContent = helpers.formatMoney(money);
      findElement("victory-gems").textContent = gemCounts.small + gemCounts.medium + gemCounts.rare;
      leaderboard.showIn(findElement("victory-rows"), questId);

      const result = leaderboard.findPlace(questId);
      let message = result && `You came ${helpers.formatPlace(result.place)} out of ${result.outOf}!`;
      if (result && result.place === 1) message = "The FASTEST time on the leaderboard!";
      if (!isTimed) message = "This quest began before the game had a timer. Your next one will be timed!";
      if (browserStorage.testStage) message = "This was a test, so the time is not on the leaderboard.";
      findElement("victory-place").textContent = message || "All five planes are completely flat.";
    }

    /* Goes to the ending, where the boss makes a new map. */
    goToEnding(settings = {}) {
      // A finished game from an older version has no next map yet.
      if (!this.progress.nextMap) this.progress.nextMap = saveGame.createRandomMap();
      this.saveProgress();
      this.goTo("ending", settings);
    }

    /* Moves on from the score to the boss's announcement. */
    leaveVictory() {
      findElement("victory").hidden = true;
      if (this.screenName === "ending") this.screen.bossSpeaks();
      else this.goToEnding();
    }

    /* The new map is ready, so offer to play on it or go to the menu. */
    offerToPlayAgain() {
      const { initials } = this.progress;
      findElement("play-again-yes").textContent = initials ? `Play again as ${initials}` : "Play again";
      findElement("play-again").hidden = false;
      findElement("play-again-yes").focus();
    }

    /* ----- Menus ----- */

    /* Gives every menu button its job. */
    connectMenus() {
      const jobs = {
        "continue-button": () => this.continueAs(this.progress),
        "characters-button": () => this.showCharacterList(),
        "characters-back": () => this.closeTitlePage("characters"),
        "new-game-button": () => this.startNewGame(),
        "leaderboard-button": () => this.showLeaderboard(),
        "leaderboard-back": () => this.closeTitlePage("leaderboard"),

        "resume-button": () => this.resume(),
        "save-button": () => this.saveFromMenu(),
        "clothes-button": () => this.changeClothes(),
        "stuck-button": () => {
          this.screen.returnToStart();
          this.resume();
        },
        "mute-button": () => this.toggleMute(),
        "start-over-button": () => this.askToStartOver(),
        "title-button": () => this.leaveForTitle(),

        "victory-next": () => this.leaveVictory(),
        "play-again-yes": () => this.startQuestAgain(),
        "play-again-no": () => this.leaveForTitle(),

        "question-yes": () => {
          findElement("question-dialog").close();
          this.onQuestionYes();
        },
        "question-no": () => findElement("question-dialog").close(),
      };

      for (const [buttonId, job] of Object.entries(jobs)) {
        findElement(buttonId).addEventListener("click", () => {
          sound.start();
          sound.play("click");
          job();
        });
      }
    }

    /* Opens the page of saved characters, on top of the title. */
    showCharacterList() {
      findElement("title").hidden = true;
      findElement("characters").hidden = false;

      characterList.show(this.renderer, saveGame.listCharacters(), {
        onPlay: (progress) => this.continueAs(progress),
        onDelete: (progress) => this.askToDelete(progress),
      });
    }

    /* Asks before deleting a saved character. */
    askToDelete(progress) {
      this.askFirst({
        heading: `Delete ${progress.initials || "this character"}?`,
        text: "Their gems and money will be gone for good. Their leaderboard times stay.",
        yesText: "Yes, delete",
        noText: "No, keep them",
        onYes: () => {
          saveGame.removeCharacter(progress.saveId);
          this.prepareTitle();
          if (saveGame.listCharacters().length > 0) this.showCharacterList();
          else this.closeTitlePage("characters");
        },
      });
    }

    /* Opens the leaderboard, on top of the title. */
    showLeaderboard() {
      leaderboard.showIn(findElement("leaderboard-rows"));
      findElement("title").hidden = true;
      findElement("leaderboard").hidden = false;
      findElement("leaderboard-back").focus();
    }

    /* Closes the character list or the leaderboard, and shows the title. */
    closeTitlePage(pageName) {
      findElement(pageName).hidden = true;
      findElement("title").hidden = false;
    }

    /* Shows "Save this character" only to a player who has not saved yet. */
    showPauseButtons() {
      findElement("save-button").hidden = Boolean(this.progress.saveId);
    }

    /* Stops the game and opens the menu. */
    pause() {
      const canPause = this.screenName === "world" && !this.screen.isPaused && !this.isChangingScreen;
      if (!canPause) return;
      this.screen.isPaused = true;
      this.saveProgress();
      this.showPauseButtons();
      findElement("pause-menu").hidden = false;
      this.input.releaseMouse();
      findElement("resume-button").focus();
    }

    /* Hides the menu and lets the world move again. */
    closePauseMenu() {
      findElement("pause-menu").hidden = true;
      if (this.screenName === "world") this.screen.isPaused = false;
    }

    /* Goes back to playing. The button gives up the keyboard, so that Space
       makes the player jump and does not press the button again. */
    resume() {
      this.closePauseMenu();
      this.input.captureMouse();
      document.activeElement.blur();
    }

    /* Opens the character creator in the middle of a game. */
    changeClothes() {
      this.goTo("creator", {
        character: this.progress.character,
        onCancel: () => this.enterWorld(),
        onDone: (character) => {
          this.progress.character = character;
          this.saveProgress();
          this.enterWorld();
        },
      });
    }

    /* Switches the sound on or off, and remembers the choice. */
    toggleMute() {
      this.applyMute(!this.isMuted);
      saveGame.storeMuted(this.isMuted);
    }

    /* Makes the sound and the menu button match the choice. */
    applyMute(shouldMute) {
      this.isMuted = shouldMute;
      sound.setMuted(shouldMute);
      this.hud.showMuted(shouldMute);
    }

    /* ----- Keyboard and mouse ----- */

    /* Joins the keyboard and mouse to the game. */
    connectInput() {
      // Browsers only allow sound after the player clicks or presses a key.
      for (const eventName of ["pointerdown", "keydown"]) {
        window.addEventListener(eventName, () => sound.start());
      }

      this.input.onAction = (actionName) => this.handleAction(actionName);
      this.input.onMousePress = () => this.handleMousePress();
      this.input.onRightPress = () => this.handleAction("rocket");
      this.input.onMouseCaptureLost = () => {
        const isPlaying = this.screenName === "world" && findElement("victory").hidden;
        if (isPlaying) this.pause();
      };
    }

    /* Sends a key press to whatever should use it: the menu, the boss's
       speech or the screen. */
    handleAction(actionName) {
      if (actionName === "mute") this.toggleMute();
      else if (actionName === "pause") this.pause();
      else if (this.isChangingScreen || !this.screen || this.screen.isPaused) return;
      else if (this.dialogue.isOpen) {
        if (actionName === "use" || actionName === "jump") this.advanceDialogue();
      } else this.screen.handleAction(actionName);
    }

    /* Sends a click to the boss's speech if it is open, or else to the
       screen. */
    handleMousePress() {
      if (this.isChangingScreen || !this.screen || this.screen.isPaused) return;

      if (this.screenName === "world") this.input.captureMouse();
      if (this.dialogue.isOpen) this.advanceDialogue();
      else this.screen.handleMousePress();
    }

    /* Moves the boss's speech on. The key is let go afterwards, so pressing
       Space on the last line does not also make the player jump. */
    advanceDialogue() {
      this.dialogue.advance();
      this.input.releaseEverything();
    }

    /* ----- Every frame ----- */

    /* Fits the picture to the window. */
    resize() {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      GemPlane.glowSettings.screenHeight.value = this.renderer.domElement.height;
      if (this.screen) this.screen.resize();
    }

    /* Moves everything on by the time since the last frame, then draws it. */
    runFrame() {
      const now = performance.now();
      const realSeconds = (now - this.lastFrameTime) / 1000;
      const seconds = Math.min(LONGEST_FRAME_SECONDS, realSeconds);
      this.lastFrameTime = now;
      this.updateTimer(realSeconds);

      if (!this.screen.isPaused) this.dialogue.update(seconds);
      this.screen.update(seconds);
      this.screen.render(this.renderer);
      window.requestAnimationFrame(() => this.runFrame());
    }
  }

  GemPlane.game = new Game();
})();
