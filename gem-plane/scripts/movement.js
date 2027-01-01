/*
 * movement.js: moves a body through the blocks without letting it pass through
 * them. The player and the mech suit both use this.
 */
(function () {
  "use strict";

  /* The longest move made in one go. Fast moves are split into several short
     ones, so nothing can skip right through a wall. */
  const LONGEST_STEP = 0.4;

  /* A tiny gap, so a body resting against a block does not count as inside it. */
  const TINY_GAP = 0.001;

  /* How far below the feet we feel for the floor. On a fast screen, gravity
     moves a body less than TINY_GAP in one frame. Without this reach the body
     would seem to be in the air on some frames and standing on others, which
     made the arms and legs twitch. */
  const FLOOR_REACH = 0.03;

  /* Checks if a body would overlap any solid block at a position. A body is a
     box: "halfWidth" each way from its middle, and "height" up from its feet. */
  function isBlocked(world, x, y, z, { halfWidth, height }) {
    const lastX = Math.floor(x + halfWidth - TINY_GAP);
    const lastY = Math.floor(y + height - TINY_GAP);
    const lastZ = Math.floor(z + halfWidth - TINY_GAP);

    for (let cellX = Math.floor(x - halfWidth + TINY_GAP); cellX <= lastX; cellX += 1) {
      for (let cellZ = Math.floor(z - halfWidth + TINY_GAP); cellZ <= lastZ; cellZ += 1) {
        for (let cellY = Math.floor(y + TINY_GAP); cellY <= lastY; cellY += 1) {
          if (world.blocksMovement(cellX, cellY, cellZ)) return true;
        }
      }
    }
    return false;
  }

  /* Moves sideways along one axis. Low steps are climbed automatically. */
  function moveSideways(world, body, axis, distance, size, canStepUp) {
    const target = { x: body.position.x, y: body.position.y, z: body.position.z };
    target[axis] += distance;

    if (!isBlocked(world, target.x, target.y, target.z, size)) {
      body.position[axis] = target[axis];
      return;
    }

    // This works in the air too, like grabbing a ledge. A jump and a grab
    // together are always enough to get out of the deepest crater.
    for (let climb = 1; climb <= canStepUp; climb += 1) {
      const stepHeight = Math.floor(target.y + TINY_GAP) + climb;
      if (isBlocked(world, target.x, stepHeight, target.z, size)) continue;
      body.position[axis] = target[axis];
      body.position.y = stepHeight;
      return;
    }
    body.velocity[axis] = 0;
  }

  /* Moves up or down, stopping at floors and ceilings. */
  function moveUpDown(world, body, distance, size) {
    const isMovingDown = distance <= 0;
    const targetHeight = body.position.y + distance - (isMovingDown ? FLOOR_REACH : 0);

    if (!isBlocked(world, body.position.x, targetHeight, body.position.z, size)) {
      body.position.y += distance;
      body.isOnGround = false;
      return;
    }

    if (isMovingDown) {
      // Rest exactly on top of the block below.
      const restingHeight = Math.floor(targetHeight) + 1;
      if (!isBlocked(world, body.position.x, restingHeight, body.position.z, size)) body.position.y = restingHeight;
      body.isOnGround = true;
    }
    body.velocity.y = 0;
  }

  /*
   * Moves a body for one frame. A body has a position (its feet), a velocity
   * and isOnGround. "size" holds halfWidth and height.
   */
  function moveBody(world, body, seconds, size, canStepUp) {
    // If something appeared around the body, lift it out rather than trap it.
    while (isBlocked(world, body.position.x, body.position.y, body.position.z, size)) {
      if (body.position.y > world.height) return;
      body.position.y = Math.floor(body.position.y) + 1;
    }

    const fastest = Math.max(Math.abs(body.velocity.x), Math.abs(body.velocity.y), Math.abs(body.velocity.z));
    const stepCount = Math.max(1, Math.ceil((fastest * seconds) / LONGEST_STEP));
    const stepSeconds = seconds / stepCount;

    for (let step = 0; step < stepCount; step += 1) {
      moveSideways(world, body, "x", body.velocity.x * stepSeconds, size, canStepUp);
      moveSideways(world, body, "z", body.velocity.z * stepSeconds, size, canStepUp);
      moveUpDown(world, body, body.velocity.y * stepSeconds, size);
    }
  }

  GemPlane.movement = { moveBody, isBlocked };
})();
