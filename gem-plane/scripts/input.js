/*
 * input.js: listens to the keyboard and mouse.
 *
 * The rest of the game asks for actions such as "jump", never for keys, so the
 * keys can be changed in config.js without touching anything else.
 */
(function () {
  "use strict";

  const { config } = GemPlane;

  /* The numbers browsers give to the mouse buttons. */
  const LEFT_BUTTON = 0;
  const RIGHT_BUTTON = 2;

  /* Works out which action a key belongs to, such as KeyW to "forward". */
  function actionForKey(keyCode) {
    const actionNames = Object.keys(config.controls);
    return actionNames.find((actionName) => config.controls[actionName].includes(keyCode));
  }

  class Input {
    constructor(gameCanvas) {
      this.gameCanvas = gameCanvas;
      this.heldActions = new Set();
      this.isMouseHeld = false;
      this.turnAcross = 0;
      this.turnUpDown = 0;

      // Other files fill these in to be told when something happens.
      this.onAction = () => {};
      this.onMousePress = () => {};
      this.onRightPress = () => {};
      this.onMouseCaptureLost = () => {};

      this.listenToKeyboard();
      this.listenToMouse();
    }

    /* Keeps the list of held keys up to date and reports each new press. */
    listenToKeyboard() {
      window.addEventListener("keydown", (event) => {
        const actionName = actionForKey(event.code);
        if (!actionName) return;

        // Typing Space or Enter on a menu button should press that button.
        const isOnMenuControl = event.target.closest && event.target.closest("button, input, dialog");
        if (isOnMenuControl && actionName !== "mute") return;

        event.preventDefault();
        if (event.repeat) return;

        this.heldActions.add(actionName);
        this.onAction(actionName);
      });

      window.addEventListener("keyup", (event) => {
        this.heldActions.delete(actionForKey(event.code));
      });

      // Without this, a key held while switching windows would stay stuck down.
      window.addEventListener("blur", () => this.releaseEverything());
    }

    /* Reports clicks, and adds up mouse movement for the camera to use. */
    listenToMouse() {
      this.gameCanvas.addEventListener("mousedown", (event) => {
        if (event.button === RIGHT_BUTTON) this.onRightPress();
        if (event.button !== LEFT_BUTTON) return;
        this.isMouseHeld = true;
        this.onMousePress();
      });

      // Letting go of the right button must not stop the left one firing.
      window.addEventListener("mouseup", (event) => {
        if (event.button === LEFT_BUTTON) this.isMouseHeld = false;
      });

      // A right click fires the rocket, so the browser's own menu stays shut.
      this.gameCanvas.addEventListener("contextmenu", (event) => event.preventDefault());

      window.addEventListener("mousemove", (event) => {
        // If the browser refuses to capture the mouse, dragging still turns.
        if (!this.isMouseCaptured() && !this.isMouseHeld) return;
        this.turnAcross += event.movementX;
        this.turnUpDown += event.movementY;
      });

      document.addEventListener("pointerlockchange", () => {
        if (this.isMouseCaptured()) return;
        this.releaseEverything();
        this.onMouseCaptureLost();
      });
    }

    /* Forgets every held key and button. */
    releaseEverything() {
      this.heldActions.clear();
      this.isMouseHeld = false;
    }

    /* Says whether an action's key is being held down right now. */
    isHeld(actionName) {
      return this.heldActions.has(actionName);
    }

    /* Says whether the mouse is currently hidden and steering the camera. */
    isMouseCaptured() {
      return document.pointerLockElement === this.gameCanvas;
    }

    /*
     * Hides the mouse pointer so it can steer the camera. Chrome refuses for
     * about a second after Escape is pressed, so we quietly try once more.
     */
    async captureMouse(isSecondTry = false) {
      if (this.isMouseCaptured() || !this.gameCanvas.requestPointerLock) return;

      try {
        await this.gameCanvas.requestPointerLock();
      } catch (refusal) {
        if (!isSecondTry) window.setTimeout(() => this.captureMouse(true), 1400);
      }
    }

    /* Gives the mouse pointer back so menus can be clicked. */
    releaseMouse() {
      if (this.isMouseCaptured()) document.exitPointerLock();
    }

    /* Hands over the mouse movement since the last call, then starts again. */
    takeMouseMovement() {
      const movement = { across: this.turnAcross, upDown: this.turnUpDown };
      this.turnAcross = 0;
      this.turnUpDown = 0;
      return movement;
    }

    /* Turns the held movement keys into a direction, no longer than 1. */
    walkingDirection() {
      const sideways = Number(this.isHeld("right")) - Number(this.isHeld("left"));
      const forwards = Number(this.isHeld("forward")) - Number(this.isHeld("backward"));
      const length = Math.hypot(sideways, forwards) || 1;
      return { sideways: sideways / length, forwards: forwards / length };
    }
  }

  GemPlane.Input = Input;
})();
