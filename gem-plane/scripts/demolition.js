/*
 * demolition.js: what happens when something blows up. Bombs and the mech
 * suit's blasters both use this, so everything breaks in the same way.
 */
(function () {
  "use strict";

  const { config, VoxelWorld, sound } = GemPlane;

  class Demolition {
    constructor(world, effects) {
      this.world = world;
      this.effects = effects;

      // The world screen fills this in, to save the damage in the finale.
      this.onStructureDestroyed = () => {};
    }

    /*
     * Blows a ball-shaped hole in the world. Trees and buildings that have
     * lost too many blocks fall down completely.
     */
    blast(centre, radius, mostFlyingBlocks) {
      const removedBlocks = this.world.removeBall(centre, radius);
      this.effects.scatterBlocks(removedBlocks, centre, mostFlyingBlocks);
      this.collapseWeakStructures(removedBlocks);
      return removedBlocks.length;
    }

    /* Removes a list of cells, for when the mech walks straight through them. */
    crush(cells, centre) {
      const removedBlocks = cells.map(([x, y, z]) => this.world.removeBlock(x, y, z));
      this.effects.scatterBlocks(removedBlocks, centre, 10, 6);
      this.collapseWeakStructures(removedBlocks);
    }

    /* Finds the structures that were just hit and brings down the weak ones. */
    collapseWeakStructures(removedBlocks) {
      const structuresHit = new Set(removedBlocks.map((removed) => removed.structureNumber));
      structuresHit.delete(VoxelWorld.NO_STRUCTURE);

      for (const structureNumber of structuresHit) {
        const structure = this.world.structures[structureNumber];
        if (structure.isDestroyed) continue;

        const shareLost = 1 - structure.blocksLeft / structure.cells.length;
        if (shareLost >= config.destruction.structureCollapsesAfterLosing) this.collapse(structureNumber);
      }
    }

    /* Brings down whatever is left of one structure. */
    collapse(structureNumber) {
      const structure = this.world.structures[structureNumber];
      const middle = { x: structure.x, y: this.world.groundHeightAt(Math.floor(structure.x), Math.floor(structure.z)), z: structure.z };

      const removedBlocks = this.world.removeStructure(structureNumber);
      this.effects.scatterBlocks(removedBlocks, middle, 70, 7);
      if (removedBlocks.length > 0) sound.play("crumble");
      this.onStructureDestroyed(structureNumber);
    }

    /* Brings down everything still standing, one after another. */
    collapseEverything() {
      this.world.structures.forEach((structure, structureNumber) => {
        if (!structure.isDestroyed && !structure.isProtected) this.collapse(structureNumber);
      });
    }
  }

  GemPlane.Demolition = Demolition;
})();
