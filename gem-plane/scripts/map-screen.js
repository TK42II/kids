/*
 * map-screen.js: the map, seen from high above. The player steers the jet, or
 * flies the mech suit, between the five biomes and lands on one of them.
 *
 * Each little island is a true small copy of the real biome. The map is bigger
 * than the screen, so the view follows the vehicle.
 */
(function () {
  "use strict";

  const { 
    config, helpers, blocks, story, sound, vehicleModels, worldBuilder, sceneryParts, CharacterModel, chooseIslandPlaces,
  } = GemPlane;

  /* The small islands are made of tiles. Each tile stands for a square of this
     many blocks, and one block is this big on the map. */
  const BLOCKS_PER_TILE = 2;
  const MAP_SIZE_OF_BLOCK = 0.375;
  const TILE_SIZE = BLOCKS_PER_TILE * MAP_SIZE_OF_BLOCK;

  const VEHICLE_HEIGHT = 11;
  const VEHICLE_SPEED = 38;
  const VEHICLE_SCALE = { jet: 1.4, mech: 1.8 };

  /* How far forward the mech suit leans, as a turn (a quarter turn is 1.57). */
  const MECH_LEAN = { hovering: -0.5, flying: -1.15 };

  /* How far from the middle the vehicle may fly. */
  const EDGE = { across: 130, along: 92 };

  /* Where the sun is, measured from the middle of the view. */
  const SUN_OFFSET = new THREE.Vector3(-28, 70, 24);

  /* How much of the map is always in view, measured from the middle of the
     screen. The map is bigger than this, so the camera follows the vehicle. */
  const VIEW = { across: 82, along: 57 };

  /* How much sea the camera may show past the edge, so the vehicle never goes
     out of view. */
  const SEA_PAST_EDGE = 14;

  /* How close name tags may come to the edges of the screen, in pixels. The top
     and bottom leave room for the goal and the landing button. */
  const LABEL_MARGIN = { side: 100, top: 130, bottom: 180 };

  /* The space to keep for one name tag, in pixels, so they never overlap. */
  const LABEL_SIZE = { width: 190, height: 112 };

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

      this.sun = new THREE.DirectionalLight("#fff3da", 0.85);
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(2048, 2048);
      this.sun.shadow.bias = -0.001;
      this.sun.shadow.normalBias = 0.1;
      Object.assign(this.sun.shadow.camera, { left: -110, right: 110, top: 78, bottom: -78, near: 1, far: 180 });
      this.scene.add(this.sun, this.sun.target);

      this.sea = sceneryParts.createSea("#2474b8", false, 560, 0.4);
      this.scene.add(this.sea);

      this.clouds = sceneryParts.createClouds({ count: 22, spread: 140, height: 17, colour: "#ffffff", opacity: 0.4 });
      this.clouds.scale.set(1, 1, 0.75);
      this.scene.add(this.clouds);
    }

    /* Places all five islands and their name tags. */
    buildIslands() {
      const places = chooseIslandPlaces(this.progress);

      this.islands = Object.keys(config.biomes).map((biomeKey) => {
        const { model, shape } = this.createSmallIsland(biomeKey);
        model.position.set(places[biomeKey].x, 0, places[biomeKey].z);
        this.scene.add(model);
        return { biomeKey, shape, ...places[biomeKey], ...this.createLabel(biomeKey) };
      });
    }

    /* Builds the real biome, then copies the top of it at a small size, with
       pale shallow water or lava round the coast. */
    createSmallIsland(biomeKey) {
      const world = worldBuilder.buildWorld(biomeKey, {
        worldSeed: this.progress.worldSeed,
        hasFactory: biomeKey === "diamond" && story.hasReached(this.progress, "craft-mech"),
        isMechTime: this.isMechTime,
      });
      const damage = this.progress.destruction[biomeKey];
      if (damage && this.isMechTime) world.removeDestroyedStructures(damage);

      const shallowsColour = this.chooseShallowsColour(biomeKey);
      const landTiles = [];
      const shallowTiles = [];

      for (let x = 0; x < world.width; x += BLOCKS_PER_TILE) {
        for (let z = 0; z < world.depth; z += BLOCKS_PER_TILE) {
          const place = {
            x: (x - world.shape.middle.x) * MAP_SIZE_OF_BLOCK,
            z: (z - world.shape.middle.z) * MAP_SIZE_OF_BLOCK,
          };
          if (world.isLand(x, z)) {
            const top = this.findTopBlock(world, x, z);
            const height = Math.max(0.4, (top.y - config.world.seaLevel) * TILE_SIZE * 0.5);
            landTiles.push({ ...place, height, colour: top.colour });
          } else if (this.isBesideLand(world, x, z)) {
            shallowTiles.push({ ...place, height: 0.12, colour: shallowsColour });
          }
        }
      }

      const model = new THREE.Group();
      model.add(this.createTiles(landTiles), this.createTiles(shallowTiles));
      return { model, shape: world.shape };
    }

    /* Says whether a tile of sea touches the coast. */
    isBesideLand(world, x, z) {
      const steps = [-BLOCKS_PER_TILE, 0, BLOCKS_PER_TILE];
      return steps.some((across) => steps.some((along) => world.isLand(x + across, z + along)));
    }

    /* Turns a list of tiles into one object, which is much quicker to draw than
       a separate object for each tile. */
    createTiles(tiles) {
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), tiles.length);
      const shape = new THREE.Object3D();

      tiles.forEach(({ x, z, height, colour }, tileNumber) => {
        shape.position.set(x + TILE_SIZE / 2, height / 2, z + TILE_SIZE / 2);
        shape.scale.set(TILE_SIZE, height, TILE_SIZE);
        shape.updateMatrix();
        mesh.setMatrixAt(tileNumber, shape.matrix);
        mesh.setColorAt(tileNumber, colour);
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      return mesh;
    }

    /* Picks the colour of the shallows: pale water, or bright lava. */
    chooseShallowsColour(biomeKey) {
      const { sea } = config.biomes[biomeKey];
      const colour = new THREE.Color(sea.colour);
      return sea.glows ? colour : colour.lerp(new THREE.Color("#c9f4ff"), 0.45);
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

    /* Makes the name tag for an island, with how much is left to do there, and
       the arrow that shows when the island is out of view. */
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

      const arrow = document.createElement("b");
      arrow.className = "map-label-arrow";
      arrow.textContent = "\u279c";
      arrow.hidden = true;
      label.append(arrow);
      this.labelBox.append(label);
      return { label, arrow };
    }

    /* Makes whatever the player flies, with their own character inside. That is
       the jet at first, and later the mech suit on its boosters. */
    addVehicle() {
      this.vehicle = this.isFlyingMech ? vehicleModels.createMech() : vehicleModels.createAirplane();
      this.pilot = new CharacterModel(this.progress.character);
      this.pilot.sitDown();
      this.vehicle.seat.add(this.pilot.object);

      const { x, z } = this.islands.find((island) => island.biomeKey === this.progress.currentBiome);
      this.vehicle.object.position.set(x, 2, z);
      this.vehicle.object.scale.setScalar(VEHICLE_SCALE[this.vehicleName]);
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

    /* Moves the camera far enough away for the view to fit any window. */
    resize() {
      const aspect = window.innerWidth / window.innerHeight;
      this.camera.aspect = aspect;

      const halfView = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
      const heightForDepth = VIEW.along / halfView;
      const heightForWidth = VIEW.across / (halfView * aspect);
      this.cameraHeight = Math.max(heightForDepth, heightForWidth);
      this.camera.updateProjectionMatrix();
      this.followVehicle();
    }

    /* Keeps the camera over the vehicle, but never looks far past the edge of
       the map. The sun moves too, so there are shadows wherever we look. */
    followVehicle() {
      const { x, z } = this.vehicle.object.position;
      const mostAcross = EDGE.across + SEA_PAST_EDGE - VIEW.across;
      const mostAlong = EDGE.along + SEA_PAST_EDGE - VIEW.along;
      const across = helpers.clamp(x, -mostAcross, mostAcross);
      const along = helpers.clamp(z, -mostAlong, mostAlong);

      this.camera.position.set(across, this.cameraHeight, along + this.cameraHeight * 0.16);
      this.camera.lookAt(across, 0, along);
      this.camera.updateMatrixWorld();

      // Whole steps stop the edges of the shadows from shimmering.
      const sunMiddle = new THREE.Vector3(Math.round(across / 6) * 6, 0, Math.round(along / 6) * 6);
      this.sun.target.position.copy(sunMiddle);
      this.sun.position.copy(sunMiddle).add(SUN_OFFSET);
      this.placeLabels();
    }

    /* Puts each name tag just below its island. When the island is out of view,
       the tag waits at the edge of the screen with an arrow towards it. */
    placeLabels() {
      const spotsTaken = [];
      const tags = this.islands.map((island) => {
        const middle = this.pointOnScreen(island.x, island.z);
        return { island, middle, isInView: this.isOnScreen(middle) };
      });

      // Islands in view choose first, so their tags stay right beside them.
      tags.sort((first, second) => Number(second.isInView) - Number(first.isInView));

      for (const { island, middle, isInView } of tags) {
        const southCoast = island.shape.radiusTowards(Math.PI / 2) * MAP_SIZE_OF_BLOCK;
        const wantedSpot = this.pointOnScreen(island.x, island.z + southCoast);
        const spot = this.findLabelSpot(wantedSpot, spotsTaken);
        spotsTaken.push(spot);
        island.label.style.left = `${spot.left}px`;
        island.label.style.top = `${spot.top}px`;

        island.arrow.hidden = isInView;
        const arrowTurn = Math.atan2(middle.top - spot.top, middle.left - spot.left);
        island.arrow.style.transform = `rotate(${arrowTurn}rad)`;
      }
    }

    /* Finds the closest spot to the wanted one that is on the screen and does
       not cover another name tag. It tries a little higher, then lower. */
    findLabelSpot(wantedSpot, spotsTaken) {
      const left = helpers.clamp(wantedSpot.left, LABEL_MARGIN.side, window.innerWidth - LABEL_MARGIN.side);
      const highest = LABEL_MARGIN.top;
      const lowest = window.innerHeight - LABEL_MARGIN.bottom;
      const firstTop = helpers.clamp(wantedSpot.top, highest, lowest);

      const coversAnother = (top) =>
        spotsTaken.some(
          (taken) => Math.abs(taken.left - left) < LABEL_SIZE.width && Math.abs(taken.top - top) < LABEL_SIZE.height
        );
      for (let move = 0; move <= lowest - highest; move += 4) {
        for (const top of [firstTop - move, firstTop + move]) {
          if (top >= highest && top <= lowest && !coversAnother(top)) return { left, top };
        }
      }
      return { left, top: firstTop };
    }

    /* Says whether a point, in pixels, is inside the window. */
    isOnScreen({ left, top }) {
      return left > 0 && left < window.innerWidth && top > 0 && top < window.innerHeight;
    }

    /* Finds where a place on the map is on the screen, in pixels. */
    pointOnScreen(x, z) {
      const point = new THREE.Vector3(x, 0, z).project(this.camera);
      return { left: ((point.x + 1) / 2) * window.innerWidth, top: ((1 - point.y) / 2) * window.innerHeight };
    }

    /* ----- Every frame ----- */

    /* Moves the sea, the clouds and whatever the player is flying. */
    update(seconds) {
      this.secondsPassed += seconds;
      this.sea.material.map.offset.x = this.secondsPassed * 0.012;
      for (const cloud of this.clouds.children) {
        cloud.position.x += seconds * 2;
        if (cloud.position.x > 170) cloud.position.x = -170;
      }

      this.pilot.update(seconds);
      if (this.isFlyingMech) this.vehicle.showBoosters(true);
      else this.vehicle.spinEngines(seconds);
      if (this.isLanding) return;

      this.steerVehicle(seconds);
      this.followVehicle();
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

    /* Finds the island right below, whatever its shape. Gives null over open
       sea. */
    findNearestIsland() {
      const { x, z } = this.vehicle.object.position;
      const isBelow = (island) => {
        const across = x - island.x;
        const along = z - island.z;
        const coast = island.shape.radiusTowards(Math.atan2(along, across)) * MAP_SIZE_OF_BLOCK;
        return Math.hypot(across, along) < coast;
      };
      return this.islands.find(isBelow) || null;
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
