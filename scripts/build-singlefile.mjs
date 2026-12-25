import fs from 'node:fs';
import path from 'node:path';

const projectRoot = path.resolve(import.meta.dirname, '..');
const distDir = path.join(projectRoot, 'dist');
const modelsDir = path.join(projectRoot, 'public/assets/models');
const outPath =
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/631edaf4-23c5-485e-a83d-626e7203b1f8/linh-an-game.html';

const assets = fs.readdirSync(path.join(distDir, 'assets'));
const jsFile = assets.find((f) => f.endsWith('.js'));
const cssFile = assets.find((f) => f.endsWith('.css'));

if (!jsFile || !cssFile) {
  throw new Error(`Missing built JS/CSS in ${distDir}/assets`);
}

const jsCode = fs
  .readFileSync(path.join(distDir, 'assets', jsFile), 'utf8')
  .replace(/<\/script/gi, '<\\/script');
const cssCode = fs.readFileSync(path.join(distDir, 'assets', cssFile), 'utf8');

// Embed compact CC0 Quaternius GLB models directly as base64 (decoded via GLTFLoader.parse(), zero network!)
const inlineKeys = [
  'bamboo_1',
  'bamboo_2',
  'bamboo_4',
  'rice_crop',
  'knight_character',
  'sword_iron',
  'bow_golden',
  'arrow',
  'katana',
  'hammer_double',
  'shield_golden',
  'banner',
  'column',
  'torch',
  'rock_1',
  'rock_2',
  'vase',
  'crystal',
];

const modelMap = {};
for (const key of inlineKeys) {
  const filePath = path.join(modelsDir, `${key}.glb`);
  if (fs.existsSync(filePath)) {
    modelMap[key] = fs.readFileSync(filePath).toString('base64');
  }
}

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"
    />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="theme-color" content="#1e2c24" />
    <title>LINH AN: Legends of Dai Viet — Playable Build</title>
    <style>${cssCode}</style>
  </head>
  <body>
    <div id="game-root">
      <canvas id="game-canvas"></canvas>
      <div id="speed-lines" aria-hidden="true"></div>
      <div id="damage-vignette" aria-hidden="true"></div>
      <div id="hud-layer"></div>
    </div>
    <script>
      window.__LINH_AN_INLINE_ONLY__ = true;
      window.__LINH_AN_INLINE_MODELS__ = ${JSON.stringify(modelMap)};
    </script>
    <script type="module">${jsCode}</script>
  </body>
</html>
`;

fs.writeFileSync(outPath, html, 'utf8');
const mb = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);
console.log(`Built standalone artifact: ${outPath} (${mb} MB, ${Object.keys(modelMap).length} embedded CC0 GLBs)`);
