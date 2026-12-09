// ============================================================
//  COLOURS & EXPORT
// ============================================================
const HOUSE = {
  outer:      { label: 'Outer cut', sub: 'part without holes', hex: '#003087', exp: true },
  outerHoles: { label: 'Outer cut', sub: 'part with holes inside', hex: '#ff00ff', exp: true },
  inner:      { label: 'Inner cuts / holes', hex: '#003087', exp: true },
  score:      { label: 'Score (fold)', hex: '#ff0000', exp: true },
  perf:       { label: 'Perforation / reverse fold', hex: '#0000ff', exp: true },
  glue:       { label: 'Glue areas', sub: 'filled shape', hex: '#ffcc00', exp: false },
};
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

function exportItems(res, col) {
  // ordered: glue, inner cuts, perforations, scores, outer cut
  const out = [];
  res.parts.forEach(P => {
    const oc = (col.pinkRule && P.inner.length) ? 'outerHoles' : 'outer';
    const add = (type, paths, fill) => { if (col.c[type].exp) paths.forEach(p => out.push({ type, p, fill, hex: col.c[type].hex, part: P.name })); };
    add('glue', P.glue, true); add('inner', P.inner); add('perf', P.perf); add('score', P.score); add(oc, [P.outline, ...P.cut]);
  });
  return out;
}
function makeSVG(res, col) {
  const b = res.bounds, m = col.margin, x = b.x - m, y = b.y - m, w = b.w + 2 * m, h = b.h + 2 * m;
  let s = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w.toFixed(3)}mm" height="${h.toFixed(3)}mm" viewBox="${x.toFixed(3)} ${y.toFixed(3)} ${w.toFixed(3)} ${h.toFixed(3)}">\n`;
  const items = exportItems(res, col);
  const parts = [...new Set(items.map(i => i.part))];
  for (const pn of parts) {
    s += `<g id="${pn.replace(/\W+/g, '_')}">\n`;
    for (const it of items.filter(i => i.part === pn)) {
      const [r, g, bb] = hexRGB(it.hex);
      s += it.fill ? `<path d="${it.p.svg()}" fill="rgb(${r},${g},${bb})" stroke="none"/>\n`
                   : `<path d="${it.p.svg()}" fill="none" stroke="rgb(${r},${g},${bb})" stroke-width="${col.lw}" stroke-linejoin="round" stroke-linecap="round"/>\n`;
    }
    s += `</g>\n`;
  }
  return s + '</svg>\n';
}
function makePDF(res, col, title) {
  const k = 72 / 25.4, b = res.bounds, m = col.margin;
  const W = (b.w + 2 * m) * k, H = (b.h + 2 * m) * k;
  const X = x => ((x - b.x + m) * k).toFixed(3), Y = y => (H - (y - b.y + m) * k).toFixed(3);
  let c = `${(col.lw * k).toFixed(3)} w 1 J 1 j\n`;
  for (const it of exportItems(res, col)) {
    const rgb = hexRGB(it.hex).map(v => (v / 255).toFixed(4)).join(' ');
    c += rgb + (it.fill ? ' rg\n' : ' RG\n');
    for (const o of it.p.ops) {
      if (o[0] === 'M') c += `${X(o[1])} ${Y(o[2])} m\n`;
      else if (o[0] === 'L') c += `${X(o[1])} ${Y(o[2])} l\n`;
      else if (o[0] === 'C') c += `${X(o[1])} ${Y(o[2])} ${X(o[3])} ${Y(o[4])} ${X(o[5])} ${Y(o[6])} c\n`;
      else c += 'h\n';
    }
    c += it.fill ? 'f\n' : 'S\n';
  }
  const safe = title.replace(/[^\x20-\x7e]/g, '').replace(/[()\\]/g, '');
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W.toFixed(3)} ${H.toFixed(3)}] /Contents 4 0 R /Resources << >> >>`,
    `<< /Length ${c.length} >>\nstream\n${c}\nendstream`, `<< /Title (${safe}) /Creator (Dieline Generator) >>`];
  let out = '%PDF-1.4\n%DLG1\n'; const off = [];
  objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xo = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xo}\n%%EOF\n`;
  return out;
}
