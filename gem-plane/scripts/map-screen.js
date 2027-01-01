/*
 * map-screen.js: the map, seen from high above. The player steers the jet, or
 * flies the mech suit, between the five biomes and lands on one of them.
 *
 * Each little island is a true small copy of the real biome.
 */
(function () {
  "use strict";

  const { config, helpers, blocks, story, sound, vehicleModels, worldBuilder, sceneryParts, CharacterModel } = GemPlane;

  const BLOCKS_PER_TILE = 2;
  const ISLAND_SIZE = 27;
  const LANDING_DISTANCE = 13;
  const VEHICLE_HEIGHT = 11;
  const VEHICLE_SPEED = 27;

  /* How far forward the mech suit leans, as a turn (a quarter turn is 1.57). */
  const MECH_LEAN = { hovering: -0.5, flying: -1.15 };
  const EDGE = { across: 56, along: 35 };

  /* Where the corner islands go. The biomes are dealt out to them at random at
     the start of each new game. */
  const CORNERS = [
    { x: -41, z: -21 }, { x: 41, z: -21 }, { x: -41, z: 22 }, { x: 41, z: 22 },
  ];

  class MapScreen {
    /* "vehicleName" is what the player is flying: "jet" or "mech". */
    constructor(game, { vehicleName = "jet" }) {
      this.game = game;
      this.progress = game.progress;
      this.velocity = new THREE.Vector3();
      this.secondsPassed = 0;
      this.isLanding = false;
      this.vehicleName = vehicleName;
      this.isFlyingMech = vehicleName === "mech";
      this.isMechTime = story.hasReached(this.progress, "destroy");

      this.panel = document.getElementById("map");
      this.labelBox = document.getElementById("map-labels");
      this.panel.hidden = false;

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(32, 1, 1, 600);
      this.buildScene();
      this.buildIslands();
      this.addVehicle();
      this.resize();
      this.showGoal();
      GemPlane.music.setMood("diamond", this.isMechTime);
    }

    /* ----- Setting up ----- */

    /* Makes the sunlight, the sea and the clouds. */
    buildScene() {
      this.scene.background = new THREE.Color("#2f8fd0");
      this.scene.add(new THREE.HemisphereLight("#d9ecff", "#8b7d74", 0.62));

      const sun = new THREE.DirectionalLight("#fff3da", 0.85);
      sun.position.set(-28, 70, 24);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.bias = -0.001;
      sun.shadow.normalBias = 0.1;
      Object.assign(sun.shadow.camera, { left: -72, right: 72, top: 52, bottom: -52, near: 1, far: 160 });
      this.scene.add(sun);

      this.sea = sceneryParts.createSea("#2474b8", false, 320, 0.4);
      this.scene.add(this.sea);

      this.clouds = sceneryParts.createClouds({ count: 9, spread: 62, height: 17, colour: "#ffffff", opacity: 0.4 });
      this.clouds.scale.set(1, 1, 0.8);
      this.scene.add(this.clouds);
    }

    /* Decides where each biome sits: diamond in the middle, others in corners. */
    placeForBiome(biomeKey) {
      if (biomeKey === "diamond") return { x: 0, z: 0 };
      return CORNERS[this.progress.cornerOrder.indexOf(biomeKey)];
    }

    /* Places all five islands and their name tags. */
    buildIslands() {
      this.islands = Object.keys(config.biomes).map((biomeKey) => {
        const place = this.placeForBiome(biomeKey);
        const model = this.createSmallIsland(biomeKey);
        model.position.set(place.x, 0, place.z);
        this.scene.add(model);
        return { biomeKey, ...place, label: this.createLabel(biomeKey) };
      });
    }

    /* Builds the real biome, then copies the top of it at a small size. */
    createSmallIsland(biomeKey) {
      const world = worldBuilder.buildWorld(biomeKey, {
        worldSeed: this.progress.worldSeed,
        hasFactory: biomeKey === "diamond" && story.hasReached(this.progress, "craft-mech"),
        isMechTime: this.isMechTime,
      });
      this.removeDestroyedParts(world, biomeKey);

      const island = new THREE.Group();
      const tileSize = (ISLAND_SIZE / world.width) * BLOCKS_PER_TILE;
      const tilesAcross = world.width / BLOCKS_PER_TILE;
      const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), tilesAcross * tilesAcross);
      const shape = new THREE.Object3D();
      let tileCount = 0;

      for (let column = 0; column < tilesAcross; column += 1) {
        for (let row = 0; row < tilesAcross; row += 1) {
          const x = column * BLOCKS_PER_TILE;
          const z = row * BLOCKS_PER_TILE;
          if (!world.isLand(x, z)) continue;

          const top = this.findTopBlock(world, x, z);
          const tileHeight = Math.max(0.4, (top.y - config.world.seaLevel) * tileSize * 0.5);
          shape.position.set((column - tilesAcross / 2) * tileSize, tileHeight / 2, (row - tilesAcross / 2) * tileSize);
          shape.scale.set(tileSize, tileHeight, tileSize);
          shape.updateMatrix();
          tiles.setMatrixAt(tileCount, shape.matrix);
          tiles.setColorAt(tileCount, top.colour);
          tileCount += 1;
        }
      }
      tiles.count = tileCount;
      tiles.castShadow = true;
      tiles.receiveShadow = true;
      tiles.frustumCulled = false;
      island.add(tiles, this.createShallows(biomeKey));
      return island;
    }

    /* Leaves out anything the mech suit has already destroyed. */
    removeDestroyedParts(world, biomeKey) {
      const damage = this.progress.destruction[biomeKey];
      if (!damage || !this.isMechTime) return;

      world.structures.forEach((structure, structureNumber) => {
        const isGone = damage.percent >= 100 || damage.structures.includes(structureNumber);
        if (isGone) world.removeStructure(structureNumber);
      });
    }

    /* Finds the highest block in a column, which is the one you see from
       above. */
    findTopBlock(world, x, z) {
      let y = world.height - 1;
      while (y > 0 && world.blockAt(x, y, z) === 0) y -= 1;

      const type = blocks.blockTypes[blocks.blockNames[world.blockAt(x, y, z)]];
      const change = 0.94 + helpers.numberForPosition(x, y, z) * 0.1;
      return { y, colour: new THREE.Color(type.top || type.side).multiplyScalar(change) };
    }

    /* Puts pale shallow water, or lava, round the edge of an island. */
    createShallows(biomeKey) {
      const { sea } = config.biomes[biomeKey];
      const shallows = new THREE.Group();
      const colour = sea.glows ? sea.colour : new THREE.Color(sea.colour).lerp(new THREE.Color("#c9f4ff"), 0.45);

      for (const [width, depth] of [[ISLAND_SIZE + 1, ISLAND_SIZE - 4], [ISLAND_SIZE - 4, ISLAND_SIZE + 1], [ISLAND_SIZE - 1.4, ISLAND_SIZE - 1.4]]) {
        const layer = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, depth), new THREE.MeshLambertMaterial({ color: colour }));
        layer.position.y = 0.06;
        shallows.add(layer);
      }
      return shallows;
    }

    /* Makes the name tag for an island, with how much is left to do there. */
    createLabel(biomeKey) {
      const label = document.createElement("div");
      const name = document.createElement("strong");
      const status = document.createElement("span");
      label.className = "map-label";
      name.textContent = config.biomes[biomeKey].name;

      if (this.isMechTime) {
        const damage = this.progress.destruction[biomeKey];
        const percent = damage ? Math.floor(damage.percent) : 0;
        status.textContent = percent >= 100 ? "Flat!" : `${percent}% destroyed`;
      } else {
        const isFound = Boolean(this.progress.raresFound[biomeKey]);
        status.textContent = isFound ? `Rare ${config.biomes[biomeKey].gemName} found!` : "Rare gem still hidden";
        label.classList.toggle("is-done", isFound);
      }

      label.append(name, status);

      // Show where the other vehicle was left behind.
      const otherVehicle = this.isFlyingMech ? "jet" : "mech";
      const isOtherHere = this.isMechTime && this.progress.parkedAt[otherVehicle] === biomeKey;
      if (isOtherHere) {
        const parkedNote = document.createElement("span");
        parkedNote.textContent = `Your ${otherVehicle} is parked here`;
        label.append(parkedNote);
      }
      this.labelBox.append(label);
      return label;
    }

    /* Makes whatever the player flies, with their own character inside. That is
       the jet at first, and later the mech suit on its boosters. */
    addVehicle() {
      this.vehicle = this.isFlyingMech ? vehicleModels.createMech() : vehicleModels.createAirplane();
      this.pilot = new CharacterModel(this.progress.character);
      this.pilot.sitDown();
      this.vehicle.seat.add(this.pilot.object);

      const { x, z } = this.placeForBiome(this.progress.currentBiome);
      this.vehicle.object.position.set(x, 2, z);
      this.vehicle.object.scale.setScalar(this.isFlyingMech ? 1.5 : 1.15);
      this.vehicle.object.rotation.order = "YXZ";
      this.scene.add(this.vehicle.object);
    }

    /* Shows a short hint about where to fly. */
    showGoal() {
      const { stage } = this.progress;
      document.getElementById("map-vehicle").textContent = this.isFlyingMech ? "to fly on your boosters" : "to fly the jet";

      let goal = "Fly to a plane that still hides a rare gem";
      if (["return-home", "build-factory", "craft-mech"].includes(stage)) goal = "Fly home to the Diamond Plane in the middle!";
      if (stage === "destroy") goal = "Pick a plane and flatten it!";
      document.getElementById("map-goal").textContent = goal;
    }

    /* Moves the camera far enough away for the whole map to fit any window. */
    resize() {
      const aspect = window.innerWidth / window.innerHeight;
      this.camera.aspect = aspect;

      const halfView = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
      const heightForDepth = 42 / halfView;
      const heightForWidth = 60 / (halfView * aspect);
      const height = Math.max(heightForDepth, heightForWidth);

      this.camera.position.set(0, height, height * 0.16);
      this.camera.lookAt(0, 0, 0);
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld();
      this.placeLabels();
    }

    /* Puts each name tag just below its island on the screen. */
    placeLabels() {
      for (const island of this.islands || []) {
        const onScreen = new THREE.Vector3(island.x, 0, island.z + ISLAND_SIZE / 2 - 0.5).project(this.camera);
        island.label.style.left = `${((onScreen.x + 1) / 2) * 100}%`;
        island.label.style.top = `${((1 - onScreen.y) / 2) * 100}%`;
      }
    }

    /* ----- Every frame ----- */

    /* Moves the sea, the clouds and whatever the player is flying. */
    update(seconds) {
      this.secondsPassed += seconds;
      this.sea.material.map.offset.x = this.secondsPassed * 0.012;
      for (const cloud of this.clouds.children) {
        cloud.position.x += seconds * 2;
        if (cloud.position.x > 80) cloud.position.x = -80;
      }

      this.pilot.update(seconds);
      if (this.isFlyingMech) this.vehicle.showBoosters(true);
      else this.vehicle.spinEngines(seconds);
      if (this.isLanding) return;

      this.steerVehicle(seconds);
      this.nearestIsland = this.findNearestIsland();
      this.showLandingPrompt();
    }

    /* Steers the jet or the mech. Up on the keyboard is up on the map. */
    steerVehicle(seconds) {
      const { object } = this.vehicle;
      const direction = this.game.input.walkingDirection();
      this.velocity.x = helpers.easeTowards(this.velocity.x, direction.sideways * VEHICLE_SPEED, 3, seconds);
      this.velocity.z = helpers.easeTowards(this.velocity.z, -direction.forwards * VEHICLE_SPEED, 3, seconds);

      object.position.x = helpers.clamp(object.position.x + this.velocity.x * seconds, -EDGE.across, EDGE.across);
      object.position.z = helpers.clamp(object.position.z + this.velocity.z * seconds, -EDGE.along, EDGE.along);
      object.position.y = helpers.easeTowards(object.position.y, VEHICLE_HEIGHT + Math.sin(this.secondsPassed * 2) * 0.4, 2, seconds);

      const speed = Math.hypot(this.velocity.x, this.velocity.z);

      // The mech leans forward to fly head first, and stands up to hover.
      if (this.isFlyingMech) {
        const lean = helpers.blend(MECH_LEAN.hovering, MECH_LEAN.flying, Math.min(1, speed / VEHICLE_SPEED));
        object.rotation.x = helpers.easeTowards(object.rotation.x, lean, 5, seconds);
      }

      if (speed < 1.5) {
        object.rotation.z = helpers.easeTowards(object.rotation.z, 0, 5, seconds);
        return;
      }

      // Turn the short way to face where the vehicle is going, and lean over.
      const wantedTurn = Math.atan2(-this.velocity.x, -this.velocity.z);
      const turnNeeded = Math.atan2(Math.sin(wantedTurn - object.rotation.y), Math.cos(wantedTurn - object.rotation.y));
      object.rotation.y += turnNeeded * Math.min(1, seconds * 6);
      object.rotation.z = helpers.easeTowards(object.rotation.z, helpers.clamp(turnNeeded, -0.6, 0.6), 6, seconds);
    }

    /* Finds the island below. Gives null over open sea. */
    findNearestIsland() {
      const { x, z } = this.vehicle.object.position;
      return this.islands.find((island) => Math.hypot(island.x - x, island.z - z) < LANDING_DISTANCE) || null;
    }

    /* Shows the landing button and outlines the island's name tag. */
    showLandingPrompt() {
      const button = document.getElementById("map-land");
      const wantedText = this.nearestIsland ? `Land on the ${config.biomes[this.nearestIsland.biomeKey].name} (E)` : "";
      button.hidden = !this.nearestIsland;
      if (button.textContent !== wantedText) button.textContent = wantedText;
      button.onclick = () => this.land();

      for (const island of this.islands) island.label.classList.toggle("is-near", island === this.nearestIsland);
    }

    /* Lands on the island below, if there is one. */
    land() {
      if (!this.nearestIsland || this.isLanding) return;
      this.isLanding = true;
      sound.play("landPlane");
      this.game.input.captureMouse();

      const { biomeKey } = this.nearestIsland;
      this.progress.parkedAt[this.vehicleName] = biomeKey;
      this.progress.currentBiome = biomeKey;
      this.game.saveProgress();
      this.game.goTo("world", { biomeKey, arrivingIn: this.vehicleName });
    }

    /* Draws the map. */
    render(renderer) {
      renderer.render(this.scene, this.camera);
    }

    /* Lands when the player presses E. */
    handleAction(actionName) {
      if (actionName === "use") this.land();
    }

    handleMousePress() {}

    /* Tidies up when the player leaves the map. */
    leave() {
      this.panel.hidden = true;
      this.labelBox.replaceChildren();
      this.pilot.dispose();
      helpers.disposeObject(this.scene);
    }
  }

  GemPlane.MapScreen = MapScreen;
})();
