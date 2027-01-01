/*
 * world-screen.js: exploring a biome, on foot or in the mech suit. This file
 * brings the world, player, bombs, gems and boss together each frame.
 */
(function () {
  "use strict";

  const {
    config, helpers, story, sound, gemModels, worldBuilder, boxMaker,
    WorldMesh, Scenery, Effects, Demolition, Bombs, Finds, CameraRig, Player, Jet, Mech, movement,
  } = GemPlane;

  /* The keys listed in the corner. They depend on what the player is in. */
  const SHARED_CONTROLS = [["M", "sound on or off"], ["Esc", "menu"]];
  const CONTROLS = {
    onFoot: [
      ["Mouse", "look around and aim"], ["Click", "throw a bomb"], ["W A S D", "walk"], ["Shift", "run"],
      ["Space", "jump"], ["E", "talk, use and get in"], ...SHARED_CONTROLS,
    ],
    jet: [["Mouse", "look around"], ["E", "get out"], ["F", "fly to another plane"], ...SHARED_CONTROLS],
    mech: [
      ["Mouse", "look around and aim"], ["Hold click", "FIRE!"], ["Right click or R", "BIG rocket"], ["W A S D", "stomp"],
      ["Shift", "charge"], ["Hold Space", "fly"], ["E", "get out"], ["F", "fly to another plane"], ...SHARED_CONTROLS,
    ],
  };
  const VEHICLE_NAMES = { jet: "jet", mech: "mech suit" };
  const PLAYER_CAMERA_VIEW = { above: 1.75, behind: config.camera.behindPlayer, toTheSide: 0.75 };

  /* Directions to try when getting out, as turns away from the camera's side:
     first a little to the left, then further and further round both ways. */
  const TURNS_TO_TRY = [-0.5, 0, 0.5, -1, 1, -1.5, 1.5, -2, 2, -2.5, 2.5, 3.1];

  const USE_DISTANCE = { boss: 3.6, factory: 11 };
  const FACTORY_BUILD_SECONDS = 5;

  class WorldScreen {
    /*
     * "isTitleView" shows the world behind the title, with no player.
     * "arrivalLines" is something the boss says as soon as we arrive.
     * "arrivingIn" is the vehicle that has just flown here: "jet" or "mech".
     */
    constructor(game, { biomeKey, isTitleView = false, arrivalLines = null, arrivingIn = null }) {
      this.game = game;
      this.progress = game.progress;
      this.biomeKey = biomeKey;
      this.isTitleView = isTitleView;
      this.isPaused = false;
      this.secondsPassed = 0;
      this.fireworkSecondsLeft = 0;
      this.lastWarmthDistance = null;
      this.factoryBlocksToPlace = null;
      this.isFlat = false;
      this.bossJumpTime = 0;
      this.nextBossComplaint = 0;
      this.vehicles = {};
      this.vehicleName = null;
      this.secondsUntilMap = null;
      this.secondsUntilPlantCheck = 0;

      this.isMechTime = !isTitleView && story.hasReached(this.progress, "destroy");
      this.hasFactory = !isTitleView && biomeKey === "diamond" && story.hasReached(this.progress, "craft-mech");

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(config.camera.fieldOfView, 1, 0.08, 500);
      this.resize();

      this.world = worldBuilder.buildWorld(biomeKey, {
        worldSeed: this.progress.worldSeed,
        hasFactory: this.hasFactory,
        isMechTime: this.isMechTime,
      });
      if (this.isMechTime) this.restoreDamage();

      this.worldMesh = new WorldMesh(this.world);
      this.scene.add(this.worldMesh.group);
      this.scenery = new Scenery(this.scene, this.world, biomeKey);
      this.effects = new Effects(this.scene, this.world);
      this.demolition = new Demolition(this.world, this.effects);
      this.cameraRig = new CameraRig(this.camera, this.world);

      this.addBoss();
      this.addMarkers();
      GemPlane.music.setMood(biomeKey, this.isMechTime);

      if (isTitleView) return;
      this.startPlaying(arrivalLines, arrivingIn);
    }

    /* ----- Setting up ----- */

    /* Removes everything that was already destroyed on an earlier visit. */
    restoreDamage() {
      const damage = this.progress.destruction[this.biomeKey];
      if (!damage) return;
      this.isFlat = damage.percent >= 100;

      this.world.structures.forEach((structure, structureNumber) => {
        const isGone = damage.percent >= 100 || damage.structures.includes(structureNumber);
        if (isGone) this.world.removeStructure(structureNumber);
      });
    }

    /* Finds the point on the ground at one of the world's named places. */
    pointAt({ x, z }) {
      const floor = this.world.standingHeight(Math.floor(x), Math.floor(z));
      return new THREE.Vector3(x, floor === null ? config.world.groundLevel + 1 : floor, z);
    }

    /* Puts the boss outside the office. They only live on the diamond plane. */
    addBoss() {
      if (this.biomeKey !== "diamond") return;
      this.boss = GemPlane.createBoss();
      this.boss.object.position.copy(this.pointAt(this.world.places.boss));
      this.boss.object.rotation.y = Math.PI;
      this.scene.add(this.boss.object);
    }

    /*
     * Puts the jet and the mech suit where they were left, if they are here.
     * The one that has just flown in comes down from the sky.
     */
    addVehicles(arrivingIn) {
      const { parkedAt } = this.progress;
      const isJetHere = story.hasReached(this.progress, "collect-gems") && parkedAt.jet === this.biomeKey;
      const isMechHere = this.isMechTime && parkedAt.mech === this.biomeKey;

      if (isJetHere) this.addJet(arrivingIn === "jet" ? 9 : 0);
      if (!isMechHere) return;

      if (arrivingIn === "mech") this.progress.mechSpot = null;
      const landingPoint = this.findMechSpot();
      const isFlyingIn = !this.progress.mechSpot;
      this.vehicles.mech = new Mech(this.scene, this.world, this.effects, this.demolition, landingPoint, isFlyingIn);
    }

    /* Brings the jet down onto the landing pad from a height. */
    addJet(dropHeight) {
      this.vehicles.jet = new Jet(this.scene, this.pointAt(this.world.places.plane), dropHeight);
    }

    /*
     * Chooses where the mech suit stands. That is where it was left, or the
     * landing pad. When the jet is on the pad, it is a clear spot beside it.
     */
    findMechSpot() {
      const pad = this.world.places.plane;
      const { mechSpot } = this.progress;
      if (mechSpot) {
        const floor = this.world.floorBelow(mechSpot.x, this.world.height - 1, mechSpot.z);
        return new THREE.Vector3(mechSpot.x, floor, mechSpot.z);
      }
      if (!this.vehicles.jet) return this.pointAt(pad);

      for (let eighth = 0; eighth < 8; eighth += 1) {
        const angle = (eighth / 8) * Math.PI * 2;
        const spot = { x: pad.x + Math.sin(angle) * 8, z: pad.z + Math.cos(angle) * 8 };
        const floor = this.world.standingHeight(Math.floor(spot.x), Math.floor(spot.z));
        if (floor === null) continue;

        const isClear = !movement.isBlocked(this.world, spot.x, floor + 1, spot.z, config.mech);
        if (isClear) return new THREE.Vector3(spot.x, floor, spot.z);
      }
      return this.pointAt(pad);
    }

    /* Makes the bouncing yellow arrow, and beams for the last things standing. */
    addMarkers() {
      const { addBox, glowPaint } = boxMaker;
      const yellow = glowPaint("#ffc629");
      this.arrow = new THREE.Group();
      addBox(this.arrow, [0.3, 0.6, 0.3], [0, 0.75, 0], yellow);
      addBox(this.arrow, [0.9, 0.22, 0.3], [0, 0.38, 0], yellow);
      addBox(this.arrow, [0.6, 0.22, 0.3], [0, 0.18, 0], yellow);
      addBox(this.arrow, [0.28, 0.22, 0.3], [0, -0.02, 0], yellow);
      this.arrow.traverse((part) => { part.castShadow = false; });
      this.arrow.visible = false;
      this.scene.add(this.arrow);

      this.beacons = new Map();
    }

    /* Puts the player in the world, on foot or in a vehicle, and joins
       everything together. */
    startPlaying(arrivalLines, arrivingIn) {
      const { hud, input } = this.game;
      this.progress.currentBiome = this.biomeKey;

      this.player = new Player(this.scene, this.world, this.progress.character, this.pointAt(this.world.places.start));
      this.hero = this.player;
      this.addVehicles(arrivingIn);

      this.finds = new Finds(this.scene, this.world, this.effects, this.biomeKey, {
        hasRareGem: !this.progress.raresFound[this.biomeKey],
      });
      this.finds.onCollect = (kind) => this.collectFind(kind);

      this.bombs = new Bombs(this.scene, this.world, this.effects);
      this.bombs.onExplode = (point) => this.explodeBomb(point);
      this.demolition.onStructureDestroyed = () => this.saveDamage();

      hud.setVisible(true);
      hud.showDestruction(this.isMechTime ? this.currentDestruction() : null);
      this.showControls();
      this.refreshHud();
      input.takeMouseMovement();

      // The finale starts in the suit. Arriving means you are still inside.
      const startsIn = arrivingIn || (this.vehicles.mech ? "mech" : null);
      if (startsIn) this.getIn(startsIn);
      if (arrivingIn === "jet") this.cameraRig.yaw = this.vehicles.jet.facing;

      if (arrivalLines) this.game.dialogue.show(arrivalLines);
      else hud.showBanner(config.biomes[this.biomeKey].name, story.describeObjective(this.progress, this.biomeKey), "#ffc629");
    }

    /* ----- Getting in and out ----- */

    /*
     * "hero" is whatever the player controls right now: their character, the
     * jet or the mech suit. The character is hidden while they are in a vehicle,
     * because a second copy of them sits in the pilot's seat.
     */
    getIn(vehicleName) {
      this.vehicleName = vehicleName;
      this.hero = this.vehicles[vehicleName];
      this.hero.setPilot(this.progress.character);
      this.player.model.object.visible = false;
      this.showControls();
    }

    /* Puts the player on the ground beside the vehicle, which stays behind. */
    getOut() {
      if (!this.hero.isSettled()) {
        this.game.hud.showPopup("Land first!", "#ffffff");
        return;
      }

      const vehicle = this.hero;
      vehicle.removePilot();
      this.player.moveTo(this.findSpaceBeside(vehicle));
      this.hero = this.player;
      this.vehicleName = null;
      this.showControls();
    }

    /*
     * Looks all round a vehicle for somewhere the player fits. If every side is
     * blocked they get out on the vehicle's own spot, which is always clear
     * because vehicles are not solid.
     */
    findSpaceBeside(vehicle) {
      const { x: middleX, y: middleY, z: middleZ } = vehicle.position;
      const nearest = vehicle.constructor.reach.getOut;

      for (const distance of [nearest, nearest + 1]) {
        for (const turn of TURNS_TO_TRY) {
          // Start on the camera's side, so the vehicle does not block the view.
          const angle = this.cameraRig.yaw + Math.PI + turn;
          const x = middleX - Math.sin(angle) * distance;
          const z = middleZ - Math.cos(angle) * distance;
          if (!this.world.isLand(x, z)) continue;

          const floor = this.world.floorBelow(x, middleY + 1.5, z);
          const isSmallStep = Math.abs(floor - middleY) <= config.player.highestClimb;
          const isClear = !movement.isBlocked(this.world, x, floor, z, config.player);
          if (isSmallStep && isClear) return new THREE.Vector3(x, floor, z);
        }
      }
      return vehicle.position.clone();
    }

    /* Lists the right keys for what the player is in, and shows or hides the
       things that only some of them need. */
    showControls() {
      const { hud } = this.game;
      hud.showControls(CONTROLS[this.vehicleName || "onFoot"]);
      hud.setCrosshairVisible(this.vehicleName !== "jet");
      hud.showRocketCharge(this.vehicleName === "mech" ? this.hero.rocket.chargeAmount() : null);
    }

    /* Brings the information on screen up to date with the story. */
    refreshHud() {
      const { hud } = this.game;
      hud.showProgress(this.progress, this.biomeKey);
      hud.setObjective(story.describeObjective(this.progress, this.biomeKey));

      const isSearching = this.isSearching();
      if (!isSearching) hud.hideWarmth();
      else if (this.lastWarmthDistance === null) hud.showWarmthReady();
    }

    /* Says whether the player should be looking for this biome's rare gem. */
    isSearching() {
      return (
        !this.isMechTime && story.hasReached(this.progress, "find-gem") && !this.progress.raresFound[this.biomeKey]
      );
    }

    /* Fits the view to the window. */
    resize() {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    }

    /* ----- Bombs and gems ----- */

    /* Does everything a bomb does when it goes off: noise, crater and finds. */
    explodeBomb(point) {
      this.effects.explode(point);
      sound.play("explosion");
      this.demolition.blast(point, config.bomb.craterRadius, 42);
      this.scenery.plants.removeUprooted();

      if (this.boss && this.boss.object.position.distanceTo(point) < 5) {
        this.bossJumpTime = 0.5;
        if (this.secondsPassed > this.nextBossComplaint) {
          this.nextBossComplaint = this.secondsPassed + 6;
          this.game.hud.showPopup("Boss: Hey! Watch the suit!", "#ffffff");
        }
      }

      // Before the job starts, bombs are only for fun.
      if (!story.hasReached(this.progress, "find-gem")) return;

      const { foundRare, distanceToRare } = this.finds.turnUp(point);
      if (foundRare) {
        this.game.hud.showWarmth(null);
        const { gemName, gemColours } = config.biomes[this.biomeKey];
        this.game.hud.showBanner(`The rare ${gemName}!`, "Grab it before you do anything else!", gemColours.rare);
        this.effects.confetti(point, 30);
      } else if (distanceToRare !== null) {
        this.game.hud.showWarmth(distanceToRare, this.lastWarmthDistance);
        this.lastWarmthDistance = distanceToRare;
      }
    }

    /* Adds up a gem that was picked up. The rare one moves the story on. */
    collectFind(kind) {
      const { value } = config.finds[kind];
      const biome = config.biomes[this.biomeKey];
      this.progress.money += value;
      this.progress.gemCounts[kind] += 1;
      this.game.hud.showPopup("+" + helpers.formatMoney(value), kind === "rare" ? "#ffc629" : biome.gemColours[kind]);
      sound.play({ small: "collectSmall", medium: "collectMedium", rare: "collectRare" }[kind]);

      if (kind === "rare") this.collectRare(biome);
      this.refreshHud();
      this.game.saveProgress();
    }

    /* Celebrates a rare gem and moves the story to its next stage. */
    collectRare(biome) {
      this.progress.raresFound[this.biomeKey] = true;
      this.effects.confetti(this.hero.position, 70);

      if (this.biomeKey === "diamond") this.progress.stage = "return-diamond";
      const hasAllRares = Object.keys(config.biomes).every((biomeKey) => this.progress.raresFound[biomeKey]);
      if (hasAllRares) this.progress.stage = "return-home";

      this.game.hud.showBanner(`Rare ${biome.gemName} found!`, "Worth $100,000", biome.gemColours.rare);
      this.game.dialogue.show(story.linesForRareGem(this.progress, this.biomeKey));
    }

    /* ----- The boss, the vehicles and the factory ----- */

    /* Lists what the E key can do in this place right now, on foot. */
    listUses() {
      const { places } = this.world;
      const uses = [];

      if (this.boss) {
        uses.push({ place: places.boss, distance: USE_DISTANCE.boss, text: "Talk to your boss", action: () => this.talkToBoss() });
      }
      for (const [vehicleName, vehicle] of Object.entries(this.vehicles)) {
        // Only the distance across the ground counts, so a vehicle in a deep
        // hole or on top of a tower can still be reached.
        uses.push({
          place: vehicle.position,
          distance: vehicle.constructor.reach.getIn,
          text: `Get in your ${VEHICLE_NAMES[vehicleName]}`,
          action: () => this.getIn(vehicleName),
        });
      }
      if (this.boss && this.progress.stage === "build-factory" && !this.factoryBlocksToPlace) {
        uses.push({ place: places.factory, distance: USE_DISTANCE.factory, text: "Build the factory", action: () => this.startBuildingFactory() });
      }
      if (this.boss && this.progress.stage === "craft-mech") {
        uses.push({ place: places.factory, distance: USE_DISTANCE.factory, text: "Go into the factory", action: () => this.game.goTo("factory") });
      }
      return uses;
    }

    /* Finds the closest thing the player can use from where they stand. */
    findNearestUse() {
      const { x, z } = this.hero.position;
      return this.listUses()
        .map((use) => ({ ...use, away: Math.hypot(use.place.x - x, use.place.z - z) }))
        .filter((use) => use.away <= use.distance)
        .sort((first, second) => first.away - second.away)[0];
    }

    /* Lists the keys that will do something here, for the message on screen. */
    listHints() {
      if (!this.vehicleName) {
        const nearestUse = this.findNearestUse();
        return nearestUse ? [["E", nearestUse.text]] : null;
      }
      const flyHint = ["F", "Fly to another plane"];
      return this.hero.isSettled() ? [["E", "Get out"], flyHint] : [flyHint];
    }

    /* Shows what the boss has to say, then moves the story on if it should. */
    talkToBoss() {
      const talk = story.BOSS_TALKS[this.progress.stage];

      this.game.dialogue.show(talk.lines, () => {
        if (!talk.nextStage) return;
        this.progress.stage = talk.nextStage;
        if (talk.nextStage === "collect-gems") this.receiveAirplane();
        this.refreshHud();
        this.game.saveProgress();
      });
    }

    /* The boss's thank-you present drops onto the landing pad. */
    receiveAirplane() {
      this.progress.parkedAt.jet = this.biomeKey;
      this.addJet(16);
      this.game.hud.showBanner("You got a JET!", "It is on the landing pad", "#ffc629");
      sound.play("powerUp");
      this.effects.confetti(this.boss.object.position.clone().setY(this.boss.object.position.y + 2), 90);
    }

    /* Takes off in the vehicle the player is in. The map appears soon after. */
    flyAway() {
      const canLeave = this.vehicleName && this.secondsUntilMap === null && this.progress.stage !== "finished";
      if (!canLeave) return;
      this.game.saveProgress();
      sound.play("takeOff");
      this.hero.isBlastingOff = true;
      this.secondsUntilMap = config.mech.blastOffSeconds;
    }

    /* Counts down while the jet or mech takes off, then shows the map. */
    updateBlastOff(seconds) {
      if (this.secondsUntilMap === null) {
        if (this.vehicleName === "mech" && this.hero.isHeadingOutToSea()) this.flyAway();
        return;
      }
      if (this.secondsUntilMap <= 0) return;
      this.secondsUntilMap -= seconds;
      if (this.secondsUntilMap <= 0) this.game.goTo("map", { vehicleName: this.vehicleName });
    }

    /* Takes the finished factory apart in memory, then puts it back a block at
       a time from the bottom up, so the player can watch it being built. */
    startBuildingFactory() {
      const factory = worldBuilder.addFactory(this.world, false);
      const structureNumber = this.world.structures.indexOf(factory);

      this.factoryBlocksToPlace = factory.cells
        .map(([x, y, z]) => ({ x, y, z, structureNumber, blockNumber: this.world.blockAt(x, y, z) }))
        .sort((first, second) => first.y - second.y || first.x - second.x);
      for (const { x, y, z } of this.factoryBlocksToPlace) this.world.setBlock(x, y, z, 0);

      this.factoryBlockTotal = this.factoryBlocksToPlace.length;
      this.factoryViewpoint = this.chooseFactoryViewpoint();
      this.moveHeroOffSite();
    }

    /* Steps the player back, so the factory is not built on top of them. */
    moveHeroOffSite() {
      const { factory } = this.world.places;
      const site = { x: factory.x + 0.5, z: factory.z + 9.5 };
      this.hero.position.copy(this.pointAt(site));
      this.hero.velocity.set(0, 0, 0);
      this.cameraRig.yaw = 0;
      this.cameraRig.pitch = 0.05;
    }

    /* Puts down the next few factory blocks. Runs every frame until it is
       done. */
    buildFactory(seconds) {
      if (!this.factoryBlocksToPlace) return;

      const blocksThisFrame = Math.ceil((this.factoryBlockTotal / FACTORY_BUILD_SECONDS) * seconds);
      const placedBlocks = this.factoryBlocksToPlace.splice(0, blocksThisFrame);
      for (const { x, y, z, blockNumber, structureNumber } of placedBlocks) {
        this.world.setBlock(x, y, z, blockNumber, structureNumber);
      }
      if (placedBlocks.length > 0) {
        const newest = placedBlocks[0];
        this.effects.sparkle({ x: newest.x + 0.5, y: newest.y + 1, z: newest.z + 0.5 }, "#ffd23f", 4, 4);
        if (Math.random() < seconds * 14) sound.play("placeBlock");
      }
      if (this.factoryBlocksToPlace.length > 0) return;

      this.factoryBlocksToPlace = null;
      this.progress.stage = "craft-mech";
      sound.play("powerUp");
      this.effects.confetti(this.hero.position, 80);
      this.refreshHud();
      this.game.saveProgress();
      this.game.dialogue.show(story.FACTORY_BUILT_LINES);
    }

    /* ----- The finale ----- */

    /* Tells how much is destroyed, counting "nearly all" as 100%. */
    currentDestruction() {
      const percent = this.world.destructionPercent();
      return percent >= config.destruction.finishAtPercent ? 100 : percent;
    }

    /* Remembers which structures are gone, so the damage lasts. */
    saveDamage() {
      if (!this.isMechTime) return;

      const structures = [];
      this.world.structures.forEach((structure, structureNumber) => {
        if (structure.isDestroyed) structures.push(structureNumber);
      });
      this.progress.destruction[this.biomeKey] = { percent: this.currentDestruction(), structures };
      this.game.saveProgress();
    }

    /* Updates the destruction bar, and celebrates when it is full. */
    updateDestruction() {
      const percent = this.currentDestruction();
      this.game.hud.showDestruction(percent);
      this.updateBeacons(percent);
      if (percent < 100 || this.isFlat) return;

      // Everything left falls down at once, so there is no hunt for scraps.
      this.isFlat = true;
      this.demolition.collapseEverything();
      this.saveDamage();
      this.celebrateFlatBiome();
    }

    /* Sets off fireworks. After the last biome, it ends the story. */
    celebrateFlatBiome() {
      this.fireworkSecondsLeft = 7;
      this.effects.confetti(this.hero.position, 120);
      sound.play("collectRare");
      this.game.hud.showBanner("100% DESTROYED!", `The ${config.biomes[this.biomeKey].name} is flat`, "#ff7a4d");

      const isEverythingFlat = story.biomesLeftToDestroy(this.progress).length === 0;
      if (isEverythingFlat) {
        this.progress.stage = "finished";
        this.game.finishQuest();
        this.fireworkSecondsLeft = Infinity;
        this.game.dialogue.show(story.FINALE_LINES, () => this.game.showVictory());
      } else {
        this.game.dialogue.show(story.linesForFlatBiome(this.progress, this.biomeKey));
      }
      this.refreshHud();
      this.game.saveProgress();
    }

    /* Puts a beam of light on each thing still standing, near the end. */
    updateBeacons(percent) {
      const shouldShow = percent >= config.destruction.showBeaconsFromPercent && percent < 100;

      this.world.structures.forEach((structure, structureNumber) => {
        const needsBeacon = shouldShow && !structure.isDestroyed && !structure.isProtected;
        const beacon = this.beacons.get(structureNumber);

        if (needsBeacon && !beacon) {
          const newBeacon = gemModels.createLightBeam("#ff4d2e", 40, 0.6);
          newBeacon.position.x = structure.x;
          newBeacon.position.z = structure.z;
          newBeacon.position.y += config.world.groundLevel;
          this.scene.add(newBeacon);
          this.beacons.set(structureNumber, newBeacon);
        } else if (!needsBeacon && beacon) {
          this.scene.remove(beacon);
          helpers.disposeObject(beacon);
          this.beacons.delete(structureNumber);
        }
      });
    }

    /* Sets off a firework now and then in front of the player. */
    updateFireworks(seconds) {
      if (this.fireworkSecondsLeft <= 0) return;
      this.fireworkSecondsLeft -= seconds;
      if (Math.random() > seconds * 2.6) return;

      const ahead = this.cameraRig.lookDirection().setY(0).normalize().multiplyScalar(helpers.randomBetween(16, 34));
      const place = this.hero.position.clone().add(ahead);
      place.x += helpers.randomBetween(-16, 16);
      place.z += helpers.randomBetween(-16, 16);
      place.y += helpers.randomBetween(10, 20);
      this.effects.firework(place);
      sound.play("firework");
    }

    /* ----- Showing the way ----- */

    /* Picks what the yellow arrow should point at. Gives null for nothing. */
    findTarget() {
      const { places } = this.world;
      const { stage } = this.progress;
      const isHome = this.biomeKey === "diamond";

      if (this.isMechTime) return this.findDestructionTarget();

      const isBossNext = ["meet-boss", "return-diamond", "return-home"].includes(stage);
      if (isHome && isBossNext) return this.boss.object.position.clone().setY(this.boss.object.position.y + 2.7);

      const isFactoryNext = ["build-factory", "craft-mech"].includes(stage);
      if (isHome && isFactoryNext) {
        if (this.factoryBlocksToPlace) return null;
        const height = stage === "build-factory" ? 2.5 : 5.5;
        return new THREE.Vector3(places.factory.x + 0.5, config.world.groundLevel + 1 + height, places.factory.z + 5.5);
      }

      if (this.isSearching()) {
        const rarePosition = this.finds.rarePosition();
        return rarePosition ? rarePosition.clone().setY(rarePosition.y + 2.2) : null;
      }
      // Point at the parked jet, unless the player is already in it.
      if (!this.vehicles.jet || this.vehicleName) return null;
      return this.vehicles.jet.position.clone().setY(this.pointAt(places.plane).y + 5);
    }

    /* In the finale, points at the nearest thing that is still standing. */
    findDestructionTarget() {
      if (this.progress.stage === "finished") return null;

      let nearest = null;
      let nearestDistance = Infinity;
      for (const structure of this.world.structures) {
        if (structure.isDestroyed || structure.isProtected) continue;
        const distance = Math.hypot(structure.x - this.hero.position.x, structure.z - this.hero.position.z);
        if (distance >= nearestDistance) continue;
        nearest = structure;
        nearestDistance = distance;
      }
      if (!nearest) return null;

      const top = this.world.groundHeightAt(Math.floor(nearest.x), Math.floor(nearest.z)) + nearest.height + 2;
      return new THREE.Vector3(nearest.x, top, nearest.z);
    }

    /* Moves the big arrow and turns the small one to show the way. */
    updateArrow() {
      const target = this.findTarget();
      this.arrow.visible = Boolean(target);
      if (!target) {
        this.game.hud.pointTo(null);
        return;
      }

      this.arrow.position.copy(target);
      this.arrow.position.y += Math.abs(Math.sin(this.secondsPassed * 3.2)) * 0.5;
      this.arrow.rotation.y = this.secondsPassed * 1.8;

      const across = target.x - this.hero.position.x;
      const along = target.z - this.hero.position.z;
      const direction = Math.atan2(-across, -along);
      this.game.hud.pointTo(this.cameraRig.yaw - direction, Math.hypot(across, along));
    }

    /* ----- Every frame ----- */

    /* Moves the whole world on by one frame. */
    update(seconds) {
      if (this.isPaused) return;
      this.secondsPassed += seconds;

      if (this.isTitleView) this.updateTitleView();
      else this.updatePlaying(seconds);

      const middle = this.isTitleView ? new THREE.Vector3(config.world.width / 2, 9, config.world.depth / 2) : this.hero.position;
      this.scenery.update(seconds, middle);
      this.effects.update(seconds);
      this.worldMesh.update();
      this.updateBoss(seconds);
    }

    /* Circles slowly round the island, behind the title. */
    updateTitleView() {
      const middle = config.world.width / 2;
      const angle = this.secondsPassed * 0.06 + 0.5;
      this.camera.position.set(middle + Math.sin(angle) * 33, 21, middle + Math.cos(angle) * 33);
      this.camera.lookAt(middle, 9, middle);
    }

    /* Moves everything to do with the player: walking, aiming, bombs and
       gems. */
    updatePlaying(seconds) {
      const { game, hero, cameraRig } = this;
      const isBusy = game.dialogue.isOpen || this.factoryBlocksToPlace || this.secondsUntilMap !== null;
      const canMove = !isBusy;
      const activeInput = canMove ? game.input : null;

      const mouseMovement = game.input.takeMouseMovement();
      if (canMove) cameraRig.turn(mouseMovement);

      hero.update(seconds, activeInput, cameraRig);
      for (const vehicle of Object.values(this.vehicles)) {
        if (vehicle !== hero) vehicle.update(seconds, null, null);
      }
      this.updateBlastOff(seconds);
      this.placeCamera(seconds);

      if (this.vehicleName === "mech") {
        if (canMove && game.input.isMouseHeld) hero.fire(seconds, cameraRig);
        game.hud.showRocketCharge(hero.rocket.chargeAmount());
      }

      if (this.isMechTime) {
        this.updateDestruction();
        this.secondsUntilPlantCheck -= seconds;
        if (this.secondsUntilPlantCheck <= 0) {
          this.secondsUntilPlantCheck = 0.25;
          this.scenery.plants.removeUprooted();
        }
      }

      this.bombs.update(seconds);
      this.finds.update(seconds, hero.position);
      this.buildFactory(seconds);
      this.updateFireworks(seconds);
      this.updateArrow();

      // In a vehicle the hint is always there, so it stays small until the
      // work here is done and it is time to go.
      const isDoneHere = this.isMechTime ? this.isFlat : this.progress.raresFound[this.biomeKey];
      const isQuiet = Boolean(this.vehicleName) && !isDoneHere;
      game.hud.setPrompt(canMove ? this.listHints() : null, isQuiet);
    }

    /* Puts the camera behind the player, or further back behind a vehicle. */
    placeCamera(seconds) {
      if (this.factoryBlocksToPlace) {
        this.watchFactory();
        return;
      }

      const view = this.vehicleName ? this.hero.constructor.cameraView : PLAYER_CAMERA_VIEW;
      const focus = this.hero.position.clone();
      focus.y += view.above;
      this.cameraRig.follow(focus, view.behind, view.toTheSide, this.effects.shake, seconds);

      // Hide the player when the camera is squeezed right up against them.
      if (!this.vehicleName) this.player.model.object.visible = this.cameraRig.distance > 1.5;
    }

    /* Stands the camera back, so the whole factory can be seen going up. */
    watchFactory() {
      const { factory } = this.world.places;
      this.camera.position.copy(this.factoryViewpoint);
      this.camera.lookAt(factory.x + 0.5, config.world.groundLevel + 5, factory.z);
    }

    /* Tries places in front of the factory, and picks the one with the clearest
       view of the door, both front corners and the roof. */
    chooseFactoryViewpoint() {
      const { factory } = this.world.places;
      const ground = config.world.groundLevel;
      const spotsToSee = [[0, 2, 6], [-6, 1, 6], [6, 1, 6], [0, 9, 6]].map(
        ([across, up, along]) => new THREE.Vector3(factory.x + 0.5 + across, ground + up, factory.z + along)
      );
      let bestViewpoint = null;
      let mostSpotsSeen = -1;

      for (const distance of [22, 18, 14]) {
        for (const angle of [0.35, -0.35, 0, 0.7, -0.7]) {
          for (const height of [9, 15]) {
            const viewpoint = new THREE.Vector3(
              factory.x + Math.sin(angle) * distance,
              ground + height,
              factory.z + Math.cos(angle) * distance
            );
            const spotsSeen = spotsToSee.filter((spot) => {
              const path = spot.clone().sub(viewpoint);
              return !this.world.castRay(viewpoint, path.clone().normalize(), path.length() - 0.5);
            }).length;
            if (spotsSeen <= mostSpotsSeen) continue;
            bestViewpoint = viewpoint;
            mostSpotsSeen = spotsSeen;
          }
        }
      }
      return bestViewpoint;
    }

    /* The boss breathes, watches the player, and hops at nearby explosions. */
    updateBoss(seconds) {
      if (!this.boss) return;
      this.boss.update(seconds);
      if (this.isTitleView) return;

      const { object } = this.boss;
      const floor = this.world.floorBelow(object.position.x, object.position.y + 0.5, object.position.z);
      this.bossJumpTime = Math.max(0, this.bossJumpTime - seconds);
      object.position.y = floor + Math.sin((this.bossJumpTime / 0.5) * Math.PI) * 0.9;

      const across = this.hero.position.x - object.position.x;
      const along = this.hero.position.z - object.position.z;
      const wantedTurn = Math.atan2(-across, -along);
      const turnNeeded = Math.atan2(Math.sin(wantedTurn - object.rotation.y), Math.cos(wantedTurn - object.rotation.y));
      object.rotation.y += turnNeeded * Math.min(1, seconds * 5);
    }

    /* Draws the world. */
    render(renderer) {
      renderer.render(this.scene, this.camera);
    }

    /* ----- Clicks and keys ----- */

    /* Throws a bomb at the crosshair. The mech fires in updatePlaying
       instead, because its button is held down. */
    handleMousePress() {
      const canThrow = !this.isTitleView && !this.isPaused && !this.vehicleName && !this.factoryBlocksToPlace;
      if (!canThrow) return;
      const { point } = this.cameraRig.findAimPoint(config.bomb.longestThrow);
      this.player.tryToThrow(this.bombs, point, this.cameraRig.yaw);
    }

    /* Does what a key is for, such as firing the rocket or getting out. */
    handleAction(actionName) {
      const isBusy = this.isTitleView || this.isPaused || this.factoryBlocksToPlace || this.secondsUntilMap !== null;
      if (isBusy) return;

      if (actionName === "rocket" && this.vehicleName === "mech") this.hero.rocket.tryToFire(this.cameraRig);
      if (actionName === "fly") this.flyAway();
      if (actionName !== "use") return;

      if (this.vehicleName) {
        this.getOut();
        return;
      }
      const nearestUse = this.findNearestUse();
      if (nearestUse) nearestUse.action();
    }

    /* Puts the player back at the start, for anyone who gets stuck. The mech
       suit goes back to the landing pad too, so it is always easy to find. */
    returnToStart() {
      this.progress.mechSpot = null;
      if (this.vehicles.mech) this.vehicles.mech.moveTo(this.findMechSpot());
      if (!this.vehicleName) this.player.moveTo(this.pointAt(this.world.places.start));
    }

    /* Notes where the suit is standing, for when the player comes back. */
    rememberMechSpot() {
      const { mech } = this.vehicles;
      if (!mech || mech.isBlastingOff) return;
      this.progress.mechSpot = { x: mech.position.x, z: mech.position.z };
    }

    /* Tidies up when the player leaves the biome. */
    leave() {
      if (this.player) this.player.dispose();
      this.rememberMechSpot();
      for (const vehicle of Object.values(this.vehicles)) vehicle.dispose();
      helpers.disposeObject(this.scene);
      this.game.hud.setVisible(false);
    }
  }

  GemPlane.WorldScreen = WorldScreen;
})();
