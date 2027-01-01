// Fabrique desktop/www : copie du jeu où chaque ressource internet est remplacée par un fichier local.
// index.html (à la racine du dépôt) reste la seule source : ne jamais modifier www/ à la main.
const fs = require('fs'), path = require('path');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..', '..'), DESK = path.join(__dirname, '..');
const WWW = path.join(DESK, 'www'), VENDOR = path.join(WWW, 'vendor'), MOD = path.join(DESK, 'node_modules');
const SITE = 'https://w2001-rf.github.io/skyway-3D-simulator/';

fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(VENDOR, { recursive: true });
const vendor = (from, name) => fs.copyFileSync(path.join(MOD, from), path.join(VENDOR, name));

// Remplacement obligatoire : si le texte n'est pas trouvé exactement une fois, la fabrication s'arrête
function swap(html, from, to, file) {
  const n = html.split(from).length - 1;
  if (n !== 1) throw new Error(`${file} : « ${from} » trouvé ${n} fois (1 attendue). Mettre à jour scripts/prepare.js.`);
  return html.replace(from, () => to);
}

// ── Bibliothèques ──
vendor('three/build/three.min.js', 'three.min.js');
vendor('three/examples/js/utils/BufferGeometryUtils.js', 'BufferGeometryUtils.js');
vendor('three/examples/js/geometries/RoundedBoxGeometry.js', 'RoundedBoxGeometry.js');
vendor('three/LICENSE', 'LICENSE-three.txt');
esbuild.buildSync({
  stdin: { contents: "export * from '@trystero-p2p/torrent'", resolveDir: DESK }, bundle: true, minify: true,
  format: 'esm', platform: 'browser', legalComments: 'inline', outfile: path.join(VENDOR, 'trystero.js')
});

// ── Polices ──
const FONTS = [['jetbrains-mono', 'JetBrains Mono', [400, 600, 700]], ['rajdhani', 'Rajdhani', [500, 600, 700]]];
const RANGE = {
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'
};
let css = '';
for (const [id, family, weights] of FONTS) {
  vendor(`@fontsource/${id}/LICENSE`, `LICENSE-${id}.txt`);
  for (const w of weights) for (const set of Object.keys(RANGE)) {
    const f = `${id}-${set}-${w}-normal.woff2`;
    vendor(`@fontsource/${id}/files/${f}`, f);
    css += `@font-face{font-family:'${family}';font-weight:${w};font-display:block;src:url(${f}) format('woff2');unicode-range:${RANGE[set]}}\n`;
  }
}
fs.writeFileSync(path.join(VENDOR, 'fonts.css'), css);

// ── Pages ──
const PAGES = {
  'index.html': [
    ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'vendor/three.min.js'],
    ['https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/utils/BufferGeometryUtils.js', 'vendor/BufferGeometryUtils.js'],
    ['https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/geometries/RoundedBoxGeometry.js', 'vendor/RoundedBoxGeometry.js'],
    ['https://cdn.jsdelivr.net/npm/@trystero-p2p/torrent@0.25.4/+esm', './vendor/trystero.js'],
    ['https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700&family=Rajdhani:wght@500;600;700&display=swap', 'vendor/fonts.css'],
    // « Copier le lien » d'une session : un lien app:// serait inutilisable, on donne celui du site
    ['url = location.origin + location.pathname +', `url = '${SITE}' +`]
  ],
  'guide.html': [['https://fonts.googleapis.com/css2?family=Rajdhani:wght@600;700&display=swap', 'vendor/fonts.css']],
  'privacy.html': []
};
for (const [file, swaps] of Object.entries(PAGES)) {
  let html = fs.readFileSync(path.join(ROOT, file), 'utf8');
  for (const [from, to] of swaps) html = swap(html, from, to, file);
  html = html.replace(/[ \t]*<link rel="preconnect"[^>]*>\r?\n/g, '');
  // Plus aucune ressource chargée depuis internet (la publicité ne démarre qu'en https:, jamais en app:)
  const left = html.match(/<(?:script|img|iframe|audio|video|source)\b[^>]*\bsrc="https?:[^"]*"|<link\b(?![^>]*rel="canonical")[^>]*href="https?:[^"]*"|https:\/\/(?:cdnjs\.|cdn\.|fonts\.)[^"'\s]*/g);
  if (left) throw new Error(`${file} charge encore depuis internet :\n${left.join('\n')}`);
  fs.writeFileSync(path.join(WWW, file), html);
}
for (const f of ['favicon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'manifest.webmanifest', 'hero.png'])
  fs.copyFileSync(path.join(ROOT, f), path.join(WWW, f));

console.log('desktop/www prêt (hors ligne).');
