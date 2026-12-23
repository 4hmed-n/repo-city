# repo-city

See a public GitHub repository as a walkable 3D city, and compare two side by side.

Live demo: https://4hmed-n.github.io/repo-city/

Choose **Browse files** in the city information panel to filter mapped files by district or path. Press Enter to open the first match. In Orbit, the camera also focuses on its building.

## Setup

```
git clone https://github.com/4hmed-n/repo-city.git
cd repo-city
npm ci
npm run dev
```

## How to use

Enter `owner/repo` (or a GitHub URL). Optionally enter a second one to compare.
Choose a view mode in the bar at the top:

| Mode | What you see | Controls |
|---|---|---|
| Orbit | The whole city from above | Drag to orbit, right-drag to pan, scroll to zoom, hover a building for its path and size, click to focus it and read its source |
| Street view | First person, at eye level on the road | `W` `A` `S` `D` or the arrow keys to walk, `Shift` to run, drag, `Ctrl` or `Q` `E` to look around, scroll to look up and down, `F` to read the nearest building |
| Character | Third person, walking the streets | `W` `A` `S` `D` or the arrow keys to move, `Shift` to sprint, `Space` to jump, `C` to crouch, drag, `Ctrl` or `Q` `E` to turn the camera, scroll to look up and down, `F` to read the nearest building |

- **Reading a file** opens its source in a side panel. Each file is fetched once and kept, so hovering a building you have already read previews its first lines without another request. Files over 1 MB and binary files are not shown.
- **Night** switches between day and night. At night the street lamps and a share of the windows light up.
- **Reset view** frames every city in Orbit, and puts the walker back on the road nearest the centre in the other two modes.
- **Type / Difference** (two repositories) colours files as identical, changed or unique by Git blob SHA.
- `Ctrl` captures the mouse for full look control. Press it again or `Esc` to release it.

## How it works

Two GitHub API calls per repository, a pure layout step, then a few instanced meshes per city.

- A directory is a district: a raised block with a sidewalk.
- A file is a building. Height is the logarithm of its size, colour is its extension.
- The gaps between districts become roads with lane markings and crosswalks; unused space becomes parks with trees.
- Each city is an island on a lake. With two repositories, one road bridge joins them and you can walk across.

## Deploy

Pushing to `main` builds the site and publishes it to GitHub Pages.

## Limitations

- Public repositories only; 60 API requests per hour per IP.
- The largest 5000 files are drawn. GitHub may truncate very large trees.
- Renamed files show as unique in comparisons.
- The walking modes are driven by keyboard and mouse. There are no touch controls for them.

## Privacy

No accounts or analytics. File lists are cached in your browser for one hour.

## Credits

- Character model and animations: [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) by Quaternius, CC0 1.0, bundled as `public/models/character.glb`.
- three.js and the other dependencies in `package.json` (MIT or Apache-2.0).

## License

MIT
