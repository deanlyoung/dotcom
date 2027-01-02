'use strict';

const canvas = document.querySelector('#landscape');
const ctx = canvas.getContext('2d', { alpha: false });
const view = document.querySelector('#view');
const style = document.querySelector('#style');
const settings = document.querySelector('details');
const W = canvas.width;
const H = canvas.height;

const palettes = {
  natural: { sky: ['#788897', '#c8c5bc'], cloud: [224, 216, 203], ridges: ['#646d7c','#59616b','#69646b','#85736c'], sand: ['#a59077','#7c5d45'], glass: [91, 127, 150], back: [86, 80, 73], grain: .15 },
  pastel: { sky: ['#a1aecb','#ebd9ca'], cloud: [255, 230, 217], ridges: ['#a5a4bb','#9895ae','#ac95a4','#bb9d9d'], sand: ['#d5b5a6','#b78c83'], glass: [117, 158, 185], back: [157, 126, 131], grain: .26 },
  oil: { sky: ['#535e69','#b8ae8e'], cloud: [218, 193, 148], ridges: ['#555966','#464d51','#675752','#80644e'], sand: ['#9a794f','#69442e'], glass: [61, 104, 125], back: [79, 66, 55], grain: .27 },
  ink: { sky: ['#777777','#d5d5d5'], cloud: [232, 232, 232], ridges: ['#949494','#777777','#666666','#999999'], sand: ['#b2b2b2','#686868'], glass: [119, 119, 119], back: [75, 75, 75], grain: .19 },
};

function hash(x, y) {
  const n = Math.imul(x + 827, 374761393) ^ Math.imul(y + 19, 668265263);
  return ((Math.imul(n ^ (n >>> 13), 1274126177) >>> 0) / 4294967296);
}

const mix = (a, b, t) => a + (b - a) * t;
const clamp = t => Math.min(1, Math.max(0, t));
const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
function noise(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const a = smooth(x - i);
  const b = smooth(y - j);
  return mix(mix(hash(i,j), hash(i + 1,j), a), mix(hash(i,j + 1), hash(i + 1,j + 1), a), b);
}

function layer(width, height) {
  return Object.assign(document.createElement('canvas'), { width, height });
}
const sky = layer(W + 240, 500);
const mountains = layer(W + 260, 260);
const grain = layer(W, H);
const terrain = layer(720, 245);

function polygon(context, points, fill) {
  context.beginPath();
  context.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) context.lineTo(...points[i]);
  context.closePath();
  context.fillStyle = fill;
  context.fill();
}

function rebuild(palette) {
  const s = sky.getContext('2d');
  const m = mountains.getContext('2d');
  const g = grain.getContext('2d');
  const gradient = s.createLinearGradient(0, 0, 0, 460);
  gradient.addColorStop(0, palette.sky[0]);
  gradient.addColorStop(1, palette.sky[1]);
  s.fillStyle = gradient;
  s.fillRect(0, 0, sky.width, sky.height);
  const clouds = s.getImageData(0, 0, sky.width, sky.height);
  for (let y = 0; y < sky.height; y++) {
    for (let x = 0; x < sky.width; x++) {
      const n = noise(x / 255 + y / 195, y / 53) * .65
        + noise(x / 105, y / 24) * .25 + noise(x / 31, y / 9) * .1;
      const opacity = smooth((n - .33) * 2.9) * .91;
      const index = (y * sky.width + x) * 4;
      for (let c = 0; c < 3; c++) {
        clouds.data[index + c] = mix(clouds.data[index + c], palette.cloud[c] + (n - .66) * 125, opacity);
      }
    }
  }
  s.putImageData(clouds, 0, 0);
  m.clearRect(0, 0, mountains.width, mountains.height);
  for (let r = 0; r < 4; r++) {
    const points = [];
    for (let x = 0; x <= mountains.width; x += 4) {
      const shape = noise(x / (240 - r * 22), r * 12) * 78
        + noise(x / 73, r * 12 + 2) * 36 + noise(x / 20, r + 41) * 13;
      points.push([x, 43 + r * 34 - shape * (1.04 - r * .12) + 67]);
    }
    m.save();
    m.beginPath();
    points.forEach(([x, y], i) => i ? m.lineTo(x,y) : m.moveTo(x,y));
    m.lineTo(mountains.width, 260);
    m.lineTo(0, 260);
    m.closePath();
    m.clip();
    m.fillStyle = palette.ridges[r];
    m.fillRect(0, 0, mountains.width, 260);
    for (let i = 0; i < points.length; i++) {
      const [x,y] = points[i];
      const spread = 10 + hash(i,r) * 120;
      const light = hash(i,r + 5) > .5;
      const tint = light ? palette.cloud.join(' ') : '30 28 33';
      polygon(m, [[x - 5,y - 4],[x + 4,y - 4],[x + spread,235],[x + spread - 15,215]], `rgb(${tint} / ${hash(i,r + 9) * (.07 + r * .025)})`);
    }
    m.restore();
  }
  const pixels = g.createImageData(W,H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const index = (y * W + x) * 4;
      const n = hash(x,y);
      const texture = style.value === 'oil' ? noise((x + y * 2) / 13, y / 4) : n;
      pixels.data.fill(texture > .5 ? 245 : 32, index, index + 3);
      pixels.data[index + 3] = Math.abs(texture - .5) * palette.grain * 255;
    }
  }
  g.putImageData(pixels,0,0);

  const surface = terrain.getContext('2d');
  const soil = surface.createImageData(terrain.width, terrain.height);
  for (let y = 0; y < terrain.height; y++) {
    for (let x = 0; x < terrain.width; x++) {
      const index = (y * terrain.width + x) * 4;
      const spread = 10 + y * .15;
      const patches = noise(x / (spread * 3) + y / 48, y / 17) * .55
        + noise(x / spread, y / 5) * .30 + hash(x,y) * .15;
      const tint = patches > .49 ? palette.cloud : [60, 48, 43];
      soil.data.set(tint, index);
      soil.data[index + 3] = Math.abs(patches - .49) * 127;
    }
  }
  surface.putImageData(soil,0,0);
}

