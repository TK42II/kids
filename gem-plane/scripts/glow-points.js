/*
 * glow-points.js: a cloud of small glowing lights that can be drawn all at once.
 *
 * The magic shirt, explosions, sparkles and falling snow all use this. Each
 * light is a bright square with a soft halo, to suit the blocky world.
 */
(function () {
  "use strict";

  /* The screen's height in pixels, needed to draw lights the right size.
     main.js updates this one number and every cloud of lights sees it. */
  const sharedSettings = { screenHeight: { value: 800 } };

  /* These two small programs run on the graphics card. The first places each
     light and sizes it by distance; the second paints its square and halo. */
  const PLACE_LIGHT = `
    attribute float lightSize;
    attribute vec4 lightColour;
    uniform float screenHeight;
    varying vec4 paintColour;

    void main() {
      paintColour = lightColour;
      vec4 placeFromCamera = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * placeFromCamera;
      gl_PointSize = lightSize * projectionMatrix[1][1] * screenHeight * 0.5 / gl_Position.w;
    }
  `;
  const PAINT_LIGHT = `
    varying vec4 paintColour;

    void main() {
      vec2 fromMiddle = abs(gl_PointCoord - 0.5);
      float halo = pow(max(0.0, 1.0 - length(fromMiddle) * 2.0), 2.0);
      float core = step(max(fromMiddle.x, fromMiddle.y), 0.15);

      vec3 colour = mix(paintColour.rgb * halo, mix(paintColour.rgb, vec3(1.0), 0.65), core);
      float cover = max(halo * 0.55, core);
      gl_FragColor = vec4(colour * paintColour.a, cover * paintColour.a);
    }
  `;

  class GlowPoints {
    constructor(count) {
      this.count = count;
      this.positions = new Float32Array(count * 3);
      this.sizes = new Float32Array(count);
      this.colours = new Float32Array(count * 4);

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
      geometry.setAttribute("lightSize", new THREE.BufferAttribute(this.sizes, 1));
      geometry.setAttribute("lightColour", new THREE.BufferAttribute(this.colours, 4));

      const material = new THREE.ShaderMaterial({
        uniforms: sharedSettings,
        vertexShader: PLACE_LIGHT,
        fragmentShader: PAINT_LIGHT,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      });

      this.object = new THREE.Points(geometry, material);

      // The lights move about, so the "is it on screen?" shortcut would be wrong.
      this.object.frustumCulled = false;
      this.object.renderOrder = 5;
    }

    /* Puts one light somewhere. "colour" is a THREE.Color; "opacity" is 0 to 1. */
    setLight(lightNumber, x, y, z, size, colour, opacity) {
      this.positions.set([x, y, z], lightNumber * 3);
      this.sizes[lightNumber] = size;
      this.colours.set([colour.r, colour.g, colour.b, opacity], lightNumber * 4);
    }

    /* Makes one light invisible. */
    hideLight(lightNumber) {
      this.sizes[lightNumber] = 0;
      this.colours[lightNumber * 4 + 3] = 0;
    }

    /* Sends the changes to the graphics card. Call it once after moving lights. */
    showChanges() {
      for (const name of ["position", "lightSize", "lightColour"]) {
        this.object.geometry.attributes[name].needsUpdate = true;
      }
    }
  }

  GemPlane.GlowPoints = GlowPoints;
  GemPlane.glowSettings = sharedSettings;
})();
