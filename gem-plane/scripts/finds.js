/*
 * finds.js: the rocks and gems that bombs turn up. This file decides what is
 * found, where the one rare gem is hidden, and when the player picks things up.
 */
(function () {
  "use strict";

  const { config, helpers, gemModels, sound } = GemPlane;

  const COMMON_KINDS = ["rock", "small", "medium"];
  const FLIGHT_SECONDS = 0.75;
  const ROCK_STAYS_SECONDS = 6;
  const PICK_UP_DISTANCE = 0.9;

  /* Picks a rock, small gem or medium gem, using the odds in config.js. */
  function rollForFind() {
    const totalOdds = COMMON_KINDS.reduce((total, kind) => total + config.finds[kind].odds, 0);
    let roll = Math.random() * totalOdds;

    for (const kind of COMMON_KINDS) {
      roll -= config.finds[kind].odds;
      if (roll < 0) return kind;
    }
    return "rock";
  }

  class Finds {
    constructor(scene, world, effects, biomeKey, { hasRareGem }) {
      this.scene = scene;
      this.world = world;
      this.effects = effects;
      this.biomeKey = biomeKey;
      this.finds = [];
      this.rareSpot = hasRareGem ? this.chooseRareSpot() : null;

      // The world screen fills this in to count the gems.
      this.onCollect = () => {};
    }

    /* ----- The rare gem ----- */

    /*
     * Hides the rare gem under open ground, away from the start and the coast.
     * Open ground matters: a bomb can always reach it, and so can the player.
     */
    chooseRareSpot() {
      const { start } = this.world.places;
      const { closestToStart, distanceFromCoast } = config.rareGem;
      const reachableColumns = this.world.findReachableColumns();

      for (let attempt = 0; attempt < 5000; attempt += 1) {
        const x = helpers.randomWhole(0, this.world.width - 1);
        const z = helpers.randomWhole(0, this.world.depth - 1);

        const isFarFromStart = Math.hypot(x - start.x, z - start.z) >= closestToStart;
        const isFarEnough = isFarFromStart && this.world.isLandAllRound(x, z, distanceFromCoast);
        const isProtected = this.world.protectedColumns[this.world.columnIndex(x, z)];
        if (isFarEnough && !isProtected && this.isGoodLandingSpot(x, z, reachableColumns)) return { x: x + 0.5, z: z + 0.5 };
      }

      // This is very unlikely, but the gem must always exist somewhere.
      return { x: start.x, z: start.z - 8 };
    }

    /* Finds how far an explosion was from the hidden rare gem, along the ground.
       Gives null once the gem has been turned up. */
    distanceToRare(point) {
      return this.rareSpot ? Math.hypot(point.x - this.rareSpot.x, point.z - this.rareSpot.z) : null;
    }

    /* ----- Turning things up ----- */

    /* Works out what an explosion turns up, and throws it into the air. */
    turnUp(explosionPoint) {
      const { fewest, most } = config.findsPerBomb;
      const findCount = helpers.randomWhole(fewest, most);

      // Searching the whole island is slow work, so do it once for each bomb.
      const reachableColumns = this.world.findReachableColumns();
      const launchFind = (kind) => this.launch(kind, explosionPoint, this.chooseLandingSpot(explosionPoint, reachableColumns));
      for (let count = 0; count < findCount; count += 1) launchFind(rollForFind());

      const distanceToRare = this.distanceToRare(explosionPoint);
      const foundRare = distanceToRare !== null && distanceToRare <= config.rareGem.bombMustLandWithin;
      if (foundRare) {
        launchFind("rare");
        this.rareSpot = null;
        sound.play("rareAppears");
      }
      return { foundRare, distanceToRare };
    }

    /* Says whether something can land in a column and be walked up to. */
    isGoodLandingSpot(x, z, reachableColumns) {
      return this.world.isLand(x, z) && reachableColumns[this.world.columnIndex(x, z)] === 1;
    }

    /* Picks a clear place near the explosion for a find to come down. */
    chooseLandingSpot(explosionPoint, reachableColumns) {
      for (let attempt = 0; attempt < 60; attempt += 1) {
        // Look a little further away after each miss.
        const reach = helpers.randomBetween(1, 3.2) + attempt * 0.12;
        const angle = Math.random() * Math.PI * 2;
        const x = Math.floor(explosionPoint.x + Math.cos(angle) * reach);
        const z = Math.floor(explosionPoint.z + Math.sin(angle) * reach);
        if (this.isGoodLandingSpot(x, z, reachableColumns)) return { x: x + 0.5, z: z + 0.5 };
      }
      return { x: this.world.places.start.x, z: this.world.places.start.z };
    }

    /* Throws one find up in an arc that ends at its landing spot. */
    launch(kind, explosionPoint, landing) {
      const object = gemModels.createFind(kind, this.biomeKey);
      object.position.copy(explosionPoint);
      this.scene.add(object);

      const find = { kind, object, start: explosionPoint.clone(), landing, age: 0, isFlying: true };
      this.finds.push(find);

      if (kind === "rare") {
        const colour = config.biomes[this.biomeKey].gemColours.rare;
        find.beam = gemModels.createLightBeam(colour, 45, 0.7);
        object.add(find.beam);
      }
    }

    /* ----- Every frame ----- */

    /* Moves the finds and collects the ones the player has reached. */
    update(seconds, playerPosition) {
      for (const find of this.finds.slice()) {
        find.age += seconds;

        if (find.isFlying) this.flyToLanding(find);
        else if (find.kind === "rock") this.fadeRock(find);
        else this.waitToBeCollected(find, seconds, playerPosition);
      }
    }

    /* Moves a find along its arc. It always ends on its landing spot, so
       nothing can bounce away and get lost. */
    flyToLanding(find) {
      const progress = Math.min(1, find.age / FLIGHT_SECONDS);
      const floor = this.world.standingHeight(Math.floor(find.landing.x), Math.floor(find.landing.z));
      const landingHeight = floor === null ? find.start.y : floor;

      const arcHeight = Math.sin(progress * Math.PI) * 3.4;
      find.object.position.set(
        helpers.blend(find.start.x, find.landing.x, progress),
        helpers.blend(find.start.y, landingHeight, progress) + arcHeight,
        helpers.blend(find.start.z, find.landing.z, progress)
      );
      find.object.rotation.y = progress * 7;

      if (progress < 1) return;
      find.isFlying = false;
      find.age = 0;
    }

    /* Rocks are worth nothing, so they shrink away to keep the ground tidy. */
    fadeRock(find) {
      const secondsLeft = ROCK_STAYS_SECONDS - find.age;
      find.object.scale.setScalar(helpers.clamp(secondsLeft, 0.001, 1));
      if (secondsLeft <= 0) this.remove(find);
    }

    /* Gems spin and bob. Close ones are pulled to the player, so a gem at the
       bottom of a hole or behind a tree can always be picked up. */
    waitToBeCollected(find, seconds, playerPosition) {
      const { position } = find.object;
      find.object.rotation.y += seconds * 1.8;

      const across = playerPosition.x - position.x;
      const along = playerPosition.z - position.z;
      const flatDistance = Math.hypot(across, along);
      const heightDifference = playerPosition.y - position.y;
      const isInReach = flatDistance < config.player.gemPullDistance && Math.abs(heightDifference) < 5;

      if (isInReach) {
        const pull = Math.min(1, seconds * 9);
        position.x += across * pull;
        position.z += along * pull;
        position.y += (heightDifference + 0.4) * pull;
        if (flatDistance < PICK_UP_DISTANCE && Math.abs(heightDifference) < 1.4) this.collect(find);
        return;
      }

      // Sink if a later bomb has dug the ground out from underneath.
      const floor = this.world.floorBelow(position.x, position.y + 0.5, position.z);
      const bob = 0.12 + Math.sin(find.age * 2.6) * 0.1;
      position.y = helpers.easeTowards(position.y, floor + bob, 8, seconds);

      const twinkleChance = find.kind === "rare" ? 0.5 : 0.05;
      if (Math.random() < twinkleChance) {
        const colour = config.biomes[this.biomeKey].gemColours[find.kind];
        this.effects.sparkle({ x: position.x, y: position.y + 0.7, z: position.z }, colour, 1, 2.5);
      }
    }

    /* Picks up a gem with a burst of sparkles, and reports what kind it was. */
    collect(find) {
      const { x, y, z } = find.object.position;
      const colour = config.biomes[this.biomeKey].gemColours[find.kind];
      this.effects.sparkle({ x, y: y + 0.6, z }, colour, find.kind === "rare" ? 60 : 14, find.kind === "rare" ? 10 : 5);
      this.remove(find);
      this.onCollect(find.kind);
    }

    /* Says where the uncovered rare gem is, so the arrow can point to it. */
    rarePosition() {
      const rareFind = this.finds.find((find) => find.kind === "rare");
      return rareFind ? rareFind.object.position : null;
    }

    /* Takes a find out of the scene and frees its memory. */
    remove(find) {
      this.scene.remove(find.object);
      helpers.disposeObject(find.object);
      this.finds.splice(this.finds.indexOf(find), 1);
    }
  }

  GemPlane.Finds = Finds;
})();
