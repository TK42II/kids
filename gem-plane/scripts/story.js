/*
 * story.js: the story: what the boss says, and what the player has to do next.
 *
 * The story moves through these stages, in this order:
 *   meet-boss       talk to the boss for the first time
 *   find-gem        bomb the diamond plane to find the rare diamond
 *   return-diamond  take it back to the boss
 *   collect-gems    fly to the other four islands and find the other rare gems
 *   return-home     fly back to the diamond plane with all five
 *   build-factory   build the factory on the marked site
 *   craft-mech      go inside and make the mech suit
 *   destroy         flatten every biome
 *   finished        everything is flat. Hooray!
 */
(function () {
  "use strict";

  const { config } = GemPlane;

  /* Which stages have the airplane, the finished factory and the mech suit. */
  const STAGE_ORDER = [
    "meet-boss", "find-gem", "return-diamond", "collect-gems", "return-home",
    "build-factory", "craft-mech", "destroy", "finished",
  ];

  /* Says whether the story has got as far as a stage. */
  function hasReached(progress, stageName) {
    return STAGE_ORDER.indexOf(progress.stage) >= STAGE_ORDER.indexOf(stageName);
  }

  /* Lists the biomes whose rare gem has not been found yet. */
  function biomesLeftToSearch(progress) {
    return Object.keys(config.biomes).filter((biomeKey) => !progress.raresFound[biomeKey]);
  }

  /* Lists the biomes that are not completely flat yet. */
  function biomesLeftToDestroy(progress) {
    return Object.keys(config.biomes).filter((biomeKey) => {
      const damage = progress.destruction[biomeKey];
      return !damage || damage.percent < 100;
    });
  }

  /* What the boss says at each stage when you walk up and talk. "nextStage"
     moves the story on when the talking is over. */
  const BOSS_TALKS = {
    "meet-boss": {
      nextStage: "find-gem",
      lines: [
        "There you are, rookie! I have a BIG job for you.",
        "Somewhere under this plane is a super rare diamond. There is only ONE, and it is worth $100,000!",
        "Throw bombs at the ground and see what turns up. Mostly rocks. Sometimes gems.",
        "Watch the warm-o-meter after each bang. The hotter it gets, the closer you are!",
        "Bring that rare diamond back to me. Off you go!",
      ],
    },
    "find-gem": {
      lines: ["No rare diamond yet? Keep throwing bombs. When the meter says HOT, you are close!"],
    },
    "return-diamond": {
      nextStage: "collect-gems",
      lines: [
        "Is that... it is! The rare diamond! Look at it SPARKLE!",
        "Thank you, rookie! You are the best digger I have ever had.",
        "You have earned this: your very own JET! It only has one seat, and it is all yours.",
        "There are four more planes in the corners of the map: snow, lava, grass and desert. Each one hides one rare gem.",
        "Fly out and find all of them. I have an idea for something AMAZING...",
      ],
    },
    "collect-gems": {
      lines: ["Hop in your jet and find the other rare gems. Each corner of the map hides one!"],
    },
    "return-home": {
      nextStage: "build-factory",
      lines: [
        "All five rare gems! Rookie, do you know what this means?",
        "We have enough power to build... a MECH SUIT!",
        "First we need a factory. See the yellow and black building site? Go and build it there!",
      ],
    },
    "build-factory": { lines: ["The building site is the one with yellow and black stripes. Let's build that factory!"] },
    "craft-mech": { lines: ["The factory is ready! Go inside and put those gems to work."] },
    destroy: {
      lines: [
        "WOW. Look at that suit! Two blasters, a giant rocket and boosters!",
        "I don't need these planes any more. Go and flatten ALL of them. Yes, even my office!",
      ],
    },
    finished: { lines: ["There is nothing left! It is so... flat. I love it!"] },
  };

  /* Said over the radio when the rare gem of a biome is picked up. */
  function linesForRareGem(progress, biomeKey) {
    if (biomeKey === "diamond") {
      return ["YES! That's the one, rookie! Bring it back to me at my office!"];
    }

    const { gemName, name } = config.biomes[biomeKey];
    const biomesLeft = biomesLeftToSearch(progress);
    if (biomesLeft.length === 0) {
      return [
        `The rare ${gemName}! That is all FIVE rare gems!`,
        "Fly back to the Diamond Plane right away. I have a surprise for you!",
      ];
    }
    const planeWord = biomesLeft.length === 1 ? "plane" : "planes";
    return [`You found the rare ${gemName} of the ${name}! Only ${biomesLeft.length} more ${planeWord} to search.`];
  }

  const FACTORY_BUILT_LINES = ["What a beauty! Now go inside and craft that mech suit!"];

  const MECH_READY_LINES = [
    "It WORKS! Hold the mouse button to fire. Hold SPACE to fly.",
    "Right click, or press R, for the BIG shoulder rocket. It takes " +
      `${config.mech.rocket.rechargeSeconds} seconds to load the next one.`,
    "You won't need the jet any more. Press F and your boosters will carry you to another plane!",
    "Want to stretch your legs? Land, then press E to get out. Press E next to the suit to get back in.",
    "Now flatten everything on every plane. Trees, houses, volcanoes... the LOT!",
  ];

  const FINALE_LINES = [
    "Rookie... you flattened ALL FIVE planes!",
    "Every tree. Every tower. Even my office. That was the best thing I have ever seen!",
    "You are not a rookie any more. You are the CHAMPION of the Gem Plane!",
  ];

  /* Said just before the boss makes a whole new map. */
  const REBUILD_LINES = [
    "Everything is flat. That means... I can FINALLY rebuild everything!",
    "And this time it will be a little bit different. Stand back... BOOM!",
  ];

  /* Said when one biome is completely flat but others are still standing. */
  function linesForFlatBiome(progress, biomeKey) {
    const planesLeft = biomesLeftToDestroy(progress).length;
    const planeWord = planesLeft === 1 ? "plane" : "planes";
    return [
      `The ${config.biomes[biomeKey].name} is FLAT! ${planesLeft} more ${planeWord} to go.`,
      "Press F to blast off on your boosters and fly to the next one!",
    ];
  }

  /* The short text at the top of the screen that says what to do next. */
  function describeObjective(progress, biomeKey) {
    const biome = config.biomes[biomeKey];
    const isHome = biomeKey === "diamond";
    const goHome = "Get in your jet and fly back to the Diamond Plane";

    if (progress.stage === "meet-boss") return "Go and talk to your boss";
    if (progress.stage === "find-gem") return "Throw bombs to find the rare diamond";
    if (progress.stage === "return-diamond") return "Take the rare diamond to your boss";
    if (progress.stage === "collect-gems") {
      if (!progress.raresFound[biomeKey]) return `Throw bombs to find the rare ${biome.gemName}`;
      return "Get in your jet and fly to another plane";
    }
    if (progress.stage === "return-home") return isHome ? "Show your boss all five rare gems" : goHome;
    if (progress.stage === "build-factory") return isHome ? "Build the factory on the striped site" : goHome;
    if (progress.stage === "craft-mech") return isHome ? "Go into the factory and craft the mech suit" : goHome;
    if (progress.stage === "finished") return "Everything is flat. You did it!";

    const isFlat = progress.destruction[biomeKey] && progress.destruction[biomeKey].percent >= 100;
    return isFlat ? "This plane is flat! Fly to another one" : `Destroy EVERYTHING on the ${biome.name}!`;
  }

  /* A few words about how far a saved character has got, for their card. */
  function describeProgress(progress) {
    const biomeCount = Object.keys(config.biomes).length;
    const gemsFound = biomeCount - biomesLeftToSearch(progress).length;
    const planesFlat = biomeCount - biomesLeftToDestroy(progress).length;

    if (progress.stage === "finished") return "Champion!";
    if (progress.stage === "destroy") return `${planesFlat} of ${biomeCount} planes flat`;
    if (hasReached(progress, "build-factory")) return "Building the mech suit";
    if (hasReached(progress, "find-gem")) return `${gemsFound} of ${biomeCount} rare gems`;
    return "Just starting";
  }

  GemPlane.story = {
    describeProgress,
    hasReached,
    biomesLeftToDestroy,
    describeObjective,
    linesForRareGem,
    linesForFlatBiome,
    BOSS_TALKS,
    FACTORY_BUILT_LINES,
    MECH_READY_LINES,
    FINALE_LINES,
    REBUILD_LINES,
  };
})();
