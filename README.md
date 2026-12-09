# Dieline Generator

A parametric dieline generator for packaging and paper products that runs in the browser. Type your sizes and material thickness and get a laser- or plotter-ready dieline. Export it as a PDF with exact RGB line colours, or as an SVG.

No installation, no internet connection, no server. Open `index.html` in Chrome or Edge and it works.

## What it makes

53 templates in 10 families:

- **Folding cartons:** reverse tuck, straight tuck, snap-lock and auto bottoms, dust flaps and lock slits.
- **Corrugated:** FEFCO 0201 and its variants, the 0427 mailer.
- **Boxes with lid:** tray, tube, double-wall, polygon and coffin boxes.
- **Polygonal boxes:** prism, pyramid and polygonal tray.
- **Pillow boxes:** curved, polygonal and square.
- **Trays & sleeves:** glued-corner tray, fold-back tray, nestable tray and sleeve.
- **Envelopes:** four-flap, petal, hexagonal, side-seam, flapless, trifold and pocket sleeve.
- **Paper bags:** shopping bags with every handle type, gift bag and tent bag.
- **Cards & tags:** hang tags, folded tags, bottle neck tags, door hangers, card shapes, tickets and invitations.
- **Geometric shapes:** prisms, pyramids, gems, 3D star, platonic solids, geodesic sphere, cylinder/cone and gore sphere.

The material thickness is built into the formulas (a panel between two 90° folds = inside size + thickness). Settings can be saved as **template bases**, and every box carries a short code. The code key is in Settings.

## Using it

1. Download or clone this folder and keep the files together.
2. Open `index.html` in Chrome or Edge. Firefox and Safari work too, but they can't link a templates folder.
3. Pick a template on the left. Change values on the right, or click a measurement on the dieline itself.
4. Click **Export PDF** or **Export SVG**.

### 3D view and assembly

Click **3D** at the bottom right of the preview. It's available for the folding cartons, corrugated boxes, boxes with lid, the sleeve, the trays, all envelopes and all cards & tags so far. Boxes with a separate lid fold both pieces, then lift the lid over and close it.

- **Fold:** plays the assembly (it opens on the folded box; tick **Settings → 3D view → Play the fold-up when opening 3D** to start the animation automatically) from the flat sheet to the finished box. The slider lets you scrub to any point, and **Flat** / **Folded** jump to either end.
- **Camera:** drag to rotate, scroll to zoom, right-drag to pan. **Reset view** reframes it.
- **Board colour:** white, kraft, grey or black.
- **Live updates:** change any value on the right and the 3D model updates immediately.
- **How it works:** the app splits the dieline into panels along its crease lines and folds each crease. Most folds are 90°. The auto bottom's glued diagonals stay flat, and the nestable tray's walls lean out by the flare angle.
- **Assembly order:**
  - **Cartons and sleeve:** the glue flap goes in first, then the body forms the tube, then each end closes, bottom first. At each end the smallest flaps go first (dust flaps, then the snap-lock flaps); the tuck flap bends in, then the lid closes.
  - **Trays:** corner flaps and ears go in first, then the walls carrying them, then the other walls, then any fold-over walls.
- **Envelopes and cards:** flaps close flat (180°), and each later flap lies on top of the earlier ones. Four-flap and petal envelopes go sides, bottom, then top. Side-seam envelopes and pocket sleeves go glue flap, bottom flap, back panel, then the closing flap. Envelopes with a box depth raise their walls first, then close the flaps over the top. Cards without creases are just shown as the flat piece.
- **Mailer:** ears in, front and back walls, side walls, fold-overs, then the lid (side flaps and tuck bend in, then it closes).
- **Inside flaps:** glue flaps, dust flaps, tuck flaps and corner flaps end up on the inside. Flaps folded earlier sit under the ones folded after them.
- **Orientation:** cartons and the sleeve stand upright; trays sit flat.

### Saving template bases to a folder

Settings → **Template bases** → **Choose templates folder…**

From then on, every base you save is also written as a `.json` file into that folder. Bases already in the folder are loaded into the app.

- **Survives clearing the browser:** the files stay in the folder.
- **Shareable:** if colleagues choose the same shared or network folder, everyone sees the same bases.
- **One-click reconnect:** after a browser restart, Chrome asks for permission again. Click the **Reconnect templates folder** button at the top of the list.

In any browser you can also use **Export all bases** and **Import bases from files…** to move them around by hand.

If the app ever refuses to start, open `index.html?reset`. That clears its settings but keeps your saved bases.

## Folder structure

| Path | What's in it |
|---|---|
| `index.html` | The page: layout and the list of files it loads |
| `css/fonts.css` | DM Sans, embedded so it works offline |
| `css/style.css` | Look and feel (light and dark mode) |
| `js/geometry.js` | Drawing engine: lines, arcs, rounded corners, curves |
| `js/boxes.js` | Folding cartons, FEFCO boxes, mailer, trays, sleeve |
| `js/lids-pillows-trays.js` | Boxes with lid, polygonal boxes, pillow boxes, nestable tray |
| `js/envelopes.js` | All envelopes |
| `js/paper-bags.js` | All paper bags |
| `js/cards-tags.js` | Tags, cards, tickets, invitations |
| `js/geometric-shapes.js` | 3D solids: a general polyhedron unfolder plus curved shapes |
| `js/templates.js` | Every template's settings list, the box codes and the code key |
| `js/export.js` | Line colours, SVG and PDF export |
| `js/fold3d.js` | Splits a dieline into panels at the creases and folds them (no 3D library needed, testable in Node) |
| `js/viewer3d.js` | The 3D view and assembly controls |
| `js/vendor/three.min.js` | three.js, bundled so 3D works offline (see `js/vendor/README.md`) |
| `js/template-folder.js` | Saving template bases to a folder, export and import |
| `js/app.js` | The interface |
| `tests/run-tests.js` | Generates every template and checks for broken geometry |
| `tools/build-single-file.py` | Combines everything into one HTML file in `dist/` (optional) |

## Checking changes

```
node tests/run-tests.js          # 223 cases + 10 3D models, should end with "0 problems"
node tests/run-tests.js --pdf    # also writes every case as a PDF into tests/out/
```
