/*
 * box-maker.js: makes the boxes that characters, planes and robots are built of.
 */
(function () {
  "use strict";

  const { TILE_SIZE } = GemPlane.clothingPatterns;

  /*
   * Stretches a box's texture to suit its size, so stripes are the same width
   * on a thin arm as on a wide chest. Three.js lists a box's sides in the order
   * right, left, top, bottom, front, back, with four corners each.
   */
  function fitTextureToSize(geometry, width, height, depth) {
    const sideSizes = [
      [depth, height], [depth, height],
      [width, depth], [width, depth],
      [width, height], [width, height],
    ];
    const textureSpots = geometry.attributes.uv;

    sideSizes.forEach(([across, up], sideNumber) => {
      for (let corner = sideNumber * 4; corner < sideNumber * 4 + 4; corner += 1) {
        textureSpots.setXY(
          corner,
          ((textureSpots.getX(corner) - 0.5) * across) / TILE_SIZE + 0.5,
          ((textureSpots.getY(corner) - 0.5) * up) / TILE_SIZE + 0.5
        );
      }
    });
  }

  /*
   * Adds a box to a group. "size" is [width, height, depth] and "position" is
   * where its middle goes, as [x, y, z]. Gives back the box.
   */
  function addBox(group, size, position, material) {
    const geometry = new THREE.BoxGeometry(...size);
    if (material.map) fitTextureToSize(geometry, ...size);

    const box = new THREE.Mesh(geometry, material);
    box.position.set(...position);
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);
    return box;
  }

  /* Adds an empty group at a point. Turning it swings everything inside it. */
  function addJoint(group, position) {
    const joint = new THREE.Group();
    joint.position.set(...position);
    group.add(joint);
    return joint;
  }

  /* Makes a plain coloured material. */
  function paint(colour) {
    return new THREE.MeshLambertMaterial({ color: colour });
  }

  /* Makes a material that is always bright, for lights and gems. */
  function glowPaint(colour) {
    return new THREE.MeshBasicMaterial({ color: colour });
  }

  GemPlane.boxMaker = { addBox, addJoint, paint, glowPaint };
})();
