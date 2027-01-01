/*
 * ending-screen.js: what happens after everything is flat. The boss rebuilds the
 * whole world as a new random map while the player watches. Then the player can
 * play again on that map, or go to the menu.
 */
(function () {
  "use strict";

  const {
    config, helpers, story, sound, worldBuilder, WorldMesh, Scenery, Effects,
  } = GemPlane;

  const REBUILD_SECONDS = 7;
  const MIDDLE = config.world.width / 2;

  /* High blocks wait a little longer, so everything grows from the ground up. */
  const WAIT_PER_LEVEL = 2.5;

  class EndingScreen {
    /* "showsScore" opens with the score, for a player who left before this. */
    constructor(game, { showsScore = false }) {
      this.game = game;
      this.secondsPassed = 0;
      this.secondsUntilFirework = 0;
      this.blocksToPlace = [];
      this.isRebuilding = false;

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(config.camera.fieldOfView, 1, 0.08, 500);
      this.resize();
      this.buildNewMap();

      if (showsScore) game.showVictory();
      else this.bossSpeaks();
    }

    /* Builds the map for the next quest, then takes it apart again in memory.
       All that can be seen at first is flat, empty ground. */
    buildNewMap() {
      const { worldSeed } = this.game.progress.nextMap;
      this.world = worldBuilder.buildWorld("diamond", { worldSeed, hasFactory: false, isMechTime: false });
      this.scenery = new Scenery(this.scene, this.world, "diamond");
      this.scenery.plants.mesh.visible = false;
      this.takeMapApart();

      this.worldMesh = new WorldMesh(this.world);
      this.scene.add(this.worldMesh.group);
      this.effects = new Effects(this.scene, this.world);

      const { boss } = this.world.places;
      this.boss = GemPlane.createBoss();
      this.boss.object.position.set(boss.x, config.world.groundLevel + 1, boss.z);
      this.scene.add(this.boss.object);
      GemPlane.music.setMood("diamond", false);
    }

    /* Lifts off every block above the ground, and lists them in the order they
       will come back: from the middle outwards, and from the ground up. */
    takeMapApart() {
      const { world } = this;
      for (let x = 0; x < world.width; x += 1) {
        for (let z = 0; z < world.depth; z += 1) {
          for (let y = config.world.groundLevel + 1; y < world.height; y += 1) {
            const blockNumber = world.blockAt(x, y, z);
            if (blockNumber === 0) continue;
            const wait = Math.hypot(x - MIDDLE, z - MIDDLE) + y * WAIT_PER_LEVEL;
            this.blocksToPlace.push({ x, y, z, blockNumber, wait });
          }
        }
      }
      for (const { x, y, z } of this.blocksToPlace) world.setBlock(x, y, z, 0);

      this.blocksToPlace.sort((first, second) => first.wait - second.wait);
      this.blockTotal = this.blocksToPlace.length;
    }

    /* The boss has an announcement. When it is over: boom! */
    bossSpeaks() {
      this.game.dialogue.show(story.REBUILD_LINES, () => this.startRebuilding());
    }

    /* Sets off the big bang that starts the rebuilding. */
    startRebuilding() {
      this.isRebuilding = true;
      this.effects.explodeHugely(new THREE.Vector3(MIDDLE, config.world.groundLevel + 1, MIDDLE), 22);
      this.effects.confetti(this.boss.object.position, 120);
      sound.play("hugeExplosion");
      sound.play("powerUp");
    }

    /* Puts back the next few blocks. Runs every frame until the map is done. */
    rebuild(seconds) {
      if (!this.isRebuilding) return;

      const blocksThisFrame = Math.ceil((this.blockTotal / REBUILD_SECONDS) * seconds);
      const placedBlocks = this.blocksToPlace.splice(0, blocksThisFrame);
      for (const { x, y, z, blockNumber } of placedBlocks) this.world.setBlock(x, y, z, blockNumber);

      for (const { x, y, z } of placedBlocks.slice(0, 2)) {
        this.effects.sparkle({ x: x + 0.5, y: y + 1, z: z + 0.5 }, "#ffd23f", 4, 5);
      }
      if (Math.random() < seconds * 14) sound.play("placeBlock");
      if (this.blocksToPlace.length === 0) this.finishRebuilding();
    }

    /* The new map is ready, so let the player choose what to do. */
    finishRebuilding() {
      this.isRebuilding = false;
      this.scenery.plants.mesh.visible = true;
      this.effects.confetti(new THREE.Vector3(MIDDLE, config.world.groundLevel + 6, MIDDLE), 150);
      sound.play("collectRare");
      this.game.offerToPlayAgain();
    }

    /* Fits the view to the window. */
    resize() {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    }

    /* Circles slowly round the island while everything happens. */
    update(seconds) {
      this.secondsPassed += seconds;
      this.rebuild(seconds);

      const angle = this.secondsPassed * 0.09 + 0.25;
      this.camera.position.set(MIDDLE + Math.sin(angle) * 34, 23, MIDDLE + Math.cos(angle) * 34);
      this.camera.position.y += helpers.randomBetween(-1, 1) * this.effects.shake;
      this.camera.lookAt(MIDDLE, 9, MIDDLE);

      this.boss.update(seconds);
      const hop = this.isRebuilding ? Math.abs(Math.sin(this.secondsPassed * 7)) * 0.8 : 0;
      this.boss.object.position.y = config.world.groundLevel + 1 + hop;
      this.boss.object.rotation.y = angle + Math.PI;

      this.setOffFireworks(seconds);
      this.scenery.update(seconds, new THREE.Vector3(MIDDLE, 9, MIDDLE));
      this.effects.update(seconds);
      this.worldMesh.update(8);
    }

    /* Sets off a firework over the island every second or so. */
    setOffFireworks(seconds) {
      this.secondsUntilFirework -= seconds;
      if (this.secondsUntilFirework > 0) return;
      this.secondsUntilFirework = helpers.randomBetween(0.8, 1.6);

      const across = helpers.randomBetween(-20, 20);
      const along = helpers.randomBetween(-20, 20);
      this.effects.firework(new THREE.Vector3(MIDDLE + across, helpers.randomBetween(22, 30), MIDDLE + along));
      sound.play("firework");
    }

    /* Draws the scene. */
    render(renderer) {
      renderer.render(this.scene, this.camera);
    }

    handleAction() {}
    handleMousePress() {}

    /* Tidies up when the player leaves the ending. */
    leave() {
      this.boss.dispose();
      helpers.disposeObject(this.scene);
    }
  }

  GemPlane.EndingScreen = EndingScreen;
})();
