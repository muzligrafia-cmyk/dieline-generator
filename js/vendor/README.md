`three.min.js` is three.js r187 (MIT licence, https://threejs.org), bundled with only the parts the
3D viewer uses (plus OrbitControls) as one classic script, so the app works offline straight from the
folder. Rebuild: `npm i three esbuild`, then bundle an entry file that assigns the used classes to
`window.THREE` with `npx esbuild entry.js --bundle --minify --format=iife --legal-comments=inline`.
