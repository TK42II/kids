/*
 * camera-rig.js: the third-person camera. It floats behind the player, turns
 * with the mouse, and moves closer when a wall or tree is in the way.
 */
(function () {
  "use strict";

  const { config, helpers } = GemPlane;

  const CLOSEST_TO_PLAYER = 1.1;
  const GAP_FROM_WALLS = 0.35;

  class CameraRig {
    constructor(camera, world) {
      this.camera = camera;
      this.world = world;

      // "yaw" is looking left and right. "pitch" is looking up and down.
      this.yaw = 0;
      this.pitch = -0.22;
      this.distance = config.camera.behindPlayer;
      this.smoothHeight = null;
    }

    /* Turns the camera by the amount the mouse has moved. */
    turn({ across, upDown }) {
      this.yaw -= across * config.camera.mouseSpeed;
      this.pitch = helpers.clamp(
        this.pitch - upDown * config.camera.mouseSpeed,
        config.camera.lowestPitch,
        config.camera.highestPitch
      );
    }

    /* The direction the middle of the screen is looking in. */
    lookDirection() {
      return new THREE.Vector3(
        -Math.sin(this.yaw) * Math.cos(this.pitch),
        Math.sin(this.pitch),
        -Math.cos(this.yaw) * Math.cos(this.pitch)
      );
    }

    /*
     * Places the camera for this frame. "focus" is the point it circles round,
     * just above the player's shoulders. "sideShift" moves the view across so
     * the player does not cover the target.
     */
    follow(focus, wantedDistance, sideShift, shake, seconds) {
      // Climbing a block is a sudden jump, so smooth the height out.
      if (this.smoothHeight === null) this.smoothHeight = focus.y;
      this.smoothHeight = helpers.easeTowards(this.smoothHeight, focus.y, 14, seconds);

      const lookDirection = this.lookDirection();
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const pivot = new THREE.Vector3(focus.x, this.smoothHeight, focus.z);

      // Shift to the side first, unless a wall is there.
      const sideRoom = this.clearDistance(pivot, right, sideShift);
      pivot.addScaledVector(right, sideRoom);

      const backwards = lookDirection.clone().negate();
      const room = this.clearDistanceForCamera(pivot, backwards, right, wantedDistance);

      // Move in at once so walls never hide the player, but drift back out.
      if (room < this.distance) this.distance = room;
      else this.distance = helpers.easeTowards(this.distance, room, 5, seconds);

      this.camera.position.copy(pivot).addScaledVector(backwards, this.distance);
      this.camera.position.x += helpers.randomBetween(-1, 1) * shake;
      this.camera.position.y += helpers.randomBetween(-1, 1) * shake;
      this.camera.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    }

    /* Finds how far you can go in a direction before getting near a wall. */
    clearDistance(origin, direction, wantedDistance) {
      const hit = this.world.castRay(origin, direction, wantedDistance + GAP_FROM_WALLS);
      return hit ? Math.max(0, hit.distance - GAP_FROM_WALLS) : wantedDistance;
    }

    /* Checks several lines side by side, because the camera's view has width:
       one line alone would let the edge of the screen dip into a wall. */
    clearDistanceForCamera(pivot, backwards, right, wantedDistance) {
      let room = wantedDistance;
      const offsets = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.25], [0, -0.25]];

      for (const [across, up] of offsets) {
        const origin = pivot.clone().addScaledVector(right, across);
        origin.y += up;
        room = Math.min(room, this.clearDistance(origin, backwards, wantedDistance));
      }
      return Math.max(CLOSEST_TO_PLAYER, room);
    }

    /*
     * Finds the point under the crosshair. Blocks between the camera and the
     * player are skipped, so you never hit something behind you.
     */
    findAimPoint(longestDistance) {
      const direction = this.lookDirection();
      const start = this.camera.position.clone().addScaledVector(direction, this.distance + 0.3);
      const hit = this.world.castRay(start, direction, longestDistance);
      return {
        hitSomething: Boolean(hit),
        point: hit ? hit.point : start.addScaledVector(direction, longestDistance),
      };
    }
  }

  /* Places a camera high over the coast, looking at the middle of the island.
     The title and the ending use it to circle round. "angle" is how far round
     the circle the camera is. */
  function lookAcrossIsland(camera, { middle, averageRadius }, angle) {
    const distance = averageRadius * 0.95;
    const height = config.world.groundLevel + averageRadius * 0.4;
    camera.position.set(middle.x + Math.sin(angle) * distance, height, middle.z + Math.cos(angle) * distance);
    camera.lookAt(middle.x, config.world.groundLevel + 1, middle.z);
  }

  GemPlane.CameraRig = CameraRig;
  GemPlane.lookAcrossIsland = lookAcrossIsland;
})();
