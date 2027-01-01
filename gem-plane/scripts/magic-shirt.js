/*
 * magic-shirt.js: the glowing lights of the magic shirt.
 *
 * Each light starts at the waist and circles the body as it rises. It goes up
 * through the collar, then wanders off into the air beside the head like a
 * floating magic light. It fades before it is higher than the player's head.
 */
(function () {
  "use strict";

  const { helpers, GlowPoints } = GemPlane;

  const LIGHT_COUNT = 58;

  /* Heights on the character's body, in blocks above the ground. */
  const WAIST_HEIGHT = 0.66;
  const COLLAR_HEIGHT = 1.35;
  const HIGHEST_HEIGHT = 1.88;

  /* The share of a light's life spent circling the shirt. The rest is spent
     drifting in the air. */
  const CIRCLING_SHARE = 0.62;

  class MagicShirtLights {
    constructor(lightColour) {
      this.glowPoints = new GlowPoints(LIGHT_COUNT);
      this.object = this.glowPoints.object;
      this.secondsPassed = 0;
      this.lights = [];

      for (let lightNumber = 0; lightNumber < LIGHT_COUNT; lightNumber += 1) {
        // Spread the starting ages out, so lights are always on the way up.
        this.lights.push(this.createLight(lightColour, lightNumber / LIGHT_COUNT));
      }
      this.update(0);
    }

    /* Gives one light its own speed, path and shade, so no two match. */
    createLight(lightColour, startingAge) {
      const colour = new THREE.Color(lightColour);
      colour.offsetHSL(helpers.randomBetween(-0.05, 0.05), 0, helpers.randomBetween(-0.05, 0.12));

      return {
        colour,
        age: startingAge,
        lifeSeconds: helpers.randomBetween(3.6, 5.2),
        startAngle: Math.random() * Math.PI * 2,
        turns: helpers.randomBetween(1.3, 2.1),
        size: helpers.randomBetween(0.13, 0.24),
        driftDistance: helpers.randomBetween(0.12, 0.48),
        driftHeight: helpers.randomBetween(0.2, 1),
        wobbleSpeed: helpers.randomBetween(1.4, 3),
        wobbleStart: Math.random() * 10,
      };
    }

    /* Moves every light along its path. */
    update(seconds) {
      this.secondsPassed += seconds;

      this.lights.forEach((light, lightNumber) => {
        light.age += seconds / light.lifeSeconds;

        // A light that has faded away starts again at the waist, somewhere new.
        if (light.age >= 1) {
          light.age %= 1;
          light.startAngle = Math.random() * Math.PI * 2;
          light.driftDistance = helpers.randomBetween(0.12, 0.48);
          light.driftHeight = helpers.randomBetween(0.2, 1);
        }

        if (light.age < CIRCLING_SHARE) this.circleTheShirt(light, lightNumber);
        else this.driftInTheAir(light, lightNumber);
      });
      this.glowPoints.showChanges();
    }

    /* The first part of the path: round and round, from the waist to the collar. */
    circleTheShirt(light, lightNumber) {
      const climbed = light.age / CIRCLING_SHARE;
      const angle = light.startAngle + climbed * light.turns * Math.PI * 2;
      const height = helpers.blend(WAIST_HEIGHT, COLLAR_HEIGHT, climbed);

      // Wide enough to pass outside the arms, then closing in on the collar.
      const narrowing = climbed * climbed;
      const sideReach = helpers.blend(0.64, 0.45, narrowing);
      const frontReach = helpers.blend(0.36, 0.38, narrowing);

      const fadeIn = helpers.smoothStep(climbed * 6);
      this.glowPoints.setLight(
        lightNumber,
        Math.cos(angle) * sideReach,
        height,
        Math.sin(angle) * frontReach,
        light.size,
        light.colour,
        fadeIn
      );
    }

    /* The second part: floating free, swaying a little, then fading out. */
    driftInTheAir(light, lightNumber) {
      const drifted = (light.age - CIRCLING_SHARE) / (1 - CIRCLING_SHARE);

      // Carry on from where the circling stopped, turning more slowly.
      const angle = light.startAngle + light.turns * Math.PI * 2 + drifted * 0.7;
      const wobbleTime = this.secondsPassed * light.wobbleSpeed + light.wobbleStart;
      const wobbleAmount = 0.09 * drifted;

      const extraReach = helpers.smoothStep(drifted) * light.driftDistance;
      const across = Math.cos(angle) * (0.45 + extraReach) + Math.sin(wobbleTime) * wobbleAmount;
      const along = Math.sin(angle) * (0.38 + extraReach) + Math.cos(wobbleTime * 0.8) * wobbleAmount;

      const roomToRise = HIGHEST_HEIGHT - COLLAR_HEIGHT;
      const bobbing = Math.sin(wobbleTime * 1.3) * wobbleAmount;
      const height = COLLAR_HEIGHT + roomToRise * drifted * light.driftHeight + bobbing;

      const twinkle = 0.8 + Math.sin(wobbleTime * 3) * 0.2;
      this.glowPoints.setLight(
        lightNumber,
        across,
        Math.min(HIGHEST_HEIGHT, height),
        along,
        light.size * (1 - drifted * 0.35),
        light.colour,
        (1 - helpers.smoothStep((drifted - 0.45) / 0.55)) * twinkle
      );
    }
  }

  GemPlane.MagicShirtLights = MagicShirtLights;
})();
