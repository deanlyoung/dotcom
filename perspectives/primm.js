'use strict';

// USGS 3DEP bare-earth elevations, in decimeters. Bounds are WGS84 and
// describe the edges of the raster rather than its pixel centers.
const demBounds = { west: -115.46, east: -115.08, south: 35.43, north: 35.73 };
const origin = { lon: -115.341, lat: 35.604 };
const metersPerDegree = 111195;
const metersEast = metersPerDegree * Math.cos(origin.lat * Math.PI / 180);
const local = (lon, lat) => [(lon - origin.lon) * metersEast, (lat - origin.lat) * metersPerDegree];

const route = [
  [-115.376758,35.681444], [-115.3797,35.6635], [-115.3830,35.6450],
  [-115.386661,35.623069], [-115.389557,35.613323],
].map(([lon,lat]) => local(lon,lat));
const routeDistances = route.reduce((distances, point, i) => {
  if (i) distances.push(distances[i - 1] + Math.hypot(point[0] - route[i - 1][0],point[1] - route[i - 1][1]));
  return distances;
}, [0]);
const driveDuration = routeDistances.at(-1) / (70 * 1609.344 / 3600) * 1000;

// Array blocks traced from a north-up aerial reference. Roads, drainage
// corridors, and the off-axis block edges leave gaps between the trackers.
const aerialBlocks = [
  [[359,333],[401,297],[410,297],[410,357],[439,395],[439,407],[417,407],[367,355]],
  [[284,360],[298,352],[327,353],[334,368],[334,420],[284,420]],
  [[244,386],[273,386],[273,414],[244,414]],
  [[346,386],[358,386],[391,419],[346,419]],
  [[347,424],[396,424],[454,485],[454,493],[347,493]],
  [[347,495],[449,495],[404,532],[404,545],[374,561],[347,561]],
  [[215,469],[331,469],[331,481],[274,501],[215,501]],
  [[245,516],[283,503],[339,491],[339,560],[247,536]],
];

function inside(x, y, shape) {
  let result = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [a,b] = shape[i];
    const [c,d] = shape[j];
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) result = !result;
  }
  return result;
}

function trackerReveal(progress, across) {
  return smooth((progress - mix(.04,.66,across)) / .32);
}

