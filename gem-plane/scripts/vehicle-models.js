/*
 * vehicle-models.js: builds the jet airplane and the mech suit out of boxes.
 * Both face towards negative z.
 */
(function () {
  "use strict";

  const { config, boxMaker } = GemPlane;
  const { addBox, addJoint, paint, glowPaint } = boxMaker;

  /*
   * Adds a wing that sweeps backwards and gets narrower towards its tip. It
   * starts as a box, and then the corners at the tip are moved.
   *
   * "side" is -1 for left and 1 for right, or 0 for a fin that points up.
   * "sweep" is how far back the tip sits.
   */
  function addSweptWing(group, { side, length, thickness, rootDepth, tipDepth, sweep, position }, material) {
    const isFin = side === 0;
    const size = isFin ? [thickness, length, rootDepth] : [length, thickness, rootDepth];
    const geometry = new THREE.BoxGeometry(...size);
    const corners = geometry.attributes.position;

    for (let corner = 0; corner < corners.count; corner += 1) {
      const distanceOut = isFin ? corners.getY(corner) : corners.getX(corner) * side;
      const isAtTip = distanceOut > 0;
      if (isAtTip) corners.setZ(corner, corners.getZ(corner) * (tipDepth / rootDepth) + sweep);
    }
    geometry.computeVertexNormals();

    const wing = new THREE.Mesh(geometry, material);
    wing.castShadow = true;
    wing.receiveShadow = true;
    const [x, y, z] = position;
    wing.position.set(x + (side * length) / 2, y + (isFin ? length / 2 : 0), z);
    group.add(wing);
    return wing;
  }

  /* Adds one jet engine under a wing. Gives back the fan, which spins. */
  function addJetEngine(group, position, { white, blue, dark, silver }) {
    const engine = addJoint(group, position);
    addBox(engine, [0.14, 0.4, 0.8], [0, 0.45, 0.25], white);
    addBox(engine, [0.72, 0.72, 1.3], [0, 0, 0], blue);
    addBox(engine, [0.86, 0.5, 1.1], [0, 0, 0], blue);
    addBox(engine, [0.5, 0.86, 1.1], [0, 0, 0], blue);
    addBox(engine, [0.8, 0.8, 0.16], [0, 0, -0.66], silver);
    addBox(engine, [0.62, 0.62, 0.06], [0, 0, -0.74], dark);
    addBox(engine, [0.42, 0.42, 0.4], [0, 0, 0.8], dark);

    const fan = addJoint(engine, [0, 0, -0.79]);
    addBox(fan, [0.58, 0.1, 0.05], [0, 0, 0], silver);
    addBox(fan, [0.1, 0.58, 0.05], [0, 0, 0], silver);
    addBox(fan, [0.16, 0.16, 0.12], [0, 0, 0], white);
    return fan;
  }

  /* Adds the tall tail, with a gem on each side as our own badge. */
  function addTail(group, { white, blue, gemPaint }) {
    addSweptWing(group, { side: 0, length: 1.9, thickness: 0.2, rootDepth: 1.7, tipDepth: 0.9, sweep: 0.95, position: [0, 2.2, 3.35] }, blue);

    for (const side of [-1, 1]) {
      const badge = addBox(group, [0.04, 0.5, 0.5], [side * 0.12, 3.2, 3.85], gemPaint);
      badge.rotation.x = Math.PI / 4;
      addSweptWing(group, { side, length: 1.6, thickness: 0.12, rootDepth: 1, tipDepth: 0.55, sweep: 0.65, position: [side * 0.3, 2, 3.75] }, white);
    }
  }

  /*
   * Adds the glass nose over the only seat on board. It is big enough to see
   * the pilot from the front, from behind and from above.
   */
  function addCockpit(group, { white, blue, dark }) {
    const glass = new THREE.MeshLambertMaterial({ color: "#a9e6ff", transparent: true, opacity: 0.32 });
    addBox(group, [1.3, 0.06, 1.3], [0, 1.52, -2.75], dark);
    const canopy = addBox(group, [1.24, 1.2, 1.5], [0, 2.1, -2.75], glass);
    canopy.castShadow = false;

    // A thin white frame holds the glass.
    for (const side of [-1, 1]) {
      addBox(group, [0.08, 0.08, 1.56], [side * 0.62, 2.7, -2.75], white);
      addBox(group, [0.08, 1.2, 0.08], [side * 0.62, 2.1, -3.5], white);
    }
    addBox(group, [1.32, 0.08, 0.08], [0, 2.7, -3.5], white);

    // The nose gets smaller towards the front.
    addBox(group, [1.3, 0.85, 1], [0, 1.25, -3.95], white);
    addBox(group, [0.95, 0.62, 0.45], [0, 1.2, -4.6], white);
    addBox(group, [0.5, 0.34, 0.25], [0, 1.15, -4.9], blue);
  }

  /*
   * Builds the jet the boss gives you. It has the shape of a passenger jet, but
   * there is only one seat. "spinEngines" turns the fans, and is called on
   * every frame that the jet is flying.
   */
  function createAirplane() {
    const object = new THREE.Group();
    const paints = {
      white: paint("#f6f9fd"),
      blue: paint("#1f4fb8"),
      dark: paint("#2a3346"),
      silver: paint("#b9c4d6"),
      gemPaint: glowPaint("#35e6ff"),
    };
    const { white, blue, dark, silver, gemPaint } = paints;
    const paleBlue = paint("#5fb2f0");

    // The body is a tube made from three boxes, with a blue belly.
    addBox(object, [1.25, 1.5, 4.8], [0, 1.6, 0.35], white);
    addBox(object, [1.55, 1.1, 4.8], [0, 1.6, 0.35], white);
    addBox(object, [1.3, 0.4, 6], [0, 0.98, -0.5], blue);
    addBox(object, [1.58, 0.13, 4.82], [0, 1.28, 0.35], paleBlue);
    addBox(object, [1.3, 0.55, 1.7], [0, 1.28, -2.75], white);

    // Behind the wings it gets thinner and rises towards the tail.
    addBox(object, [1.2, 1.15, 1.1], [0, 1.75, 3.2], white);
    addBox(object, [0.85, 0.8, 0.9], [0, 1.9, 4.1], white);
    addBox(object, [0.45, 0.45, 0.5], [0, 1.98, 4.7], silver);

    for (const side of [-1, 1]) {
      for (let windowNumber = 0; windowNumber < 7; windowNumber += 1) {
        addBox(object, [0.04, 0.26, 0.22], [side * 0.78, 1.82, -1.6 + windowNumber * 0.58], dark);
      }
    }

    addCockpit(object, paints);
    addTail(object, paints);

    const fans = [];
    for (const side of [-1, 1]) {
      addSweptWing(object, { side, length: 3.9, thickness: 0.16, rootDepth: 1.9, tipDepth: 0.75, sweep: 1.5, position: [side * 0.6, 1.15, 0.1] }, white);
      const wingTip = addBox(object, [0.12, 0.6, 0.65], [side * 4.47, 1.4, 1.7], blue);
      wingTip.rotation.x = -0.2;
      fans.push(addJetEngine(object, [side * 2.1, 0.62, -0.25], paints));

      addBox(object, [0.12, 0.5, 0.12], [side * 0.5, 0.6, 1], dark);
      addBox(object, [0.24, 0.46, 0.46], [side * 0.55, 0.23, 1], dark);
    }
    addBox(object, [0.12, 0.5, 0.12], [0, 0.6, -3.3], dark);
    addBox(object, [0.24, 0.4, 0.4], [0, 0.2, -3.3], dark);

    // The pilot is placed here when the jet is flying.
    const seat = addJoint(object, [0, 1, -2.6]);
    seat.scale.setScalar(0.95);

    /* Turns both engine fans. */
    function spinEngines(seconds) {
      for (const fan of fans) fan.rotation.z += seconds * 22;
    }

    return { object, seat, spinEngines };
  }

  /* Builds the big rocket. It faces towards positive z, so that lookAt points
     its nose at the target. */
  function createRocket() {
    const rocket = new THREE.Group();
    const white = paint("#f2f5fa");
    const red = paint("#e5483d");
    const dark = paint("#333b4b");

    addBox(rocket, [0.4, 0.4, 1.2], [0, 0, 0], white);
    addBox(rocket, [0.42, 0.42, 0.2], [0, 0, 0.1], red);
    addBox(rocket, [0.3, 0.3, 0.3], [0, 0, 0.72], red);
    addBox(rocket, [0.15, 0.15, 0.2], [0, 0, 0.94], red);
    addBox(rocket, [0.8, 0.08, 0.3], [0, 0, -0.5], dark);
    addBox(rocket, [0.08, 0.8, 0.3], [0, 0, -0.5], dark);
    return rocket;
  }

  /*
   * Adds the rocket launcher. It sits on the left shoulder, because the camera
   * looks over the right one. Gives back the parts that move: "tube" tilts,
   * "rocket" is the one waiting inside, and "mouth" is where it flies out.
   */
  function addRocketLauncher(group, { white, steel, dark, orange }) {
    addBox(group, [0.5, 0.4, 0.6], [-1.6, 3.75, 0.1], steel);

    const tube = addJoint(group, [-1.6, 4.3, 0.1]);
    for (const side of [-1, 1]) {
      addBox(tube, [0.12, 0.9, 1.7], [side * 0.45, 0, 0], white);
      addBox(tube, [1, 0.12, 1.7], [0, side * 0.45, 0], white);
      addBox(tube, [0.14, 1.04, 0.2], [side * 0.47, 0, -0.8], orange);
      addBox(tube, [1.08, 0.14, 0.2], [0, side * 0.47, -0.8], orange);
    }
    addBox(tube, [0.8, 0.8, 0.1], [0, 0, 0.8], dark);

    const rocketHolder = addJoint(tube, [0, 0, 0]);
    const loadedRocket = createRocket();
    loadedRocket.rotation.y = Math.PI;
    loadedRocket.position.z = -0.35;
    rocketHolder.add(loadedRocket);

    const mouth = addJoint(tube, [0, 0, -1.2]);
    return { tube, rocket: rocketHolder, mouth };
  }

  /* Adds one booster flame that points down. It is hidden until needed. */
  function addBoosterFlame(group, position, size) {
    const flame = addJoint(group, position);
    addBox(flame, [size, 0.7, size], [0, -0.35, 0], glowPaint("#fff2a8"));
    addBox(flame, [size * 0.75, 0.7, size * 0.75], [0, -0.95, 0], glowPaint("#ffb12e"));
    addBox(flame, [size * 0.45, 0.6, size * 0.45], [0, -1.5, 0], glowPaint("#ff6a2a"));
    flame.traverse((part) => { part.castShadow = false; });
    flame.visible = false;
    return flame;
  }

  /* Adds a chunky gem in a dark socket, as a power source for the mech suit. */
  function addGemSocket(group, position, biomeKey, size, isFacingBack = false) {
    const direction = isFacingBack ? 1 : -1;
    const [x, y, z] = position;
    const socketPaint = paint("#262b38");
    const gemPaint = glowPaint(config.biomes[biomeKey].gemColours.rare);

    addBox(group, [size * 1.5, size * 1.5, 0.08], [x, y, z], socketPaint);
    const gem = addBox(group, [size, size, size * 0.6], [x, y, z + direction * size * 0.25], gemPaint);
    gem.rotation.z = Math.PI / 4;
    return gem;
  }

  /*
   * Builds the mech suit. It comes back in five named parts, one for each rare
   * gem, so the factory can put it together a piece at a time.
   */
  function createMech() {
    const object = new THREE.Group();
    const white = paint("#e9edf4");
    const steel = paint("#8b97ab");
    const dark = paint("#333b4b");
    const orange = paint("#ff8a1f");
    const parts = {};
    const legs = [];
    const arms = [];
    const barrels = [];
    const muzzles = [];
    const boosterFlames = [];

    // Emeralds: the legs, with a spring in every step.
    parts.grass = addJoint(object, [0, 0, 0]);
    for (const side of [-1, 1]) {
      const leg = addJoint(parts.grass, [side * 0.72, 1.75, 0]);
      legs.push(leg);
      addBox(leg, [0.55, 0.55, 0.6], [0, -0.1, 0], dark);
      addBox(leg, [0.7, 0.75, 0.8], [0, -0.55, -0.05], white);
      addBox(leg, [0.42, 0.5, 0.45], [0, -1.05, 0.05], steel);
      addBox(leg, [0.72, 0.5, 0.85], [0, -1.3, 0], white);
      addBox(leg, [0.95, 0.25, 1.35], [0, -1.62, -0.12], dark);
      addBox(leg, [0.95, 0.12, 0.3], [0, -1.5, -0.65], orange);
      addGemSocket(leg, [0, -0.55, -0.48], "grass", 0.26);
      addGemSocket(leg, [0, -0.6, 0.38], "grass", 0.26, true);
      boosterFlames.push(addBoosterFlame(leg, [0, -1.75, 0], 0.55));
    }
    addBox(parts.grass, [1.5, 0.4, 0.8], [0, 1.8, 0], dark);

    // The diamond: the body, with the great diamond as its heart.
    parts.diamond = addJoint(object, [0, 0, 0]);
    addBox(parts.diamond, [1.9, 0.5, 1.3], [0, 2.15, 0], steel);
    addBox(parts.diamond, [2.2, 0.75, 0.45], [0, 2.7, -0.65], white);
    addBox(parts.diamond, [2.2, 0.85, 0.4], [0, 2.7, 0.65], white);
    for (const side of [-1, 1]) {
      addBox(parts.diamond, [0.35, 0.85, 1], [side * 0.95, 2.7, 0], white);
      addBox(parts.diamond, [0.4, 0.95, 0.4], [side * 0.55, 2.6, 1], dark);
      addBox(parts.diamond, [0.3, 0.14, 0.3], [side * 0.55, 2.08, 1], orange);
      boosterFlames.push(addBoosterFlame(parts.diamond, [side * 0.55, 2, 1], 0.42));
    }
    addBox(parts.diamond, [2.24, 0.14, 0.47], [0, 2.4, -0.66], orange);
    addGemSocket(parts.diamond, [0, 2.74, -0.9], "diamond", 0.46);
    addGemSocket(parts.diamond, [0, 2.8, 0.88], "diamond", 0.4, true);

    // Sapphires: the shoulders, which keep everything cool.
    parts.snow = addJoint(object, [0, 0, 0]);
    for (const side of [-1, 1]) {
      addBox(parts.snow, [0.85, 0.8, 1.15], [side * 1.55, 2.95, 0], white);
      addBox(parts.snow, [0.95, 0.2, 1.25], [side * 1.58, 3.4, 0], dark);
      addBox(parts.snow, [0.6, 0.16, 0.9], [side * 1.6, 3.55, 0], orange);
      addGemSocket(parts.snow, [side * 1.55, 2.98, 0.6], "snow", 0.3, true);
      addGemSocket(parts.snow, [side * 1.55, 2.98, -0.6], "snow", 0.3);
    }
    const launcher = addRocketLauncher(parts.snow, { white, steel, dark, orange });

    // Rubies: the arms, which are spinning blasters.
    parts.lava = addJoint(object, [0, 0, 0]);
    for (const side of [-1, 1]) {
      // The arms sit outside the shoulders, so the barrels show from behind.
      const arm = addJoint(parts.lava, [side * 2.4, 2.75, 0]);
      arms.push(arm);
      addBox(arm, [0.6, 0.4, 0.4], [-side * 0.3, 0, 0], dark);
      addBox(arm, [0.6, 0.5, 0.7], [0, -0.25, 0], steel);
      addBox(arm, [0.75, 0.45, 1], [0, -0.3, -0.6], white);
      addBox(arm, [0.79, 0.16, 0.3], [0, -0.2, -0.6], orange);
      addGemSocket(arm, [0, -0.25, 0.38], "lava", 0.28, true);

      // Six barrels in a ring. They spin when firing.
      const barrelRing = addJoint(arm, [0, 0.22, -0.7]);
      barrels.push(barrelRing);
      addBox(barrelRing, [0.62, 0.62, 0.14], [0, 0, 0], dark);
      addBox(barrelRing, [0.6, 0.6, 0.14], [0, 0, -1.15], orange);
      for (let barrelNumber = 0; barrelNumber < 6; barrelNumber += 1) {
        const angle = (barrelNumber / 6) * Math.PI * 2;
        const barrelPosition = [Math.cos(angle) * 0.25, Math.sin(angle) * 0.25, -0.75];
        addBox(barrelRing, [0.15, 0.15, 1.6], barrelPosition, steel);
      }
      muzzles.push(addJoint(arm, [0, 0.22, -2.3]));
    }

    // Yellow gems: the safety cage and headlights.
    parts.desert = addJoint(object, [0, 0, 0]);
    for (const side of [-1, 1]) {
      addBox(parts.desert, [0.13, 1.35, 0.13], [side * 0.72, 3.7, 0.66], orange);
      addBox(parts.desert, [0.13, 0.13, 1.4], [side * 0.72, 4.35, 0], orange);
      addBox(parts.desert, [0.13, 1.35, 0.13], [side * 0.72, 3.7, -0.66], orange);
      addGemSocket(parts.desert, [side * 0.55, 4.45, -0.7], "desert", 0.24);
    }
    addBox(parts.desert, [1.57, 0.15, 0.3], [0, 4.35, -0.62], dark);
    addBox(parts.desert, [1.57, 0.15, 0.3], [0, 4.35, 0.62], dark);
    addGemSocket(parts.desert, [0, 4.42, 0.78], "desert", 0.24, true);

    // The pilot sits here, with their head and shoulders inside the cage.
    const seat = addJoint(object, [0, 2.2, 0.12]);

    /* Lights the boosters with flickering flames, or puts them out. */
    function showBoosters(isLit) {
      for (const flame of boosterFlames) {
        flame.visible = isLit;
        flame.scale.y = 0.8 + Math.random() * 0.5;
      }
    }

    return { object, parts, legs, arms, barrels, muzzles, launcher, seat, showBoosters };
  }

  GemPlane.vehicleModels = { createAirplane, createMech, createRocket };
})();
