/*
 * music.js: the bubbly soundtrack.
 *
 * The tune is written below as numbers and played one small step at a time.
 * Each biome moves the tune up or down and changes its speed, and the mech suit
 * adds heavier drums. Those settings are in config.js.
 */
(function () {
  "use strict";

  const { config } = GemPlane;

  const STEPS_PER_BAR = 16;
  const SECONDS_TO_PLAN_AHEAD = 0.18;
  const SILENT = null;

  /*
   * Notes are counted in semitones from middle C (0 = C, 4 = E, 7 = G, 12 = the
   * next C up). A bar of melody has eight notes; "null" is a rest.
   */
  const REST = SILENT;
  const TUNE_SECTIONS = {
    hello: {
      chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]],
      melody: [
        [12, REST, 16, 19, REST, 16, 12, REST],
        [14, REST, 11, 14, REST, 19, 14, REST],
        [12, REST, 16, 21, REST, 19, 16, REST],
        [17, 16, 14, REST, 12, REST, 9, REST],
      ],
    },
    bounce: {
      chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]],
      melody: [
        [19, REST, 19, 16, REST, 12, 16, REST],
        [19, REST, 21, 19, REST, 14, REST, REST],
        [21, REST, 21, 19, REST, 16, 12, REST],
        [14, 12, 14, 16, REST, 12, REST, REST],
      ],
    },
    dream: {
      chords: [[5, 9, 12], [7, 11, 14], [4, 7, 11], [9, 12, 16]],
      melody: [
        [21, REST, REST, 17, REST, REST, 12, REST],
        [23, REST, REST, 19, REST, REST, 14, REST],
        [19, REST, 16, REST, 23, REST, 19, REST],
        [21, REST, 24, REST, 21, 19, 16, REST],
      ],
    },
    lift: {
      chords: [[2, 5, 9], [7, 11, 14], [0, 4, 7], [0, 4, 7]],
      melody: [
        [14, 17, 21, REST, 17, 14, REST, REST],
        [14, 19, 23, REST, 19, 14, REST, REST],
        [24, REST, 19, 16, REST, 19, 24, REST],
        [REST, 12, REST, 16, 19, REST, 12, REST],
      ],
    },
  };

  /* The order the sections are played in before the tune goes round again. */
  const SONG_ORDER = ["hello", "bounce", "hello", "dream", "lift", "bounce", "dream", "lift"];

  let audioContext = null;
  let musicVolume = null;
  let hissRecording = null;
  let nextStepTime = 0;
  let stepNumber = 0;
  let mood = { semitonesUp: 0, beatsPerMinute: 116, isMech: false };

  /* Turns a note number into a pitch in hertz. */
  function pitchOf(note) {
    const middleC = 261.63;
    return middleC * Math.pow(2, (note + mood.semitonesUp) / 12);
  }

  /*
   * Plays one round, popping note. The pitch leaps up as it starts, which is
   * what makes it sound like a bubble.
   */
  function playBubble(note, startTime, seconds, volume) {
    const pitch = pitchOf(note);
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(pitch * 0.55, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(pitch, startTime + 0.035);

    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.exponentialRampToValueAtTime(volume, startTime + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + seconds);

    oscillator.connect(envelope).connect(musicVolume);
    oscillator.start(startTime);
    oscillator.stop(startTime + seconds + 0.02);
  }

  /* Plays one bouncy bass note. */
  function playBass(note, startTime, seconds) {
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();

    oscillator.type = mood.isMech ? "sawtooth" : "triangle";
    oscillator.frequency.value = pitchOf(note - 24);

    const loudness = mood.isMech ? 0.17 : 0.42;
    envelope.gain.setValueAtTime(loudness, startTime);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + seconds);

    oscillator.connect(envelope).connect(musicVolume);
    oscillator.start(startTime);
    oscillator.stop(startTime + seconds + 0.02);
  }

  /* Plays a soft thump for the beat. */
  function playKick(startTime) {
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();

    oscillator.frequency.setValueAtTime(150, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(42, startTime + 0.12);
    envelope.gain.setValueAtTime(mood.isMech ? 0.8 : 0.5, startTime);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.2);

    oscillator.connect(envelope).connect(musicVolume);
    oscillator.start(startTime);
    oscillator.stop(startTime + 0.22);
  }

  /* Plays a short tick or snap of hiss, for shakers and claps. */
  function playShaker(startTime, volume, seconds, lowestPitch) {
    const source = audioContext.createBufferSource();
    const highPass = audioContext.createBiquadFilter();
    const envelope = audioContext.createGain();

    source.buffer = hissRecording;
    highPass.type = "highpass";
    highPass.frequency.value = lowestPitch;
    envelope.gain.setValueAtTime(volume, startTime);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + seconds);

    source.connect(highPass).connect(envelope).connect(musicVolume);
    source.start(startTime, Math.random() * 0.5, seconds);
  }

  /* Plays everything that belongs to one small step of the tune. */
  function playStep(startTime) {
    const barNumber = Math.floor(stepNumber / STEPS_PER_BAR);
    const stepInBar = stepNumber % STEPS_PER_BAR;
    const sectionName = SONG_ORDER[Math.floor(barNumber / 4) % SONG_ORDER.length];
    const section = TUNE_SECTIONS[sectionName];
    const chord = section.chords[barNumber % 4];

    // The melody has a note on every second step, with a quiet echo above it.
    if (stepInBar % 2 === 0) {
      const note = section.melody[barNumber % 4][stepInBar / 2];
      if (note !== REST) {
        playBubble(note, startTime, 0.34, 0.42);
        playBubble(note + 12, startTime + 0.02, 0.16, 0.09);
      }
    }

    // Small bubbles run up and down the chord in the gaps.
    if (stepInBar % 2 === 1) {
      const chordNote = chord[Math.floor(stepInBar / 2) % 3];
      playBubble(chordNote + 12, startTime, 0.12, 0.09);
    }

    // The bass bounces between the low note and the one an octave above.
    const bassSteps = mood.isMech ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 6, 8, 14];
    if (bassSteps.includes(stepInBar)) {
      const isHighBounce = stepInBar === 6 || stepInBar === 14;
      playBass(chord[0] + (isHighBounce ? 12 : 0), startTime, 0.24);
    }

    if (stepInBar % 8 === 0 || (mood.isMech && stepInBar % 4 === 0)) playKick(startTime);
    if (stepInBar % 8 === 4) playShaker(startTime, 0.2, 0.1, 1800);
    if (stepInBar % 4 === 2) playShaker(startTime, 0.09, 0.04, 6500);
  }

  /*
   * Plans the next few steps. It runs many times a second and works slightly
   * ahead, so the beat stays steady even when the game is busy drawing.
   */
  function planAhead() {
    if (audioContext.state !== "running") return;

    // After a pause (a hidden tab, say), carry on from now, not from the past.
    if (nextStepTime < audioContext.currentTime) nextStepTime = audioContext.currentTime + 0.05;

    while (nextStepTime < audioContext.currentTime + SECONDS_TO_PLAN_AHEAD) {
      playStep(nextStepTime);
      const secondsPerStep = 60 / mood.beatsPerMinute / 4;
      nextStepTime += secondsPerStep;
      stepNumber += 1;
    }
  }

  /* Begins the music. sound.js calls this once the browser allows sound. */
  function start(sharedAudioContext, outputVolume, sharedHiss) {
    audioContext = sharedAudioContext;
    musicVolume = outputVolume;
    hissRecording = sharedHiss;
    window.setInterval(planAhead, 40);
  }

  /* Changes the feel of the music to suit a biome, and the mech suit. */
  function setMood(biomeKey, isMech) {
    const biomeMusic = config.biomes[biomeKey].music;
    mood = {
      semitonesUp: biomeMusic.semitonesUp,
      beatsPerMinute: biomeMusic.beatsPerMinute + (isMech ? 14 : 0),
      isMech,
    };
  }

  GemPlane.music = { start, setMood };
})();
