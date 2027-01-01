/*
 * creator-screen.js: the character creator, with a live 3D model that turns
 * round slowly and can be dragged to see every side.
 */
(function () {
  "use strict";

  const {
    config, helpers, sound, characterOptions, clothingPatterns, colourPicker, sceneryParts, boxMaker, CharacterModel,
  } = GemPlane;

  const TABS = [
    { name: "body", label: "Body" },
    { name: "hair", label: "Hair" },
    { name: "top", label: "Top" },
    { name: "bottoms", label: "Bottoms" },
    { name: "shoes", label: "Shoes" },
  ];

  class CreatorScreen {
    /* "onDone" is given the finished character when the player is happy.
       "onCancel" goes back without changing anything. */
    constructor(game, { character, onDone, onCancel }) {
      this.game = game;
      this.onDone = onDone;
      this.character = JSON.parse(JSON.stringify(character || characterOptions.createDefaultCharacter("boy")));
      this.openTab = "body";
      this.secondsUntilSpin = 0;

      this.panel = document.getElementById("creator");
      this.tabRow = document.getElementById("creator-tabs");
      this.choices = document.getElementById("creator-choices");
      this.panel.hidden = false;

      document.getElementById("creator-surprise").onclick = () => this.surpriseMe();
      document.getElementById("creator-cancel").onclick = onCancel;
      document.getElementById("creator-done").onclick = () => this.finish();

      this.buildScene();
      this.showCharacter();
      this.showTabs();
      this.showChoices();
    }

    /* ----- The 3D side ----- */

    /* Makes a small floating island for the character to stand on. */
    buildScene() {
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 500);
      this.scene.add(sceneryParts.createSky("#4f9df2", "#dff4ff"));
      this.scene.add(new THREE.HemisphereLight("#d5e6ff", "#a3907f", 0.68));

      const sun = new THREE.DirectionalLight("#fff3da", 0.72);
      sun.position.set(-3, 6, -6);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.normalBias = 0.02;
      Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
      this.scene.add(sun);

      const { addBox, paint } = boxMaker;
      this.stand = new THREE.Group();
      addBox(this.stand, [3, 0.35, 3], [0, -0.175, 0], paint("#58c4a4"));
      addBox(this.stand, [3, 0.5, 3], [0, -0.6, 0], paint("#8a5f3f"));
      addBox(this.stand, [2, 0.5, 2], [0.1, -1.1, 0], paint("#7a5236"));
      addBox(this.stand, [1.1, 0.5, 1.1], [0, -1.6, 0.1], paint("#8b909b"));
      addBox(this.stand, [0.3, 0.55, 0.3], [1.15, 0.27, 1.1], paint("#5fe3f5"));
      addBox(this.stand, [0.2, 0.3, 0.2], [0.85, 0.15, 1.25], paint("#b48cf7"));
      this.scene.add(this.stand);

      this.clouds = sceneryParts.createClouds({ count: 12, spread: 90, height: 2, colour: "#ffffff", opacity: 0.9 });
      this.clouds.position.set(0, -6, 95);
      this.scene.add(this.clouds);

      this.turntable = new THREE.Group();
      this.turntable.rotation.y = 0.35;
      this.scene.add(this.turntable);

      this.watchDragging();
      this.resize();
    }

    /* Lets the player turn the character by dragging it. */
    watchDragging() {
      const { canvas } = this.game;
      this.dragListener = (event) => {
        if (event.buttons !== 1) return;
        this.turntable.rotation.y += event.movementX * 0.01;
        this.secondsUntilSpin = 3;
      };
      canvas.addEventListener("pointermove", this.dragListener);
    }

    /* Puts the character in the middle of the space beside the panel. */
    resize() {
      const { innerWidth: screenWidth, innerHeight: screenHeight } = window;
      const panelWidth = this.panel.getBoundingClientRect().width;

      this.camera.aspect = screenWidth / screenHeight;
      this.camera.position.set(0, 1.35, -6.2);
      this.camera.lookAt(0, 0.92, 0);
      this.camera.setViewOffset(screenWidth, screenHeight, panelWidth / 2, 0, screenWidth, screenHeight);
    }

    /* Builds the 3D character again after every change. */
    showCharacter() {
      if (this.model) this.model.dispose();
      this.model = new CharacterModel(this.character);
      this.turntable.add(this.model.object);
    }

    /* ----- The panel of choices ----- */

    /* Draws the row of tabs, with the open one in yellow. */
    showTabs() {
      const buttons = TABS.map((tab) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = tab.label;
        button.setAttribute("aria-pressed", String(tab.name === this.openTab));
        button.addEventListener("click", () => {
          sound.play("click");
          this.openTab = tab.name;
          this.showTabs();
          this.showChoices();
          this.choices.scrollTop = 0;
        });
        return button;
      });
      this.tabRow.replaceChildren(...buttons);
    }

    /* Makes one change to the character and shows it straight away. */
    change(makeChange) {
      makeChange(this.character);
      this.showCharacter();

      const scrollPosition = this.choices.scrollTop;
      this.showChoices();
      this.choices.scrollTop = scrollPosition;
    }

    /* Fills the panel with the choices for the open tab. */
    showChoices() {
      const sections = {
        body: () => this.bodyChoices(),
        hair: () => this.hairChoices(),
        top: () => this.clothingChoices("top", characterOptions.tops),
        bottoms: () => this.clothingChoices("bottoms", characterOptions.bottoms),
        shoes: () => this.clothingChoices("shoes", characterOptions.shoes),
      }[this.openTab]();
      this.choices.replaceChildren(...sections);
    }

    /* Makes the choices for boy or girl, skin and eyes. */
    bodyChoices() {
      const { character } = this;
      const bodyLabels = { boy: { label: "Boy" }, girl: { label: "Girl" } };
      return [
        this.createOptionGroup("Character", bodyLabels, character.body, (body) => this.change(() => this.switchBody(body))),
        colourPicker.createColourRow("Skin", config.skinColours, character.skin, (colour) =>
          this.change(() => { character.skin = colour; })
        ),
        colourPicker.createColourRow("Eyes", config.eyeColours, character.eyes, (colour) =>
          this.change(() => { character.eyes = colour; })
        ),
      ];
    }

    /* Changes between boy and girl. The hair changes too, but only if the
       player has not already picked a style of their own. */
    switchBody(body) {
      const oldDefault = characterOptions.createDefaultCharacter(this.character.body);
      const newDefault = characterOptions.createDefaultCharacter(body);
      if (this.character.hairStyle === oldDefault.hairStyle) this.character.hairStyle = newDefault.hairStyle;
      this.character.body = body;
    }

    /* Makes the choices for hair style and colour. */
    hairChoices() {
      const { character } = this;
      return [
        this.createOptionGroup("Hair style", characterOptions.hairStyles, character.hairStyle, (style) =>
          this.change(() => { character.hairStyle = style; })
        ),
        colourPicker.createColourPicker("Hair colour", character.hairColour, (colour) =>
          this.change(() => { character.hairColour = colour; })
        ),
      ];
    }

    /* The same set of choices works for tops, bottoms and shoes. */
    clothingChoices(itemName, types) {
      const item = this.character[itemName];
      const secondColourName = types[item.type].secondColourName || "Pattern and trim colour";
      return [
        this.createOptionGroup("Type", types, item.type, (type) => this.change(() => { item.type = type; })),
        colourPicker.createColourPicker("Colour", item.colour, (colour) => this.change(() => { item.colour = colour; })),
        this.createPatternGroup(item),
        colourPicker.createColourPicker(secondColourName, item.patternColour, (colour) =>
          this.change(() => { item.patternColour = colour; })
        ),
      ];
    }

    /* Makes a group of buttons where one is chosen at a time. */
    createOptionGroup(title, options, chosenName, onPick) {
      const group = colourPicker.createChoiceGroup(title);
      const row = document.createElement("div");
      row.className = "option-row";

      for (const [optionName, option] of Object.entries(options)) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = option.label;
        button.setAttribute("aria-pressed", String(optionName === chosenName));
        button.addEventListener("click", () => {
          sound.play("click");
          onPick(optionName);
        });
        row.append(button);
      }
      group.append(row);
      return group;
    }

    /* Makes the pattern buttons. Each shows the pattern in the chosen colours. */
    createPatternGroup(item) {
      const group = colourPicker.createChoiceGroup("Pattern");
      const row = document.createElement("div");
      row.className = "pattern-row";

      for (const [patternName, pattern] of Object.entries(clothingPatterns.patterns)) {
        const button = document.createElement("button");
        const picture = clothingPatterns.drawPattern(patternName, item.colour, item.patternColour);
        picture.setAttribute("aria-hidden", "true");
        button.type = "button";
        button.setAttribute("aria-pressed", String(patternName === item.pattern));
        button.append(picture, pattern.label);
        button.addEventListener("click", () => {
          sound.play("click");
          this.change(() => { item.pattern = patternName; });
        });
        row.append(button);
      }
      group.append(row);
      return group;
    }

    /* Makes a completely random character, for fun and for ideas. */
    surpriseMe() {
      sound.play("collectMedium");
      this.character = characterOptions.createRandomCharacter();
      this.showCharacter();
      this.showChoices();
    }

    /* Hands the finished character back to the game. */
    finish() {
      sound.play("collectRare");
      this.onDone(this.character);
    }

    /* ----- Every frame ----- */

    /* Turns the character slowly, unless the player has just dragged it. */
    update(seconds) {
      this.secondsUntilSpin -= seconds;
      if (this.secondsUntilSpin <= 0) this.turntable.rotation.y += seconds * 0.45;
      this.model.update(seconds);
      this.clouds.children.forEach((cloud) => { cloud.position.x += seconds * 0.8; });
    }

    /* Draws the scene. */
    render(renderer) {
      renderer.render(this.scene, this.camera);
    }

    handleAction() {}
    handleMousePress() {}

    /* Tidies up when the player moves on. */
    leave() {
      this.game.canvas.removeEventListener("pointermove", this.dragListener);
      this.panel.hidden = true;
      this.model.dispose();
      helpers.disposeObject(this.scene);
    }
  }

  GemPlane.CreatorScreen = CreatorScreen;
})();
