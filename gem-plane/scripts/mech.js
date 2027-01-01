/*
 * mech.js: the player inside the mech suit: stomping, flying on jets, crushing
 * whatever is in the way, and firing the two spinning blasters and the rocket.
 */
(function () {
  "use strict";

  const { config, helpers, blocks, movement, vehicleModels, boxMaker, CharacterModel, ShoulderRocket, sound } = GemPlane;

  const EMPTY = blocks.blockNumbers.empty;
  const SHOT_COUNT = 40;
  const SHOT_COLOUR = "#ff5f4a";

  class Mech {
    /* "isFlyingIn" makes the suit come down to "landingPoint" on its boosters.
       Otherwise it is already standing there. */
    constructor(scene, world, effects, demolition, landingPoint, isFlyingIn) {
      this.scene = scene;
      this.world = world;
      this.effects = effects;
      this.demolition = demolition;

      this.position = landingPoint.clone();
      if (isFlyingIn) this.position.y += config.mech.arrivalHeight;
      this.velocity = new THREE.Vector3();
      this.isOnGround = false;
      this.isArriving = isFlyingIn;
      this.isBlastingOff = false;
      this.pushDirection = new THREE.Vector3();
      this.visibleHeight = this.position.y;

      // 0 is standing and 1 is the flying pose. It slides between the two.
      this.flyingPose = isFlyingIn ? 1 : 0;

      // Where the suit is looking. It follows the camera while it has a pilot.
      this.view = { yaw: 0, pitch: -0.1 };
      this.pilot = null;
      this.walkTime = 0;
      this.barrelSpeed = 0;
      this.secondsUntilNextShot = 0;
      this.nextArm = 0;
      this.shotsInFlight = [];

      this.model = vehicleModels.createMech();
      scene.add(this.model.object);
      this.createShots();
      this.rocket = new ShoulderRocket(scene, effects, demolition, this.model.launcher);
    }

    /* Puts the player's character in the pilot seat. */
    setPilot(character) {
      this.removePilot();
      this.pilot = new CharacterModel(character);
      this.pilot.sitDown();
      this.model.seat.add(this.pilot.object);
    }

    /* Empties the seat when the player gets out. */
    removePilot() {
      if (this.pilot) this.pilot.dispose();
      this.pilot = null;
    }

    /* Says whether the suit is standing on the ground, so the player can get
       out. A small hop down a step still counts as standing. */
    isSettled() {
      return this.flyingPose < 0.5 && !this.isArriving && !this.isBlastingOff;
    }

    /* Puts the suit somewhere else, for a player who is stuck. */
    moveTo(point) {
      this.position.copy(point);
      this.velocity.set(0, 0, 0);
    }

    /* Makes the glowing bolts once. They are reused for every shot. */
    createShots() {
      this.shotPaint = boxMaker.glowPaint(SHOT_COLOUR);
      const shotShape = new THREE.BoxGeometry(0.2, 0.2, 2.2);
      this.spareShots = [];

      for (let made = 0; made < SHOT_COUNT; made += 1) {
        const shot = new THREE.Mesh(shotShape, this.shotPaint);
        shot.visible = false;
        this.scene.add(shot);
        this.spareShots.push(shot);
      }
    }

    /* Moves for one frame. "input" is null when the mech should stand still,
       and "cameraRig" is null when it is parked with nobody inside. */
    update(seconds, input, cameraRig) {
      if (cameraRig) this.view = { yaw: cameraRig.yaw, pitch: cameraRig.pitch };
      const direction = input ? input.walkingDirection() : { sideways: 0, forwards: 0 };
      const isRunning = Boolean(input && input.isHeld("run"));
      const speed = isRunning ? config.mech.runSpeed : config.mech.walkSpeed;

      const { yaw } = this.view;
      const targetX = (direction.sideways * Math.cos(yaw) - direction.forwards * Math.sin(yaw)) * speed;
      const targetZ = (-direction.sideways * Math.sin(yaw) - direction.forwards * Math.cos(yaw)) * speed;
      this.velocity.x = helpers.easeTowards(this.velocity.x, targetX, 7, seconds);
      this.velocity.z = helpers.easeTowards(this.velocity.z, targetZ, 7, seconds);

      this.pushDirection.set(targetX, 0, targetZ).normalize();

      this.useBoosters(seconds, Boolean(input && input.isHeld("jump")));
      this.crushWhatIsInTheWay(seconds);
      movement.moveBody(this.world, this, seconds, config.mech, config.mech.canStepUp);
      this.updateModel(seconds);
      this.updateShots(seconds);
      this.rocket.update(seconds);
    }

    /* Works out how fast the suit should rise or fall. The boosters are lit for
       flying, for blasting off to the map, and for a soft landing on arrival. */
    useBoosters(seconds, isJumpHeld) {
      if (this.isOnGround) this.isArriving = false;
      const isFlying = isJumpHeld && this.position.y < config.mech.highestFlight;

      if (this.isBlastingOff) {
        this.velocity.y = helpers.easeTowards(this.velocity.y, config.mech.blastOffSpeed, 4, seconds);
      } else if (isFlying) {
        this.velocity.y = helpers.easeTowards(this.velocity.y, config.mech.jetSpeed, 5, seconds);
      } else if (this.isArriving) {
        this.velocity.y = -config.mech.jetSpeed;
      } else {
        this.velocity.y -= config.mech.gravity * seconds;
      }

      const areBoostersLit = this.isBlastingOff || isFlying || this.isArriving;
      this.model.showBoosters(areBoostersLit);
      if (areBoostersLit) this.showJetFlames();
    }

    /* Says whether the suit is high up and being steered out over open sea. If
       there is land a little further on, it is only a bay. */
    isHeadingOutToSea() {
      const isHighUp = !this.isOnGround && this.position.y > config.mech.seaCrossingHeight;
      if (!isHighUp || this.pushDirection.lengthSq() === 0) return false;

      // Start looking past the suit's own width. On a slanted coast, a shoulder
      // can be stopped by the sea while there is still land right in front.
      for (let distance = config.mech.halfWidth + 3; distance <= config.mech.widestBay; distance += 2) {
        if (this.isLandAhead(distance)) return false;
      }
      return true;
    }

    /* Says whether there is land this many blocks ahead, the way the suit is
       being steered. */
    isLandAhead(distance) {
      const ahead = this.position.clone().addScaledVector(this.pushDirection, distance);
      return this.world.isLand(ahead.x, ahead.z);
    }

    /* Smashes any blocks the suit is about to walk into. */
    crushWhatIsInTheWay(seconds) {
      const reach = config.mech.halfWidth + 0.25;
      const nextX = this.position.x + this.velocity.x * seconds * 1.5;
      const nextZ = this.position.z + this.velocity.z * seconds * 1.5;
      const isFlying = !this.isOnGround;
      const lowestCell = Math.floor(this.position.y + (isFlying ? 0.05 : 1.05));
      const cellsToCrush = [];

      for (let x = Math.floor(nextX - reach); x <= Math.floor(nextX + reach); x += 1) {
        for (let z = Math.floor(nextZ - reach); z <= Math.floor(nextZ + reach); z += 1) {
          for (let y = lowestCell; y <= Math.floor(this.position.y + config.mech.height); y += 1) {
            const isFilled = this.world.blockAt(x, y, z) !== EMPTY;
            if (isFilled && this.world.canDestroy(x, y, z)) cellsToCrush.push([x, y, z]);
          }
        }
      }
      if (cellsToCrush.length > 0) this.demolition.crush(cellsToCrush, this.position);
    }

    /* Sends flames down from the two jets on the suit's back. */
    showJetFlames() {
      for (const side of [-0.55, 0.55]) {
        const nozzle = this.model.object.localToWorld(new THREE.Vector3(side, 2, 1));
        const velocity = new THREE.Vector3(helpers.randomBetween(-1, 1), -9, helpers.randomBetween(-1, 1));
        this.effects.sendLight(nozzle, velocity, helpers.pickFrom(["#ffd23f", "#ff8a1f", "#7fe9ff"]), 0.8, 0.4);
      }
    }

    /* Turns the suit, stomps the legs, tilts the arms and spins the barrels. */
    updateModel(seconds) {
      const speed = Math.hypot(this.velocity.x, this.velocity.z);
      const { object, legs, arms, barrels } = this.model;

      const isClimbing = this.isOnGround && this.position.y > this.visibleHeight;
      this.visibleHeight = isClimbing
        ? helpers.easeTowards(this.visibleHeight, this.position.y, 12, seconds)
        : this.position.y;

      const stompBefore = Math.floor(this.walkTime / Math.PI);
      if (this.isOnGround) this.walkTime += speed * seconds * 0.62;
      const hasStomped = Math.floor(this.walkTime / Math.PI) !== stompBefore;
      if (hasStomped && speed > 2) {
        sound.play("mechStep");
        this.effects.shake = Math.max(this.effects.shake, 0.06);
      }

      // Slide into and out of the flying pose, so the legs never snap.
      this.flyingPose = helpers.easeTowards(this.flyingPose, this.isOnGround ? 0 : 1, 9, seconds);
      const stride = Math.min(1, speed / 6);
      const walkSwing = Math.sin(this.walkTime) * stride * 0.5;
      legs[0].rotation.x = helpers.blend(walkSwing, 0.18, this.flyingPose);
      legs[1].rotation.x = helpers.blend(-walkSwing, 0.18, this.flyingPose);

      const bounce = Math.abs(Math.cos(this.walkTime)) * stride * 0.14 * (1 - this.flyingPose);
      object.position.set(this.position.x, this.visibleHeight + bounce, this.position.z);

      const turnNeeded = Math.atan2(
        Math.sin(this.view.yaw - object.rotation.y),
        Math.cos(this.view.yaw - object.rotation.y)
      );
      object.rotation.y += turnNeeded * Math.min(1, seconds * 12);

      for (const arm of arms) arm.rotation.x = helpers.clamp(this.view.pitch + 0.08, -0.9, 0.9);
      this.model.launcher.tube.rotation.x = helpers.clamp(this.view.pitch + 0.08, -0.5, 0.7);

      this.barrelSpeed = Math.max(0, this.barrelSpeed - seconds * 22);
      for (const barrelRing of barrels) barrelRing.rotation.z += this.barrelSpeed * seconds;

      if (this.pilot) this.pilot.update(seconds);
      object.updateMatrixWorld();
    }

    /* Keeps firing for as long as the button is held. */
    fire(seconds, cameraRig) {
      this.barrelSpeed = 26;
      this.secondsUntilNextShot -= seconds;

      while (this.secondsUntilNextShot <= 0) {
        this.secondsUntilNextShot += 1 / config.mech.shotsPerSecond;
        this.shootOnce(cameraRig);
      }
    }

    /* Sends one bolt from a barrel to the point under the crosshair. */
    shootOnce(cameraRig) {
      const shot = this.spareShots.pop();
      if (!shot) return;

      const { point: target, hitSomething } = cameraRig.findAimPoint(config.mech.shotRange);
      const muzzle = this.model.muzzles[this.nextArm].getWorldPosition(new THREE.Vector3());
      this.nextArm = 1 - this.nextArm;

      const path = target.clone().sub(muzzle);
      const direction = path.clone().normalize();
      shot.position.copy(muzzle);
      shot.lookAt(target);
      shot.visible = true;

      this.shotsInFlight.push({ shot, target, direction, distanceLeft: path.length(), hitSomething });
      this.effects.sparkle(muzzle, "#ffd23f", 2, 4);
      sound.play("blaster");
    }

    /* Moves the bolts, and blows a hole where each one lands. */
    updateShots(seconds) {
      const travel = config.mech.shotSpeed * seconds;

      for (const flight of this.shotsInFlight.slice()) {
        flight.shot.position.addScaledVector(flight.direction, travel);
        flight.distanceLeft -= travel;
        if (flight.distanceLeft > 0) continue;

        flight.shot.visible = false;
        this.spareShots.push(flight.shot);
        this.shotsInFlight.splice(this.shotsInFlight.indexOf(flight), 1);
        if (!flight.hitSomething) continue;

        this.demolition.blast(flight.target, config.mech.shotRadius, 12);
        this.effects.sparkle(flight.target, "#ffb12e", 7, 8);
        this.effects.shake = Math.max(this.effects.shake, 0.05);
      }
    }

    /* Takes the suit away and frees the memory it used. */
    dispose() {
      this.removePilot();
      this.model.object.removeFromParent();
      helpers.disposeObject(this.model.object);
    }
  }

  /* Where the camera goes, and how far away you can be to get in, and how far
     from the suit you stand after getting out. */
  Mech.cameraView = { above: 4.6, behind: config.camera.behindMech, toTheSide: 1.6 };
  Mech.reach = { getIn: 4.5, getOut: 3.6 };

  GemPlane.Mech = Mech;
})();
