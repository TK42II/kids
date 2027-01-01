/*
 * colour-picker.js: the colour buttons in the character creator. Pick a colour
 * family, such as blue, and a range of blues from pale to dark opens below it.
 */
(function () {
  "use strict";

  const { config, characterOptions, sound } = GemPlane;

  /* Makes one square colour button. */
  function createSwatch(colour, label, isChosen, onPick) {
    const swatch = document.createElement("button");
    swatch.type = "button";
    swatch.className = "swatch";
    swatch.style.background = colour;
    swatch.title = label;
    swatch.setAttribute("aria-label", label);
    swatch.setAttribute("aria-pressed", String(isChosen));
    swatch.addEventListener("click", () => {
      sound.play("click");
      onPick(colour);
    });
    return swatch;
  }

  /* Makes a titled box that holds a group of choices. */
  function createChoiceGroup(title) {
    const group = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = title;
    group.append(legend);
    return group;
  }

  /* Makes a simple row of fixed colours, for skin and eyes. */
  function createColourRow(title, colours, chosenColour, onPick) {
    const group = createChoiceGroup(title);
    const row = document.createElement("div");
    row.className = "swatch-row";
    colours.forEach((colour, position) => {
      row.append(createSwatch(colour, `${title} ${position + 1}`, colour === chosenColour, onPick));
    });
    group.append(row);
    return group;
  }

  /* Finds the colour family that is nearest to a colour, so the right range is
     open when the picker appears. */
  function findNearestFamily(colour) {
    const wanted = new THREE.Color(colour);
    let nearest = null;
    let smallestDifference = Infinity;

    for (const family of config.colourFamilies) {
      for (const lightness of config.shadeLightness) {
        const shade = new THREE.Color(characterOptions.colourFromFamily(family, lightness));
        const difference = Math.hypot(shade.r - wanted.r, shade.g - wanted.g, shade.b - wanted.b);
        if (difference >= smallestDifference) continue;
        nearest = family;
        smallestDifference = difference;
      }
    }
    return nearest;
  }

  /* Makes the full picker: colour families, a range of shades, and a box for
     choosing any colour at all. */
  function createColourPicker(title, chosenColour, onPick) {
    const group = createChoiceGroup(title);
    const familyRow = document.createElement("div");
    const shadeRow = document.createElement("div");
    familyRow.className = "swatch-row";
    shadeRow.className = "swatch-row shade-row";

    /* Fills the second row with the shades of one family. */
    function openFamily(family) {
      const shades = config.shadeLightness.map((lightness, position) => {
        const colour = characterOptions.colourFromFamily(family, lightness);
        return createSwatch(colour, `${family.name}, shade ${position + 1}`, colour === chosenColour, onPick);
      });
      shadeRow.replaceChildren(...shades);
    }

    const nearestFamily = findNearestFamily(chosenColour);
    for (const family of config.colourFamilies) {
      const mainShade = characterOptions.colourFromFamily(family, 52);
      familyRow.append(createSwatch(mainShade, family.name, family === nearestFamily, onPick));
    }
    openFamily(nearestFamily);

    const anyColourLabel = document.createElement("label");
    const anyColourInput = document.createElement("input");
    anyColourLabel.className = "any-colour";
    anyColourInput.type = "color";
    anyColourInput.value = chosenColour;
    anyColourInput.addEventListener("change", () => onPick(anyColourInput.value));
    anyColourLabel.append(anyColourInput, "Any colour you like");

    group.append(familyRow, shadeRow, anyColourLabel);
    return group;
  }

  GemPlane.colourPicker = { createColourPicker, createColourRow, createChoiceGroup };
})();
