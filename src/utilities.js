import * as THREE from 'three';

// Static pipework, the power cabinet and dismantled strip lights. All dimensions
// are in metres. The small parts are baked into one indexed mesh per material.
export function addUtilities(scene) {
  let seed = 642987;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const Q = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
  const tau = 2 * Math.PI;
  const material = (name, options) => new THREE.MeshStandardMaterial({ name, vertexColors: true, ...options });
  const canvasContext = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d');
  };
  function texture(ctx) {
    const map = new THREE.CanvasTexture(ctx.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return map;
  }

  // Periodic corrosion field, with narrow exposed primer and dark pits under
  // the oxide. The same construction works on long cylinders and thin sheets.
  function paint(name, rgb, threshold, metallic, roughness) {
    const n = 256, ctx = canvasContext(n, n);
    const img = ctx.createImageData(n, n);
    const field = new Float32Array(n * n);
    for (let w = 64, amp = 0.72; w >= 1; w /= 2, amp *= 0.76) {
      const s = n / w;
      const grid = Float32Array.from({ length: s * s }, () => random() - 0.5);
      for (let y = 0; y < n; y++) {
        const y0 = Math.floor(y / w), y1 = (y0 + 1) % s, b = y / w - y0;
        for (let x = 0; x < n; x++) {
          const x0 = Math.floor(x / w), x1 = (x0 + 1) % s, a = x / w - x0;
          const lo = (1 - a) * grid[y0 * s + x0] + a * grid[y0 * s + x1];
          const hi = (1 - a) * grid[y1 * s + x0] + a * grid[y1 * s + x1];
          field[y * n + x] += amp * ((1 - b) * lo + b * hi);
        }
      }
    }
    const rust = [121, 65, 34], dark = [55, 36, 27], primer = [174, 136, 94];
    for (let i = 0; i < field.length; i++) {
      const v = field[i] + (random() - 0.5) * 0.14 + (random() < 0.012 ? random() : 0);
      const c = v > threshold + 0.14 ? dark :
        v > threshold ? rust : v > threshold - 0.028 ? primer : rgb;
      const l = 1 - v * 0.45 + (random() - 0.5) * 0.26;
      for (let j = 0; j < 3; j++) img.data[4 * i + j] = c[j] * l;
      img.data[4 * i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const map = texture(ctx);
    return material(name, { map, bumpMap: map, bumpScale: 0.0018, roughness, metalness: metallic });
  }
  const cream = paint('Flaked enamel', [195, 186, 161], 0.185, 0.16, 0.76);
  const iron = paint('Corroded steel', [129, 125, 113], 0.055, 0.48, 0.74);
  const boxPaint = paint('Breaker enamel', [114, 129, 123], 0.282, 0.24, 0.65);
  const metal = material('Bare steel', { metalness: 0.58, roughness: 0.52 });
  const glass = material('Unlit tubes', { roughness: 0.32, metalness: 0.05 });
  const vinyl = material('Wiring and bakelite', { roughness: 0.76 });

  const batches = new Map();
  const white = 0xffffff, black = 0x242322, cold = 0xa6a69c;
  const world = new THREE.Matrix4(), normal = new THREE.Matrix3(), temp = V(0, 0, 0);
  const color = new THREE.Color();
  const identity = Q(), up = V(0, 1, 0), unit = V(1, 1, 1), origin = V(0, 0, 0);
  const cube = new THREE.BoxGeometry(), cylinders = new Map();
  function batch(g, m, pos, q, size, tint, uvScale) {
    let b = batches.get(m);
    if (!b) batches.set(m, b = { p: [], n: [], uv: [], c: [], i: [] });
    const start = b.p.length / 3;
    world.compose(pos, q, size);
    normal.getNormalMatrix(world);
    color.setHex(tint);
    const { position, normal: normals, uv } = g.attributes;
    const du = uvScale ? random() : 0, dv = uvScale ? random() : 0;
    for (let j = 0; j < position.count; j++) {
      temp.fromBufferAttribute(position, j).applyMatrix4(world);
      b.p.push(temp.x, temp.y, temp.z);
      temp.fromBufferAttribute(normals, j).applyNormalMatrix(normal);
      b.n.push(temp.x, temp.y, temp.z);
      let su = 1, sv = 1;
      if (uvScale && g === cube) {
        su = (j < 8 ? size.z : size.x) * 1.31;
        sv = (j >= 8 && j < 16 ? size.z : size.y) * 1.31;
      } else if (uvScale) [su, sv] = uvScale;
      b.uv.push(uv.getX(j) * su + du, uv.getY(j) * sv + dv);
      b.c.push(color.r, color.g, color.b);
    }
    for (const index of g.index.array) b.i.push(start + index);
  }
  function box(m, p, sx, sy, sz, tint = white, q = identity) {
    batch(cube, m, p, q, V(sx, sy, sz), tint, !!m.map);
  }
  function rod(m, a, b, r, tint = white, n = r > 0.05 ? 18 : 8) {
    const d = b.clone().sub(a), length = d.length();
    const orientation = new THREE.Quaternion().setFromUnitVectors(up, d.normalize());
    if (!cylinders.has(n)) cylinders.set(n, new THREE.CylinderGeometry(1, 1, 1, n));
    batch(cylinders.get(n), m, a.clone().lerp(b, 0.5), orientation,
      V(r, length, r), tint, m.map ? [r * tau * 1.24, length * 1.24] : null);
  }
  function bend(m, points, r, tint = white, segments = 18, sides = 6) {
    const curve = new THREE.CatmullRomCurve3(points);
    const g = new THREE.TubeGeometry(curve, segments, r, sides);
    batch(g, m, origin, identity, unit, tint, m.map ? [curve.getLength() * 1.24, r * tau * 1.24] : null);
    g.dispose();
  }
  function wire(a, b, sag, r, tint = black, drift = 0) {
    const points = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8, k = 4 * u * (1 - u);
      const p = a.clone().lerp(b, u);
      p.y -= sag * k;
      p.z += drift * k;
      points.push(p);
    }
    bend(vinyl, points, r, tint, 20, 5);
  }

  const beams = [-12, -7, -2, 3, 8];
  function flange(x, y, z, radius, finish) {
    const disc = (m, dz, r, w, tint) => rod(m, V(x, y, z + dz - w / 2), V(x, y, z + dz + w / 2), r, tint);
    disc(iron, 0, radius + 0.012, 0.128, 0xe0d1bb);
    disc(vinyl, 0, radius + 0.031, 0.009, black);
    for (const dir of [-1, 1]) disc(finish, 0.018 * dir, radius + 0.045, 0.028, 0xd2c2a9);
    for (let i = 0; i < 8; i++) {
      const a = tau * i / 8;
      const u = x + Math.cos(a) * (radius + 0.027), v = y + Math.sin(a) * (radius + 0.027);
      rod(metal, V(u, v, z - 0.047), V(u, v, z + 0.047), 0.012, 0x56483e, 6);
    }
  }
  // Overhead steam and condensate lines with brackets, gasketed joints and a
  // severed return. The ends terminate at their real support straps.
  function steamRun(x, z0, z1, width, height, radius, finish, tint) {
    const x2 = x - radius - 0.19, railY = height - radius - 0.024;
    rod(finish, V(x, height, z0), V(x, height, z1), radius, tint, 24);
    const lowY = railY + 0.081;
    const broken = x > 0;
    rod(iron, V(x2, lowY, z0), V(x2, lowY, broken ? -2.48 : z1), 0.059, 0xa9795a);
    if (broken) {
      rod(iron, V(x2, lowY, 2.36), V(x2, lowY, z1), 0.059, 0xaf8b68);
      for (const [z, d] of [[-2.48, 1], [2.36, -1]]) {
        rod(iron, V(x2, lowY, z), V(x2, lowY, z - d * 0.115), 0.069, 0xd4bda4);
        rod(vinyl, V(x2, lowY, z), V(x2, lowY, z + 0.002 * d), 0.052, 0x100e0c);
      }
    }
    const middle = (x2 + x) * 0.5 + 0.026;
    for (const z of beams) {
      if (z <= z0 || z >= z1) continue;
      box(iron, V(middle, railY, z), width, 0.046, 0.078);
      box(metal, V(middle, railY - 0.005, z + 0.04), width - 0.012, 0.022, 0.003, 0x4c443e);
      for (const offset of [1, -1]) {
        const u = middle + offset * (width / 2 - 0.044);
        box(iron, V(u, 4.057, z), 0.089, 0.047, 0.088);
        rod(metal, V(u, railY - 0.046, z), V(u, 4.07, z), 0.009, cold);
        rod(metal, V(u, railY - 0.04, z), V(u, railY - 0.023, z), 0.018, 0x665243, 6);
      }
      rod(iron, V(x, height, z - 0.03), V(x, height, z + 0.03), radius + 0.006, 0xbebab2);
      if (!broken || z !== -2) {
        rod(iron, V(x2, lowY, z - 0.043), V(x2, lowY, z + 0.043), 0.066);
      }
      if (z < z1 - 0.92) flange(x, height, z + 0.69, radius, finish);
    }
  }
  steamRun(1.19, -7.29, 10.06, 0.74, 3.775, 0.127, cream, 0xddd8c8);
  steamRun(-4.77, -14.06, 10.06, 0.65, 3.798, 0.091, iron, 0xc5afa0);

  function shutoff(x, y, z) {
    rod(iron, V(x, y, z - 0.17), V(x, y, z + 0.17), 0.148, 0x9a8570);
    rod(iron, V(x, y, z), V(x, y - 0.185, z), 0.085);
    rod(metal, V(x, y - 0.18, z), V(x, y - 0.335, z), 0.021, 0x7c7465);
    rod(iron, V(x, y - 0.284, z), V(x, y - 0.32, z), 0.048, 0xd13423);
    const ring = new THREE.TorusGeometry(0.179, 0.014, 7, 30);
    batch(ring, iron, V(x, y - 0.31, z), Q(Math.PI / 2), unit, 0xf04232, [1.6, 0.16]);
    ring.dispose();
    for (let a = 0; a < 5; a++) {
      rod(iron, V(x, y - 0.302, z),
        V(x + 0.179 * Math.sin(tau * a / 5), y - 0.31, z + 0.179 * Math.cos(tau * a / 5)), 0.009, 0xfa4532);
    }
  }
  shutoff(1.19, 3.775, -2.79);
  shutoff(-4.77, 3.798, 4.52);

  // A pair of conduits follows the left wall. Swept steel bends make the
  // connection into the breaker box without crowding the painted partition.
  for (let i = 0; i < 3; i++) {
    const x = -5.926, z = 5.02 + i * 0.139, y = 3.19 + 0.125 * i, r = i ? 0.018 : 0.027;
    const p = (v, w) => V(x, v, w);
    rod(iron, p(y, -14.02), p(y, z - 0.26), r);
    rod(iron, p(1.82, z), p(y - 0.26, z), r);
    const points = [];
    for (let j = 0; j <= 7; j++) {
      const angle = Math.PI * 0.5 * j / 7;
      points.push(p(y - 0.26 + 0.26 * Math.cos(angle), z - 0.26 + 0.26 * Math.sin(angle)));
    }
    bend(iron, points, r, white, 12, 8);
    rod(metal, p(1.86, z), p(1.92, z), r + 0.012, cold, 6);
    for (let k = -13; k < 4.4; k += 2.5) {
      rod(iron, p(y, k - 0.024), p(y, k + 0.024), r + 0.008);
      if (!i) box(iron, V(-5.971, 3.31, k), 0.076, 0.404, 0.048, 0xaaa9a0);
    }
  }
  for (const y of [2.15, 2.75]) box(iron, V(-5.967, y, 5.15), 0.076, 0.05, 0.436);

  // Suspended twin-lamp fittings. Redundant sockets, exposed ballast plates,
  // uneven suspension heights and loose tails give each one a different state.
  function fixture(x, y, z, pitch, yaw, roll, tubes) {
    const rotation = Q(pitch, yaw, roll);
    const pos = V(x, y, z);
    const local = (a, b, c) => V(a, b, c).applyQuaternion(rotation).add(pos);
    const panel = (a, b, c, w, h, l, tint = white, mat = cream, angle = 0) =>
      box(mat, local(a, b, c), w, h, l, tint, rotation.clone().multiply(Q(0, 0, angle)));
    panel(0, 0.042, 0, 0.114, 0.079, 1.324, 0xceccc3);
    panel(0, 0, 0, 0.236, 0.014, 1.34);
    panel(0, -0.016, 0, 0.058, 0.021, 1.205, 0xd6d4c9);
    for (const d of [-1, 1]) {
      panel(d * 0.133, -0.028, 0, 0.009, 0.071, 1.338, 0xb9b9ae, cream, d * 0.48);
      panel(d * 0.151, -0.059, 0, 0.012, 0.012, 1.336, 0x918b7a, metal);
      panel(0, -0.028, d * 0.655, 0.273, 0.068, 0.018, 0xc7c0b4);
      const anchor = V(x, 4.53, z + d * 0.5);
      box(iron, anchor, 0.085, 0.058, 0.083);
      rod(metal, anchor, local(0, 0.086, d * 0.492), 0.006, 0x676159);
      rod(iron, local(0, 0.069, d * 0.492), local(0, 0.105, d * 0.492), 0.018);
      for (const s of [-1, 1]) {
        panel(s * 0.071, -0.033, d * 0.618, 0.036, 0.056, 0.023, 0x756b56, vinyl);
        panel(s * 0.071, -0.042, d * 0.603, 0.026, 0.031, 0.009, black, vinyl);
      }
    }
    for (let j = 0; j < tubes; j++) {
      const end = k => local(j ? 0.071 : -0.071, -0.04, k);
      rod(glass, end(-0.58), end(0.58), 0.018, j ? 0xc1bcae : 0xd6d2bd, 12);
      for (const k of [-1, 1]) rod(metal, end(k * 0.58), end(k * 0.603), 0.018, cold);
    }
    const feed = V(x + 0.55, 4.51, z - 0.35);
    box(iron, feed, 0.147, 0.09, 0.135);
    rod(iron, feed, V(x + 0.55, 4.51, z - 2.29), 0.015);
    wire(feed, local(0, 0.073, -0.16), 0.21 + random() * 0.23, 0.009, 0x312f2a);
    if (!tubes) {
      bend(vinyl, [local(0.071, -0.051, 0.605), local(0.085, -0.212, 0.42),
        local(-0.014, -0.306, 0.046), local(0.034, -0.118, -0.403),
        local(0.071, -0.042, -0.606)], 0.005, 0x6b4432);
    }
  }
  fixture(-2.39, 3.885, 5.51, 0.018, 0.004, 0.005, 2);
  fixture(-2.34, 3.389, 0.47, 0.561, 0.535, -0.236, 0);
  fixture(-2.39, 3.862, -4.51, 0.022, -0.028, 0.021, 1);
  fixture(-2.39, 3.81, -9.5, -0.106, 0.02, 0.075, 1);
  fixture(3.52, 3.83, 5.5, 0.026, 0, 0.063, 1);
  fixture(3.51, 3.823, 0.5, 0.043, 0.034, 0.019, 2);
  fixture(3.51, 3.44, -4.52, -0.65, -0.328, 0.18, 1);

  for (const [u, v, z, depth, count] of [
    [-5.44, -0.42, 3, 0.496, 2], [-4.52, -0.39, -7, 0.617, 1],
    [0.33, 4.78, -2, 0.73, 3], [0.36, 4.86, -12, 0.488, 2]
  ]) {
    for (const x of [u, v]) box(iron, V(x, 4.059, z), 0.138, 0.078, 0.142);
    for (let i = 0; i < count; i++) {
      wire(V(u, 4.03, z + i * 0.015), V(v, 4.039, z - 0.032 * i), depth + i * 0.139,
        i === 1 ? 0.007 : 0.011, i === 2 ? 0x6a5641 : black, i * 0.068);
    }
  }
  bend(vinyl, [V(0.386, 4.05, -2), V(0.417, 3.785, -1.971), V(0.38, 3.415, -1.77),
    V(0.321, 3.136, -1.514), V(0.473, 2.856, -1.291), V(0.419, 2.537, -1.317),
    V(0.37, 2.746, -1.568), V(0.457, 2.785, -1.653), V(0.551, 2.54, -1.553),
    V(0.503, 2.296, -1.449)], 0.012, 0x26221f, 48);
  rod(metal, V(0.503, 2.296, -1.449), V(0.495, 2.26, -1.433), 0.005, 0x95633d);
  wire(V(-5.93, 3.2, 3.012), V(-4.565, 4.045, 3.006), 0.712, 0.011);
  wire(V(-5.933, 3.314, -7.01), V(-5.928, 3.41, -12.973), 0.683, 0.014);

  // The warning placard and the yellowing schedule are drawn at print
  // resolution so they stay legible when walking up to the cabinet.
  function notice(schedule) {
    const w = 512, h = schedule ? 720 : 368;
    const c = canvasContext(w, h);
    const ink = '#242429', red = '#9d2821', bone = '#e1d7b9';
    const rect = (x, y, sx, sy, col) => {
      c.fillStyle = col;
      c.fillRect(x, y, sx, sy);
    };
    const line = (str, x, y, sz, col = ink, weight = 800, width = w) => {
      c.fillStyle = col;
      c.font = weight + ' ' + sz + 'px Arial, sans-serif';
      c.fillText(str, x, y, width);
    };
    rect(0, 0, w, h, schedule ? '#c6b597' : bone);
    c.strokeStyle = ink;
    c.lineWidth = schedule ? 3 : 6;
    c.strokeRect(12, 12, w - 24, h - 24);
    if (schedule) {
      line('PANEL DIRECTORY', 28, 55, 33);
      line('DB / 02', 385, 55, 24, red);
      rect(12, 77, 488, 3, ink);
      line('CKT.', 27, 111, 20);
      line('LOAD DESCRIPTION', 115, 111, 20);
      line('AMPS', 410, 111, 20);
      rect(94, 77, 2, 566, ink);
      rect(394, 77, 2, 566, ink);
      const circuits = ['MAIN', 'AISLE LIGHTS', 'LIGHTS  B', 'PRESS #1', 'PRESS #2',
        'WALL OUTLETS', 'PUMP', 'EXHAUST FAN', 'TOOL ROOM', 'BAY 3', 'SPARE', ''];
      const sizes = [100, 15, 15, 30, 30, 20, 15, 20, 20, 20, 0, 0];
      for (let i = 0; i <= circuits.length; i++) {
        const y = 127 + i * 43;
        rect(12, y, 488, 2, ink);
        if (i === circuits.length) break;
        line(('0' + (i + 1)).slice(-2), 40, y + 29, 19, ink, 500);
        line(circuits[i], 116, y + 28 + random() * 3, 19, '#39363b', 600);
        if (sizes[i]) line(String(sizes[i]), 430, y + 29, 19, ink, 500);
      }
      line('ISOLATE SUPPLY BEFORE SERVICING', 28, 683, 20, red);
      c.strokeStyle = '#53484a';
      c.beginPath();
      c.moveTo(107, 360);
      c.lineTo(278, 375);
      c.moveTo(109, 371);
      c.lineTo(304, 356);
      c.stroke();
    } else {
      c.textAlign = 'center';
      rect(23, 23, w - 46, 139, ink);
      c.fillStyle = red;
      c.strokeStyle = bone;
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(256, 92, 215, 62, 0, 0, tau);
      c.fill();
      c.stroke();
      line('DANGER', 256, 119, 77, bone, 900, 339);
      line('HIGH VOLTAGE', 256, 236, 64, ink, 900, 432);
      rect(38, 256, w - 76, 4, ink);
      line('AUTHORIZED PERSONNEL ONLY', 256, 313, 30, ink, 800, 424);
    }
    for (let i = 0; i < 12900; i++) {
      c.globalAlpha = 0.05 + random() * 0.47;
      rect(random() * w, random() * h, random() * 2.3, 0.7 + random() * 1.6,
        random() > 0.5 ? '#412f20' : '#d4cfb9');
    }
    for (let i = 0; i < 178; i++) {
      c.globalAlpha = 0.05 + random() * 0.28;
      c.fillStyle = '#643a22';
      c.beginPath();
      c.ellipse(random() * w, random() > 0.5 ? h - random() ** 3 * 42 : random() ** 3 * 32,
        random() * 12, random() * 10, 0, 0, tau);
      c.fill();
    }
    c.globalAlpha = 1;
    const light = c.createLinearGradient(0, 0, w, h);
    light.addColorStop(0, 'rgba(83,54,29,0.42)');
    light.addColorStop(0.52, 'rgba(81,55,33,0.03)');
    light.addColorStop(1, 'rgba(62,43,23,0.37)');
    rect(0, 0, w, h, light);
    return material(schedule ? 'Panel directory' : 'Danger placard', { map: texture(c), roughness: 0.8 });
  }
  const wallFacing = Math.PI / 2;
  const signZ = 5.997;
  box(iron, V(-5.986, 1.65, signZ), 0.02, 0.354, 0.485, 0x957251);
  batch(new THREE.PlaneGeometry(0.475, 0.343), notice(false), V(-5.974, 1.65, signZ),
    Q(0, wallFacing), unit, white);
  for (const height of [1.504, 1.796]) {
    for (const z of [signZ + 0.21, signZ - 0.21]) {
      rod(iron, V(-5.978, height, z), V(-5.966, height, z), 0.009, 0x8a7063);
    }
  }
  const cz = 5.195, cy = 1.449;
  box(boxPaint, V(-5.954, cy, cz), 0.085, 0.85, 0.603);
  box(vinyl, V(-5.908, cy, cz), 0.013, 0.796, 0.556, 0x333132);
  for (const d of [-1, 1]) {
    box(boxPaint, V(-5.891, cy + d * 0.415, cz), 0.205, 0.025, 0.611);
    box(boxPaint, V(-5.891, cy, cz + d * 0.297), 0.205, 0.822, 0.016);
    box(iron, V(-5.79, cy, cz + d * 0.284), 0.012, 0.831, 0.026);
    const y = cy + 0.33 * d;
    rod(iron, V(-5.777, y - 0.048, 4.883), V(-5.777, y + 0.048, 4.883), 0.016);
  }
  // Hinged metal door, opened beyond 90 degrees, with recessed inner lining.
  const alpha = 2.404, orientation = Q(0, alpha, -0.035), hinge = V(-5.776, cy, 4.885);
  const door = (x, y, z) => V(x, y, z).applyQuaternion(orientation).add(hinge);
  box(boxPaint, door(0, 0, 0.303), 0.022, 0.841, 0.601, 0xcac2b2, orientation);
  for (const a of [-1, 1]) {
    box(boxPaint, door(-0.018, 0.402 * a, 0.3), 0.023, 0.023, 0.595, white, orientation);
    box(boxPaint, door(-0.018, 0, 0.3 + a * 0.283), 0.023, 0.81, 0.023, white, orientation);
  }
  batch(new THREE.PlaneGeometry(0.316, 0.444), notice(true), door(-0.0119, 0.033, 0.282),
    orientation.clone().multiply(Q(0, -wallFacing)), unit, white);
  rod(metal, door(-0.034, 0, 0.529), door(0.045, 0, 0.529), 0.024, cold, 14);
  box(iron, door(-0.038, -0.003, 0.557), 0.009, 0.024, 0.096, white, orientation);
  for (let row = 0; row < 3; row++) {
    const y = 1.691 - row * 0.204;
    box(iron, V(-5.89, y, cz), 0.025, 0.079, 0.482, 0xb9b3a7);
    box(metal, V(-5.871, y + 0.039, cz), 0.008, 0.012, 0.477, cold);
    for (let j = 0; j < 7; j++) {
      if ((row === 1 && (j === 3 || j === 4)) || (row === 2 && j >= 2)) continue;
      const z = 5.021 + 0.058 * j;
      const tint = [0xc0b395, 0x968973, 0xb7ad92, 0xc7bb98][Math.floor(random() * 4)];
      box(vinyl, V(-5.845, y, z), 0.077, 0.128, 0.055, tint);
      box(vinyl, V(-5.793, y, z), 0.029, 0.066, 0.054, tint);
      box(vinyl, V(-5.774, y, z), 0.012, 0.046, 0.035, 0x302e29);
      box(vinyl, V(-5.764, y + (random() < 0.5 ? 0.01 : -0.01), z), 0.017, 0.016, 0.041,
        j === 0 ? 0xa73721 : 0x5c5750);
      for (const k of [-1, 1]) {
        const v = y + 0.047 * k;
        rod(metal, V(-5.808, v, z), V(-5.801, v, z), 0.007, 0x514e42, 6);
      }
    }
  }
  const wiring = [0x712c20, 0x222421, 0xc8b591, 0x415458, 0x796646];
  for (let i = 0; i < 11; i++) {
    const z = 5.04 + 0.03 * i, endZ = i < 5 ? 4.956 + i * 0.011 : 5.431 + random() * 0.021;
    const u = -5.83 + random() * 0.024;
    bend(vinyl, [V(-5.877, 1.85, 5.022 + (i % 3) * 0.136), V(u, 1.798 + random() * 0.029, z),
      V(u, 1.761, z)], 0.005, wiring[i % 5], 9);
    bend(vinyl, [V(-5.84, 1.636, z), V(-5.856, 1.586 + random() * 0.028, z),
      V(u, 1.579 + random() * 0.045, endZ), V(u, 1.23, endZ),
      V(-5.833, 1.127 + random() * 0.068, 5.303 - 0.027 * i),
      V(-5.839, 1.055, 5.12 + 0.019 * i)], 0.0042, wiring[i % 5], 26);
  }
  for (let i = 0; i < 4; i++) {
    const end = V(-5.706 - i * 0.027, 0.83 - random() * 0.241, 5.274 + random() * 0.18);
    bend(vinyl, [V(-5.839, 1.542, 5.293 - i * 0.017), V(-5.78, 1.401, 5.26),
      V(-5.706, 1.259, 5.377 - i * 0.023), V(-5.652, 1.143, 5.299 - i * 0.036),
      V(-5.67, 0.927, 5.311 + i * 0.041), end], 0.0054, wiring[i % 5], 19);
    rod(metal, end, end.clone().add(V(0, -0.028, 0)), 0.0038, 0x9c6443, 5);
  }
  for (const [m, data] of batches) {
    const g = new THREE.BufferGeometry();
    for (const [attr, a, size] of [
      ['position', data.p, 3], ['normal', data.n, 3], ['uv', data.uv, 2], ['color', data.c, 3]
    ]) g.setAttribute(attr, new THREE.Float32BufferAttribute(a, size));
    g.setIndex(data.i);
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Services / ' + m.name;
    scene.add(mesh);
  }
}
