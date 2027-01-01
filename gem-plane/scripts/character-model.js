/*
 * character-model.js: builds the blocky people out of boxes, dresses them and
 * makes them walk. The player and the boss are both made here.
 *
 * A character stands with their feet at height 0 and looks towards negative z.
 */
(function () {
  "use strict";

  const { helpers, clothingPatterns, characterOptions, boxMaker, MagicShirtLights } = GemPlane;
  const { addBox, addJoint, paint, glowPaint } = boxMaker;

  const HIP_HEIGHT = 0.66;
  const CHEST_MIDDLE = 0.99;
  const SHOULDER_HEIGHT = 1.27;
  const NECK_HEIGHT = 1.34;

  const THROW_SECONDS = 0.38;

  /* Draws the face. Every pixel here becomes a small square on the head. */
  function drawFace(character) {
    const canvas = document.createElement("canvas");
    canvas.width = 36;
    canvas.height = 31;
    const pen = canvas.getContext("2d");

    const fill = (colour, across, down, width, height) => {
      pen.fillStyle = colour;
      pen.fillRect(across, down, width, height);
    };

    const skin = new THREE.Color(character.skin);
    const blush = "#" + skin.clone().lerp(new THREE.Color("#ff5f6d"), 0.35).getHexString();
    const mouth = "#" + skin.clone().lerp(new THREE.Color("#6b1f2a"), 0.75).getHexString();

    for (const eyeLeft of [6, 24]) {
      fill("#ffffff", eyeLeft, 12, 6, 8);
      fill(character.eyes, eyeLeft + 1, 13, 5, 7);
      fill("#16141a", eyeLeft + 2, 14, 3, 5);
      fill("#ffffff", eyeLeft + 2, 14, 2, 2);
      fill(character.browColour || character.hairColour, eyeLeft, 8, 6, 2);
    }

    // Eyelashes for the girl character.
    if (character.body === "girl") {
      fill("#16141a", 5, 11, 7, 1);
      fill("#16141a", 24, 11, 7, 1);
      fill("#16141a", 4, 12, 1, 2);
      fill("#16141a", 31, 12, 1, 2);
    }

    fill(blush, 4, 21, 5, 3);
    fill(blush, 27, 21, 5, 3);

    // A smile with turned-up corners.
    fill(mouth, 13, 23, 1, 1);
    fill(mouth, 22, 23, 1, 1);
    fill(mouth, 14, 24, 8, 2);
    fill("#ffffff", 15, 24, 6, 1);

    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    return texture;
  }

  /* Draws a big number for the back of the sports jersey. */
  function createNumberMaterial(colour) {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const pen = canvas.getContext("2d");
    pen.fillStyle = colour;

    // The number 7, drawn as blocks.
    pen.fillRect(14, 8, 36, 11);
    pen.fillRect(38, 19, 12, 12);
    pen.fillRect(30, 31, 12, 12);
    pen.fillRect(24, 43, 12, 14);

    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    return new THREE.MeshLambertMaterial({ map: texture, transparent: true });
  }

  class CharacterModel {
    constructor(character) {
      this.object = new THREE.Group();
      this.character = character;
      this.walkTime = 0;
      this.secondsPassed = Math.random() * 5;
      this.throwTimeLeft = 0;

      // 0 is standing and 1 is the jumping pose. It slides between the two.
      this.jumpPose = 0;
      this.isSitting = false;

      this.materials = {
        skin: paint(character.skin),
        hair: paint(character.hairColour),
        top: clothingPatterns.createClothMaterial(character.top),
        topSecond: paint(character.top.patternColour),
        bottoms: clothingPatterns.createClothMaterial(character.bottoms),
        bottomsSecond: paint(character.bottoms.patternColour),
        shoes: clothingPatterns.createClothMaterial(character.shoes),
        shoesSecond: paint(character.shoes.patternColour),
        white: paint("#f7f4ee"),
        dark: paint("#2b2d36"),
        gold: paint("#ffc629"),
      };

      this.buildLegs();
      this.buildBody();
      this.buildArms();
      this.buildHead();
      this.addTopDetails();
    }

    /* ----- Building the body ----- */

    /* Makes the legs, whatever is worn on them, and the shoes. Each leg hangs
       from a joint at the hip, so it can swing. */
    buildLegs() {
      const { type } = this.character.bottoms;
      const { skin, bottoms, bottomsSecond, shoes, shoesSecond } = this.materials;
      this.legs = [];

      for (const side of [-1, 1]) {
        const leg = addJoint(this.object, [side * 0.175, HIP_HEIGHT, 0]);
        this.legs.push(leg);

        const hasBareLegs = type === "shorts" || type === "skirt";
        if (hasBareLegs) addBox(leg, [0.27, 0.52, 0.29], [0, -0.28, 0], skin);
        if (type === "shorts") addBox(leg, [0.33, 0.32, 0.36], [0, -0.14, 0], bottoms);
        if (type === "trousers") addBox(leg, [0.31, 0.54, 0.33], [0, -0.27, 0], bottoms);
        if (type === "cargo") {
          addBox(leg, [0.34, 0.54, 0.38], [0, -0.27, 0], bottoms);
          addBox(leg, [0.08, 0.18, 0.22], [side * 0.19, -0.26, 0], bottomsSecond);
        }

        const isBoots = this.character.shoes.type === "boots";
        const shoeHeight = isBoots ? 0.27 : 0.15;
        addBox(leg, [0.34, shoeHeight, 0.36], [0, -HIP_HEIGHT + 0.05 + shoeHeight / 2, 0], shoes);
        addBox(leg, [0.34, 0.12, 0.14], [0, -HIP_HEIGHT + 0.11, -0.23], shoes);
        addBox(leg, [0.36, 0.06, 0.5], [0, -HIP_HEIGHT + 0.03, -0.06], shoesSecond);
        if (isBoots) addBox(leg, [0.37, 0.06, 0.39], [0, -HIP_HEIGHT + 0.32, 0], shoesSecond);
      }

      // The top of the trousers joins the two legs together.
      addBox(this.object, [0.68, 0.12, 0.38], [0, HIP_HEIGHT, 0], bottoms);
      if (type === "skirt") {
        addBox(this.object, [0.74, 0.16, 0.46], [0, HIP_HEIGHT - 0.08, 0], bottoms);
        addBox(this.object, [0.84, 0.16, 0.56], [0, HIP_HEIGHT - 0.22, 0], bottoms);
      }
    }

    /* Makes the chest. A tank top shows skin at the shoulders; the others
       cover it. */
    buildBody() {
      const { skin, top } = this.materials;
      this.body = addJoint(this.object, [0, 0, 0]);

      if (this.character.top.type === "tankTop") {
        addBox(this.body, [0.66, 0.64, 0.38], [0, CHEST_MIDDLE, 0], skin);
        addBox(this.body, [0.7, 0.46, 0.42], [0, CHEST_MIDDLE - 0.11, 0], top);
        for (const side of [-1, 1]) addBox(this.body, [0.13, 0.24, 0.42], [side * 0.2, CHEST_MIDDLE + 0.23, 0], top);
      } else {
        addBox(this.body, [0.7, 0.66, 0.42], [0, CHEST_MIDDLE, 0], top);
      }
      addBox(this.body, [0.3, 0.08, 0.28], [0, NECK_HEIGHT - 0.02, 0], skin);
    }

    /* Makes the arms, with sleeves as long as the chosen top has. They hang
       from joints at the shoulders. */
    buildArms() {
      const { sleeves } = characterOptions.tops[this.character.top.type];
      const { skin, top } = this.materials;
      this.arms = [];

      for (const side of [-1, 1]) {
        const arm = addJoint(this.object, [side * 0.47, SHOULDER_HEIGHT, 0]);
        this.arms.push(arm);
        addBox(arm, [0.21, 0.6, 0.25], [0, -0.26, 0], skin);
        if (sleeves === "short") addBox(arm, [0.26, 0.28, 0.31], [0, -0.09, 0], top);
        if (sleeves === "long") addBox(arm, [0.26, 0.48, 0.31], [0, -0.19, 0], top);
      }
    }

    /* Makes the head, face, nose, ears and hair. */
    buildHead() {
      const { skin, hair } = this.materials;
      this.head = addJoint(this.object, [0, NECK_HEIGHT, 0]);
      addBox(this.head, [0.72, 0.62, 0.62], [0, 0.31, 0], skin);

      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(0.72, 0.62),
        new THREE.MeshLambertMaterial({ map: drawFace(this.character), transparent: true })
      );
      face.position.set(0, 0.31, -0.313);
      face.rotation.y = Math.PI;
      this.head.add(face);

      addBox(this.head, [0.1, 0.09, 0.06], [0, 0.23, -0.33], skin);
      for (const side of [-1, 1]) addBox(this.head, [0.05, 0.13, 0.12], [side * 0.375, 0.28, -0.02], skin);

      for (const [width, height, depth, x, y, z] of characterOptions.hairStyles[this.character.hairStyle].boxes) {
        addBox(this.head, [width, height, depth], [x, y, z], hair);
      }
    }

    /* ----- The parts that make each top different ----- */

    /* Adds the special parts of whichever top is being worn. */
    addTopDetails() {
      const addDetails = {
        magicShirt: () => this.addMagicShirt(),
        hoodie: () => this.addHoodie(),
        jacket: () => this.addJacket(),
        explorerVest: () => this.addExplorerVest(),
        jersey: () => this.addJersey(),
        sweater: () => this.addSweater(),
        heroTop: () => this.addHeroTop(),
        tShirt: () => this.addCollar(),
        longSleeve: () => this.addButtons(),
      }[this.character.top.type];

      if (addDetails) addDetails();
    }

    /* Puts a band of colour round the end of both sleeves. */
    addCuffs(material, height = -0.4) {
      for (const arm of this.arms) addBox(arm, [0.28, 0.07, 0.33], [0, height, 0], material);
    }

    /* Adds a neat collar in the second colour. */
    addCollar() {
      addBox(this.body, [0.44, 0.06, 0.38], [0, NECK_HEIGHT - 0.03, 0], this.materials.topSecond);
    }

    /* Adds a collar, cuffs and a row of buttons, for the long-sleeve shirt. */
    addButtons() {
      this.addCollar();
      this.addCuffs(this.materials.topSecond);
      for (const height of [0.8, 0.94, 1.08, 1.22]) {
        addBox(this.body, [0.05, 0.05, 0.03], [0, height, -0.22], this.materials.topSecond);
      }
    }

    /* The magic shirt has shining edges, a faint glow and floating lights. */
    addMagicShirt() {
      const lightColour = this.character.top.patternColour;
      const shine = glowPaint(lightColour);
      this.materials.shine = shine;

      this.materials.top.emissive = new THREE.Color(lightColour);
      this.materials.top.emissiveMap = this.materials.top.map;

      addBox(this.body, [0.48, 0.05, 0.4], [0, NECK_HEIGHT - 0.03, 0], shine);
      addBox(this.body, [0.72, 0.04, 0.44], [0, 0.69, 0], shine);
      for (const arm of this.arms) addBox(arm, [0.275, 0.045, 0.325], [0, -0.41, 0], shine);

      this.magicLights = new MagicShirtLights(lightColour);
      this.object.add(this.magicLights.object);
    }

    /* Adds a hood, a front pocket and two white strings. */
    addHoodie() {
      const { top, topSecond } = this.materials;
      addBox(this.body, [0.62, 0.3, 0.2], [0, NECK_HEIGHT - 0.02, 0.29], top);
      addBox(this.body, [0.46, 0.18, 0.06], [0, NECK_HEIGHT + 0.03, 0.4], topSecond);
      addBox(this.body, [0.56, 0.1, 0.46], [0, NECK_HEIGHT - 0.03, 0], top);
      addBox(this.body, [0.44, 0.2, 0.06], [0, 0.82, -0.22], topSecond);
      for (const side of [-1, 1]) addBox(this.body, [0.04, 0.24, 0.03], [side * 0.1, 1.17, -0.23], this.materials.white);
      this.addCuffs(topSecond);
    }

    /* Adds an open front with a zip, a white shirt behind it, and pockets. */
    addJacket() {
      const { topSecond, white, gold } = this.materials;
      addBox(this.body, [0.2, 0.62, 0.03], [0, CHEST_MIDDLE, -0.21], white);
      for (const side of [-1, 1]) {
        addBox(this.body, [0.05, 0.64, 0.05], [side * 0.12, CHEST_MIDDLE, -0.22], topSecond);
        addBox(this.body, [0.16, 0.03, 0.04], [side * 0.24, 0.84, -0.22], topSecond);
      }
      addBox(this.body, [0.52, 0.12, 0.42], [0, NECK_HEIGHT - 0.02, 0.03], topSecond);
      addBox(this.body, [0.05, 0.07, 0.04], [0.12, 1.04, -0.25], gold);
      addBox(this.body, [0.72, 0.08, 0.44], [0, 0.7, 0], topSecond);
      this.addCuffs(topSecond);
    }

    /* Adds a padded vest with pockets on the front and a pack on the back. */
    addExplorerVest() {
      const { top, topSecond, gold } = this.materials;

      // The vest is worn over a shirt in the second colour.
      for (const arm of this.arms) addBox(arm, [0.27, 0.29, 0.32], [0, -0.09, 0], topSecond);
      addBox(this.body, [0.76, 0.6, 0.5], [0, CHEST_MIDDLE + 0.01, 0], top);
      addBox(this.body, [0.16, 0.6, 0.02], [0, CHEST_MIDDLE + 0.01, -0.255], topSecond);
      for (const side of [-1, 1]) {
        addBox(this.body, [0.2, 0.15, 0.06], [side * 0.23, 1.12, -0.27], topSecond);
        addBox(this.body, [0.22, 0.17, 0.06], [side * 0.23, 0.86, -0.27], topSecond);
        addBox(this.body, [0.04, 0.04, 0.03], [side * 0.23, 1.13, -0.31], gold);
      }
      addBox(this.body, [0.52, 0.44, 0.18], [0, 1.02, 0.33], topSecond);
      addBox(this.body, [0.4, 0.14, 0.05], [0, 0.94, 0.44], top);
    }

    /* Adds side stripes and a number on the front and back. */
    addJersey() {
      const { topSecond } = this.materials;
      this.addCollar();
      for (const arm of this.arms) addBox(arm, [0.275, 0.07, 0.325], [0, -0.17, 0], topSecond);
      for (const side of [-1, 1]) addBox(this.body, [0.07, 0.62, 0.43], [side * 0.325, CHEST_MIDDLE, 0], topSecond);

      const numberMaterial = createNumberMaterial(this.character.top.patternColour);
      const backNumber = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), numberMaterial);
      backNumber.position.set(0, CHEST_MIDDLE + 0.03, 0.216);
      this.body.add(backNumber);

      const frontNumber = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), numberMaterial);
      frontNumber.position.set(0.12, CHEST_MIDDLE + 0.14, -0.216);
      frontNumber.rotation.y = Math.PI;
      this.body.add(frontNumber);
    }

    /* Adds a chunky body, a rolled neck and thick edges. */
    addSweater() {
      const { top, topSecond } = this.materials;
      addBox(this.body, [0.76, 0.52, 0.48], [0, CHEST_MIDDLE + 0.03, 0], top);
      addBox(this.body, [0.78, 0.1, 0.5], [0, 0.73, 0], topSecond);
      addBox(this.body, [0.54, 0.13, 0.46], [0, NECK_HEIGHT - 0.01, 0], topSecond);
      this.addCuffs(topSecond, -0.38);
    }

    /* Adds a cape that swings, a belt and a gem badge. */
    addHeroTop() {
      const { topSecond, gold } = this.materials;
      this.cape = addJoint(this.body, [0, NECK_HEIGHT - 0.04, 0.24]);
      addBox(this.cape, [0.66, 0.5, 0.05], [0, -0.25, 0.01], topSecond);
      addBox(this.cape, [0.76, 0.5, 0.05], [0, -0.72, 0.03], topSecond);
      addBox(this.body, [0.6, 0.09, 0.44], [0, NECK_HEIGHT - 0.03, 0.02], topSecond);
      addBox(this.body, [0.72, 0.09, 0.44], [0, 0.72, 0], topSecond);
      addBox(this.body, [0.15, 0.11, 0.05], [0, 0.72, -0.22], gold);

      // A gem-shaped badge on the chest.
      addBox(this.body, [0.28, 0.1, 0.03], [0, 1.16, -0.22], gold);
      addBox(this.body, [0.18, 0.08, 0.03], [0, 1.07, -0.22], gold);
      addBox(this.body, [0.08, 0.07, 0.03], [0, 1.0, -0.22], gold);
      this.addCuffs(topSecond);
    }

    /* ----- Moving ----- */

    /* Swings the right arm over, as if throwing. */
    playThrow() {
      this.throwTimeLeft = THROW_SECONDS;
    }

    /* Bends the legs forward, for sitting in the plane and the mech suit. */
    sitDown() {
      this.isSitting = true;
      for (const leg of this.legs) leg.rotation.x = 1.45;
    }

    /*
     * Moves the arms and legs. "speed" is how fast the character is walking and
     * "isInAir" is true during a jump.
     */
    update(seconds, { speed = 0, isInAir = false } = {}) {
      this.secondsPassed += seconds;
      this.walkTime += seconds * Math.min(speed, 12) * 1.35;

      const breathing = Math.sin(this.secondsPassed * 2.2);
      // Slide into and out of the jumping pose. Changing it at once would make
      // the arms and legs snap each time the player steps off a block.
      this.jumpPose = helpers.easeTowards(this.jumpPose, isInAir ? 1 : 0, 11, seconds);
      const walkSwing = Math.sin(this.walkTime) * Math.min(1, speed / 6) * 0.85;
      const swing = helpers.blend(walkSwing, 0.5, this.jumpPose);

      if (!this.isSitting) {
        this.legs[0].rotation.x = swing;
        this.legs[1].rotation.x = helpers.blend(-walkSwing, -0.35, this.jumpPose);
      }

      this.arms[0].rotation.x = this.isSitting ? 0.9 : -swing * 0.9;
      this.arms[1].rotation.x = this.isSitting ? 0.9 : swing * 0.9;
      const armsOut = helpers.blend(0.05 + breathing * 0.02, 0.55, this.jumpPose);
      this.arms[0].rotation.z = -armsOut;
      this.arms[1].rotation.z = armsOut;

      this.updateThrow(seconds);

      this.head.rotation.z = breathing * 0.012;
      if (this.cape) this.cape.rotation.x = -(0.08 + Math.min(speed, 12) * 0.075 + breathing * 0.03);

      if (this.magicLights) {
        this.magicLights.update(seconds);
        this.materials.top.emissiveIntensity = 0.28 + Math.sin(this.secondsPassed * 2.6) * 0.1;
      }
    }

    /* Lifts the right arm, brings it over, then hands it back to the walk. */
    updateThrow(seconds) {
      if (this.throwTimeLeft <= 0) return;
      this.throwTimeLeft = Math.max(0, this.throwTimeLeft - seconds);

      const timeLeft = this.throwTimeLeft;
      const timeGone = THROW_SECONDS - timeLeft;
      const throwAngle = helpers.blend(0.4, 3, timeLeft / THROW_SECONDS);

      // Fade the throw in and out, so the arm never jumps to a new place.
      const strength = helpers.smoothStep(Math.min(timeGone / 0.09, timeLeft / 0.14));
      const arm = this.arms[1];
      arm.rotation.x = helpers.blend(arm.rotation.x, throwAngle, strength);
    }

    /* Takes the character away and frees the memory it used. */
    dispose() {
      this.object.removeFromParent();
      helpers.disposeObject(this.object);
      for (const material of Object.values(this.materials)) material.dispose();
    }
  }

  /* Makes the boss: a big blue suit, a gold tie, a moustache and a hard hat. */
  function createBoss() {
    const boss = new CharacterModel({
      body: "boy",
      skin: "#e0a27c",
      eyes: "#3a2417",
      hairStyle: "short",
      hairColour: "#c9ccd4",
      browColour: "#8d9099",
      top: { type: "jacket", colour: "#33457a", pattern: "stripesDown", patternColour: "#46598f" },
      bottoms: { type: "trousers", colour: "#33457a", pattern: "stripesDown", patternColour: "#46598f" },
      shoes: { type: "trainers", colour: "#3b2a22", pattern: "plain", patternColour: "#221814" },
    });

    const hat = paint("#ffc629");
    addBox(boss.head, [0.84, 0.24, 0.76], [0, 0.74, 0], hat);
    addBox(boss.head, [0.9, 0.06, 0.96], [0, 0.63, -0.06], hat);
    addBox(boss.head, [0.16, 0.08, 0.8], [0, 0.89, 0], hat);
    addBox(boss.head, [0.2, 0.14, 0.04], [0, 0.76, -0.39], glowPaint("#6fe9ff"));

    const moustache = paint("#a4a7b1");
    addBox(boss.head, [0.4, 0.09, 0.08], [0, 0.15, -0.34], moustache);
    for (const side of [-1, 1]) addBox(boss.head, [0.1, 0.1, 0.08], [side * 0.22, 0.11, -0.34], moustache);

    addBox(boss.body, [0.09, 0.42, 0.03], [0, 1.06, -0.235], paint("#ffb300"));
    boss.object.scale.set(1.28, 1.16, 1.28);
    return boss;
  }

  GemPlane.CharacterModel = CharacterModel;
  GemPlane.createBoss = createBoss;
})();
