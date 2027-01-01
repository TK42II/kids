/*
 * jet.js: the player's jet while it is on an island: dropping in, standing on
 * the landing pad, and taking off. The mech suit offers the same functions, so
 * the world screen can treat both of them as "a vehicle".
 */
(function () {
  "use strict";

  const { config, helpers, vehicleModels, CharacterModel } = GemPlane;

  const PARKED_FACING = 0.5;
  const DROP_SPEED = 9;
  const TAKE_OFF = { climb: 14, forwards: 30, quickness: 2.2, noseUp: 0.3 };

  class Jet {
    /* The jet comes down from "dropHeight" blocks above the landing pad. */
    constructor(scene, landingPoint, dropHeight) {
      this.groundHeight = landingPoint.y;
      this.dropHeight = dropHeight;
      this.position = landingPoint.clone();
      this.position.y += dropHeight;
      this.velocity = new THREE.Vector3();
      this.isBlastingOff = false;
      this.pilot = null;

      this.model = vehicleModels.createAirplane();
      this.model.object.rotation.set(0, PARKED_FACING, 0, "YXZ");
      this.facing = PARKED_FACING;
      scene.add(this.model.object);
      this.placeModel();
    }

    /* Puts the player's character in the only seat. */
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

    /* Says whether the jet is safely on the ground, so the player can get out. */
    isSettled() {
      return this.dropHeight === 0 && !this.isBlastingOff;
    }

    /* Moves the jet for one frame. It only moves to land and to take off. */
    update(seconds) {
      if (this.pilot) this.pilot.update(seconds);
      if (this.isSettled()) return;

      this.model.spinEngines(seconds);
      if (this.isBlastingOff) {
        this.takeOff(seconds);
      } else {
        this.dropHeight = Math.max(0, this.dropHeight - DROP_SPEED * seconds);
        this.position.y = this.groundHeight + this.dropHeight;
      }
      this.placeModel();
    }

    /* Lifts the nose and roars away, faster and faster. */
    takeOff(seconds) {
      const targetX = -Math.sin(this.facing) * TAKE_OFF.forwards;
      const targetZ = -Math.cos(this.facing) * TAKE_OFF.forwards;
      this.velocity.x = helpers.easeTowards(this.velocity.x, targetX, TAKE_OFF.quickness, seconds);
      this.velocity.y = helpers.easeTowards(this.velocity.y, TAKE_OFF.climb, TAKE_OFF.quickness, seconds);
      this.velocity.z = helpers.easeTowards(this.velocity.z, targetZ, TAKE_OFF.quickness, seconds);
      this.position.addScaledVector(this.velocity, seconds);

      const { rotation } = this.model.object;
      rotation.x = helpers.easeTowards(rotation.x, TAKE_OFF.noseUp, 4, seconds);
    }

    /* Draws the jet where it really is. */
    placeModel() {
      this.model.object.position.copy(this.position);
    }

    /* Takes the jet away and frees the memory it used. */
    dispose() {
      this.removePilot();
      this.model.object.removeFromParent();
      helpers.disposeObject(this.model.object);
    }
  }

  /* Where the camera goes, and how far away you can be to get in, and how far
     from the jet you stand after getting out. */
  Jet.cameraView = { above: 4.2, behind: config.camera.behindJet, toTheSide: 0 };
  Jet.reach = { getIn: 6, getOut: 4.5 };

  GemPlane.Jet = Jet;
})();
