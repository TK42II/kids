# The Gem Plane: game design

"Plane" means an environment (a world you explore), as well as the aircraft.
Played in a web browser. Third person: the camera sits behind the player, who is
always visible. Everything is blocky, in the style of Minecraft, but with our own
characters, art, sounds and music.

## Story

1. Your boss tells you to find a very rare diamond. There is only one in the
   starting level, and it is worth $100,000.
2. You throw bombs at the environment. Where they explode they turn things up.
3. Take the rare diamond back to your boss. They thank you and give you a jet.
4. Fly to the other biomes and find the one rare gem in each.
5. When you have every rare gem, you are told to fly back to the diamond plane.
6. Build a factory there and craft a mech suit that uses all the rare gems.
   The suit has blasters like miniguns, and a big rocket on its shoulder.
7. Explore the same biomes in the mech suit and obliterate them. The goal is
   utter destruction.
8. When everything is flat there is confetti, your time, and your place on the
   leaderboard. Then the boss says "I can FINALLY rebuild everything!" and, boom,
   a new and slightly different map is built while you watch.
9. Play again with the same character on that new map, or go to the menu to pick
   another player.

## What bombs turn up

| Find | How often | Value |
| --- | --- | --- |
| Rock | Most of the time | nothing |
| Small gem | Next most often | $100 |
| Medium gem | Rarer | $1,000 |
| Rare gem | Exactly one per biome | $100,000 |

Each of these looks clearly different from the others.

## Biomes

The map is seen from the top down. You fly from one biome to another, in the jet
or in the mech suit.
The diamond biome is in the centre, with the boss. The other four sit around it,
one towards each corner, in a random arrangement.

| Biome | Gem | Look | Size, compared with the first version |
| --- | --- | --- | --- |
| Diamond (start) | Diamonds | Home base and boss | 2 times |
| Snow | Sapphires | Snow and ice | 1.8 times |
| Lava | Rubies | Lava and dark rock | 1.7 times |
| Grass | Emeralds | Greenery and trees | 2.4 times |
| Desert | Yellow gems | Sand | 2.2 times |

### Island shapes and the map (changed 1 January 2027)

The islands used to be squares of the same size, in a neat pattern. Now:

- Each island is about twice as big. Size means the amount of ground to walk on.
  The five together have twice the ground they had before.
- Each island has an uneven outline with bulges and bays. Every new map has new
  outlines, but a biome always keeps its size.
- Bigger islands have more trees, buildings and ponds, so they are just as full.
- On the map the islands are farther apart and unevenly spread. The map is now
  bigger than the screen, so the view follows the jet or the mech suit. The name
  tag of an island that is out of view waits at the edge of the screen, with an
  arrow pointing to it.
- There is still exactly one rare gem in each biome, and every value is the same.
  The warm-o-meter reaches a little further, to suit the bigger islands.
- Flying the mech suit at a narrow bay does not leave for the map. Flying out over
  open sea still does.

## Character creator

- Blocky character, boy or girl.
- Pick skin colour.
- Hair: with or without, several styles, pick the colour.
- 10 clothing types for the top, plus trousers. (See "Choices made" below.)
- A colour picker for every clothing item, with a range of shades for each colour.
- Patterns on clothing (plain, plaid, stripes and others), each with its own
  colour picker.

### The magic shirt (one of the 10)

- Long sleeves.
- Glowing particles circle the body and rise from the waist, up the shirt, through
  the collar.
- Past the collar they drift into the air a little, wandering at random like
  floating magic lights.
- They never go higher than the player's head.

The other shirts are normal shirts.

## Saved characters

- After making a character, the player can save them with three arcade-style
  initials. The letters work with the keyboard or the mouse.
- Several characters can be saved. Each keeps their own progress and time.
- A player who chooses not to save can still save later, from the menu.

## Timer and leaderboard

- Only the total time counts. It runs from the start of a quest until everything
  is 100% destroyed.
- Time does not count while the game is paused, closed or in a hidden tab, or while
  changing clothes. It carries on after a reload.
- The leaderboard shows initials and times, fastest first. It is shown at the end
  and can be opened from the title. The player's own row is yellow, even when it is
  far down the list.
- Each quest can be recorded once. Starting over does not clear the leaderboard.
- Playing again is a fresh quest: gems, vehicles, money and timer go back to the
  start. The character, initials and earlier times stay.
- Quests started with the testing shortcut are never recorded.

## The jet and the mech suit

- The jet looks like a passenger jet: white and blue, swept wings, an engine under
  each wing and a tall tail. It has our own gem badge and only one seat.
- The mech suit flies from island to island on its own boosters.
- E gets in and out of either one on an island. Nobody can get out in the air.
- The empty vehicle stays where it was left. Bombs cannot hurt it and it does not
  count towards the destruction.
- On foot the player can always walk and throw bombs, even in the finale.

| Weapon | How it works |
| --- | --- |
| Miniguns | Hold to fire, for as long as you like |
| Shoulder rocket | One enormous explosion, then 8 seconds to load the next. The miniguns keep firing |

## Sound

- A bubbly, fun music soundtrack.
- Sounds for: throwing a bomb, the bomb landing, the explosion, collecting a gem.
- The player can mute the sound.

## Choices made while writing this down

Change any of these.

- "10 clothing types" is read as 10 tops, one being the magic shirt, plus a few
  choices of trousers.
- Each corner biome has the same small, medium and rare values as the diamond biome.
- Progress is saved in the browser. "Start over" begins that character's quest again.
- "The guy" who rebuilds everything is the boss.
- A game saved before the timer existed is kept, but that quest cannot go on the
  leaderboard, because nobody knows how long it took.
- A game saved before the islands grew moves to the new islands. The character,
  gems, money, time and the percent destroyed stay. The shape of the islands
  changes, and a parked mech suit is back on the landing pad.
- Both vehicles can be used in the finale. The jet waits where it was last parked.
