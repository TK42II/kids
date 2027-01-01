/*
 * shoulder-rocket.js: the big rocket on the mech suit's shoulder. It makes an
 * enormous explosion, then needs a few seconds before it can fire again.
 */
(function () {
  "use strict";

  const { config, helpers, vehicleModels, sound } = GemPlane;

  const TRAIL_COLOURS = ["#fff2a8", "#ffd23f", "#ff8a1f"];

  /* The next rocket slides into the launcher during the last part of the wait. */
  const RELOAD_STARTS_AT = 0.7;

  class ShoulderRocket {
    /* "launcher" is the part of the mech model that holds the rocket. */
    constructor(scene, effects, demolition, launcher) {
      this.effects = effects;
      this.demolition = demolition;
      this.launcher = launcher;
      this.secondsUntilReady = 0;
      this.flight = null;

      this.flyingRocket = vehicleModels.createRocket();
      this.flyingRocket.visible = false;
      scene.add(this.flyingRocket);
    }

    /* Says how full the recharge meter is, from 0 (just fired) to 1 (ready). */
    chargeAmount() {
      return 1 - this.secondsUntilReady / config.mech.rocket.rechargeSeconds;
    }

    /* Fires at the point under the crosshair. Does nothing while recharging. */
    tryToFire(cameraRig) {
      if (this.secondsUntilReady > 0) return;
      this.secondsUntilReady = config.mech.rocket.rechargeSeconds;

      const { point: target, hitSomething } = cameraRig.findAimPoint(config.mech.rocket.range);
      const start = this.launcher.mouth.getWorldPosition(new THREE.Vector3());
      const path = target.clone().sub(start);

      this.flyingRocket.position.copy(start);
      this.flyingRocket.lookAt(target);
      this.flyingRocket.visible = true;
      this.flight = { target, hitSomething, direction: path.clone().normalize(), distanceLeft: path.length() };

      this.effects.sparkle(start, "#ffb12e", 24, 7);
      sound.play("rocketLaunch");
    }

    /* Recharges, moves the rocket in the air, and loads the next one. */
    update(seconds) {
      const wasRecharging = this.secondsUntilReady > 0;
      this.secondsUntilReady = Math.max(0, this.secondsUntilReady - seconds);
      if (wasRecharging && this.secondsUntilReady === 0) sound.play("rocketReady");

      this.showLoadedRocket();
      if (this.flight) this.moveFlyingRocket(seconds);
    }

    /* Slides the next rocket up the launcher as it finishes recharging. */
    showLoadedRocket() {
      const reloaded = helpers.smoothStep((this.chargeAmount() - RELOAD_STARTS_AT) / (1 - RELOAD_STARTS_AT));
      this.launcher.rocket.visible = reloaded > 0;
      this.launcher.rocket.position.z = helpers.blend(1, 0, reloaded);
    }

    /* Flies the rocket along its path, with fire and smoke behind it. */
    moveFlyingRocket(seconds) {
      const travel = Math.min(config.mech.rocket.speed * seconds, this.flight.distanceLeft);
      this.flyingRocket.position.addScaledVector(this.flight.direction, travel);
      this.flight.distanceLeft -= travel;

      for (let made = 0; made < 4; made += 1) {
        const drift = new THREE.Vector3().randomDirection().multiplyScalar(1.5);
        const behind = this.flyingRocket.position.clone().addScaledVector(this.flight.direction, -Math.random() * travel);
        this.effects.sendLight(behind, drift, helpers.pickFrom(TRAIL_COLOURS), 1.1, 0.5);
      }
      if (this.flight.distanceLeft <= 0) this.explode();
    }

    /* Makes the enormous explosion, and the enormous hole. */
    explode() {
      const { target, hitSomething } = this.flight;
      const { blastRadius, mostFlyingBlocks } = config.mech.rocket;
      this.flight = null;
      this.flyingRocket.visible = false;

      this.effects.explodeHugely(target, blastRadius);
      sound.play("hugeExplosion");
      if (hitSomething) this.demolition.blast(target, blastRadius, mostFlyingBlocks);
    }
  }

  GemPlane.ShoulderRocket = ShoulderRocket;
})();
