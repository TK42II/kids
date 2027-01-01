/*
 * player.js: the player on foot: walking, jumping and throwing bombs.
 */
(function () {
  "use strict";

  const { config, helpers, blocks, movement, CharacterModel, sound } = GemPlane;

  const LAVA = blocks.blockNumbers.lava;

  class Player {
    constructor(scene, world, character, startPosition) {
      this.scene = scene;
      this.world = world;
      this.position = startPosition.clone();
      this.velocity = new THREE.Vector3();
      this.isOnGround = false;
      this.secondsUntilNextThrow = 0;
      this.stepDistance = 0;
      this.visibleHeight = startPosition.y;
      this.setCharacter(character);
    }

    /* Dresses the player. Used at the start, and after changing clothes. */
    setCharacter(character) {
      const facing = this.model ? this.model.object.rotation.y : 0;
      if (this.model) this.model.dispose();
      this.model = new CharacterModel(character);
      this.model.object.rotation.y = facing;
      this.scene.add(this.model.object);
    }

    /* Moves for one frame. "input" is null when the player should stand still,
       such as while the boss is talking. */
    update(seconds, input, cameraRig) {
      const direction = input ? input.walkingDirection() : { sideways: 0, forwards: 0 };
      const isRunning = Boolean(input && input.isHeld("run"));
      const speed = isRunning ? config.player.runSpeed : config.player.walkSpeed;

      // "Forwards" means away from the camera.
      const { yaw } = cameraRig;
      const targetX = (direction.sideways * Math.cos(yaw) - direction.forwards * Math.sin(yaw)) * speed;
      const targetZ = (-direction.sideways * Math.sin(yaw) - direction.forwards * Math.cos(yaw)) * speed;
      this.velocity.x = helpers.easeTowards(this.velocity.x, targetX, 14, seconds);
      this.velocity.z = helpers.easeTowards(this.velocity.z, targetZ, 14, seconds);

      if (input && input.isHeld("jump") && this.isOnGround) {
        this.velocity.y = config.player.jumpSpeed;
        this.isOnGround = false;
        sound.play("jump");
      }

      this.velocity.y -= config.player.gravity * seconds;
      movement.moveBody(this.world, this, seconds, config.player, config.player.canStepUp);
      this.bounceOffLava();

      this.secondsUntilNextThrow -= seconds;
      this.updateModel(seconds, yaw);
    }

    /* Puts the player somewhere else, such as beside a vehicle. */
    moveTo(point) {
      this.position.copy(point);
      this.velocity.set(0, 0, 0);
      this.visibleHeight = point.y;
    }

    /* Lava does not hurt. It just makes you hop: "Hot, hot, hot!" */
    bounceOffLava() {
      if (!this.isOnGround) return;

      const { x, y, z } = this.position;
      if (this.world.blockAt(Math.floor(x), Math.floor(y - 0.1), Math.floor(z)) !== LAVA) return;
      this.velocity.y = config.player.jumpSpeed * 0.95;
      this.isOnGround = false;
      sound.play("hotFeet");
    }

    /* Turns and animates the character to match what the player is doing. */
    updateModel(seconds, cameraYaw) {
      const speed = Math.hypot(this.velocity.x, this.velocity.z);

      // Smooth the height so climbing one block is a step, not a jerk.
      const isClimbing = this.isOnGround && this.position.y > this.visibleHeight;
      this.visibleHeight = isClimbing
        ? helpers.easeTowards(this.visibleHeight, this.position.y, 18, seconds)
        : this.position.y;

      const { object } = this.model;
      object.position.set(this.position.x, this.visibleHeight, this.position.z);

      // Turn the short way round to face where the camera is looking.
      const turnNeeded = Math.atan2(Math.sin(cameraYaw - object.rotation.y), Math.cos(cameraYaw - object.rotation.y));
      object.rotation.y += turnNeeded * Math.min(1, seconds * 14);

      this.model.update(seconds, { speed, isInAir: !this.isOnGround });

      this.stepDistance += this.isOnGround ? speed * seconds : 0;
      if (this.stepDistance > 2.3) {
        this.stepDistance = 0;
        sound.play("footstep");
      }
    }

    /* Throws a bomb at a point, unless the last throw was a moment ago. */
    tryToThrow(bombs, aimPoint, cameraYaw) {
      if (this.secondsUntilNextThrow > 0) return;
      this.secondsUntilNextThrow = config.bomb.secondsBetweenThrows;
      this.model.playThrow();

      // The bomb leaves from just above the right shoulder.
      const hand = this.position.clone();
      hand.x += Math.cos(cameraYaw) * 0.4;
      hand.z -= Math.sin(cameraYaw) * 0.4;
      hand.y += 1.85;
      bombs.throwBomb(hand, aimPoint);
    }

    /* Takes the player away and frees the memory they used. */
    dispose() {
      this.model.dispose();
    }
  }

  GemPlane.Player = Player;
})();