async function loadPrimm() {
  const map = new Image();
  map.src = new URL('primm-elevation.png?v=2', document.baseURI);
  await map.decode();
  const raster = layer(map.width,map.height);
  const rasterContext = raster.getContext('2d');
  rasterContext.drawImage(map,0,0);
  const encoded = rasterContext.getImageData(0,0,map.width,map.height).data;
  const heights = new Float32Array(map.width * map.height);
  for (let i = 0; i < heights.length; i++) heights[i] = (encoded[i * 4] * 256 + encoded[i * 4 + 1]) / 10;
  const [west,south] = local(demBounds.west,demBounds.south);
  const [east,north] = local(demBounds.east,demBounds.north);
  const dx = (east - west) / map.width;
  const dz = (north - south) / map.height;

  function sample(x,z) {
    const u = Math.min(map.width - 1.001,Math.max(0,(x - west) / dx - .5));
    const v = Math.min(map.height - 1.001,Math.max(0,(north - z) / dz - .5));
    const ix = Math.floor(u);
    const iy = Math.floor(v);
    const i = iy * map.width + ix;
    return mix(mix(heights[i],heights[i + 1],u - ix),
      mix(heights[i + map.width],heights[i + map.width + 1],u - ix),v - iy);
  }

  const trackers = [];
  for (let gy = 291; gy < 564; gy += 2.4) {
    for (let gx = 214; gx < 456; gx += 1.55) {
      if (!aerialBlocks.some(block => inside(gx,gy,block))) continue;
      const [x,z] = local(-115.402 + gx / 640 * .107,35.69 - gy / 658 * .11);
      trackers.push({ x,z,height: sample(x,z),tone: hash(Math.round(gx),Math.round(gy)) });
    }
  }
  const [lookX,lookZ] = local(-115.341,35.617);
  // Assign reveal order in a fixed mid-drive view. A row keeps its place in
  // the sequence as the camera pans, even when it nears the edge of the frame.
  const [referenceX,referenceZ] = route[2];
  const bearing = Math.atan2(lookX - referenceX,lookZ - referenceZ);
  const sinBearing = Math.sin(bearing);
  const cosBearing = Math.cos(bearing);
  for (const panel of trackers) {
    const x = panel.x - referenceX;
    const z = panel.z - referenceZ;
    panel.across = (x * cosBearing - z * sinBearing) / (x * sinBearing + z * cosBearing);
  }
  const left = Math.min(...trackers.map(panel => panel.across));
  const right = Math.max(...trackers.map(panel => panel.across));
  for (const panel of trackers) panel.across = (panel.across - left) / (right - left);
  const surfaces = new Map();
  function terrainSurface(scale) {
    if (!surfaces.has(scale)) {
      const canvas = layer(W * scale,H * scale);
      const context = canvas.getContext('2d');
      surfaces.set(scale,{
        canvas,context,scale,width: canvas.width,height: canvas.height,
        frame: context.createImageData(canvas.width,canvas.height),
        nearest: new Float32Array(canvas.width * canvas.height),
        top: new Int16Array(canvas.width),
      });
    }
    return surfaces.get(scale);
  }
  const roadHeights = route.map(([x,z]) => sample(x,z));

  function paint(t,palette,moving) {
    const traveled = t * routeDistances.at(-1);
    const segment = Math.min(route.length - 2,routeDistances.findLastIndex(d => d <= traveled));
    const fraction = (traveled - routeDistances[segment]) / (routeDistances[segment + 1] - routeDistances[segment]);
    const eyeX = mix(route[segment][0],route[segment + 1][0],fraction);
    const eyeZ = mix(route[segment][1],route[segment + 1][1],fraction);
    // A small clearance offsets the DEM's coarse road-edge samples.
    const eyeY = mix(roadHeights[segment],roadHeights[segment + 1],fraction) + 9;
    const heading = Math.atan2(lookX - eyeX,lookZ - eyeZ);
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const focal = 1600;
    const horizon = 552;
    const depth = (x,z) => (x - eyeX) * sin + (z - eyeZ) * cos;
    function project(x,y,z) {
      const d = depth(x,z);
      return [W / 2 + ((x - eyeX) * cos - (z - eyeZ) * sin) * focal / d,
        horizon + (eyeY - y) * focal / d];
    }

    const skyOffset = Math.round(mix(0,860,clamp((heading - 1.55) / 1.25)));
    ctx.drawImage(sky,skyOffset,0,W,500,0,0,W,H);
    // Use a lighter sampling pass while the camera moves, then resolve
    // the stopped Photographic view at the full canvas resolution.
    const scale = moving ? 1.25 : canvas.width / W;
    const surface = terrainSurface(palette.grain === 0 ? scale : .5);
    rasterizeTerrain(surface,eyeX,eyeY,eyeZ,sin,cos,focal * surface.scale,horizon * surface.scale,palette);
    ctx.drawImage(surface.canvas,0,0,W,H);

    // Each short strip represents a group of tracker tables. A soft sheen
    // bridges the gaps while that part of the array reads as reflected sky.
    const ordered = trackers.map(panel => ({ panel, distance: depth(panel.x,panel.z) }));
    ordered.sort((a,b) => b.distance - a.distance);
    for (const {panel,distance} of ordered) {
      const {x,z,height,tone,across} = panel;
      const separation = trackerReveal(t,across);
      const center = project(x,height + 3,z);
      const u = Math.floor(center[0] * surface.scale);
      const v = Math.floor(center[1] * surface.scale);
      if (u < 0 || u >= surface.width || v < 0 || v >= surface.height) continue;
      const obstacle = surface.nearest[v * surface.width + u];
      if (obstacle && obstacle + 135 < distance) continue;
      const a = project(x - 4.1,height + 5.2,z - 21);
      const b = project(x + 4.1,height + 1.1,z - 21);
      const c = project(x + 4.1,height + 1.1,z + 22);
      const d = project(x - 4.1,height + 5.2,z + 22);
      const reflection = (noise(x / 820,z / 710) - .5) * 28;
      const variation = reflection + (tone - .5) * mix(6,29,separation);
      const color = palette.glass.map((channel,i) => Math.round(mix(channel,palette.back[i],separation * .75) + variation));
      if (separation < 1) {
        const sheen = palette.glass.map(channel => Math.round(channel + reflection));
        ctx.globalAlpha = (1 - separation) * .82;
        polygon(ctx,[
          project(x - 8,height + 5.2,z - 23),project(x + 8,height + 1.1,z - 23),
          project(x + 8,height + 1.1,z + 23),project(x - 8,height + 5.2,z + 23),
        ],`rgb(${sheen.join(' ')})`);
        ctx.globalAlpha = 1;
      }
      if (separation > 0) {
        const foot = project(x - 1,height,z - 13);
        const beam = project(x - 1,height + 3.7,z - 13);
        ctx.beginPath();
        ctx.moveTo(...foot);
        ctx.lineTo(...beam);
        ctx.strokeStyle = `rgb(62 57 54 / ${separation * .58})`;
        ctx.lineWidth = .8;
        ctx.stroke();
      }
      polygon(ctx,[a,b,c,d],`rgb(${color.join(' ')})`);
      ctx.strokeStyle = `rgb(65 72 81 / ${separation * .55})`;
      ctx.lineWidth = .6;
      if (separation > 0) ctx.stroke();
    }
    if (palette.grain > 0) ctx.drawImage(grain,0,0);
  }

  function rasterizeTerrain(surface,eyeX,eyeY,eyeZ,sin,cos,focal,horizon,palette) {
    const { frame,nearest,top,context } = surface;
    frame.data.fill(0);
    nearest.fill(0);
    top.fill(surface.height);
    // Palette colors are fixed six-digit hex values.
    const base = [1,3,5].map(i => parseInt(palette.sand[0].slice(i,i + 2),16));
    const ridge = [1,3,5].map(i => parseInt(palette.ridges[1].slice(i,i + 2),16));
    const [playaX,playaZ] = local(-115.371,35.663);
    const photographic = palette.grain === 0;
    for (let distance = 85; distance < 24500; distance += Math.max(30,distance * .021)) {
      const visibility = clamp((distance - 1600) / 18000);
      for (let u = 0; u < surface.width; u++) {
        const across = (u + .5 - surface.width / 2) * distance / focal;
        const x = eyeX + distance * sin + across * cos;
        const z = eyeZ + distance * cos - across * sin;
        if (x < west || x > east || z < south || z > north) continue;
        const height = sample(x,z);
        const screenY = Math.max(0,Math.round(horizon + (eyeY - height) * focal / distance));
        if (screenY >= top[u]) continue;

        const relief = (sample(x + 105,z + 32) - height) / 105;
        const stone = smooth((height - 865) / 760);
        const playa = 1 - smooth((Math.hypot((x - playaX) / 1350,(z - playaZ) / 2900) - .52) / .45);
        const texture = (noise(x / 130,z / 130) - .50) * (13 - playa * 8)
          + (noise(x / 58,z / 58) - .50) * 8;
        const mineral = photographic ? (noise(x / 440,z / 360) - .5) * (1 - playa) : 0;
        const light = Math.max(-36,Math.min(26,relief * 62)) + texture + playa * 17;
        const color = base.map((channel,i) => {
          const ground = mix(channel,ridge[i],stone * .86) + light + mineral * (i === 2 ? 9 : 21);
          return Math.round(mix(ground,palette.cloud[i],visibility * (photographic ? .48 : .58)));
        });
        for (let y = screenY; y < top[u]; y++) {
          const pixel = y * surface.width + u;
          const k = pixel * 4;
          const detail = photographic ? 0 : (hash(u,y) - .5) * 10 * (1 - visibility);
          frame.data[k] = color[0] + detail;
          frame.data[k + 1] = color[1] + detail;
          frame.data[k + 2] = color[2] + detail;
          frame.data[k + 3] = 255;
          nearest[pixel] = distance;
        }
        top[u] = screenY;
      }
    }
    context.putImageData(frame,0,0);
  }
  return paint;
}
