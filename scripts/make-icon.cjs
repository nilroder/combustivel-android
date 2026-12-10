// Gera os ícones do launcher Android a partir de assets/icon.svg (usa sharp).
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const SVG = fs.readFileSync(path.join(__dirname, '..', 'assets', 'icon.svg'), 'utf8');
const RES = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res');

const LEGACY = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const FOREGROUND = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };

// Primeiro plano do ícone adaptativo: o mesmo SVG sem o quadrado de fundo.
const FG_SVG = SVG.replace(/<rect id="bg"[^>]*\/>/, '');

async function main() {
  for (const [density, size] of Object.entries(LEGACY)) {
    const dir = path.join(RES, `mipmap-${density}`);
    const square = await sharp(Buffer.from(SVG), { density: 600 }).resize(size, size).png().toBuffer();
    await fs.promises.writeFile(path.join(dir, 'ic_launcher.png'), square);

    const mask = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`
    );
    const round = await sharp(square).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
    await fs.promises.writeFile(path.join(dir, 'ic_launcher_round.png'), round);
  }
  for (const [density, size] of Object.entries(FOREGROUND)) {
    const dir = path.join(RES, `mipmap-${density}`);
    const fg = await sharp(Buffer.from(FG_SVG), { density: 600 }).resize(size, size).png().toBuffer();
    await fs.promises.writeFile(path.join(dir, 'ic_launcher_foreground.png'), fg);
  }
  console.log('Ícones gerados.');
}

main().catch((err) => { console.error(err); process.exit(1); });
