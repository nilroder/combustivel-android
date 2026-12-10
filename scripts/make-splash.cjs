// Gera as telas de abertura (splash) neutras: fundo #f4f6f4 com o ícone da bomba ao centro.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const SVG = fs.readFileSync(path.join(__dirname, '..', 'assets', 'icon.svg'), 'utf8');
const RES = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res');
const BG = '#f4f6f4';

async function main() {
  const dirs = fs.readdirSync(RES).filter((d) => /^drawable/.test(d) && fs.existsSync(path.join(RES, d, 'splash.png')));
  for (const d of dirs) {
    const file = path.join(RES, d, 'splash.png');
    const { width, height } = await sharp(file).metadata();
    const icon = Math.round(Math.min(width, height) * 0.4);
    const png = await sharp(Buffer.from(SVG), { density: 600 }).resize(icon, icon).png().toBuffer();
    const out = await sharp({ create: { width, height, channels: 3, background: BG } })
      .composite([{ input: png, gravity: 'center' }]).png().toBuffer();
    await fs.promises.writeFile(file, out);
    console.log(d, width + 'x' + height);
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
