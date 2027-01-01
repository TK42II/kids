/*
 * sound.js: every sound effect, plus the volume and mute controls.
 *
 * There are no sound files. The browser's Web Audio makes each sound from
 * simple waves and hiss, shaped by turning the volume up and down quickly.
 */
(function () {
  "use strict";

  const { config, helpers } = GemPlane;

  let audioContext = null;
  let mainVolume = null;
  let effectsVolume = null;
  let musicVolume = null;
  let hissRecording = null;
  let isMuted = false;
  let lastBlasterTime = 0;

  /*
   * Switches the sound on. Browsers only allow this after a click or key press,
   * so main.js calls it on the first one.
   */
  function start() {
    if (audioContext) {
      audioContext.resume();
      return;
    }

    const AudioContextType = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextType) return;
    audioContext = new AudioContextType();

    // A compressor stops many sounds at once from crackling.
    const compressor = audioContext.createDynamicsCompressor();
    compressor.connect(audioContext.destination);

    mainVolume = audioContext.createGain();
    mainVolume.gain.value = isMuted ? 0 : 1;
    mainVolume.connect(compressor);

    effectsVolume = audioContext.createGain();
    effectsVolume.gain.value = config.sound.effectsVolume;
    effectsVolume.connect(mainVolume);

    musicVolume = audioContext.createGain();
    musicVolume.gain.value = config.sound.musicVolume;
    musicVolume.connect(mainVolume);

    hissRecording = recordHiss();
    GemPlane.music.start(audioContext, musicVolume, hissRecording);
  }

  /* Makes one second of hiss, used for explosions, whooshes and drums. */
  function recordHiss() {
    const recording = audioContext.createBuffer(1, audioContext.sampleRate, audioContext.sampleRate);
    const samples = recording.getChannelData(0);

    for (let position = 0; position < samples.length; position += 1) {
      samples[position] = Math.random() * 2 - 1;
    }
    return recording;
  }

  /*
   * Plays one musical tone that can slide from one pitch to another.
   * Pitches are in hertz (440 is the A above middle C).
   */
  function playTone({ from, to = from, seconds, volume = 0.3, shape = "sine", delay = 0 }) {
    const startTime = audioContext.currentTime + delay;
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();

    oscillator.type = shape;
    oscillator.frequency.setValueAtTime(from, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), startTime + seconds);

    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.exponentialRampToValueAtTime(volume, startTime + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + seconds);

    oscillator.connect(envelope).connect(effectsVolume);
    oscillator.start(startTime);
    oscillator.stop(startTime + seconds + 0.02);
  }

  /* Plays a burst of hiss. The filter decides if it is a boom or a swish. */
  function playHiss({ from, to = from, seconds, volume = 0.3, filter = "lowpass", delay = 0 }) {
    const startTime = audioContext.currentTime + delay;
    const source = audioContext.createBufferSource();
    const toneFilter = audioContext.createBiquadFilter();
    const envelope = audioContext.createGain();

    source.buffer = hissRecording;
    source.loop = true;

    toneFilter.type = filter;
    toneFilter.frequency.setValueAtTime(from, startTime);
    toneFilter.frequency.exponentialRampToValueAtTime(Math.max(20, to), startTime + seconds);

    envelope.gain.setValueAtTime(volume, startTime);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + seconds);

    source.connect(toneFilter).connect(envelope).connect(effectsVolume);
    source.start(startTime, Math.random());
    source.stop(startTime + seconds);
  }

  /* Plays several notes one after another, like a tiny tune. */
  function playNotes(pitches, secondsApart, settings) {
    pitches.forEach((pitch, position) => {
      playTone({ from: pitch, delay: position * secondsApart, ...settings });
    });
  }

  /* One entry for each sound the game can ask for. */
  const effects = {
    throwBomb() {
      playHiss({ from: 500, to: 2600, seconds: 0.2, volume: 0.22, filter: "bandpass" });
      playTone({ from: 280, to: 640, seconds: 0.18, volume: 0.14 });
    },
    bombLands() {
      playTone({ from: 190, to: 70, seconds: 0.14, volume: 0.5 });
      playHiss({ from: 900, to: 200, seconds: 0.08, volume: 0.25 });
      playTone({ from: 1500, to: 1900, seconds: 0.05, volume: 0.05, shape: "square", delay: 0.12 });
      playTone({ from: 1700, to: 2100, seconds: 0.05, volume: 0.05, shape: "square", delay: 0.28 });
    },
    explosion() {
      playTone({ from: 130, to: 28, seconds: 0.65, volume: 0.9 });
      playHiss({ from: 2400, to: 90, seconds: 0.75, volume: 0.75 });
      playHiss({ from: 5000, to: 900, seconds: 0.12, volume: 0.3, filter: "highpass" });
    },
    hugeExplosion() {
      playTone({ from: 110, to: 22, seconds: 1.5, volume: 0.95 });
      playHiss({ from: 2800, to: 60, seconds: 1.8, volume: 0.8 });
      playHiss({ from: 6000, to: 900, seconds: 0.2, volume: 0.3, filter: "highpass" });
      playHiss({ from: 500, to: 70, seconds: 1.3, volume: 0.4, delay: 0.35 });
    },
    rocketLaunch() {
      playHiss({ from: 700, to: 3800, seconds: 0.7, volume: 0.45, filter: "bandpass" });
      playTone({ from: 120, to: 420, seconds: 0.5, volume: 0.2, shape: "sawtooth" });
    },
    rocketReady() {
      playNotes([784, 1175], 0.09, { seconds: 0.16, volume: 0.13, shape: "square" });
    },
    splash() {
      playHiss({ from: 1400, to: 400, seconds: 0.4, volume: 0.35, filter: "bandpass" });
    },
    collectSmall() {
      playNotes([880, 1318], 0.07, { seconds: 0.2, volume: 0.2, shape: "triangle" });
    },
    collectMedium() {
      playNotes([784, 1046, 1318, 1568], 0.07, { seconds: 0.26, volume: 0.24, shape: "triangle" });
    },
    collectRare() {
      const fanfare = [523, 659, 784, 1046, 784, 1046, 1318, 1568];
      playNotes(fanfare, 0.11, { seconds: 0.45, volume: 0.3, shape: "triangle" });
      playNotes([262, 330, 392, 523], 0.22, { seconds: 0.6, volume: 0.16, shape: "square" });
      playNotes([2093, 2637, 3136, 4186], 0.1, { seconds: 0.5, volume: 0.07, delay: 0.9 });
    },
    rareAppears() {
      playNotes([659, 880, 1108, 1318, 1760], 0.09, { seconds: 0.6, volume: 0.2 });
    },
    jump() {
      playTone({ from: 260, to: 520, seconds: 0.14, volume: 0.13 });
    },
    hotFeet() {
      playHiss({ from: 5000, to: 1500, seconds: 0.35, volume: 0.25, filter: "highpass" });
      playTone({ from: 300, to: 900, seconds: 0.22, volume: 0.2 });
    },
    footstep() {
      playHiss({ from: 700, to: 250, seconds: 0.05, volume: 0.09 });
    },
    mechStep() {
      playTone({ from: 85, to: 38, seconds: 0.18, volume: 0.45 });
      playHiss({ from: 600, to: 150, seconds: 0.1, volume: 0.16 });
    },
    talk() {
      const pitch = helpers.randomBetween(170, 260);
      playTone({ from: pitch, to: pitch * 1.25, seconds: 0.07, volume: 0.12, shape: "triangle" });
    },
    click() {
      playTone({ from: 620, to: 880, seconds: 0.07, volume: 0.14, shape: "triangle" });
    },
    takeOff() {
      playTone({ from: 190, to: 620, seconds: 1.3, volume: 0.07, shape: "sawtooth" });
      playHiss({ from: 300, to: 3200, seconds: 1.4, volume: 0.4, filter: "bandpass" });
    },
    landPlane() {
      playTone({ from: 560, to: 170, seconds: 1, volume: 0.07, shape: "sawtooth" });
      playHiss({ from: 2800, to: 260, seconds: 1.1, volume: 0.36, filter: "bandpass" });
    },
    placeBlock() {
      const pitch = helpers.randomBetween(300, 460);
      playTone({ from: pitch, to: pitch * 0.7, seconds: 0.07, volume: 0.16, shape: "square" });
    },
    clang() {
      playNotes([523, 1187, 1873], 0, { seconds: 0.5, volume: 0.14, shape: "square" });
      playHiss({ from: 3000, to: 700, seconds: 0.14, volume: 0.3 });
    },
    powerUp() {
      playTone({ from: 60, to: 720, seconds: 1.4, volume: 0.24, shape: "sawtooth" });
      playNotes([523, 659, 784, 1046, 1318], 0.12, { seconds: 0.5, volume: 0.18, shape: "square" });
    },
    blaster() {
      // Skip shots that are too close together, so it buzzes without crackling.
      if (audioContext.currentTime - lastBlasterTime < 0.055) return;
      lastBlasterTime = audioContext.currentTime;

      const pitch = helpers.randomBetween(620, 760);
      playTone({ from: pitch, to: 110, seconds: 0.09, volume: 0.13, shape: "square" });
      playHiss({ from: 3000, to: 500, seconds: 0.06, volume: 0.2 });
    },
    crumble() {
      playHiss({ from: 900, to: 120, seconds: 0.55, volume: 0.42 });
      playTone({ from: 95, to: 32, seconds: 0.4, volume: 0.4 });
    },
    firework() {
      playTone({ from: 400, to: 1500, seconds: 0.35, volume: 0.08 });
      playHiss({ from: 3200, to: 300, seconds: 0.6, volume: 0.35, delay: 0.35 });
    },
  };

  /* Plays a sound by name, once the sound has been switched on. */
  function play(effectName) {
    if (!audioContext || isMuted) return;
    effects[effectName]();
  }

  /* Turns all sound and music off or on, with a tiny fade to avoid a click. */
  function setMuted(shouldMute) {
    isMuted = shouldMute;
    if (mainVolume) {
      mainVolume.gain.setTargetAtTime(shouldMute ? 0 : 1, audioContext.currentTime, 0.02);
    }
  }

  GemPlane.sound = { start, play, setMuted };
})();
