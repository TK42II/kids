/*
 * effects.js: flying blocks, explosions, sparkles and fireworks.
 *
 * To stay fast, the game makes a fixed number of blocks and lights at the start
 * and uses them again and again, instead of making new ones for each explosion.
 */
(function () {
  "use strict";

  const { helpers, blocks, GlowPoints } = GemPlane;
  const { randomBetween, pickFrom } = helpers;

  const FLYING_BLOCK_COUNT = 1300;
  const LIGHT_COUNT = 900;
  const GRAVITY = 24;
  const FIRE_COLOURS = ["#fff2a8", "#ffd23f", "#ff9a2e", "#ff5a2a"];
  const PARTY_COLOURS = ["#ff5f7e", "#ffd23f", "#4fe08a", "#5cc8ff", "#b98cff", "#ffffff"];

  class Effects {
    constructor(scene, world) {
      this.scene = scene;
      this.world = world;
      this.shake = 0;

      this.createFlyingBlocks();
      this.createLights();

      // One lamp is moved to each explosion. It stays in the scene, switched
      // off, because adding a lamp in the middle of the game causes a stutter.
      this.flashLamp = new THREE.PointLight("#ffb45e", 0, 26);
      scene.add(this.flashLamp);
    }

    /* Makes all the flying blocks at once, too small to see until needed. */
    createFlyingBlocks() {
      this.blockMesh = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial(),
        FLYING_BLOCK_COUNT
      );
      this.blockMesh.castShadow = true;
      this.blockMesh.frustumCulled = false;
      this.flyingBlocks = [];
      this.nextBlock = 0;
      this.blockShape = new THREE.Object3D();

      for (let blockNumber = 0; blockNumber < FLYING_BLOCK_COUNT; blockNumber += 1) {
        this.flyingBlocks.push({
          position: new THREE.Vector3(),
          velocity: new THREE.Vector3(),
          turn: new THREE.Vector3(),
          turnSpeed: new THREE.Vector3(),
          size: 0,
          secondsLeft: 0,
        });
        this.blockMesh.setMatrixAt(blockNumber, new THREE.Matrix4().makeScale(0, 0, 0));
        this.blockMesh.setColorAt(blockNumber, new THREE.Color());
      }
      this.scene.add(this.blockMesh);
    }

    /* Makes all the sparks and lights at once, switched off until needed. */
    createLights() {
      this.glowPoints = new GlowPoints(LIGHT_COUNT);
      this.scene.add(this.glowPoints.object);
      this.lights = [];
      this.nextLight = 0;

      for (let lightNumber = 0; lightNumber < LIGHT_COUNT; lightNumber += 1) {
        this.lights.push({
          position: new THREE.Vector3(),
          velocity: new THREE.Vector3(),
          colour: new THREE.Color(),
          size: 0,
          gravity: 0,
          secondsLeft: 0,
          lifeSeconds: 1,
        });
      }
    }

    /* ----- Making things fly ----- */

    /* Throws one block into the air, reusing the oldest one. */
    throwBlock({ x, y, z }, velocity, colour, size, lifeSeconds) {
      const flyingBlock = this.flyingBlocks[this.nextBlock];
      flyingBlock.position.set(x, y, z);
      flyingBlock.velocity.copy(velocity);
      flyingBlock.turn.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      flyingBlock.turnSpeed.set(randomBetween(-8, 8), randomBetween(-8, 8), randomBetween(-8, 8));
      flyingBlock.size = size;
      flyingBlock.secondsLeft = lifeSeconds;

      this.blockMesh.setColorAt(this.nextBlock, colour);
      this.blockMesh.instanceColor.needsUpdate = true;
      this.nextBlock = (this.nextBlock + 1) % FLYING_BLOCK_COUNT;
    }

    /* Sends up one glowing light, reusing the oldest one. */
    sendLight({ x, y, z }, velocity, colour, size, lifeSeconds, gravity = 0) {
      const light = this.lights[this.nextLight];
      light.position.set(x, y, z);
      light.velocity.copy(velocity);
      light.colour.set(colour);
      light.size = size;
      light.gravity = gravity;
      light.secondsLeft = lifeSeconds;
      light.lifeSeconds = lifeSeconds;
      this.nextLight = (this.nextLight + 1) % LIGHT_COUNT;
    }

    /*
     * Turns blocks that were blasted out of the world into flying ones.
     * Only some of them fly when there are a lot, to keep the game quick.
     */
    scatterBlocks(removedBlocks, blastCentre, mostBlocks, force = 9) {
      const share = Math.min(1, mostBlocks / Math.max(1, removedBlocks.length));

      for (const removed of removedBlocks) {
        if (Math.random() > share) continue;

        const centre = { x: removed.x + 0.5, y: removed.y + 0.5, z: removed.z + 0.5 };
        const away = new THREE.Vector3(centre.x - blastCentre.x, 0, centre.z - blastCentre.z);
        away.normalize().multiplyScalar(randomBetween(0.2, 1) * force);
        away.x += randomBetween(-2, 2);
        away.z += randomBetween(-2, 2);
        away.y = randomBetween(0.4, 1.35) * force;

        const type = blocks.blockTypes[blocks.blockNames[removed.blockNumber]];
        const colour = new THREE.Color(Math.random() < 0.5 && type.top ? type.top : type.side);
        colour.multiplyScalar(randomBetween(0.85, 1.05));
        this.throwBlock(centre, away, colour, randomBetween(0.3, 0.75), randomBetween(1.1, 2.4));
      }
    }

    /* A full bomb explosion: fire, smoke, a flash and a shaking camera. */
    explode(centre, power = 1) {
      for (let count = 0; count < 46 * power; count += 1) {
        const velocity = new THREE.Vector3().randomDirection().multiplyScalar(randomBetween(2, 12) * power);
        velocity.y = Math.abs(velocity.y) * 0.9;
        this.sendLight(centre, velocity, pickFrom(FIRE_COLOURS), randomBetween(0.6, 1.7), randomBetween(0.25, 0.75));
      }

      for (let count = 0; count < 16 * power; count += 1) {
        const velocity = new THREE.Vector3().randomDirection().multiplyScalar(randomBetween(2, 6));
        velocity.y = Math.abs(velocity.y) + 3;
        const smoke = new THREE.Color().setScalar(randomBetween(0.3, 0.75));
        this.throwBlock(centre, velocity, smoke, randomBetween(0.25, 0.6), randomBetween(0.5, 1.1));
      }

      this.flashLamp.position.set(centre.x, centre.y + 1.5, centre.z);
      this.flashLamp.intensity = 1.5;
      this.shake = Math.max(this.shake, 0.32 * power);
    }

    /* The shoulder rocket's explosion: a fireball, a tower of smoke and a ring
       of fire that races outwards along the ground. */
    explodeHugely(centre, radius) {
      this.explode(centre, 2);

      const ringLights = 90;
      for (let count = 0; count < ringLights; count += 1) {
        const angle = (count / ringLights) * Math.PI * 2;
        const speed = radius * randomBetween(1.7, 2.1);
        const velocity = new THREE.Vector3(Math.cos(angle) * speed, randomBetween(0, 2), Math.sin(angle) * speed);
        this.sendLight({ x: centre.x, y: centre.y + 1, z: centre.z }, velocity, pickFrom(FIRE_COLOURS), 2.2, 0.6);
      }

      for (let count = 0; count < 70; count += 1) {
        const velocity = new THREE.Vector3(randomBetween(-4, 4), randomBetween(8, 24), randomBetween(-4, 4));
        const smoke = new THREE.Color().setScalar(randomBetween(0.25, 0.6));
        this.throwBlock(centre, velocity, smoke, randomBetween(0.6, 1.5), randomBetween(1, 1.9));
      }

      this.flashLamp.intensity = 2.5;
      this.shake = Math.max(this.shake, 0.7);
    }

    /* A small puff of sparks where a blaster shot lands. */
    sparkle(centre, colour, count = 8, speed = 5) {
      for (let made = 0; made < count; made += 1) {
        const velocity = new THREE.Vector3().randomDirection().multiplyScalar(randomBetween(0.3, 1) * speed);
        velocity.y += speed * 0.3;
        this.sendLight(centre, velocity, colour, randomBetween(0.2, 0.55), randomBetween(0.25, 0.7), 6);
      }
    }

    /* One firework, high in the sky, with falling coloured blocks. */
    firework(centre) {
      const colour = pickFrom(PARTY_COLOURS);
      for (let count = 0; count < 70; count += 1) {
        const velocity = new THREE.Vector3().randomDirection().multiplyScalar(randomBetween(7, 13));
        this.sendLight(centre, velocity, count % 4 ? colour : "#ffffff", randomBetween(0.7, 1.4), randomBetween(0.9, 1.7), 5);
      }
    }

    /* A shower of confetti blocks around a point. */
    confetti(centre, count = 60) {
      for (let made = 0; made < count; made += 1) {
        const velocity = new THREE.Vector3(randomBetween(-5, 5), randomBetween(6, 14), randomBetween(-5, 5));
        const colour = new THREE.Color(pickFrom(PARTY_COLOURS));
        this.throwBlock(centre, velocity, colour, randomBetween(0.1, 0.22), randomBetween(1.6, 3));
      }
    }

    /* ----- Every frame ----- */

    /* Moves everything that is flying, and lets the flash and shaking die
       down. */
    update(seconds) {
      this.updateFlyingBlocks(seconds);
      this.updateLights(seconds);
      this.flashLamp.intensity = Math.max(0, this.flashLamp.intensity - seconds * 5);
      this.shake = Math.max(0, this.shake - seconds * 0.9);
    }

    /* Moves, spins and shrinks each flying block. */
    updateFlyingBlocks(seconds) {
      this.flyingBlocks.forEach((flyingBlock, blockNumber) => {
        if (flyingBlock.secondsLeft <= 0) return;

        flyingBlock.secondsLeft -= seconds;
        flyingBlock.velocity.y -= GRAVITY * seconds;
        flyingBlock.position.addScaledVector(flyingBlock.velocity, seconds);
        flyingBlock.turn.addScaledVector(flyingBlock.turnSpeed, seconds);
        this.bounceOffGround(flyingBlock);

        // Shrink away during the last moments.
        const size = flyingBlock.size * helpers.clamp(flyingBlock.secondsLeft / 0.4, 0, 1);
        this.blockShape.position.copy(flyingBlock.position);
        this.blockShape.rotation.set(flyingBlock.turn.x, flyingBlock.turn.y, flyingBlock.turn.z);
        this.blockShape.scale.setScalar(size);
        this.blockShape.updateMatrix();
        this.blockMesh.setMatrixAt(blockNumber, this.blockShape.matrix);
      });
      this.blockMesh.instanceMatrix.needsUpdate = true;
    }

    /* Stops flying blocks from falling through the ground. */
    bounceOffGround(flyingBlock) {
      const { position, velocity } = flyingBlock;
      if (velocity.y > 0) return;

      const cellY = Math.floor(position.y);
      const hitsGround = this.world.isSolid(Math.floor(position.x), cellY, Math.floor(position.z));
      if (!hitsGround) return;

      position.y = cellY + 1.05;
      velocity.y *= -0.38;
      velocity.x *= 0.6;
      velocity.z *= 0.6;
      flyingBlock.turnSpeed.multiplyScalar(0.5);
    }

    /* Moves and fades each light. */
    updateLights(seconds) {
      this.lights.forEach((light, lightNumber) => {
        if (light.secondsLeft <= 0) return;

        light.secondsLeft -= seconds;
        if (light.secondsLeft <= 0) {
          this.glowPoints.hideLight(lightNumber);
          return;
        }

        light.velocity.multiplyScalar(Math.exp(-2.2 * seconds));
        light.velocity.y -= light.gravity * seconds;
        light.position.addScaledVector(light.velocity, seconds);

        const lifeLeft = light.secondsLeft / light.lifeSeconds;
        const { x, y, z } = light.position;
        this.glowPoints.setLight(lightNumber, x, y, z, light.size * (0.4 + lifeLeft * 0.6), light.colour, lifeLeft);
      });
      this.glowPoints.showChanges();
    }
  }

  GemPlane.Effects = Effects;
  GemPlane.PARTY_COLOURS = PARTY_COLOURS;
})();
