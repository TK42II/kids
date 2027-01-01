/*
 * factory-screen.js: inside the factory. The player presses each of the five
 * rare gems, and each one builds a different part of the mech suit.
 */
(function () {
  "use strict";

  const {
    config, helpers, story, sound, gemModels, vehicleModels, boxMaker, Effects, CharacterModel,
  } = GemPlane;
  const { addBox, addJoint, paint, glowPaint } = boxMaker;

  const GEM_FLIGHT_SECONDS = 0.8;
  const PART_FLIGHT_SECONDS = 1.1;

  /* What each gem builds, and which way that part flies in from. */
  const PART_PLANS = {
    diamond: { partName: "body", message: "The diamond is the suit's heart!", from: [0, 7, 0] },
    snow: { partName: "shoulders", message: "Sapphires keep the shoulders cool!", from: [0, 5, 6] },
    lava: { partName: "blasters", message: "Rubies power two spinning blasters!", from: [0, 2, -9] },
    grass: { partName: "legs", message: "Emeralds put a spring in its step!", from: [0, -4.5, 0] },
    desert: { partName: "headlights", message: "Yellow gems light the way!", from: [0, 9, 0] },
  };

  class FactoryScreen {
    constructor(game) {
      this.game = game;
      this.secondsPassed = 0;
      this.jobs = [];
      this.partsFinished = 0;
      this.secondsUntilExit = null;

      this.panel = document.getElementById("factory");
      this.message = document.getElementById("factory-message");
      this.gemRow = document.getElementById("factory-gems");
      this.panel.hidden = false;
      this.message.textContent = "Press each gem to build a part of the mech suit!";

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
      this.buildRoom();
      this.buildMech();
      this.addGemButtons();
      this.resize();

      // The effects need a floor to bounce on. Here it is simply height zero.
      this.effects = new Effects(this.scene, { isSolid: (x, y) => y < 0 });
      GemPlane.music.setMood("diamond", true);
    }

    /* ----- Setting up ----- */

    /* Makes the room: lights, floor, walls, platform and robot arms. */
    buildRoom() {
      this.scene.background = new THREE.Color("#1b2233");
      this.scene.fog = new THREE.Fog("#1b2233", 22, 50);
      this.scene.add(new THREE.HemisphereLight("#dfe9ff", "#8d8078", 0.92));

      const lamp = new THREE.SpotLight("#fff0d0", 1.1, 90, 0.8, 0.5);
      lamp.position.set(-5, 15, -11);
      lamp.castShadow = true;
      lamp.shadow.mapSize.set(2048, 2048);
      lamp.shadow.normalBias = 0.03;
      this.scene.add(lamp, lamp.target);

      const floorLight = paint("#5a6478");
      const floorDark = paint("#4b5467");
      for (let across = -7; across <= 7; across += 1) {
        for (let along = -5; along <= 7; along += 1) {
          addBox(this.scene, [2, 0.4, 2], [across * 2, -0.2, along * 2], (across + along) % 2 ? floorLight : floorDark);
        }
      }

      this.addWalls();
      this.addTurntable();
      this.addRobotArms();
    }

    /* Makes the back wall with its beams and windows, and some crates. */
    addWalls() {
      const wall = paint("#8290ad");
      const beam = paint("#ff8a1f");
      const lit = glowPaint("#ffe9a0");
      for (let across = -5; across <= 5; across += 1) {
        addBox(this.scene, [2.9, 12, 0.6], [across * 3, 6, 13], wall);
        addBox(this.scene, [0.4, 12, 0.9], [across * 3 + 1.5, 6, 12.8], beam);
        addBox(this.scene, [1.6, 1.4, 0.2], [across * 3, 8.5, 12.65], lit);
      }

      // Stripes along the bottom of the wall.
      for (let across = -16; across <= 16; across += 1) {
        const stripe = paint(across % 2 ? "#ffc629" : "#2a2c33");
        addBox(this.scene, [1, 0.8, 0.2], [across, 0.6, 12.6], stripe);
      }

      // Crates, for a lived-in look.
      const crate = paint("#c1935a");
      const crateEdge = paint("#7b5436");
      for (const [x, y, z, size] of [[-9, 0.9, 8, 1.8], [-7.1, 0.8, 9, 1.6], [-8.6, 2.5, 8.2, 1.4], [9, 1, 9, 2], [7.2, 0.7, 7.4, 1.4]]) {
        addBox(this.scene, [size, size, size], [x, y, z], crate);
        addBox(this.scene, [size * 1.04, size * 0.16, size * 1.04], [x, y, z], crateEdge);
      }
    }

    /* The round platform that slowly turns the mech. */
    addTurntable() {
      this.turntable = addJoint(this.scene, [0, 0, 0]);
      addBox(this.turntable, [5.4, 0.3, 3.4], [0, 0.15, 0], paint("#8b97ab"));
      addBox(this.turntable, [3.4, 0.3, 5.4], [0, 0.15, 0], paint("#8b97ab"));
      addBox(this.turntable, [4.6, 0.32, 4.6], [0, 0.15, 0], paint("#aab4c4"));
      for (const [x, z] of [[2.1, 2.1], [-2.1, 2.1], [2.1, -2.1], [-2.1, -2.1]]) {
        addBox(this.turntable, [0.3, 0.1, 0.3], [x, 0.36, z], glowPaint("#6fe9ff"));
      }
    }

    /* Two big robot arms that nod as they work. */
    addRobotArms() {
      const yellow = paint("#ffc629");
      const dark = paint("#2f3440");
      this.robotArms = [-1, 1].map((side) => {
        const base = addJoint(this.scene, [side * 5.6, 0, 2.5]);
        addBox(base, [1.6, 1, 1.6], [0, 0.5, 0], dark);
        const lowerArm = addJoint(base, [0, 1, 0]);
        addBox(lowerArm, [0.7, 3.6, 0.7], [0, 1.8, 0], yellow);
        const upperArm = addJoint(lowerArm, [0, 3.6, 0]);
        addBox(upperArm, [0.9, 0.9, 0.9], [0, 0, 0], dark);
        addBox(upperArm, [2.6, 0.5, 0.5], [-side * 1.3, 0, 0], yellow);
        addBox(upperArm, [0.2, 0.7, 0.2], [-side * 2.6, -0.4, 0.2], dark);
        addBox(upperArm, [0.2, 0.7, 0.2], [-side * 2.6, -0.4, -0.2], dark);
        return { side, lowerArm, upperArm };
      });
    }

    /* Makes the mech with every part hidden, ready to be built. */
    buildMech() {
      this.mech = vehicleModels.createMech();
      this.mech.object.position.y = 0.3;
      this.turntable.add(this.mech.object);
      for (const part of Object.values(this.mech.parts)) part.visible = false;
    }

    /* Makes one button for each rare gem. */
    addGemButtons() {
      const buttons = Object.keys(PART_PLANS).map((biomeKey) => {
        const { gemName, gemColours } = config.biomes[biomeKey];
        const button = document.createElement("button");
        const picture = document.createElement("canvas");
        gemModels.drawGemPicture(picture, gemColours.rare, true);
        picture.setAttribute("aria-hidden", "true");

        button.type = "button";
        button.append(picture, `Build ${PART_PLANS[biomeKey].partName}`);
        button.title = `Use the rare ${gemName}`;
        button.addEventListener("click", () => {
          button.disabled = true;
          this.useGem(biomeKey);
        });
        return button;
      });
      this.gemRow.replaceChildren(...buttons);
    }

    /* Fits the view to the window, standing further back when it is narrow. */
    resize() {
      const aspect = window.innerWidth / window.innerHeight;
      this.camera.aspect = aspect;
      const distance = aspect < 1.2 ? 17 : 12.5;
      this.camera.position.set(0, 4.4, -distance);
      this.camera.lookAt(0, 2.1, 0);
      this.camera.updateProjectionMatrix();
    }

    /* ----- Building ----- */

    /* Sends a gem flying to the platform. Its part follows close behind. */
    useGem(biomeKey) {
      const gem = gemModels.createFind("rare", biomeKey);
      const spread = Object.keys(PART_PLANS).indexOf(biomeKey) - 2;
      const start = new THREE.Vector3(-spread * 1.6, 0.4, -7.5);
      gem.position.copy(start);
      this.scene.add(gem);
      this.jobs.push({ biomeKey, gem, start, age: 0, hasGemArrived: false });
      this.message.textContent = PART_PLANS[biomeKey].message;
      sound.play("rareAppears");
    }

    /* Moves one gem to the platform, then brings in the part it builds. */
    updateJob(job, seconds) {
      job.age += seconds;
      const colour = config.biomes[job.biomeKey].gemColours.rare;
      const middle = new THREE.Vector3(0, 2.6, 0);

      if (!job.hasGemArrived) {
        const progress = helpers.smoothStep(job.age / GEM_FLIGHT_SECONDS);
        job.gem.position.lerpVectors(job.start, middle, progress);
        job.gem.position.y += Math.sin(progress * Math.PI) * 1.6;
        job.gem.rotation.y += seconds * 9;
        job.gem.scale.setScalar(1 - progress * 0.55);
        this.effects.sparkle(job.gem.position, colour, 2, 2);
        if (progress < 1) return;

        job.hasGemArrived = true;
        job.age = 0;
        this.scene.remove(job.gem);
        helpers.disposeObject(job.gem);
        this.mech.parts[job.biomeKey].visible = true;
        this.effects.sparkle(middle, colour, 45, 10);
        sound.play("powerUp");
      }
      this.flyPartIntoPlace(job, colour);
    }

    /* Slides a part of the suit in from outside until it clangs into place. */
    flyPartIntoPlace(job, colour) {
      const progress = Math.min(1, job.age / PART_FLIGHT_SECONDS);
      const part = this.mech.parts[job.biomeKey];
      const distanceLeft = Math.pow(1 - progress, 2.2);
      part.position.set(...PART_PLANS[job.biomeKey].from).multiplyScalar(distanceLeft);
      if (progress < 1) return;

      sound.play("clang");
      this.effects.sparkle({ x: 0, y: 2.4, z: 0 }, "#ffd23f", 30, 9);
      this.effects.sparkle({ x: 0, y: 2.4, z: 0 }, colour, 20, 12);
      this.effects.shake = 0.12;
      this.jobs.splice(this.jobs.indexOf(job), 1);
      this.partsFinished += 1;
      if (this.partsFinished === Object.keys(PART_PLANS).length) this.finishMech();
    }

    /* The suit is complete, so the player climbs in. */
    finishMech() {
      this.message.textContent = "MECH SUIT COMPLETE!";
      this.gemRow.replaceChildren();

      this.pilot = new CharacterModel(this.game.progress.character);
      this.pilot.sitDown();
      this.mech.seat.add(this.pilot.object);

      this.effects.confetti(new THREE.Vector3(0, 3, -2), 140);
      sound.play("collectRare");
      this.secondsUntilExit = 5;
      this.game.progress.stage = "destroy";
      this.game.progress.parkedAt.mech = "diamond";
      this.game.saveProgress();
    }

    /* ----- Every frame ----- */

    /* Runs the building work, and leaves the factory when the suit is done. */
    update(seconds) {
      this.secondsPassed += seconds;
      for (const job of this.jobs.slice()) this.updateJob(job, seconds);

      // Rock from side to side, so the front stays in view.
      this.turntable.rotation.y = Math.sin(this.secondsPassed * 0.5) * 0.55;
      for (const { side, lowerArm, upperArm } of this.robotArms) {
        const nod = Math.sin(this.secondsPassed * 1.7 + side);
        lowerArm.rotation.z = side * (0.12 + nod * 0.1);
        upperArm.rotation.z = -side * (0.2 + nod * 0.18);
      }

      this.effects.update(seconds);
      this.camera.position.x = helpers.randomBetween(-1, 1) * this.effects.shake;

      if (this.secondsUntilExit === null) return;
      this.pilot.update(seconds);
      for (const barrelRing of this.mech.barrels) barrelRing.rotation.z += seconds * 16;
      this.secondsUntilExit -= seconds;
      if (this.secondsUntilExit > 0) return;

      this.secondsUntilExit = null;
      this.game.goTo("world", { biomeKey: "diamond", arrivalLines: story.MECH_READY_LINES, arrivingIn: "mech" });
    }

    /* Draws the scene. */
    render(renderer) {
      renderer.render(this.scene, this.camera);
    }

    handleAction() {}
    handleMousePress() {}

    /* Tidies up when the player leaves the factory. */
    leave() {
      this.panel.hidden = true;
      if (this.pilot) this.pilot.dispose();
      helpers.disposeObject(this.scene);
    }
  }

  GemPlane.FactoryScreen = FactoryScreen;
})();
