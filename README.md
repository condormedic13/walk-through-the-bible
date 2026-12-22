# Walk through the Bible

A first-person 3D game. You are an ordinary person who travels through 238 Bible events in order, from the first light to the New Jerusalem, on the real shape of the land.

Open `index.html` through any web host. There is nothing to build or install. (Opening the file directly from your computer won't work, because browsers block the map files; use a web host or a local server.)

## Controls

| Key | Does |
| --- | --- |
| W A S D, mouse | Walk and look |
| R (or Shift) | Sprint |
| C | Crouch while you hold it |
| Space | Jump, or next line when someone is talking |
| E | Talk, pick up, act |
| M | Maps |
| T | Travel to any event |

On a phone, use the on-screen stick and buttons.

## Files

- `events.json`, `places.json`: the events and the places
- `acts.js`: what each person is doing in each event
- `anim.js`: the animation system
- `levels.js`, `visits.js`: the full scenes and the shorter visits
- `land0.json` to `land7.json`: terrain heights

## Sources

Scripture is the King James Version. Terrain comes from the public Terrain Tiles dataset on AWS (Mapzen/Tilezen and its data providers); coastlines and rivers on the world map are from Natural Earth. 3D drawing uses three.js (MIT licence). Buildings, clothing and most dialogue are imagined, and some sites are traditional or debated.
