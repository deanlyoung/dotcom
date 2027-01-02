'use strict';

const canvas = document.querySelector('#landscape');
const ctx = canvas.getContext('2d', { alpha: false });
const view = document.querySelector('#view');
const autoplay = document.querySelector('#autoplay');
const playbackTime = document.querySelector('#playback-time');
const style = document.querySelector('#style');
const magnification = document.querySelector('#magnification');
const settings = document.querySelector('details');
// Scene geometry stays in the original logical coordinate system.
const W = 1440;
const H = 900;
ctx.scale(canvas.width / W,canvas.height / H);

const palettes = {
  photographic: {
    sky: ['#8592a2','#d2d8df'],
    cloud: [200, 207, 214],
    ridges: ['#858c91','#5e626b','#82817b','#948478'],
    sand: ['#b2a18a','#806f60'],
    glass: [79, 112, 135],
    back: [88, 92, 96],
    grain: 0,
  },
  natural: { sky: ['#969ca5', '#c1c0be'], cloud: [195, 197, 201], ridges: ['#707785','#636b79','#76737a','#8b7f7a'], sand: ['#aa9b88','#84725f'], glass: [100, 127, 145], back: [111, 113, 117], grain: .15 },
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
const sky = layer(W + 1000, 500);
const grain = layer(W, H);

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
      const opacity = .68 + smooth((n - .30) * 2.4) * .30;
      const index = (y * sky.width + x) * 4;
      for (let c = 0; c < 3; c++) {
        clouds.data[index + c] = mix(clouds.data[index + c], palette.cloud[c] + (n - .56) * 58, opacity);
      }
    }
  }
  s.putImageData(clouds, 0, 0);
  if (palette.grain === 0) return;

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

}

let primm;
function render(t,palette,moving = false) {
  if (primm) primm(t,palette,moving,Number(magnification.value));
}

let palette = palettes[style.value] ?? palettes.natural;
let playing = false;
let rendered = Number(view.value) / 1000;
let animation = 0;
let lastTime = 0;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function showPlaybackTime() {
  const seconds = Math.floor(rendered * driveDuration / 1000);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,'0')}`;
  const label = playing ? `${clock} · 70 mph` : 'Loop · 70 mph';
  if (playbackTime.textContent !== label) playbackTime.textContent = label;
}

function paint(time) {
  const target = Number(view.value) / 1000;
  const dt = lastTime ? time - lastTime : 16;
  lastTime = time;
  if (playing) {
    rendered = (rendered + dt / driveDuration) % 1;
    view.value = Math.round(rendered * 1000);
    showPlaybackTime();
    render(rendered,palette,true);
    animation = requestAnimationFrame(paint);
    return;
  }
  rendered = mix(rendered,target,1 - Math.exp(-dt / 45));
  if (reducedMotion.matches || Math.abs(rendered - target) < .0005) rendered = target;
  render(rendered,palette,rendered !== target);
  animation = rendered === target ? 0 : requestAnimationFrame(paint);
  if (!animation) lastTime = 0;
}

// Capture touch before WebKit's native range gesture can pan the page.
// Mouse and keyboard keep the platform's native slider behavior.
let scrubPointer = null;
function scrub(event) {
  const bounds = view.getBoundingClientRect();
  const edge = Math.min(8,bounds.width / 4);
  const fraction = clamp((event.clientX - bounds.left - edge) / (bounds.width - edge * 2));
  const next = String(Math.round(mix(Number(view.min),Number(view.max),fraction)));
  if (view.value === next) return;
  view.value = next;
  view.dispatchEvent(new Event('input',{ bubbles: true }));
}

view.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch' || !event.isPrimary) return;
  event.preventDefault();
  scrubPointer = event.pointerId;
  view.setPointerCapture(scrubPointer);
  scrub(event);
});
view.addEventListener('pointermove', event => {
  if (event.pointerId === scrubPointer) scrub(event);
});
view.addEventListener('pointerup', event => {
  if (event.pointerId === scrubPointer) scrub(event);
});
view.addEventListener('lostpointercapture', () => {
  scrubPointer = null;
});
view.addEventListener('touchmove', event => {
  if (scrubPointer !== null && event.cancelable) event.preventDefault();
},{ passive: false });

view.addEventListener('input', () => {
  if (playing) {
    rendered = Number(view.value) / 1000;
    lastTime = 0;
  }
  if (!animation) animation = requestAnimationFrame(paint);
});
autoplay.addEventListener('click', () => {
  playing = !playing;
  autoplay.textContent = playing ? 'Pause drive' : 'Play drive';
  lastTime = 0;
  showPlaybackTime();
  if (playing && !animation) animation = requestAnimationFrame(paint);
});
document.addEventListener('visibilitychange', () => {
  lastTime = 0;
});
magnification.addEventListener('change', () => render(rendered,palette,playing));
style.addEventListener('change', () => {
  if (!palettes[style.value]) return;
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
  if (event.altKey || event.ctrlKey || event.metaKey || (settings.open && settings.contains(event.target))) return;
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
ctx.drawImage(sky,0,0,W,500,0,0,W,H);
loadPrimm().then(paintScene => {
  primm = paintScene;
  render(rendered,palette);
  autoplay.disabled = false;
}).catch(() => {
  canvas.replaceWith(Object.assign(document.createElement('p'), {
    textContent: 'The Primm terrain could not load. Reload the page to try again.',
  }));
});
