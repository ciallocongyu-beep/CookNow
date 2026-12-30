// Optional graphics build. The runtime textures are checked into source control,
// so the normal website and APK builds do not require a native image library.
// npm install --no-save --package-lock=false sharp, then node tools/pack-sprites.cjs
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const sharp = require('sharp');
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

// A single UI mask per atlas. Only white paper connected to the edges is
// transparent. White highlights and the centres of the plates stay visible.
function paperMask(rgb, width, height, sheet) {
  // The nearly white food cells have a warm, faint contour. Use the tighter
  // neutral-paper threshold there so that e.g. tofu or flour is not a cutout.
  const paleCells = {
    food: [4, 19, 21],
    'food-a': [7],
    'food-b': [27],
    'food-c': [3, 25],
    'food-d': [1, 2, 5],
    'food-e': [4, 10, 11, 12, 15, 16],
    'food-f': [1, 10, 13, 16, 20, 21],
    kitchen: [5],
  };
  const grid =
    sheet === 'kitchen' ? 4 : sheet === 'food-d' ? 3 : ['food-e', 'food-f'].includes(sheet) ? 5 : 6;
  const pale = new Set(paleCells[sheet] || []);
  function onPaleCell(i) {
    return (
      pale.size &&
      pale.has(
        Math.floor(((i % width) * grid) / width) +
          grid * Math.floor((Math.floor(i / width) * grid) / height),
      )
    );
  }
  const size = width * height,
    visited = new Uint8Array(size);
  const queue = new Uint32Array(size);
  let head = 0,
    tail = 0;
  function mark(i) {
    if (visited[i]) return;
    const k = 3 * i;
    const low = Math.min(rgb[k], rgb[k + 1], rgb[k + 2]);
    if (
      low < 229 ||
      (onPaleCell(i) && (low < 243 || Math.max(rgb[k], rgb[k + 1], rgb[k + 2]) - low > 5))
    )
      return;
    visited[i] = 1;
    queue[tail++] = i;
  }
  for (let x = 0; x < width; x++) {
    mark(x);
    mark(size - width + x);
  }
  for (let y = 0; y < size; y += width) {
    mark(y);
    mark(y + width - 1);
  }
  while (head < tail) {
    const i = queue[head++],
      x = i % width;
    if (x) mark(i - 1);
    if (x < width - 1) mark(i + 1);
    if (i >= width) mark(i - width);
    if (i + width < size) mark(i + width);
  }
  // Feather just the paper boundary, leaving the interior of each drawing opaque.
  const mask = Buffer.alloc(size, 255);
  for (let i = 0; i < size; i++) {
    const k = i * 3;
    if (
      !visited[i] &&
      !visited[i - 1] &&
      !visited[i + 1] &&
      !visited[i - width] &&
      !visited[i + width]
    )
      continue;
    const low = Math.min(rgb[k], rgb[k + 1], rgb[k + 2]);
    const t = Math.min(1, Math.max(0, (249 - low) / (onPaleCell(i) ? 10 : 37)));
    mask[i] = Math.round(255 * t * t * (3 - 2 * t));
  }
  // Powder and marshmallow tops can be the same colour as the paper.
  // In these convex cells keep spans bounded by both sides of the rim.
  for (const cell of { food: [21], 'food-b': [27], 'food-c': [25] }[sheet] || []) {
    const unit = width / grid,
      col = cell % grid,
      row = Math.floor(cell / grid);
    for (let y = Math.ceil(row * unit); y < (row + 1) * unit; y++) {
      let left = Math.floor(col * unit) + 3,
        right = Math.floor((col + 1) * unit) - 4;
      while (left < right && mask[y * width + left] < 206) left++;
      while (right > left && mask[y * width + right] < 206) right--;
      if (right - left > unit * 0.09 && right - left < unit * 0.9)
        mask.fill(255, y * width + left, y * width + right + 1);
    }
  }
  return mask;
}

async function pack() {
  const input = 'web/art',
    out = 'web/sprites';
  fs.mkdirSync(out, { recursive: true });
  const manifest = {};
  for (const name of fs
    .readdirSync(input)
    .filter((n) => n.endsWith('.png'))
    .sort()) {
    const bytes = fs.readFileSync(input + '/' + name);
    const {
      data,
      info: { width, height },
    } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    if (width !== height) throw Error(name + ' must be a square atlas');
    const mask = paperMask(data, width, height, name.slice(0, -4));
    const texture = await sharp(data, { raw: { width, height, channels: 3 } })
      .joinChannel(mask, { raw: { width, height, channels: 1 } })
      .webp({ quality: 91, alphaQuality: 95, smartSubsample: true, effort: 5 })
      .toBuffer();
    const key = name.slice(0, -4);
    fs.writeFileSync(out + '/' + key + '.webp', texture);
    manifest[key] = { source: digest(bytes), texture: digest(texture) };
  }
  fs.writeFileSync(out + '/manifest.json', JSON.stringify(manifest, null, 2) + '\n');
}
pack().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
