/*
 * scenery.js: everything around the blocks that makes a biome feel alive: sky,
 * sunlight, sea, clouds, falling snow or floating embers, and small plants.
 */
(function () {
  "use strict";

  const { config, helpers, GlowPoints } = GemPlane;
  const { randomBetween, pickFrom } = helpers;

  /* How many flowers and tufts to try to plant for each column of the grid. */
  const PLANTS_PER_COLUMN = 0.1;

  /* How far the shadows reach while playing. They only cover the area near the
     player, which keeps them sharp. */
  const SHADOW_REACH_WHEN_PLAYING = 38;

  /* How each kind of weather looks. "fall" is how fast it drops (a minus number
     floats upwards) and "sway" is how far it drifts from side to side. */
  const WEATHER = {
    snow: { count: 420, colours: ["#ffffff", "#e6f1ff"], size: [0.18, 0.4], fall: 2.4, sway: 1.1, opacity: 0.95 },
    embers: { count: 230, colours: ["#ff9a3c", "#ff5a2a", "#ffd06b"], size: [0.12, 0.34], fall: -1.5, sway: 0.9, opacity: 0.9 },
    pollen: { count: 90, colours: ["#fff6c4", "#e8ffd0"], size: [0.09, 0.2], fall: -0.2, sway: 0.8, opacity: 0.7 },
    dust: { count: 130, colours: ["#ffe9bd", "#ffd98f"], size: [0.09, 0.22], fall: 0.15, sway: 2.2, opacity: 0.55 },
    sparkles: { count: 100, colours: ["#d9fbff", "#e9dcff", "#ffffff"], size: [0.1, 0.24], fall: -0.3, sway: 0.7, opacity: 0.85 },
  };

  const WEATHER_BOX = { across: 46, up: 22 };

  /* Makes a sky that fades from one colour overhead to another at the horizon. */
  function createSky(topColour, horizonColour) {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        topColour: { value: new THREE.Color(topColour) },
        horizonColour: { value: new THREE.Color(horizonColour) },
      },
      vertexShader: `
        varying vec3 skyPosition;
        void main() {
          skyPosition = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColour;
        uniform vec3 horizonColour;
        varying vec3 skyPosition;
        void main() {
          float height = clamp(normalize(skyPosition).y * 1.6, 0.0, 1.0);
          gl_FragColor = vec4(mix(horizonColour, topColour, pow(height, 0.7)), 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(230, 24, 14), material);
    sky.renderOrder = -10;
    return sky;
  }

  /* Makes the sea out of a small pixel picture repeated many times. "contrast"
     is how strongly the waves stand out. */
  function createSea(colour, glows, size, contrast = 1) {
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const pen = canvas.getContext("2d");

    for (let across = 0; across < 32; across += 1) {
      for (let down = 0; down < 32; down += 1) {
        const patch = helpers.numberForPosition(across >> 2, 9, down >> 1);
        const change = (patch > 0.86 ? 0.14 : (patch - 0.5) * 0.09) * contrast;
        const pixelColour = new THREE.Color(colour).offsetHSL(glows ? change * 0.25 : 0, 0, change);
        pen.fillStyle = "#" + pixelColour.getHexString();
        pen.fillRect(across, down, 1, 1);
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(size / 16, size / 16);

    const MaterialType = glows ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new MaterialType({ map: texture }));
    sea.rotation.x = -Math.PI / 2;
    sea.receiveShadow = !glows;
    return sea;
  }

  /* Makes blocky clouds. Each cloud is a few flat boxes side by side. */
  function createClouds({ count, spread, height, colour, opacity }) {
    const material = new THREE.MeshLambertMaterial({ color: colour, transparent: true, opacity, fog: false });
    material.emissive = new THREE.Color(colour).multiplyScalar(0.35);
    const clouds = new THREE.Group();

    for (let made = 0; made < count; made += 1) {
      const cloud = new THREE.Group();
      for (let puff = 0; puff < 4; puff += 1) {
        const shape = new THREE.BoxGeometry(randomBetween(6, 12), randomBetween(1.5, 3), randomBetween(5, 9));
        const box = new THREE.Mesh(shape, material);
        box.position.set(puff * 5 - 8, randomBetween(-0.6, 0.6), randomBetween(-3, 3));
        cloud.add(box);
      }
      cloud.position.set(randomBetween(-spread, spread), height + randomBetween(-3, 5), randomBetween(-spread, spread));
      clouds.add(cloud);
    }
    return clouds;
  }

  /* Makes small flowers, tufts and pebbles that stand on the ground. */
  class Plants {
    constructor(scene, world, colours) {
      this.world = world;
      this.plants = [];
      const plantCount = Math.round(world.width * world.depth * PLANTS_PER_COLUMN);

      this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), plantCount * 2);
      this.mesh.receiveShadow = true;
      this.mesh.frustumCulled = false;
      const shape = new THREE.Object3D();
      let boxNumber = 0;

      for (let attempt = 0; attempt < plantCount; attempt += 1) {
        const x = helpers.randomWhole(0, world.width - 1);
        const z = helpers.randomWhole(0, world.depth - 1);
        const floor = world.standingHeight(x, z);
        const isProtected = world.protectedColumns[world.columnIndex(x, z)];
        const ground = world.blockAt(x, floor - 1, z);
        const isNaturalGround = GemPlane.blocks.blockTypes[GemPlane.blocks.blockNames[ground]].surface === "speckle";
        if (floor === null || isProtected || !isNaturalGround) continue;

        const colour = new THREE.Color(pickFrom(colours));
        const plantHeight = randomBetween(0.12, 0.36);
        const place = { x: x + randomBetween(0.2, 0.8), z: z + randomBetween(0.2, 0.8) };

        // A thin stalk with a wider head on top.
        shape.position.set(place.x, floor + plantHeight / 2, place.z);
        shape.rotation.y = Math.random() * 3;
        shape.scale.set(0.07, plantHeight, 0.07);
        shape.updateMatrix();
        this.mesh.setMatrixAt(boxNumber, shape.matrix);
        this.mesh.setColorAt(boxNumber, colour.clone().multiplyScalar(0.62));

        shape.position.y = floor + plantHeight;
        shape.scale.set(0.18, 0.12, 0.18);
        shape.updateMatrix();
        this.mesh.setMatrixAt(boxNumber + 1, shape.matrix);
        this.mesh.setColorAt(boxNumber + 1, colour);

        this.plants.push({ x, y: floor - 1, z, boxNumber });
        boxNumber += 2;
      }
      this.mesh.count = boxNumber;
      scene.add(this.mesh);
    }

    /* Removes plants whose ground has been blown away. */
    removeUprooted() {
      const nothing = new THREE.Matrix4().makeScale(0, 0, 0);

      this.plants = this.plants.filter((plant) => {
        if (this.world.isSolid(plant.x, plant.y, plant.z)) return true;
        this.mesh.setMatrixAt(plant.boxNumber, nothing);
        this.mesh.setMatrixAt(plant.boxNumber + 1, nothing);
        this.mesh.instanceMatrix.needsUpdate = true;
        return false;
      });
    }
  }

  class Scenery {
    /* "shadowReach" is how far from the middle of the view things cast shadows. */
    constructor(scene, world, biomeKey, shadowReach = SHADOW_REACH_WHEN_PLAYING) {
      const biome = config.biomes[biomeKey];
      this.scene = scene;
      this.secondsPassed = 0;

      scene.fog = new THREE.Fog(biome.sky.horizon, 48, 170);
      this.sky = createSky(biome.sky.top, biome.sky.horizon);
      scene.add(this.sky);

      this.sea = createSea(biome.sea.colour, biome.sea.glows, 500);
      this.sea.position.set(world.shape.middle.x, config.world.seaLevel, world.shape.middle.z);
      scene.add(this.sea);

      const isDark = biomeKey === "lava";
      this.clouds = createClouds({
        count: 15,
        spread: 130,
        height: 46,
        colour: isDark ? "#4a2c38" : "#ffffff",
        opacity: 0.85,
      });
      this.clouds.position.set(world.shape.middle.x, 0, world.shape.middle.z);
      scene.add(this.clouds);

      this.addLights(biome, shadowReach);
      this.addWeather(WEATHER[biome.weather]);
      this.plants = new Plants(scene, world, biome.plantColours);
    }

    /* Adds the sun, which casts shadows, and a soft light from the whole sky. */
    addLights(biome, shadowReach) {
      this.scene.add(new THREE.HemisphereLight(biome.skylight, "#c4b9b4", 0.86));

      this.sun = new THREE.DirectionalLight(biome.sunlight, biome.sunlightStrength);
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(2048, 2048);
      this.sun.shadow.bias = -0.0006;
      this.sun.shadow.normalBias = 0.04;

      Object.assign(this.sun.shadow.camera, {
        left: -shadowReach, right: shadowReach, top: shadowReach, bottom: -shadowReach, near: 1, far: 130,
      });
      this.scene.add(this.sun, this.sun.target);
    }

    /* Makes the snowflakes, embers or specks that float around the player. */
    addWeather(weather) {
      this.weather = weather;
      this.glowPoints = new GlowPoints(weather.count);
      this.scene.add(this.glowPoints.object);
      this.flakes = [];

      for (let made = 0; made < weather.count; made += 1) {
        this.flakes.push({
          across: Math.random() * WEATHER_BOX.across,
          up: Math.random() * WEATHER_BOX.up,
          along: Math.random() * WEATHER_BOX.across,
          size: randomBetween(...weather.size),
          speed: randomBetween(0.6, 1.4),
          swayStart: Math.random() * 10,
          colour: new THREE.Color(pickFrom(weather.colours)),
        });
      }
    }

    /* Moves the sky, sun, sea, clouds and weather. "middle" is the player. */
    update(seconds, middle) {
      this.secondsPassed += seconds;
      this.sky.position.copy(middle);

      // Move the sun in whole steps, which stops shadow edges from shimmering.
      const sunMiddle = new THREE.Vector3(Math.round(middle.x / 4) * 4, 8, Math.round(middle.z / 4) * 4);
      this.sun.target.position.copy(sunMiddle);
      this.sun.position.copy(sunMiddle).add(new THREE.Vector3(26, 48, 22));

      this.sea.material.map.offset.x = this.secondsPassed * 0.02;
      this.sea.material.map.offset.y = Math.sin(this.secondsPassed * 0.3) * 0.04;

      for (const cloud of this.clouds.children) {
        cloud.position.x += seconds * 1.3;
        if (cloud.position.x > 170) cloud.position.x = -130;
      }
      this.updateWeather(seconds, middle);
    }

    /* Weather only exists in a box round the player. A flake that leaves one
       side comes back in at the other, so it seems to go on for ever. */
    updateWeather(seconds, middle) {
      const { across: boxWidth, up: boxHeight } = WEATHER_BOX;
      const wrap = (value, size) => ((value % size) + size) % size;

      this.flakes.forEach((flake, flakeNumber) => {
        flake.up -= this.weather.fall * flake.speed * seconds;
        const sway = Math.sin(this.secondsPassed * flake.speed + flake.swayStart) * this.weather.sway;

        const x = middle.x - boxWidth / 2 + wrap(flake.across + sway - middle.x, boxWidth);
        const y = middle.y - 5 + wrap(flake.up - middle.y, boxHeight);
        const z = middle.z - boxWidth / 2 + wrap(flake.along + sway * 0.6 - middle.z, boxWidth);
        this.glowPoints.setLight(flakeNumber, x, y, z, flake.size, flake.colour, this.weather.opacity);
      });
      this.glowPoints.showChanges();
    }
  }

  GemPlane.Scenery = Scenery;
  GemPlane.sceneryParts = { createSky, createSea, createClouds };
})();
