/*
 * character-list.js: the screen for choosing a saved character. Each card has a
 * picture of the character, their initials, how far they have got and their time.
 */
(function () {
  "use strict";

  const { helpers, story, sound, glowSettings, CharacterModel } = GemPlane;

  const PICTURE_SIZE = 192;

  /*
   * Takes a picture of a character's head and shoulders. It is drawn out of
   * sight with the game's own 3D drawing, then copied to a canvas on the page.
   */
  function createPicture(renderer, character) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#57b6e6");
    scene.add(new THREE.HemisphereLight("#d5e6ff", "#a3907f", 0.72));
    const sun = new THREE.DirectionalLight("#fff3da", 0.65);
    sun.position.set(-3, 4, -6);
    scene.add(sun);

    const model = new CharacterModel(character);
    model.update(0);
    model.object.rotation.y = 0.35;
    scene.add(model.object);

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    camera.position.set(0, 1.55, -2.9);
    camera.lookAt(0, 1.42, 0);

    const hiddenPicture = new THREE.WebGLRenderTarget(PICTURE_SIZE, PICTURE_SIZE, { samples: 4 });
    const dots = new Uint8Array(PICTURE_SIZE * PICTURE_SIZE * 4);

    // Glowing lights are sized to suit the height of the picture.
    const { screenHeight } = glowSettings;
    const usualHeight = screenHeight.value;
    screenHeight.value = PICTURE_SIZE;

    renderer.setRenderTarget(hiddenPicture);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(hiddenPicture, 0, 0, PICTURE_SIZE, PICTURE_SIZE, dots);
    renderer.setRenderTarget(null);
    screenHeight.value = usualHeight;

    hiddenPicture.dispose();
    model.dispose();
    return copyToCanvas(dots);
  }

  /* Puts the dots on a canvas. They arrive upside down, so turn them over. */
  function copyToCanvas(dots) {
    const canvas = document.createElement("canvas");
    canvas.width = PICTURE_SIZE;
    canvas.height = PICTURE_SIZE;
    canvas.setAttribute("aria-hidden", "true");

    const rowLength = PICTURE_SIZE * 4;
    const picture = new ImageData(PICTURE_SIZE, PICTURE_SIZE);
    for (let row = 0; row < PICTURE_SIZE; row += 1) {
      const sourceStart = (PICTURE_SIZE - 1 - row) * rowLength;
      picture.data.set(dots.subarray(sourceStart, sourceStart + rowLength), row * rowLength);
    }
    canvas.getContext("2d").putImageData(picture, 0, 0);
    return canvas;
  }

  /* Makes one piece of writing for a card. */
  function createText(elementName, text) {
    const element = document.createElement(elementName);
    element.textContent = text;
    return element;
  }

  /* Makes the card for one saved character. */
  function createCard(renderer, progress, { onPlay, onDelete }) {
    const card = document.createElement("li");
    const name = progress.initials || "???";

    const playButton = document.createElement("button");
    playButton.className = "character-card";
    playButton.append(
      createPicture(renderer, progress.character),
      createText("strong", name),
      createText("span", story.describeProgress(progress)),
      createText("span", progress.isTimed ? helpers.formatTime(progress.secondsPlayed) : "No timer")
    );

    const deleteButton = createText("button", "Delete");
    deleteButton.setAttribute("aria-label", `Delete ${name}`);

    for (const [button, job] of [[playButton, onPlay], [deleteButton, onDelete]]) {
      button.type = "button";
      button.addEventListener("click", () => {
        sound.play("click");
        job(progress);
      });
    }
    card.append(playButton, deleteButton);
    return card;
  }

  /* Fills the screen with a card for every saved character. */
  function show(renderer, characters, jobs) {
    const cards = characters.map((progress) => createCard(renderer, progress, jobs));
    document.getElementById("character-cards").replaceChildren(...cards);
  }

  GemPlane.characterList = { show };
})();
