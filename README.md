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
| `js/template-folder.js` | Saving template bases to a folder, export and import |
| `js/app.js` | The interface |
| `tests/run-tests.js` | Generates every template and checks for broken geometry |
| `tools/build-single-file.py` | Combines everything into one HTML file in `dist/` (optional) |

## Checking changes

```
node tests/run-tests.js          # 223 cases, should end with "0 problems"
node tests/run-tests.js --pdf    # also writes every case as a PDF into tests/out/
```
