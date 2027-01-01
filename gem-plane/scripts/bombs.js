/*
 * bombs.js: throwing bombs. A bomb flies in an arc to where the player is
 * aiming, lands with a thud, fizzes for a moment and then explodes.
 */
(function () {
  "use strict";

  const { config, helpers, boxMaker, sound } = GemPlane;
  const { addBox, paint, glowPaint } = boxMaker;

  const FLYING_SPEED = 21;

  /* Builds the bomb: a chunky dark block with a burning fuse. */
  function createBombModel() {
    const group = new THREE.Group();
    const body = new THREE.MeshLambertMaterial({ color: "#2d3242", emissive: "#000000" });
    addBox(group, [0.46, 0.46, 0.46], [0, 0, 0], body);
    addBox(group, [0.54, 0.3, 0.3], [0, 0, 0], body);
    addBox(group, [0.3, 0.54, 0.3], [0, 0, 0], body);
    addBox(group, [0.3, 0.3, 0.54], [0, 0, 0], body);
    addBox(group, [0.16, 0.12, 0.16], [0, 0.32, 0], paint("#aab4c4"));
    addBox(group, [0.05, 0.18, 0.05], [0, 0.44, 0], paint("#e8d8b0"));
    addBox(group, [0.12, 0.12, 0.12], [0, 0.55, 0], glowPaint("#ffb12e"));
    return { group, body };
  }

  class Bombs {
    constructor(scene, world, effects) {
      this.scene = scene;
      this.world = world;
      this.effects = effects;
      this.bombs = [];

      // The world screen fills this in with what an explosion should do.
      this.onExplode = () => {};
    }

    /*
     * Throws a bomb so that it comes down on the target. We choose how long the
     * flight takes, then work out the starting speed that makes it fit.
     */
    throwBomb(start, target) {
      const distance = start.distanceTo(target);
      const flightSeconds = helpers.clamp(distance / FLYING_SPEED, 0.32, 1.7);

      const velocity = target.clone().sub(start).divideScalar(flightSeconds);
      velocity.y += 0.5 * config.bomb.gravity * flightSeconds;

      const { group, body } = createBombModel();
      group.position.copy(start);
      this.scene.add(group);
      this.bombs.push({ object: group, body, velocity, hasLanded: false, secondsLeft: config.bomb.secondsBeforeBang });
      sound.play("throwBomb");
    }

    /* Moves every bomb on by one frame: some are flying, some are fizzing. */
    update(seconds) {
      for (const bomb of this.bombs.slice()) {
        if (bomb.hasLanded) this.burnFuse(bomb, seconds);
        else this.fly(bomb, seconds);
      }
    }

    /* Moves a bomb through the air until it touches something. */
    fly(bomb, seconds) {
      bomb.velocity.y -= config.bomb.gravity * seconds;
      const travel = bomb.velocity.length() * seconds;
      const direction = bomb.velocity.clone().normalize();
      const hit = this.world.castRay(bomb.object.position, direction, travel + 0.2);

      if (hit) {
        // Stop just before the surface, so the bomb sits on it.
        bomb.object.position.copy(hit.point).addScaledVector(direction, -0.22);
        bomb.hasLanded = true;
        sound.play("bombLands");
        return;
      }

      bomb.object.position.addScaledVector(bomb.velocity, seconds);
      bomb.object.rotation.x -= seconds * 9;
      bomb.object.rotation.z += seconds * 3;
      this.effects.sendLight(bomb.object.position, new THREE.Vector3(0, 0.5, 0), "#ffb12e", 0.32, 0.35);

      if (bomb.object.position.y < config.world.seaLevel) this.sink(bomb);
    }

    /* A bomb thrown off the island just splashes into the sea. */
    sink(bomb) {
      const splashPoint = bomb.object.position.clone();
      splashPoint.y = config.world.seaLevel + 0.2;
      this.effects.sparkle(splashPoint, "#e8f8ff", 18, 7);
      sound.play("splash");
      this.remove(bomb);
    }

    /* Flashes and swells faster and faster, then goes off. */
    burnFuse(bomb, seconds) {
      bomb.secondsLeft -= seconds;
      const burned = 1 - bomb.secondsLeft / config.bomb.secondsBeforeBang;
      const flash = Math.sin(burned * burned * 26) > 0 ? 0.75 : 0;

      bomb.body.emissive.setRGB(flash, flash * 0.75, flash * 0.45);
      bomb.object.scale.setScalar(1 + burned * 0.35);
      this.effects.sparkle({ x: bomb.object.position.x, y: bomb.object.position.y + 0.5, z: bomb.object.position.z }, "#ffd23f", 1, 3);

      if (bomb.secondsLeft > 0) return;
      const explosionPoint = bomb.object.position.clone();
      this.remove(bomb);
      this.onExplode(explosionPoint);
    }

    /* Takes a bomb out of the scene and frees its memory. */
    remove(bomb) {
      this.scene.remove(bomb.object);
      helpers.disposeObject(bomb.object);
      this.bombs.splice(this.bombs.indexOf(bomb), 1);
    }
  }

  GemPlane.Bombs = Bombs;
})();
