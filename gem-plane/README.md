# The Gem Plane

A blocky 3D game about throwing bombs, finding gems and building a mech suit.

## How to play

Double-click `index.html`. It opens in your web browser. Nothing needs to be
installed, and it works without the internet.

1. Make your character, save them with three initials, then talk to your boss.
2. Throw bombs. Most things you turn up are rocks, some are gems.
3. After each bang, look at the warm-o-meter. Hotter means the rare gem is closer.
4. Take the rare diamond to your boss to get a jet.
5. Fly to the other four islands and find each rare gem. Arrows show the way.
6. Fly home, build the factory, and craft the mech suit.
7. Flatten everything! Then see your time on the leaderboard.
8. The boss builds a new map. Play again on it, or go to the menu.

The game saves by itself, in the browser. Each saved character has their own
progress. "Start over" in the menu begins that character's quest again, and never
clears the leaderboard.

The clock stops while the game is paused, closed or in a hidden tab.

## Controls

| Key | On foot | In the mech suit |
| --- | --- | --- |
| Mouse | Look and aim | Look and aim |
| Click | Throw a bomb | Hold to fire |
| Right click or R | | Fire the big rocket |
| W A S D or arrows | Walk | Stomp |
| Shift | Run | Charge |
| Space | Jump | Hold to fly |
| E | Talk, use, and get in | Get out |
| F | | Fly to another island |
| M | Sound on or off | Sound on or off |
| Esc or P | Menu | Menu |

In the jet, E gets out and F takes off. The mech can also leave by flying high and
out over the sea. On the map, W A S D or the arrows fly, and E lands. On a trackpad,
a two-finger click is a right click.

## Changing things

Nearly every number is in `scripts/config.js`. Change it, save, and reload the page.

| To change | Look for |
| --- | --- |
| What gems are worth, and how often they turn up | `finds` |
| How far away the rare gem hides | `rareGem` |
| Bomb size and speed | `bomb` |
| Walking and jumping | `player` |
| Blasters, boosters and the big rocket | `mech` |
| When a biome counts as 100% destroyed | `destruction` |
| Biome colours, trees, buildings and music | `biomes` |
| How big a biome is | `landArea`, inside `biomes` |
| Keys | `controls` |

Other places to look:

| To change | File |
| --- | --- |
| What the boss says | `scripts/story.js` |
| How uneven the islands are | `scripts/island-shape.js` |
| How far apart the islands are on the map | `scripts/map-layout.js` |
| How much of the map you can see at once | `VIEW` in `scripts/map-screen.js` |
| The jet, the mech suit and the rocket models | `scripts/vehicle-models.js` |
| The boss rebuilding the map at the end | `scripts/ending-screen.js` |
| The leaderboard | `scripts/leaderboard.js` |
| Clothes and hair choices | `scripts/character-options.js` |
| Clothing patterns | `scripts/clothing-patterns.js` |
| The magic shirt's lights | `scripts/magic-shirt.js` |
| Trees and buildings | `scripts/structures.js` |
| The tune | `scripts/music.js` |
| Sound effects | `scripts/sound.js` |

Each file starts with a note saying what it does. `index.html` lists them in order.
In the code, `x` is left and right, `y` is up and down, and `z` is front and back.

## Testing shortcut

Add one of these to the end of the address to skip ahead. Shortcuts use their own
save, so they never touch a real game, and their times never go on the leaderboard.

| Address ending | Starts at |
| --- | --- |
| `index.html?stage=new` | The title screen, with a separate save |
| `index.html?stage=dig` | Looking for the rare diamond |
| `index.html?stage=return` | Taking the rare diamond to the boss |
| `index.html?stage=plane` | The jet is ready |
| `index.html?stage=all-gems` | All five rare gems found |
| `index.html?stage=factory` | The factory is built |
| `index.html?stage=mech` | In the mech suit |
| `index.html?stage=finale` | Only the Diamond Plane is left to flatten |

## Credits

The 3D drawing uses [three.js](https://threejs.org) version 0.149.0 (MIT licence, in
`libraries/three-LICENSE.txt`). Everything else, including the art, music and
sounds, is made by the game's own code.