const panels = [];
for (let row = 0; row < 33; row++) {
  for (let col = -23; col <= 23; col++) {
    const taper = 2 + Math.round(Math.abs(row - 16) * .31);
    if (Math.abs(col + row * .10 - 1.5) > 24 - taper) continue;
    panels.push({ x: col * 2.36, z: row * 2.32 + 25, tone: hash(col,row) });
  }
}

const scrub = Array.from({ length: 3200 }, (_, i) => ({
  x: (hash(i, 110) - .5) * 350,
  z: hash(i, 111) ** 1.4 * 185 + 1,
  size: hash(i, 112),
}));

function render(t, palette) {
  // Orbit the center of the installed field at a fixed distance. The pivot
  // keeps its screen position and scale as the panel faces turn in view.
  const basinX = -.25;
  const basinZ = 62.12;
  const radius = 112;
  const heading = mix(.57, -.72, t);
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const eyeX = basinX - radius * sin;
  const eyeZ = basinZ - radius * cos;
  const eyeY = 19;
  const depth = (x,z) => (x - eyeX) * sin + (z - eyeZ) * cos;
  function project(x,y,z) {
    const d = depth(x,z);
    const right = (x - eyeX) * cos - (z - eyeZ) * sin;
    return [W / 2 + right * 995 / d, 387 + (eyeY - y) * 995 / d];
  }

  ctx.drawImage(sky, Math.round((1 - t) * 220), 0, W, 500, 0, 0, W, 500);
  ctx.drawImage(mountains, Math.round((1 - t) * 235), 0, W, 260, 0, 222, W, 260);
  const ground = ctx.createLinearGradient(0, 417, 0, H);
  ground.addColorStop(0, palette.sand[0]);
  ground.addColorStop(1, palette.sand[1]);
  const skyline = Array.from({ length: 73 }, (_, i) => [i * 20, 424 + noise((i - t * 9) / 11, 5) * 23]);
  ctx.save();
  polygon(ctx, [...skyline,[W,H],[0,H]], ground);
  ctx.clip();
  ctx.drawImage(terrain, -170 + t * 130, 417, W + 240, H - 417);
  ctx.restore();

  for (const bush of scrub) {
    if (depth(bush.x,bush.z) < 16) continue;
    const [x,y] = project(bush.x,0,bush.z);
    if (x < -10 || x > W + 10 || y > H || y < 444) continue;
    ctx.fillStyle = bush.size < .4 ? 'rgb(66 51 43 / .25)' : 'rgb(234 212 170 / .25)';
    const width = (y - 402) * (.004 + bush.size * .022);
    ctx.fillRect(x,y,width,Math.max(.7,width * .22));
  }

  const ordered = panels.slice().sort((a,b) => depth(b.x,b.z) - depth(a.x,a.z));
  for (const panel of ordered) {
    const { x,z,tone } = panel;
    const a = project(x - 1.045,.49,z - 1.12);
    const b = project(x + 1.045,2.58,z - 1.12);
    const c = project(x + 1.045,2.58,z + 1.12);
    const d = project(x - 1.045,.49,z + 1.12);
    const facing = (eyeY - 1.535) - (eyeX - x);
    const visibility = smooth((t - .12 + (100 - z) * .0015) / .53);
    const glint = noise(x / 24 + t * 4,z / 17);
    const shade = (glint - .5) * 37 + (tone - .5) * mix(5,24,visibility);
    const color = facing >= 0 ? palette.glass : palette.back;
    if (visibility > .04) {
      ctx.globalAlpha = visibility * .53;
      polygon(ctx, [project(x-.92,0,z-.8),project(x+1.8,0,z-.8),project(x+2.1,0,z+1.15),project(x-.55,0,z+1.15)], 'rgb(44 39 39 / .62)');
      ctx.strokeStyle = '#333237';
      ctx.lineWidth = .85;
      ctx.beginPath();
      ctx.moveTo(...b);
      ctx.lineTo(...project(x+1.045,0,z-1.12));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    polygon(ctx, [a,b,c,d], `rgb(${color.map(channel => Math.round(channel + shade)).join(' ')})`);
    if (visibility > .04) {
      ctx.globalAlpha = visibility * (facing >= 0 ? .32 : .62);
      ctx.strokeStyle = facing >= 0 ? '#c0cbd1' : '#b8a894';
      ctx.lineWidth = .63;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // At grazing distance, the small gaps read as one reflected surface.
  const haze = 1 - smooth(t / .37);
  if (haze > 0) {
    const outline = [];
    for (let row = 0; row < 33; row++) {
      const edge = 24 - (2 + Math.round(Math.abs(row - 16) * .31));
      outline.push(project((1.5 - row * .1 - edge) * 2.36,1.34,row * 2.32 + 24));
    }
    for (let row = 32; row >= 0; row--) {
      const edge = 24 - (2 + Math.round(Math.abs(row - 16) * .31));
      outline.push(project((1.5 - row * .1 + edge) * 2.36,1.34,row * 2.32 + 26));
    }
    const reflection = ctx.createLinearGradient(0,500,0,665);
    reflection.addColorStop(0,`rgb(${palette.glass.map(channel => channel + 24).join(' ')})`);
    reflection.addColorStop(.37,`rgb(${palette.glass.join(' ')})`);
    reflection.addColorStop(1,`rgb(${palette.glass.map(channel => channel - 15).join(' ')})`);
    ctx.globalAlpha = haze * .79;
    polygon(ctx,outline,reflection);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(grain,0,0);
}

let palette = palettes[style.value];
let rendered = Number(view.value) / 1000;
let animation = 0;
let lastTime = 0;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function paint(time) {
  const target = Number(view.value) / 1000;
  const dt = lastTime ? time - lastTime : 16;
  lastTime = time;
  rendered = mix(rendered,target,1 - Math.exp(-dt / 45));
  if (reducedMotion.matches || Math.abs(rendered - target) < .0005) rendered = target;
  render(rendered,palette);
  animation = rendered === target ? 0 : requestAnimationFrame(paint);
  if (!animation) lastTime = 0;
}

view.addEventListener('input', () => {
  if (!animation) animation = requestAnimationFrame(paint);
});
style.addEventListener('change', () => {
  palette = palettes[style.value];
  rebuild(palette);
  render(rendered,palette);
});
document.querySelector('#finish').addEventListener('change', event => {
  document.querySelector('#frame').dataset.frame = event.target.value;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && settings.open) {
    settings.open = false;
    settings.querySelector('summary').focus();
  }
  if (event.altKey || event.ctrlKey || event.metaKey || settings.contains(event.target)) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  const direction = event.key === 'ArrowRight' ? 1 : -1;
  view.value = Number(view.value) + direction * (event.shiftKey ? 50 : 12);
  view.dispatchEvent(new Event('input'));
});
document.addEventListener('pointerdown', event => {
  if (settings.open && !settings.contains(event.target)) settings.open = false;
});
rebuild(palette);
render(rendered,palette);
