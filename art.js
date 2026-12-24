
const INK = '#2e2723',
  PAPER = '#f3ecdf',
  SHADOW = '#767ca6';

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

const mix = (a, b, t) => {
  a = hex(a);
  b = hex(b);
  return (
    '#' +
    a
      .map((v, i) =>
        Math.round(v + (b[i] - v) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};

const dark = (c, t = 0.25) => mix(c, '#33293f', t),
  pale = (c, t = 0.4) => mix(c, PAPER, t);

function rng(s) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
};

const N = 512;

function noise(cell, seed) {
  const r = rng(seed),
    g = N / cell,
    v = Array.from({ length: g * g }, r),
    o = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const gx = x / cell,
        gy = y / cell,
        x0 = gx | 0,
        y0 = gy | 0;
      let fx = gx - x0,
        fy = gy - y0;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const x1 = (x0 + 1) % g,
        y1 = (y0 + 1) % g,
        a = v[y0 * g + x0],
        b = v[y0 * g + x1],
        c = v[y1 * g + x0],
        d = v[y1 * g + x1];
      o[y * N + x] =
        (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy) * 2 - 1;
    }
  return o;
}
const nBig = noise(128, 3),
  nMid = noise(32, 7),
  nSm = noise(8, 11),
  nTiny = noise(2, 17),
  nW1 = noise(32, 23),
  nW2 = noise(32, 29);

function soak(cv, amp = 2, tone = 1, ox = 0) {
  const w = cv.width,
    h = cv.height,
    c = cv.getContext('2d'),
    src = c.getImageData(0, 0, w, h),
    out = c.createImageData(w, h);
  const S = new Uint32Array(src.data.buffer),
    O = out.data;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = (y & 511) * N + ((x + ox) & 511);
      let sx = x + Math.round(nW1[k] * amp + nSm[k] * amp * 0.25),
        sy = y + Math.round(nW2[k] * amp + nSm[k] * amp * 0.2);
      sx = sx < 0 ? 0 : sx >= w ? w - 1 : sx;
      sy = sy < 0 ? 0 : sy >= h ? h - 1 : sy;
      const p = S[sy * w + sx];
      if (p >>> 24 === 0) continue;
      let r = p & 255,
        g = (p >> 8) & 255,
        b = (p >> 16) & 255;
      const l = (r + g + b) / 3,
        i = (y * w + x) * 4;
      const k2 = ((y >> 1) & 511) * N + (((x + ox) >> 1) & 511);
      let m = (nBig[k] * 9 + nMid[k2] * 11 + nSm[k] * 5 + nTiny[k] * 8) * tone;
      if (l < 75) m = m * 0.5 + Math.max(0, nMid[k2]) * 10;
      O[i] = r + m;
      O[i + 1] = g + m;
      O[i + 2] = b + m * 0.85;
      O[i + 3] = p >>> 24;
    }
  c.putImageData(out, 0, 0);
  return cv;
}

const P = (d) => (typeof d === 'string' ? new Path2D(d) : d);

function paint(c, d, col, o = {}) {
  const p = P(d);
  c.save();
  if (col) {
    c.fillStyle = col;
    c.fill(p);
    c.save();
    c.clip(p);
    c.lineJoin = 'round';
    c.strokeStyle = dark(col, 0.3);
    c.globalAlpha = 0.16;
    c.lineWidth = o.pool ?? 9;
    c.stroke(p);
    c.globalAlpha = 0.22;
    c.lineWidth = (o.pool ?? 9) / 3;
    c.stroke(p);
    if (o.sh) {
      c.globalAlpha = o.sa ?? 0.28;
      c.fillStyle = o.sc || dark(col, 0.55);
      for (const s of [].concat(o.sh)) c.fill(P(s));
    }
    if (o.hi) {
      c.globalAlpha = hex(col).reduce((a, b) => a + b) < 330 ? 0.13 : 0.4;
      c.fillStyle = '#fffaf0';
      for (const s of [].concat(o.hi)) c.fill(P(s));
    }
    c.restore();
  }
  if (o.ink !== 0) {
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = INK;
    c.lineWidth = o.ink ?? 1.5;
    c.globalAlpha = 0.9;
    c.stroke(p);
  }
  c.restore();
}

function ink(c, d, w = 1.1, col = INK, a = 0.8) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = col;
  c.globalAlpha = a;
  c.lineWidth = w;
  c.stroke(P(d));
  c.restore();
}

const R = (x, y, w, h) => `M${x},${y}h${w}v${h}h${-w}Z`;

const O = (x, y, r, q = r) =>
  `M${x - r},${y}a${r},${q} 0 1,0 ${2 * r},0a${r},${q} 0 1,0 ${-2 * r},0Z`;

const mir = (c, f) => {
  f(c);
  c.save();
  c.scale(-1, 1);
  f(c);
  c.restore();
};

function limb(c, d, w, col, k = 1.4) {
  const p = P(d);
  c.save();
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.lineWidth = w + k * 2;
  c.stroke(p);
  c.strokeStyle = dark(col, 0.2);
  c.lineWidth = w;
  c.stroke(p);
  c.translate(-0.8, -0.4);
  c.strokeStyle = col;
  c.lineWidth = w * 0.72;
  c.stroke(p);
  c.restore();
}

function sign(c, t, x, y, size, col, font = "800 SIZEpx 'Life Savers'", max) {
  c.save();
  c.font = font.replace('SIZE', size);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (max) {
    const w = c.measureText(t).width;
    if (w > max) c.font = font.replace('SIZE', (size * max) / w);
  }
  c.fillStyle = col;
  c.fillText(t, x, y);
  c.strokeStyle = INK;
  c.globalAlpha = 0.5;
  c.lineWidth = 0.8;
  c.strokeText(t, x + 0.8, y + 0.6);
  c.restore();
}

const BULB = ['#c8404c', '#e2ab46', '#f6e6bd', '#5f7fb0'];

function fir(c, pts, seed = 1, len = 11, bulbs = true) {
  const r = rng(seed),
    g = ['#44664f', '#5b7f5f', '#2f4f41', '#7c9a72'];
  c.save();
  c.lineCap = 'round';
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    for (let k = 0; k < 9; k++) {
      const a = r() * 6.3,
        l = len * (0.5 + r() * 0.7);
      c.strokeStyle = g[(r() * 4) | 0];
      c.lineWidth = 1.3 + r() * 1.2;
      c.beginPath();
      c.moveTo(x + r() * 4 - 2, y + r() * 4 - 2);
      c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.8 + 1.5);
      c.stroke();
    }
  }
  if (bulbs)
    for (let i = 2; i < pts.length; i += 5)
      paint(
        c,
        O(pts[i][0] + r() * 5 - 2, pts[i][1] + r() * 6, 3.6),
        BULB[(r() * 4) | 0],
        { ink: 0.9, pool: 3 },
      );
  c.restore();
}

const swag = (x0, x1, y, dip, n) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [x0 + (x1 - x0) * t, y + dip * 4 * t * (1 - t)];
  });
const ring = (x, y, r, n = 26) =>
  Array.from({ length: n }, (_, i) => [
    x + Math.cos((i / n) * 6.283) * r,
    y + Math.sin((i / n) * 6.283) * r,
  ]);

function bow(c, x, y, s, col) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  mir(c, () => {
    paint(c, 'M0,0C6,-12 20,-12 19,-1C19,9 7,8 0,0Z', col, { pool: 4, ink: 1.1 / s });
    paint(c, 'M0,1C4,8 8,16 13,24L7,23L4,27C2,18 0,9 0,1Z', col, {
      pool: 3,
      ink: 1.1 / s,
    });
  });
  paint(c, O(0, 0, 3.6), dark(col, 0.15), { ink: 1 / s, pool: 2 });
  c.restore();
}

function wreath(c, x, y, r, seed, col = '#b5353f') {
  fir(c, ring(x, y, r), seed, r * 0.42);
  bow(c, x, y + r, r / 30, col);
}

function snowcap(c, x, y, w, seed = 1, h = 9) {
  const r = rng(seed);
  let d = `M${x},${y + 2}`;
  let px = x;
  while (px < x + w) {
    const s = 14 + r() * 26,
      nx = Math.min(x + w, px + s);
    d += `Q${(px + nx) / 2},${y - h - r() * 5} ${nx},${y - r() * 3}`;
    px = nx;
  }
  px = x + w;
  while (px > x) {
    const s = 10 + r() * 24,
      nx = Math.max(x, px - s);
    d += `Q${(px + nx) / 2},${y + 3 + r() * 9} ${nx},${y + 3}`;
    px = nx;
  }
  paint(c, d + 'Z', '#fdfaf3', { ink: 0.9, pool: 5, sc: '#a9b0cf' });
}

function perfume(c, x, y, s, col, kind = 0) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const i = { ink: 1.3 / s, pool: 5 };
  if (kind === 0)
    paint(c, 'M-15,0C-22,-10 -20,-26 -6,-31L6,-31C20,-26 22,-10 15,0Z', col, {
      ...i,
      hi: 'M-12,-8C-14,-18 -9,-24 -5,-26L-6,-8Z',
    });
  else if (kind === 1)
    paint(c, R(-13, -34, 26, 34), col, { ...i, hi: R(-10, -30, 5, 24) });
  else
    paint(c, 'M-8,0C-19,-20 -10,-34 0,-46C10,-34 19,-20 8,0Z', col, {
      ...i,
      hi: 'M-8,-14C-9,-24 -4,-32 0,-36L-3,-12Z',
    });
  const t = [-31, -34, -45][kind];
  paint(c, R(-4, t - 6, 8, 7), '#d6b26a', i);
  paint(c, O(0, t - 11, kind === 1 ? 8 : 6), kind === 1 ? '#3c4a43' : '#eadfc6', i);
  c.restore();
}

function mannequin(c, x, y, s, ids) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  ink(c, 'M0,-205L0,-40M-26,-34L0,-46L26,-34', 3, '#6b4d37', 1);
  paint(c, TORSO, '#e6d8c2', { sh: 'M8,-350L34,-314L29,-205L10,-205Z' });
  paint(c, O(0, -354, 6, 5), '#8d6a4b');
  for (const i of ids) ITEMS[i].draw(c);
  c.restore();
}

function icon(c, id, x, y, s) {
  const b = BOX[ITEMS[id].slot] || BOX.outfit,
    bb = ITEMS[id].box || b;
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.translate(-(bb[0] + bb[2] / 2), -(bb[1] + bb[3]));
  ITEMS[id].draw(c);
  c.restore();
}

const TORSO =
  'M-8,-352L-8,-334C-19,-328 -31,-326 -34,-315L-25,-290L-19,-260C-26,-240 -29,-222 -29,-200L29,-200C29,-222 26,-240 19,-260L25,-290L34,-315C31,-326 19,-328 8,-334L8,-352Z';
const BOD =
  'M-23,-328C-14,-320 14,-320 23,-328C29,-314 27,-298 25,-288C22,-275 20,-268 20,-258L-20,-258C-20,-268 -22,-275 -25,-288C-27,-298 -29,-314 -23,-328Z';
const HIGH =
  'M-8,-340C-3,-337 3,-337 8,-340L9,-332C14,-330 19,-329 23,-327C29,-314 27,-298 25,-288C22,-275 20,-268 20,-258L-20,-258C-20,-268 -22,-275 -25,-288C-27,-298 -29,-314 -23,-327C-19,-329 -14,-330 -9,-332Z';
const BSH = 'M9,-335C18,-300 12,-280 9,-255L32,-255L32,-335Z';
const MINI =
  'M-20,-262C-28,-245 -32,-215 -37,-180C-12,-172 12,-172 37,-180C32,-215 28,-245 20,-262Z';
const ARM_R = 'M31,-314C37,-296 41,-280 43,-262C44,-245 42,-230 40,-214',
  ARM_L = 'M-31,-314C-40,-300 -50,-284 -57,-270C-50,-258 -40,-248 -29,-242';
const UP_R = 'M31,-314C37,-296 41,-280 42.5,-266',
  UP_L = 'M-31,-314C-40,-300 -48,-288 -54,-275';
const SL_R = 'M31,-314C37,-296 41,-280 43,-262C44,-245 42,-236 41,-226',
  SL_L = 'M-31,-314C-40,-300 -50,-284 -57,-270C-52,-260 -46,-254 -38,-248';
const folds = (c, xs, y0, y1, k = 1) =>
  xs.forEach((x) =>
    ink(c, `M${x * 0.42},${y0}Q${x * 0.6},${(y0 + y1) / 2} ${x},${y1}`, k, INK, 0.5),
  );
const sleeves =
  (col, w = 13) =>
  (c) => {
    limb(c, SL_R, w, col);
    limb(c, SL_L, w, col);
  };
const BOX = {
  outfit: [-64, -345, 128, 175],
  coat: [-66, -345, 132, 235],
  bag: [10, -226, 64, 66],
  shoes: [-14, -62, 48, 66],
  neck: [-30, -346, 60, 44],
  ear: [-34, -384, 68, 34],
  hat: [-40, -446, 80, 46],
};
const speck = (c, box, cols, n, seed) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    c.fillStyle = cols[(r() * cols.length) | 0];
    c.globalAlpha = 0.75;
    c.fillRect(
      box[0] + r() * box[2],
      box[1] + r() * box[3],
      1 + r() * 2.6,
      1 + r() * 1.6,
    );
  }
  c.globalAlpha = 1;
};
const inside = (c, d, f) => {
  c.save();
  c.clip(P(d));
  f();
  c.restore();
};
function gown(c, col, W, hem = -4) {
  const d = `M-20,-262C-${W * 0.42},-205 -${W * 0.85},-70 -${W},${hem}C-${W * 0.5},${hem + 11} ${W * 0.5},${hem + 11} ${W},${hem}C${W * 0.85},-70 ${W * 0.42},-205 20,-262Z`;
  paint(c, d, col, {
    pool: 14,
    sh: `M4,-262C${W * 0.3},-180 ${W * 0.35},-60 ${W * 0.4},12L${W + 20},12L60,-262Z`,
    sa: 0.22,
  });
  return d;
}
const heel = (c, col, o = {}) => {
  paint(
    c,
    'M-6,-17C-8,-10 -7,-7 -5,-6L-4,0L-1,0L0,-7C6,-6 10,0 16,1L23,1C24,-4 17,-6 12,-9C9,-11 6,-14 5,-17C2,-12 -3,-12 -6,-17Z',
    col,
    { pool: 4, ink: 1.2, ...o },
  );
};

const ITEMS = {
  start: {
    slot: 'outfit',
    name: 'Black peplum & denim skirt',
    draw(c) {
      paint(c, MINI, '#a9c0cd', { sh: 'M12,-262L40,-262L40,-170L18,-172Z' });
      ink(c, 'M-30,-186C-10,-180 10,-180 31,-186', 0.8);
      paint(
        c,
        'M-20,-262C-27,-248 -32,-232 -36,-216C-30,-211 -26,-219 -20,-213C-13,-208 -8,-217 0,-211C8,-207 13,-217 20,-212C26,-208 30,-215 36,-217C32,-232 27,-248 20,-262Z',
        '#35302f',
        { hi: 'M-14,-252L-24,-222L-19,-222Z' },
      );
      paint(c, HIGH, '#35302f', { hi: 'M-14,-318L-17,-280L-11,-280Z' });
      ink(c, 'M-20,-259L20,-259', 1.6);
    },
  },
  noir: {
    slot: 'outfit',
    shop: 'corbeline',
    price: 16,
    name: 'Petite Nuit dress',
    note: 'Ink-black wool with a paper-white collar.',
    draw(c) {
      paint(
        c,
        'M-20,-262C-30,-240 -38,-210 -44,-172C-14,-162 14,-162 44,-172C38,-210 30,-240 20,-262Z',
        '#38333a',
        { hi: 'M-16,-250L-32,-176L-22,-174Z' },
      );
      folds(c, [-26, 2, 26], -255, -168);
      paint(c, HIGH, '#38333a', { hi: 'M-15,-315L-17,-280L-11,-280Z' });
      limb(c, UP_R, 12, '#38333a');
      limb(c, UP_L, 12, '#38333a');
      mir(c, () =>
        paint(
          c,
          'M0,-337C6,-339 12,-338 15,-333C18,-326 14,-320 8,-321C3,-323 1,-330 0,-337Z',
          '#f7f1e6',
          { pool: 3, ink: 1.1 },
        ),
      );
      [-308, -294, -280].forEach((y) =>
        paint(c, O(0, y, 1.8), '#f7f1e6', { ink: 0.8, pool: 1 }),
      );
    },
  },
  boucle: {
    slot: 'outfit',
    shop: 'corbeline',
    price: 24,
    name: 'Snowfall bouclé suit',
    note: 'Flecked with rose and grey, like slush on a good day.',
    draw(c) {
      const s = (d, b) => {
        paint(c, d, '#ecd9d3', { sh: BSH });
        inside(c, d, () =>
          speck(c, b, ['#c2838b', '#8b8fa8', '#fffaf0', '#6e5c62'], 260, 5),
        );
      };
      s(MINI, [-40, -262, 80, 90]);
      limb(c, SL_R, 13, '#ecd9d3');
      limb(c, SL_L, 13, '#ecd9d3');
      s(
        'M-24,-329L-9,-333L0,-306L9,-333L24,-329C30,-312 27,-295 26,-285C23,-272 24,-255 27,-236L-27,-236C-24,-255 -23,-272 -26,-285C-27,-295 -30,-312 -24,-329Z',
        [-32, -335, 64, 100],
      );
      ink(c, 'M0,-306L0,-236', 1.3);
      ink(c, 'M-9,-333L0,-306L9,-333', 2.6, '#7b4b57', 0.9);
      ink(c, 'M-26,-238L26,-238', 2.4, '#7b4b57', 0.8);
      [-292, -274, -256].forEach((y) =>
        paint(c, O(5, y, 2.3), '#d6b26a', { ink: 0.8, pool: 1 }),
      );
      mir(c, () => ink(c, 'M9,-268L20,-268', 1.4));
    },
  },
  inkcoat: {
    slot: 'coat',
    shop: 'corbeline',
    price: 30,
    name: 'Long ink coat',
    note: 'Closes against any wind the river sends.',
    draw(c) {
      limb(c, SL_R, 15, '#4a4552');
      limb(c, SL_L, 15, '#4a4552');
      mir(c, () => {
        paint(
          c,
          'M9,-335C20,-331 30,-328 35,-318C31,-300 27,-280 25,-262C34,-220 44,-170 50,-112L17,-108C13,-160 10,-220 10,-262C10,-290 12,-300 4,-316Z',
          '#4a4552',
          { sh: 'M30,-320L52,-112L38,-110L20,-262Z' },
        );
        paint(c, 'M9,-337L22,-326L14,-314L18,-308L8,-280L3,-314Z', '#5a5463', {
          pool: 4,
          ink: 1.2,
        });
      });
      paint(c, R(-24, -266, 48, 7), '#38333a', { pool: 3, ink: 1.2 });
      paint(c, R(-5, -267.5, 10, 10), '#d6b26a', { pool: 2, ink: 1 });
    },
  },
  beret: {
    slot: 'hat',
    shop: 'corbeline',
    price: 12,
    name: 'Holly-berry beret',
    note: 'Soft red wool. Keeps ideas in.',
    draw(c) {
      paint(
        c,
        'M-34,-407C-42,-424 -26,-444 2,-444C30,-444 43,-428 35,-411C20,-418 -14,-418 -34,-407Z',
        '#b63a47',
        {
          sh: 'M6,-444C30,-444 48,-420 35,-409L14,-416Z',
          hi: 'M-24,-420C-20,-434 -8,-438 0,-438C-10,-432 -16,-426 -18,-416Z',
        },
      );
      ink(c, 'M2,-444L4,-450', 2.4);
    },
  },
  rose: {
    slot: 'outfit',
    shop: 'marivelle',
    price: 34,
    box: [-96, -345, 192, 352],
    long: 1,
    name: 'Rose-hip gown',
    note: 'Eleven layers of blush tulle.',
    draw(c) {
      gown(c, '#e6b9b6', 92);
      [-70, -40, -10, 24, 54, 78].forEach((x) =>
        ink(c, `M${x * 0.2},-250Q${x * 0.55},-140 ${x},0`, 0.9, '#8f4a55', 0.55),
      );
      ink(
        c,
        'M-60,-96C-20,-80 20,-80 60,-96M-78,-50C-28,-32 28,-32 78,-50',
        1,
        '#8f4a55',
        0.5,
      );
      paint(c, BOD, '#d99a9d', { sh: BSH });
      bow(c, 0, -259, 0.75, '#a9434f');
    },
  },
  pine: {
    slot: 'outfit',
    shop: 'marivelle',
    price: 30,
    box: [-60, -345, 120, 352],
    long: 1,
    name: 'Pine velvet gown',
    note: 'Narrow, long-sleeved, very quiet entrance.',
    draw(c) {
      gown(c, '#48715d', 46);
      folds(c, [-30, -10, 14, 32], -240, 2);
      inside(c, 'M-60,-262h120v270h-120Z', () =>
        ink(c, 'M-14,-250C-22,-160 -26,-80 -28,0', 5, '#9dbda5', 0.35),
      );
      limb(c, SL_R, 11, '#48715d');
      limb(c, SL_L, 11, '#48715d');
      paint(c, BOD, '#48715d', { sh: BSH, hi: 'M-15,-312L-18,-280L-12,-280Z' });
      ink(c, 'M-20,-259Q0,-252 20,-259', 2.6, '#d6b26a', 1);
    },
  },
  snow: {
    slot: 'outfit',
    shop: 'marivelle',
    price: 40,
    box: [-88, -345, 176, 352],
    long: 1,
    name: 'First-snow gown',
    note: 'Ice blue tiers, sewn with cut glass.',
    draw(c) {
      const d = gown(c, '#bfd0e2', 84);
      inside(c, d, () => {
        [
          [-200, 34],
          [-140, 52],
          [-78, 68],
        ].forEach(([y, w], i) => {
          let s = `M${-w - 8},${y}`;
          for (let x = -w - 8; x < w + 8; x += 16) s += `q8,12 16,0`;
          ink(c, s, 1.3, '#5b6a96', 0.8);
          ink(c, s.replace(`,${y}`, `,${y + 4}`), 4, '#7e8fbd', 0.25);
        });
        speck(c, [-84, -250, 168, 250], ['#fffdf6', '#fffdf6', '#e2c37a'], 190, 9);
      });
      paint(c, BOD, '#a9bdd8', { sh: BSH });
      inside(c, BOD, () => speck(c, [-28, -328, 56, 70], ['#fffdf6', '#e2c37a'], 60, 3));
      mir(c, () => limb(c, 'M24,-321C32,-317 38,-309 40,-300', 9, '#bfd0e2'));
    },
  },
  stole: {
    slot: 'coat',
    shop: 'marivelle',
    price: 18,
    box: [-56, -345, 112, 120],
    name: 'Swan stole',
    note: 'Cloud-soft and entirely faux.',
    draw(c) {
      const r = rng(4);
      let d =
        'M-12,-335C-30,-332 -50,-318 -50,-292C-44,-276 -28,-272 -20,-280C-26,-296 -18,-312 0,-318C18,-312 26,-296 18,-262C16,-250 24,-238 34,-244C50,-270 54,-318 30,-330C22,-334 16,-336 12,-336C4,-328 -4,-328 -12,-335Z';
      paint(c, d, '#f6f0e8', {
        pool: 12,
        ink: 1.2,
        sc: '#8a8fb5',
        sh: 'M24,-330L54,-300L36,-240L24,-240Z',
      });
      inside(c, d, () => {
        for (let i = 0; i < 170; i++) {
          const x = -54 + r() * 108,
            y = -338 + r() * 102;
          ink(c, `M${x},${y}q${r() * 6 - 3},4 ${r() * 4 - 2},8`, 0.8, '#7d83a6', 0.45);
        }
      });
    },
  },
  bluebag: {
    slot: 'bag',
    shop: 'tournelle',
    price: 12,
    name: 'Harbour bag',
    note: 'The blue of a shutter in January.',
    draw(c) {
      ink(c, 'M27,-196C28,-226 54,-226 55,-196', 3.4, '#5e7d8c', 1);
      paint(c, 'M16,-196L66,-196L70,-164L13,-164Z', '#a9c6d2', { pool: 7 });
      paint(c, 'M15,-197L67,-197L64,-179C50,-175 32,-175 18,-179Z', '#bdd5de', {
        pool: 5,
      });
      paint(c, R(37, -183, 8, 9), '#d6b26a', { pool: 2, ink: 1 });
    },
  },
  berry: {
    slot: 'bag',
    shop: 'tournelle',
    price: 16,
    name: 'Berry box bag',
    note: 'Holds a letter, a lipstick, a secret.',
    draw(c) {
      ink(c, 'M32,-200C32,-222 50,-222 50,-200', 4, '#7b2632', 1);
      paint(c, R(20, -201, 42, 38), '#b23a48', {
        pool: 7,
        sh: R(48, -201, 16, 40),
        hi: R(24, -197, 5, 30),
      });
      ink(c, 'M20,-184L62,-184', 1.3);
      paint(c, O(41, -184, 5), '#e6c277', { pool: 2, ink: 1 });
    },
  },
  trunk: {
    slot: 'bag',
    shop: 'tournelle',
    price: 22,
    name: 'Little trunk',
    note: 'For journeys as far as the next café.',
    draw(c) {
      ink(c, 'M34,-203C34,-218 48,-218 48,-203', 4, '#6d4527', 1);
      paint(c, R(15, -203, 52, 40), '#c08a55', { pool: 7, sh: R(15, -172, 52, 10) });
      [24, 54].forEach((x) =>
        paint(c, R(x, -203, 5, 40), '#6d4527', { pool: 2, ink: 1 }),
      );
      ink(c, 'M15,-190L67,-190', 1.4);
      paint(c, R(37, -194, 8, 9), '#d6b26a', { pool: 2, ink: 1 });
    },
  },
  moon: {
    slot: 'bag',
    shop: 'tournelle',
    price: 18,
    name: 'Crescent pouch',
    note: 'Round as the moon, with silver on the clasp.',
    draw(c) {
      ink(c, 'M24,-190C26,-226 56,-226 58,-190', 2, '#8c8fa6', 1);
      paint(c, 'M15,-194C16,-160 66,-160 67,-194C52,-184 30,-184 15,-194Z', '#d9d7e4', {
        pool: 8,
        sh: 'M46,-190L70,-196L60,-164L44,-168Z',
        sc: '#5f638f',
      });
      paint(c, O(41, -187, 4), '#f7f1e6', { pool: 2, ink: 1 });
      inside(c, 'M15,-194C16,-160 66,-160 67,-194C52,-184 30,-184 15,-194Z', () =>
        speck(c, [15, -190, 52, 30], ['#fffdf6', '#8c8fa6'], 40, 2),
      );
    },
  },
  flats: {
    slot: 'shoes',
    name: 'Black flats',
    draw(c) {
      paint(
        c,
        'M-6,-13C-8,-6 -7,-1 -5,1L22,1C23,-4 15,-6 9,-8C6,-9 5,-11 5,-13C2,-9 -3,-9 -6,-13Z',
        '#35302f',
        { pool: 3, ink: 1.2 },
      );
    },
  },
  redheel: {
    slot: 'shoes',
    shop: 'lorette',
    price: 14,
    box: [-14, -28, 48, 30],
    name: 'Cranberry heels',
    note: 'They click twice for luck.',
    draw(c) {
      heel(c, '#c23c49');
    },
  },
  tall: {
    slot: 'shoes',
    shop: 'lorette',
    price: 20,
    box: [-14, -102, 42, 104],
    name: 'Chestnut riding boots',
    note: 'Good in snow, better in gossip.',
    draw(c) {
      paint(
        c,
        'M-10,-96C-9,-60 -8,-30 -8,-14L-8,1L-1,1L1,-3L22,1C25,-6 18,-10 8,-13C8,-40 10,-70 10,-96C4,-92 -4,-92 -10,-96Z',
        '#8c5a3a',
        {
          pool: 6,
          sh: 'M3,-96L12,-96L10,-14L3,-14Z',
          hi: 'M-7,-86L-5,-30L-3,-30L-4,-86Z',
        },
      );
      ink(c, 'M-10,-88C-4,-84 4,-84 10,-88', 1);
    },
  },
  lace: {
    slot: 'shoes',
    shop: 'lorette',
    price: 18,
    box: [-16, -52, 48, 54],
    name: 'White lace-up boots',
    note: 'Laced to the ankle, like skates between dances.',
    draw(c) {
      paint(
        c,
        'M-8,-46C-7,-30 -8,-20 -8,-8L-7,1L-1,1L1,-4C8,-3 12,1 22,1C25,-6 18,-10 8,-14C7,-26 8,-36 9,-46C4,-42 -3,-42 -8,-46Z',
        '#f4eee6',
        { pool: 5, sc: '#7d83a6', sh: 'M-9,-46L-3,-46L-4,1L-9,1Z' },
      );
      [-38, -31, -24, -17].forEach((y) =>
        ink(c, `M1,${y}L8,${y + 4}M8,${y}L1,${y + 4}`, 1, '#7d83a6', 1),
      );
      paint(c, 'M-9,-48C-3,-43 4,-43 10,-48L10,-42C4,-37 -3,-37 -9,-42Z', '#d9cfd6', {
        pool: 2,
        ink: 1,
      });
    },
  },
  goldflat: {
    slot: 'shoes',
    shop: 'lorette',
    price: 12,
    box: [-12, -24, 44, 26],
    name: 'Gilded bow flats',
    note: 'For dancing until the lamps go out.',
    draw(c) {
      paint(
        c,
        'M-6,-13C-8,-6 -7,-1 -5,1L22,1C23,-4 15,-6 9,-8C6,-9 5,-11 5,-13C2,-9 -3,-9 -6,-13Z',
        '#dcb765',
        { pool: 3, ink: 1.2 },
      );
      bow(c, 12, -8, 0.3, '#c79a43');
    },
  },
  pearl: {
    slot: 'neck',
    shop: 'perdelune',
    price: 14,
    name: 'Seed-pearl strand',
    note: 'Three short rows, slightly uneven. Real ones are.',
    draw(c) {
      for (const [r, y] of [
        [11, -334],
        [16, -333],
        [21, -331],
      ])
        for (let i = 0; i <= 12; i++) {
          const a = Math.PI * (0.05 + (0.9 * i) / 12);
          paint(c, O(Math.cos(a) * r, y + Math.sin(a) * r * 0.75, 1.9), '#fbf5ea', {
            pool: 1.5,
            ink: 0.7,
          });
        }
    },
  },
  star: {
    slot: 'ear',
    shop: 'perdelune',
    price: 16,
    name: 'Candle-star earrings',
    note: 'Tiny points that catch any flame in the room.',
    draw(c) {
      mir(c, () => {
        ink(c, 'M25,-374L25,-367', 1);
        paint(
          c,
          'M25,-369L27.4,-363L34,-361L27.6,-358.4L25,-351L22.4,-358.4L16,-361L22.6,-363Z',
          '#ecc35f',
          { pool: 2, ink: 1 },
        );
      });
    },
  },
  choker: {
    slot: 'neck',
    shop: 'perdelune',
    price: 12,
    name: 'Velvet ribbon & drop',
    note: 'One garnet, one ribbon, no explanation.',
    draw(c) {
      paint(
        c,
        'M-9,-343C-3,-340 3,-340 9,-343L9,-338C3,-335 -3,-335 -9,-338Z',
        '#2f2a33',
        { pool: 1, ink: 0.9 },
      );
      paint(c, 'M0,-336C5,-330 4,-324 0,-323C-4,-324 -5,-330 0,-336Z', '#b23a48', {
        pool: 2,
        ink: 1,
      });
    },
  },
  tiara: {
    slot: 'hat',
    shop: 'perdelune',
    price: 28,
    name: 'Frost tiara',
    note: 'Silver branches with ice at every tip.',
    draw(c) {
      ink(c, 'M-27,-404C-14,-417 14,-417 27,-404', 3, '#a9aec6', 1);
      ink(c, 'M-27,-404C-14,-417 14,-417 27,-404', 1);
      for (const [x, h] of [
        [-19, 10],
        [-10, 17],
        [0, 25],
        [10, 17],
        [19, 10],
      ]) {
        const y = -412 + Math.abs(x) * 0.25;
        ink(
          c,
          `M${x},${y}L${x * 1.15},${y - h}M${x},${y - h * 0.4}l-5,-5M${x},${y - h * 0.4}l5,-5`,
          1.7,
          '#7d83a6',
          1,
        );
        paint(c, O(x * 1.15, y - h, 2.8), '#e4eef5', { pool: 2, ink: 0.9 });
      }
    },
  },
};

const TEA =
  'M-20,-262C-34,-228 -58,-180 -72,-122C-40,-106 40,-106 72,-122C58,-180 34,-228 20,-262Z';
const GLOVE_L = 'M-55,-267C-48,-256 -40,-248 -30,-242',
  GLOVE_R = 'M43,-256C43.5,-240 42,-230 40,-212';
const dots = (c, d, col, step, r) =>
  inside(c, d, () => {
    for (let y = -330, k = 0; y < 5; y += step, k++)
      for (let X = -90 + ((k % 2) * step) / 2; X < 90; X += step) {
        c.fillStyle = col;
        c.beginPath();
        c.arc(X, y, r, 0, 7);
        c.fill();
      }
  });
const gloves = (c, col, long) => {
  if (long) {
    limb(c, 'M37,-294C41,-280 44,-262 43,-250C43,-236 42,-226 40,-212', 9.6, col);
    limb(c, 'M-44,-294C-52,-282 -57,-272 -56,-268C-50,-256 -40,-248 -30,-242', 9.6, col);
  } else {
    limb(c, 'M42.5,-232L40,-212', 9.4, col);
    limb(c, 'M-43,-253L-30,-242', 9.4, col);
  }
  paint(c, 'M35,-216C33,-206 35,-199 40,-197C46,-199 47,-208 45,-216Z', col, {
    pool: 3,
    ink: 1.1,
  });
  paint(c, 'M-34,-247C-28,-249 -21,-245 -19,-240C-21,-234 -30,-234 -35,-240Z', col, {
    pool: 2,
    ink: 1.1,
  });
};
Object.assign(ITEMS, {
  charleston: {
    slot: 'outfit',
    shop: 'corbeline',
    price: 20,
    box: [-60, -345, 120, 218],
    name: '1920s drop-waist dress',
    note: 'Navy crêpe with a sash slung low on the hips.',
    draw(c) {
      const s =
        'M-30,-210L30,-210L43,-134L36,-138L29,-131L22,-137L14,-130L7,-136L0,-130L-7,-136L-14,-130L-22,-137L-29,-131L-36,-138L-43,-134Z';
      paint(c, s, '#45557f', { sh: 'M8,-212L50,-212L50,-128L14,-128Z' });
      [-29, -19, -10, 0, 10, 19, 29].forEach((x) =>
        ink(c, `M${x * 0.8},-206L${x * 1.2},-136`, 1, INK, 0.55),
      );
      limb(c, UP_R, 12, '#45557f');
      limb(c, UP_L, 12, '#45557f');
      paint(
        c,
        'M-24,-328C-14,-318 14,-318 24,-328C30,-300 28,-255 32,-206L-32,-206C-28,-255 -30,-300 -24,-328Z',
        '#45557f',
        { sh: 'M10,-330L34,-330L34,-204L14,-204Z' },
      );
      mir(c, () =>
        paint(c, 'M8,-336L22,-329L22,-312L0,-292L0,-302Z', '#f7f1e6', {
          pool: 3,
          ink: 1.1,
        }),
      );
      ink(c, 'M3,-300L19,-315M-3,-300L-19,-315', 1, '#45557f', 1);
      paint(c, 'M-32,-220L32,-220L33,-206L-33,-206Z', '#f7f1e6', { pool: 3, ink: 1.1 });
      bow(c, 20, -213, 0.8, '#b23a48');
    },
  },
  polka: {
    slot: 'outfit',
    shop: 'corbeline',
    price: 26,
    box: [-78, -345, 156, 240],
    name: '1950s polka-dot tea dress',
    note: 'Spins beautifully. Try not to stop.',
    draw(c) {
      paint(c, TEA, '#b5404b', {
        pool: 14,
        sh: 'M4,-262C24,-200 30,-150 32,-104L80,-104L60,-262Z',
        sa: 0.22,
      });
      dots(c, TEA, '#fbf3e4', 15, 2.6);
      [-50, -26, 0, 26, 50].forEach((x) =>
        ink(c, `M${x * 0.28},-254Q${x * 0.6},-190 ${x},-116`, 1, INK, 0.5),
      );
      limb(c, UP_R, 12, '#b5404b');
      limb(c, UP_L, 12, '#b5404b');
      paint(c, BOD, '#b5404b', { sh: BSH });
      dots(c, BOD, '#fbf3e4', 12, 2);
      mir(c, () =>
        paint(c, 'M0,-316L10,-333L22,-330L19,-314L8,-306Z', '#fbf3e4', {
          pool: 3,
          ink: 1.1,
        }),
      );
      paint(c, R(-21, -264, 42, 8), '#38333a', { pool: 2, ink: 1.1 });
      paint(c, R(-5, -265.5, 10, 11), '#d6b26a', { pool: 2, ink: 1 });
    },
  },
  walking: {
    slot: 'outfit',
    shop: 'corbeline',
    price: 32,
    box: [-62, -350, 124, 356],
    long: 1,
    name: '1900s walking suit',
    note: 'High collar, puffed sleeves, somewhere to be.',
    draw(c) {
      paint(
        c,
        'M-20,-262C-34,-210 -42,-90 -58,-4C-26,6 26,6 58,-4C42,-90 34,-210 20,-262Z',
        '#7a6a58',
        { pool: 12, sh: 'M6,-262C16,-160 20,-70 26,8L70,8L40,-262Z', sa: 0.24 },
      );
      folds(c, [-40, -14, 14, 40], -250, 0);
      ink(
        c,
        'M-55,-22C-26,-12 26,-12 55,-22M-54,-30C-26,-20 26,-20 54,-30',
        1.6,
        '#3f342b',
        0.8,
      );
      limb(c, SL_R, 10, '#f5ecdc');
      limb(c, SL_L, 10, '#f5ecdc');
      paint(c, O(35, -303, 11, 15), '#f5ecdc', { pool: 5 });
      paint(c, O(-39, -302, 12, 14), '#f5ecdc', { pool: 5 });
      paint(c, BOD, '#f5ecdc', { sh: BSH });
      paint(
        c,
        'M-10,-347C-4,-344 4,-344 10,-347L12,-328C4,-323 -4,-323 -12,-328Z',
        '#f5ecdc',
        { pool: 3, ink: 1.1 },
      );
      [-10, -5, 5, 10].forEach((x) => ink(c, `M${x},-322V-268`, 0.9, INK, 0.45));
      bow(c, 0, -326, 0.55, '#4d3b32');
      paint(c, R(-21, -266, 42, 10), '#4d3b32', { pool: 3, ink: 1.2 });
    },
  },
  capelet: {
    slot: 'coat',
    shop: 'corbeline',
    price: 24,
    box: [-58, -345, 116, 124],
    name: 'Checked travelling cape',
    note: 'Made for railway platforms and long goodbyes.',
    cape: 1,
    draw(c) {
      const p =
        'M-10,-338C-34,-333 -48,-316 -55,-286C-60,-262 -60,-248 -61,-232C-30,-218 30,-218 61,-232C60,-248 60,-262 55,-286C48,-316 34,-333 10,-338C4,-332 -4,-332 -10,-338Z';
      paint(c, p, '#c9a987', { pool: 10, sh: 'M14,-338L64,-300L64,-218L24,-218Z' });
      inside(c, p, () => {
        for (let i = -70; i < 75; i += 13) {
          ink(c, `M${i * 0.5},-340L${i},-215`, 3, '#7a4a38', 0.42);
          ink(c, `M-70,${-275 + i}Q0,${-262 + i} 70,${-275 + i}`, 3, '#7a4a38', 0.42);
        }
      });
      ink(c, 'M0,-333V-222', 1.4);
      mir(c, () =>
        paint(c, 'M0,-334C8,-342 18,-340 22,-331C18,-318 8,-316 0,-324Z', '#7a4a38', {
          pool: 4,
          ink: 1.2,
        }),
      );
      [-308, -286, -264].forEach((y) =>
        paint(c, O(5, y, 2.6), '#d6b26a', { pool: 1, ink: 0.9 }),
      );
    },
  },
  cloche: {
    slot: 'hat',
    shop: 'corbeline',
    price: 14,
    name: '1920s cloche hat',
    note: 'Pulled low, for a little mystery.',
    box: [-40, -446, 80, 66],
    draw(c) {
      paint(
        c,
        'M-35,-392C-37,-430 -22,-446 0,-446C22,-446 37,-430 35,-392C39,-388 40,-384 38,-382C18,-398 -18,-398 -38,-382C-40,-384 -39,-388 -35,-392Z',
        '#8f7aa3',
        {
          pool: 8,
          sh: 'M8,-446L40,-420L40,-382L20,-394Z',
          hi: 'M-24,-414C-20,-432 -10,-438 -4,-439C-14,-430 -18,-420 -19,-412Z',
        },
      );
      paint(
        c,
        'M-36,-404C-18,-416 18,-416 36,-404L35,-394C18,-406 -18,-406 -35,-394Z',
        '#4b3f63',
        { pool: 3, ink: 1.1 },
      );
      bow(c, 25, -404, 0.5, '#d9a94e');
    },
  },
  pillbox: {
    slot: 'hat',
    shop: 'corbeline',
    price: 16,
    name: '1950s pillbox and veil',
    note: 'The net is for effect. The effect is considerable.',
    box: [-38, -446, 76, 72],
    draw(c) {
      inside(
        c,
        'M-31,-412L31,-412C34,-394 31,-380 25,-374C10,-368 -10,-368 -25,-374C-31,-380 -34,-394 -31,-412Z',
        () => {
          for (let i = -90; i < 90; i += 7)
            ink(c, `M${i},-414l44,46M${i},-414l-44,46`, 0.7, '#2f2a33', 0.55);
        },
      );
      paint(
        c,
        'M-28,-416L-26,-438C-10,-445 10,-445 26,-438L28,-416C10,-408 -10,-408 -28,-416Z',
        '#38545a',
        {
          pool: 6,
          sh: 'M8,-446L30,-440L30,-410L10,-408Z',
          hi: 'M-21,-434L-22,-418L-17,-416L-17,-436Z',
        },
      );
      ink(c, 'M-26,-438C-10,-431 10,-431 26,-438', 1.1, INK, 0.6);
      paint(c, O(16, -424, 4.5), '#d6b26a', { pool: 2, ink: 1 });
    },
  },
  daygloves: {
    slot: 'gloves',
    shop: 'corbeline',
    price: 10,
    name: 'Cream day gloves',
    note: 'For shaking hands and pointing at pastries.',
    hand: '#f6efe2',
    box: [-50, -262, 102, 70],
    draw(c) {
      gloves(c, '#f6efe2');
    },
  },
  empire: {
    slot: 'outfit',
    shop: 'marivelle',
    price: 34,
    box: [-62, -345, 124, 352],
    long: 1,
    name: '1810s ribbon-waist gown',
    note: 'White muslin, for letters read by a window.',
    draw(c) {
      paint(
        c,
        'M-22,-296C-30,-210 -44,-90 -56,-4C-26,7 26,7 56,-4C44,-90 30,-210 22,-296Z',
        '#f3ece2',
        { pool: 13, sc: '#7d83a6', sh: 'M6,-296C16,-180 22,-80 28,10L70,10L40,-296Z' },
      );
      folds(c, [-40, -18, 6, 28, 44], -284, 0, 0.9);
      inside(c, 'M-60,-60h120v70h-120Z', () => {
        for (let X = -52; X < 56; X += 13) {
          paint(c, O(X, -20, 2.6), '#c8848c', { ink: 0.7, pool: 1 });
          ink(c, `M${X + 3},-18q4,5 7,0`, 1.1, '#5b7f5f', 1);
        }
      });
      mir(c, () =>
        paint(c, 'M20,-326C34,-330 44,-318 42,-302C36,-296 28,-298 25,-304Z', '#f3ece2', {
          pool: 5,
          sc: '#7d83a6',
        }),
      );
      paint(
        c,
        'M-23,-324C-14,-308 14,-308 23,-324C27,-312 26,-304 24,-292L-24,-292C-26,-304 -27,-312 -23,-324Z',
        '#f3ece2',
        { pool: 5 },
      );
      paint(c, R(-24, -298, 48, 8), '#7f95bd', { pool: 2, ink: 1.1 });
      bow(c, 0, -294, 0.6, '#7f95bd');
    },
  },
  fringe: {
    slot: 'outfit',
    shop: 'marivelle',
    price: 36,
    box: [-54, -345, 108, 232],
    name: '1920s fringe dance dress',
    note: 'Every step arrives twice: once as you, once as fringe.',
    draw(c) {
      const p =
        'M-22,-322C-10,-300 10,-300 22,-322C28,-296 27,-250 34,-140L-34,-140C-27,-250 -28,-296 -22,-322Z';
      const r = rng(21);
      paint(c, p, '#3f3a4c', { sh: 'M8,-320L40,-320L40,-138L14,-138Z' });
      mir(c, () => ink(c, 'M20,-318L16,-334', 3, '#3f3a4c', 1));
      [-268, -232, -196, -160].forEach((y, k) => {
        const w = 26 + k * 3;
        for (let X = -w; X <= w; X += 3)
          ink(
            c,
            `M${X},${y}q${r() * 3 - 1.5},16 ${r() * 5 - 2.5 + X * 0.06},${32 + r() * 5}`,
            1.3,
            k % 2 ? '#d6b26a' : '#efd9a0',
            0.95,
          );
        ink(c, `M${-w - 1},${y}Q0,${y + 6} ${w + 1},${y}`, 2.4, '#b98a3f', 1);
      });
      ink(c, 'M0,-300L-11,-284L0,-270L11,-284Z', 1.8, '#d6b26a', 1);
    },
  },
  bias: {
    slot: 'outfit',
    shop: 'marivelle',
    price: 38,
    box: [-70, -345, 140, 352],
    long: 1,
    name: '1930s champagne satin gown',
    note: 'Cut on the bias, so it pours rather than hangs.',
    draw(c) {
      paint(
        c,
        'M-20,-262C-32,-225 -34,-190 -30,-140C-28,-90 -44,-40 -66,-3C-28,9 28,9 66,-3C44,-40 28,-90 30,-140C34,-190 32,-225 20,-262Z',
        '#e6cfa6',
        {
          pool: 12,
          sh: 'M8,-262C20,-190 12,-90 26,12L80,12L46,-262Z',
          sa: 0.22,
          hi: 'M-18,-245C-26,-190 -20,-110 -34,-30L-26,-30C-14,-110 -18,-190 -12,-245Z',
        },
      );
      ink(
        c,
        'M-26,-222C-6,-206 12,-206 28,-216M-24,-120C-20,-70 -34,-30 -42,2M22,-120C20,-70 26,-34 34,2M0,-130C2,-80 -4,-40 -6,4',
        1,
        INK,
        0.45,
      );
      paint(
        c,
        'M-22,-320C-14,-314 -8,-300 0,-290C8,-300 14,-314 22,-320C28,-310 27,-298 25,-288C22,-275 20,-268 20,-258L-20,-258C-20,-268 -22,-275 -25,-288C-27,-298 -28,-310 -22,-320Z',
        '#e6cfa6',
        { sh: BSH },
      );
      mir(c, () => ink(c, 'M21,-318L17,-334', 2.6, '#c7a873', 1));
      ink(c, 'M-16,-300C-8,-288 8,-288 16,-300', 1, INK, 0.5);
    },
  },
  opera: {
    slot: 'outfit',
    shop: 'marivelle',
    price: 45,
    box: [-104, -330, 208, 337],
    long: 1,
    name: '1950s grand opera gown',
    note: 'Garnet silk, one enormous bow, no apology.',
    draw(c) {
      gown(c, '#8e2f42', 100, -6);
      [-78, -48, -18, 20, 52, 82].forEach((x) =>
        ink(c, `M${x * 0.2},-252Q${x * 0.7},-160 ${x},-2`, 1.2, INK, 0.5),
      );
      inside(c, 'M-100,-262h200v270h-200Z', () =>
        ink(c, 'M-14,-246C-36,-180 -54,-90 -62,-6', 7, '#d98a92', 0.35),
      );
      paint(
        c,
        'M-25,-306C-16,-314 -8,-312 0,-304C8,-312 16,-314 25,-306C27,-298 26,-292 25,-288C22,-275 20,-268 20,-258L-20,-258C-20,-268 -22,-275 -25,-288C-26,-292 -27,-298 -25,-306Z',
        '#8e2f42',
        { sh: BSH },
      );
      bow(c, 0, -250, 1.7, '#b8475a');
    },
  },
  operacape: {
    slot: 'coat',
    shop: 'marivelle',
    price: 34,
    box: [-72, -345, 144, 256],
    name: 'Velvet opera cape',
    note: 'For arriving late on purpose.',
    cape: 1,
    draw(c) {
      mir(c, () => {
        paint(
          c,
          'M9,-338C34,-334 48,-314 55,-280C64,-220 66,-160 70,-98L20,-94C18,-180 15,-260 3,-322Z',
          '#4d3a66',
          {
            pool: 11,
            sh: 'M38,-326L74,-96L48,-96Z',
            hi: 'M16,-300L24,-110L29,-110L20,-300Z',
          },
        );
        paint(
          c,
          'M3,-324C14,-262 16,-180 18,-94L27,-95C25,-180 22,-262 10,-322Z',
          '#c9a35a',
          { pool: 2, ink: 1 },
        );
        paint(c, 'M0,-332C6,-348 22,-346 28,-333C22,-320 8,-318 0,-326Z', '#4d3a66', {
          pool: 4,
        });
      });
      paint(c, O(0, -327, 4.4), '#d6b26a', { pool: 2, ink: 1 });
      ink(c, 'M-2,-323l-3,16M2,-323l3,16', 1.6, '#d6b26a', 1);
    },
  },
  operagloves: {
    slot: 'gloves',
    shop: 'marivelle',
    price: 14,
    name: 'Long opera gloves',
    note: 'Ivory satin, past the elbow.',
    hand: '#f1e7d6',
    box: [-64, -302, 116, 110],
    draw(c) {
      gloves(c, '#f1e7d6', 1);
    },
  },
  frame: {
    slot: 'bag',
    shop: 'tournelle',
    price: 18,
    name: '1940s kiss-clasp handbag',
    note: 'Shuts with a click that ends conversations.',
    draw(c) {
      ink(c, 'M28,-196C30,-224 52,-224 54,-196', 4, '#2f2a33', 1);
      paint(
        c,
        'M20,-196C10,-184 10,-164 18,-161L64,-161C72,-164 72,-184 62,-196Z',
        '#3f4a3f',
        {
          pool: 8,
          sh: 'M46,-198L74,-190L70,-160L50,-160Z',
          hi: 'M20,-186L18,-170L22,-170L25,-188Z',
        },
      );
      [28, 41, 54].forEach((x) =>
        ink(
          c,
          `M${x},-190Q${x + (x - 41) * 0.2},-176 ${x + (x - 41) * 0.15},-165`,
          1,
          INK,
          0.5,
        ),
      );
      paint(c, R(19, -199, 44, 6), '#d6b26a', { pool: 2, ink: 1.1 });
      paint(c, O(38, -202, 3), '#d6b26a', { pool: 1, ink: 1 });
      paint(c, O(44, -202, 3), '#d6b26a', { pool: 1, ink: 1 });
    },
  },
  reticule: {
    slot: 'bag',
    shop: 'tournelle',
    price: 20,
    name: '1920s beaded evening purse',
    note: 'Big enough for a dance card and one mint.',
    draw(c) {
      ink(c, 'M30,-196C34,-216 48,-216 52,-196', 1.8, '#b98a3f', 1);
      const p = 'M24,-196L58,-196L55,-174L41,-163L27,-174Z';
      for (let x = 28; x <= 54; x += 2.6)
        ink(c, `M${x},${-163 - Math.abs(x - 41) * 0.8}v9`, 1.2, '#d6b26a', 1);
      paint(c, p, '#3f6f7a', { pool: 5 });
      inside(c, p, () => {
        speck(c, [24, -196, 34, 34], ['#e8f0ee', '#d6b26a', '#8fc0c4'], 70, 6);
        ink(c, 'M41,-192L51,-180L41,-168L31,-180Z', 1.8, '#f0d9a0', 1);
      });
      paint(c, R(23, -199, 36, 5), '#d6b26a', { pool: 1, ink: 1 });
    },
  },
  hatbox: {
    slot: 'bag',
    shop: 'tournelle',
    price: 14,
    name: 'Striped hatbox',
    note: 'Empty, but nobody needs to know.',
    draw(c) {
      ink(c, 'M22,-192C26,-222 56,-222 60,-192', 2.4, '#7b2632', 1);
      const p = 'M15,-190L67,-190L65,-164C50,-158 32,-158 17,-164Z';
      paint(c, p, '#f6efe2', { pool: 6 });
      inside(c, p, () =>
        [19, 31, 43, 55].forEach((x) => {
          c.globalAlpha = 0.8;
          c.fillStyle = '#c97f8a';
          c.fillRect(x, -192, 6, 36);
        }),
      );
      paint(
        c,
        'M13,-197C30,-203 52,-203 69,-197L69,-188C52,-183 30,-183 13,-188Z',
        '#c97f8a',
        { pool: 4 },
      );
      bow(c, 41, -194, 0.6, '#7b2632');
    },
  },
  doctor: {
    slot: 'bag',
    shop: 'tournelle',
    price: 24,
    name: '1890s leather travel bag',
    note: 'It has seen more railway stations than you have.',
    draw(c) {
      ink(c, 'M31,-203C32,-218 50,-218 51,-203', 4.4, '#4d2a20', 1);
      paint(
        c,
        'M22,-202L60,-202C68,-192 70,-176 69,-162L13,-162C12,-176 14,-192 22,-202Z',
        '#8a4632',
        {
          pool: 8,
          sh: 'M48,-204L72,-190L72,-160L52,-160Z',
          hi: 'M22,-190L18,-170L22,-170L27,-192Z',
        },
      );
      paint(c, R(20, -204, 42, 5), '#d6b26a', { pool: 1, ink: 1 });
      paint(c, 'M36,-200h10v14l-5,4l-5,-4Z', '#5c2c20', { pool: 2, ink: 1 });
      [16, 60].forEach((x) =>
        paint(c, R(x, -169, 6, 7), '#5c2c20', { pool: 1, ink: 0.9 }),
      );
    },
  },
  basket: {
    slot: 'bag',
    shop: 'tournelle',
    price: 12,
    name: 'Ribboned market basket',
    note: 'Holly on the way home, bread on the way out.',
    draw(c) {
      fir(
        c,
        [
          [24, -192],
          [32, -195],
          [41, -196],
          [50, -195],
          [58, -192],
        ],
        7,
        9,
      );
      ink(c, 'M18,-188C22,-228 60,-228 64,-188', 3.4, '#9a6d3c', 1);
      const p = 'M13,-189L69,-189L62,-160L20,-160Z';
      paint(c, p, '#d3a767', { pool: 6 });
      inside(c, p, () => {
        for (let y = -184; y < -160; y += 6) ink(c, `M12,${y}H70`, 1.2, '#7c522c', 0.7);
        for (let x = 16; x < 70; x += 6) ink(c, `M${x},-189V-160`, 1, '#7c522c', 0.5);
      });
      bow(c, 41, -186, 0.7, '#b5353f');
    },
  },
  tstrap: {
    slot: 'shoes',
    shop: 'lorette',
    price: 16,
    box: [-14, -30, 48, 32],
    name: '1920s T-strap dance shoes',
    note: 'They already know the Charleston.',
    draw(c) {
      heel(c, '#d8bd8b');
      ink(c, 'M-5,-19C0,-15 5,-17 8,-20M4,-16L13,-9', 2.6, '#a8803f', 1);
      paint(c, O(5, -17, 1.8), '#fff3cf', { pool: 1, ink: 0.7 });
    },
  },
  button: {
    slot: 'shoes',
    shop: 'lorette',
    price: 22,
    box: [-14, -70, 46, 72],
    name: '1890s button boots',
    note: 'Seven buttons a side. Leave early.',
    draw(c) {
      paint(
        c,
        'M-9,-64C-8,-44 -8,-26 -7,-9L-5,1L0,1L1,-5C8,-3 13,1 22,1C25,-6 18,-10 8,-14C7,-32 8,-48 10,-64C4,-60 -3,-60 -9,-64Z',
        '#3d3640',
        { pool: 5, hi: 'M-6,-56L-5,-20L-3,-20L-3,-56Z' },
      );
      paint(
        c,
        'M-9,-64C-3,-60 4,-60 10,-64C8,-48 7,-32 8,-14C2,-12 -3,-14 -7,-18C-8,-34 -8,-50 -9,-64Z',
        '#77687c',
        { pool: 4, ink: 1.1 },
      );
      [-56, -48, -40, -32, -24, -17].forEach((y) =>
        paint(c, O(5, y, 1.6), '#f2e4c4', { pool: 1, ink: 0.7 }),
      );
    },
  },
  brogue: {
    slot: 'shoes',
    shop: 'lorette',
    price: 18,
    box: [-14, -28, 48, 30],
    name: '1930s spectator lace-ups',
    note: 'Cream and conker brown. Very good at strolling.',
    draw(c) {
      paint(
        c,
        'M-7,-19C-9,-9 -8,-4 -7,1L0,1L1,-3L23,1C25,-5 17,-8 11,-11C8,-13 6,-16 6,-20C2,-16 -3,-16 -7,-19Z',
        '#f4eadb',
        { pool: 3, ink: 1.2 },
      );
      paint(c, 'M14,-9C20,-7 25,-5 23,1L13,-1C11,-4 12,-7 14,-9Z', '#7d4a2f', {
        pool: 2,
        ink: 1,
      });
      paint(c, 'M-7,-19C-9,-9 -8,-4 -7,1L-1,1C-2,-6 -2,-12 -2,-17Z', '#7d4a2f', {
        pool: 2,
        ink: 1,
      });
      ink(c, 'M3,-13L9,-10M5,-16L10,-12', 1.1, '#4d2a20', 1);
    },
  },
  satinpump: {
    slot: 'shoes',
    shop: 'lorette',
    price: 20,
    box: [-14, -28, 48, 30],
    name: '1950s emerald satin pumps',
    note: 'Dyed to match nothing and flatter everything.',
    draw(c) {
      heel(c, '#2f7a66');
      bow(c, 10, -10, 0.34, '#66a892');
    },
  },
  velvet: {
    slot: 'shoes',
    shop: 'lorette',
    price: 12,
    box: [-12, -24, 44, 26],
    name: 'Embroidered velvet slippers',
    note: 'Quiet enough to hear the snow.',
    draw(c) {
      paint(
        c,
        'M-6,-13C-8,-6 -7,-1 -5,1L22,1C23,-5 15,-9 7,-12C4,-9 -2,-9 -6,-13Z',
        '#5a3f78',
        { pool: 3, ink: 1.2 },
      );
      ink(c, 'M10,-7l2,3l3,-2M13,-7l-1,4l4,1', 1.1, '#ecc35f', 1);
    },
  },
  cameo: {
    slot: 'neck',
    shop: 'perdelune',
    price: 16,
    name: '1860s cameo on ribbon',
    note: 'No one is sure who she was. She looks pleased.',
    draw(c) {
      paint(
        c,
        'M-9,-344C-3,-341 3,-341 9,-344L9,-339C3,-336 -3,-336 -9,-339Z',
        '#7b2632',
        { pool: 1, ink: 0.9 },
      );
      paint(c, O(0, -327, 8, 10), '#d6b26a', { pool: 2, ink: 1 });
      paint(c, O(0, -327, 6, 8), '#c98f7a', { pool: 2, ink: 0.7 });
      c.fillStyle = '#fdf6ea';
      c.fill(
        P(
          'M-2,-332C2,-334 4,-331 3,-328L4,-326L2,-325C2,-322 3,-321 4,-320L-4,-320C-2,-323 -4,-328 -2,-332Z',
        ),
      );
    },
  },
  rope: {
    slot: 'neck',
    shop: 'perdelune',
    price: 22,
    box: [-30, -346, 60, 104],
    name: '1920s knotted bead rope',
    note: 'Long enough to swing, so swing it.',
    draw(c) {
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        pts.push([-12 + 10 * t, -334 + 44 * t], [12 - 10 * t, -334 + 44 * t]);
      }
      for (let i = 0; i <= 16; i++) {
        const u = (i / 16) * 6.283;
        pts.push([Math.sin(u) * 8 * (1 + 0.15 * Math.cos(u)), -270 - Math.cos(u) * 18]);
      }
      pts.forEach(([X, y], i) =>
        paint(c, O(X, y, 1.9), i % 5 ? '#f3e3ea' : '#7f95bd', { pool: 1, ink: 0.6 }),
      );
      paint(c, O(0, -289, 3), '#f3e3ea', { pool: 1, ink: 0.9 });
    },
  },
  sunburst: {
    slot: 'neck',
    shop: 'perdelune',
    price: 26,
    name: '1890s sunburst pendant',
    note: 'A small sun, for the shortest days.',
    draw(c) {
      ink(c, 'M-11,-337L0,-322L11,-337', 1.4, '#b98a3f', 1);
      for (let i = 0; i < 12; i++) {
        const u = i * 0.5236,
          l = i % 2 ? 9 : 13;
        ink(c, `M0,-315l${Math.cos(u) * l},${Math.sin(u) * l}`, 2.6, INK, 0.9);
        ink(c, `M0,-315l${Math.cos(u) * l},${Math.sin(u) * l}`, 1.5, '#ecc35f', 1);
      }
      paint(c, O(0, -315, 4.6), '#e8894a', { pool: 2, ink: 1 });
    },
  },
  drops: {
    slot: 'ear',
    shop: 'perdelune',
    price: 24,
    name: '1930s emerald drops',
    note: 'They sway a half-second after you do.',
    draw(c) {
      mir(c, () => {
        paint(c, O(25, -374, 2.4), '#f4f0e6', { pool: 1, ink: 0.8 });
        ink(c, 'M25,-371V-366', 1.4, '#8c8fa6', 1);
        paint(c, 'M21.5,-366h7l1.5,3v9l-5,5l-5,-5v-9Z', '#2f8a6a', {
          pool: 2,
          ink: 1,
          hi: 'M23,-364h2v10h-2Z',
        });
      });
    },
  },
  feather: {
    slot: 'hat',
    shop: 'perdelune',
    price: 26,
    name: '1920s feather headband',
    note: 'One plume, a lot of confidence.',
    box: [-38, -478, 80, 86],
    draw(c) {
      paint(c, 'M22,-404C14,-424 18,-452 34,-474C42,-456 40,-426 28,-404Z', '#f0e6da', {
        pool: 5,
        sc: '#7d83a6',
        sh: 'M30,-474L44,-450L28,-404Z',
      });
      ink(c, 'M25,-404C24,-428 28,-452 34,-470', 1.1);
      for (let i = 0; i < 9; i++)
        ink(
          c,
          `M${25 + i * 0.5},${-412 - i * 6}l${-6},${-5}M${25 + i * 0.5},${-412 - i * 6}l8,-5`,
          0.8,
          INK,
          0.45,
        );
      paint(
        c,
        'M-30,-398C-16,-413 16,-413 30,-398L30,-391C16,-406 -16,-406 -30,-391Z',
        '#38333a',
        { pool: 2, ink: 1.1 },
      );
      for (let x = -24; x <= 16; x += 6)
        paint(c, O(x, -403.5 + Math.abs(x) * 0.16, 1.6), '#f4dfa4', {
          pool: 1,
          ink: 0.6,
        });
      paint(c, O(24, -401, 6), '#d6b26a', { pool: 2, ink: 1 });
      paint(c, O(24, -401, 3), '#2f8a6a', { pool: 1, ink: 0.8 });
    },
  },
});
const glovePair = (col, len) => (c) => {
  for (const [x, turn] of [
    [-15, -0.12],
    [15, 0.14],
  ]) {
    c.save();
    c.translate(x, 0);
    c.rotate(turn);
    c.scale(x < 0 ? 1 : -1, 1);
    paint(
      c,
      `M-9,${len}L-9,2C-12,-8 -12,-16 -11,-28C-10,-33 -6,-33 -5.5,-28L-5,-34C-4,-39 0,-39 0.5,-34L1,-32C2,-37 6,-36 6.5,-31L7,-26C8,-30 11,-29 11.5,-25L11,-10C15,-16 20,-15 18,-10L10,4L9,${len}Z`,
      col,
      { pool: 5, sc: '#7d83a6', sh: `M3,-36L20,-30L12,${len}L3,${len}Z` },
    );
    ink(c, 'M-5.3,-28L-5,-15M0.7,-32L0.6,-15M6.7,-27L6,-14', 1, INK, 0.6);
    ink(c, `M-9,${len - 5}H9`, 1, INK, 0.5);
    c.restore();
  }
};
ITEMS.daygloves.icon = glovePair('#f6efe2', 16);
ITEMS.operagloves.icon = glovePair('#f1e7d6', 62);

const KNIT =
  'M-25,-330C-14,-321 14,-321 25,-330C33,-305 31,-270 34,-230C20,-223 -20,-223 -34,-230C-31,-270 -33,-305 -25,-330Z';
const KSH = 'M10,-335C20,-300 14,-260 14,-222L40,-222L40,-335Z';
const ribs = (c, d, y0, y1, w) =>
  inside(c, d, () => {
    for (let X = -w; X <= w; X += 4) ink(c, `M${X},${y0}V${y1}`, 0.9, INK, 0.35);
  });
const hips = (c, col) => {
  paint(
    c,
    'M-20,-263C-28,-245 -32,-222 -33,-196L-2,-196L0,-206L2,-196L33,-196C32,-222 28,-245 20,-263Z',
    col,
    { ink: 0, pool: 4, sh: 'M10,-263L36,-263L36,-196L16,-196Z', sa: 0.16 },
  );
  ink(
    c,
    'M-20,-263C-28,-245 -32,-222 -33,-196M20,-263C28,-245 32,-222 33,-196M0,-260V-206',
    1.3,
    INK,
    0.85,
  );
};
const suitIcon = (id) => (c) => {
  const it = ITEMS[id],
    w = it.wide;
  mir(c, () =>
    paint(
      c,
      `M2,-200L33,-200L${it.flare ? 34 : 19 + w * 4},-8L${it.flare ? 8 : 19 - w * 5},-8Z`,
      it.pants,
      {
        pool: 6,
        sh: 'M22,-200L36,-200L30,-6L22,-6Z',
        sa: 0.16,
      },
    ),
  );
  it.draw(c);
};
const suit = (id, o) => {
  ITEMS[id] = {
    slot: 'outfit',
    ...o,
    icon: suitIcon(id),
    iconBox: [-62, -345, 124, 342],
  };
};
suit('jeans', {
  shop: 'corbeline',
  style: 'casual',
  price: 18,
  pants: '#6d88a8',
  wide: 1.4,
  name: 'Cream knit & blue jeans',
  note: 'The outfit everyone actually wants to wear.',
  draw(c) {
    hips(c, '#6d88a8');
    limb(c, SL_R, 15, '#f3e9d8');
    limb(c, SL_L, 15, '#f3e9d8');
    paint(c, KNIT, '#f3e9d8', { sh: KSH });
    ribs(c, KNIT, -240, -222, 36);
    inside(c, KNIT, () =>
      [-16, 0, 16].forEach((x) => {
        for (let y = -312; y < -244; y += 11)
          ink(c, `M${x - 3},${y}q6,5 0,11M${x + 3},${y}q-6,5 0,11`, 1, '#8a765c', 0.6);
      }),
    );
    paint(
      c,
      'M-13,-337C-5,-331 5,-331 13,-337L15,-328C6,-321 -6,-321 -15,-328Z',
      '#f3e9d8',
      { pool: 3, ink: 1.1 },
    );
  },
});
suit('turtleneck', {
  shop: 'corbeline',
  style: 'casual',
  price: 22,
  pants: '#3d3a42',
  wide: 1.65,
  name: 'Oatmeal turtleneck & wide trousers',
  note: 'Looks like you own at least one good painting.',
  draw(c) {
    hips(c, '#3d3a42');
    limb(c, SL_R, 12, '#d9c5a6');
    limb(c, SL_L, 12, '#d9c5a6');
    paint(c, BOD, '#d9c5a6', { sh: BSH });
    paint(
      c,
      'M-10,-350C-4,-347 4,-347 10,-350L13,-329C5,-323 -5,-323 -13,-329Z',
      '#d9c5a6',
      { pool: 3, ink: 1.2 },
    );
    ink(c, 'M-10,-342C-4,-339 4,-339 10,-342', 1, INK, 0.5);
    paint(c, R(-22, -267, 44, 8), '#7a4f33', { pool: 2, ink: 1.1 });
    paint(c, R(-5, -268, 10, 10), '#d6b26a', { pool: 1, ink: 1 });
  },
});
suit('breton', {
  shop: 'corbeline',
  style: 'casual',
  price: 16,
  pants: '#f1e8d8',
  wide: 1.5,
  name: 'Striped top & ivory trousers',
  note: 'Sea air, even in December.',
  draw(c) {
    hips(c, '#f1e8d8');
    const p =
      'M-26,-327C-14,-322 14,-322 26,-327C30,-300 27,-270 29,-238C16,-233 -16,-233 -29,-238C-27,-270 -30,-300 -26,-327Z';
    limb(c, SL_R, 12, '#faf5ea');
    limb(c, SL_L, 12, '#faf5ea');
    for (const s of [SL_R, SL_L]) {
      c.save();
      c.setLineDash([2.6, 5.4]);
      c.lineWidth = 11.5;
      c.strokeStyle = '#3f4f78';
      c.stroke(P(s));
      c.restore();
    }
    paint(c, p, '#faf5ea', { sh: BSH });
    inside(c, p, () => {
      for (let y = -312; y < -234; y += 8.5)
        ink(c, `M-34,${y}Q0,${y + 4} 34,${y}`, 2.8, '#3f4f78', 0.95);
    });
    ink(c, p, 1.4);
  },
});
suit('tuxedo', {
  shop: 'marivelle',
  style: 'formal',
  price: 38,
  pants: '#f2ebdf',
  wide: 1.5,
  name: 'Ivory evening suit',
  note: 'For anyone who would rather lead the waltz.',
  draw(c) {
    hips(c, '#f2ebdf');
    limb(c, SL_R, 14, '#f2ebdf');
    limb(c, SL_L, 14, '#f2ebdf');
    c.fillStyle = '#2f2a33';
    c.fill(P('M-12,-318L12,-318L5,-272L-5,-272Z'));
    mir(c, () =>
      paint(
        c,
        'M9,-335C18,-331 27,-329 30,-325C33,-300 27,-275 27,-262C31,-245 33,-230 34,-212C22,-207 10,-210 2,-220L0,-272C8,-292 12,-312 9,-335Z',
        '#f2ebdf',
        { sh: 'M24,-328L38,-320L38,-208L26,-208Z', pool: 5 },
      ),
    );
    mir(c, () =>
      paint(c, 'M9,-336L22,-328L19,-306L1,-272C6,-296 9,-316 9,-336Z', '#c9bfb4', {
        pool: 3,
        ink: 1.1,
      }),
    );
    paint(c, O(2, -262, 2.6), '#2f2a33', { pool: 1, ink: 0.9 });
    mir(c, () => ink(c, 'M14,-238L27,-240', 1.3));
  },
});
Object.assign(ITEMS, {
  midi: {
    slot: 'outfit',
    shop: 'corbeline',
    style: 'casual',
    price: 20,
    box: [-64, -345, 128, 260],
    name: 'White shirt & pleated midi',
    note: 'Crisp on top, breezy below.',
    draw(c) {
      paint(
        c,
        'M-20,-262C-30,-220 -42,-160 -52,-96L-41,-90L-30,-95L-18,-89L-6,-94L6,-89L18,-94L30,-89L41,-94L52,-96C42,-160 30,-220 20,-262Z',
        '#8ba287',
        { pool: 10, sh: 'M6,-262C16,-200 20,-140 22,-88L60,-88L36,-262Z', sa: 0.22 },
      );
      [-41, -30, -18, -6, 6, 18, 30, 41].forEach((x) =>
        ink(c, `M${x * 0.42},-256L${x},-94`, 1, INK, 0.5),
      );
      limb(c, SL_R, 13, '#fbf8f0');
      limb(c, SL_L, 13, '#fbf8f0');
      paint(c, BOD, '#fbf8f0', { sh: BSH, sc: '#7d83a6' });
      mir(c, () =>
        paint(c, 'M0,-322L7,-338L18,-331L13,-315Z', '#fbf8f0', { pool: 2, ink: 1.1 }),
      );
      ink(c, 'M0,-321V-262', 1.1);
      [-310, -297, -284, -271].forEach((y) =>
        paint(c, O(3, y, 1.5), '#cfc6b6', { pool: 1, ink: 0.7 }),
      );
      paint(c, R(-21, -266, 42, 7), '#7a4f33', { pool: 2, ink: 1.1 });
    },
  },
  knitdress: {
    slot: 'outfit',
    shop: 'corbeline',
    style: 'casual',
    price: 20,
    box: [-62, -350, 124, 200],
    name: 'Caramel sweater dress',
    note: 'A blanket with excellent posture.',
    draw(c) {
      const p =
        'M-25,-330C-14,-321 14,-321 25,-330C31,-300 25,-272 27,-252C34,-225 37,-195 38,-160C14,-153 -14,-153 -38,-160C-37,-195 -34,-225 -27,-252C-25,-272 -31,-300 -25,-330Z';
      limb(c, SL_R, 15, '#c0834f');
      limb(c, SL_L, 15, '#c0834f');
      paint(c, p, '#c0834f', {
        pool: 9,
        sh: 'M12,-335C20,-280 18,-200 18,-150L44,-150L44,-335Z',
      });
      ribs(c, p, -172, -154, 40);
      paint(
        c,
        'M-13,-348C-5,-343 5,-343 13,-348L16,-327C6,-319 -6,-319 -16,-327Z',
        '#c0834f',
        { pool: 4, ink: 1.2 },
      );
      ink(c, 'M-26,-255C-10,-249 10,-249 26,-255', 1.1, INK, 0.5);
    },
  },
  camel: {
    slot: 'coat',
    shop: 'corbeline',
    style: 'casual',
    price: 32,
    name: 'Camel wrap coat',
    note: 'Belted, generous, unbothered by weather.',
    box: [-68, -345, 136, 242],
    draw(c) {
      limb(c, SL_R, 17, '#cba070');
      limb(c, SL_L, 17, '#cba070');
      paint(
        c,
        'M-10,-336C-24,-331 -32,-328 -36,-318C-32,-300 -27,-280 -25,-262C-34,-215 -42,-165 -46,-108C-16,-100 18,-100 46,-108C42,-165 34,-215 25,-262C27,-280 32,-300 36,-318C32,-328 24,-331 10,-336L2,-300Z',
        '#cba070',
        { pool: 12, sh: 'M20,-330L48,-318L50,-104L24,-104L16,-262Z' },
      );
      ink(c, 'M2,-300C8,-280 12,-268 12,-262C14,-210 18,-160 18,-103', 1.3);
      paint(c, 'M-10,-338L-25,-327L-19,-311L-23,-305L4,-276L3,-300Z', '#d8b184', {
        pool: 4,
        ink: 1.2,
      });
      paint(c, 'M10,-338L25,-327L20,-311L23,-305L4,-276L-1,-304Z', '#d8b184', {
        pool: 4,
        ink: 1.2,
      });
      paint(c, R(-27, -267, 54, 10), '#b98a58', { pool: 3, ink: 1.2 });
      paint(c, 'M6,-268L16,-266L22,-226L13,-224Z', '#b98a58', { pool: 2, ink: 1.1 });
      paint(c, 'M4,-268L10,-258L-3,-232L-9,-237Z', '#b98a58', { pool: 2, ink: 1.1 });
      mir(c, () => ink(c, 'M24,-226L34,-208', 1.4));
    },
  },
  blazer: {
    slot: 'coat',
    shop: 'corbeline',
    style: 'casual',
    price: 24,
    name: 'Dove-grey blazer',
    note: 'Improves whatever it is standing next to.',
    box: [-64, -345, 128, 146],
    draw(c) {
      limb(c, SL_R, 15, '#a9a6b0');
      limb(c, SL_L, 15, '#a9a6b0');
      mir(c, () => {
        paint(
          c,
          'M9,-336C20,-331 31,-328 35,-319C32,-298 28,-280 27,-264C32,-244 36,-222 37,-204C28,-200 16,-202 7,-208C10,-240 9,-262 7,-280Z',
          '#a9a6b0',
          { pool: 6, sh: 'M27,-326L42,-316L42,-200L29,-200Z' },
        );
        paint(c, 'M9,-337L23,-327L15,-316L19,-310L6,-276L5,-312Z', '#bbb8c1', {
          pool: 3,
          ink: 1.1,
        });
        ink(c, 'M16,-232L31,-235', 1.4);
      });
      paint(c, O(8, -262, 2.4), '#5a5463', { pool: 1, ink: 0.9 });
    },
  },
  scarf: {
    slot: 'neck',
    shop: 'corbeline',
    style: 'casual',
    price: 12,
    name: 'Plaid wool scarf',
    note: 'Long enough to share.',
    box: [-28, -350, 56, 104],
    draw(c) {
      const one = (p) => {
        paint(c, p, '#a8434f', { pool: 4 });
        inside(c, p, () => {
          for (let i = -30; i < 32; i += 9) {
            ink(c, `M${i},-352V-240`, 2, '#f3e4c8', 0.6);
            ink(c, `M-32,${-300 + i * 1.7}h64`, 2, '#3f4f78', 0.6);
          }
        });
      };
      for (let x = 6; x <= 20; x += 2.6) ink(c, `M${x},-258v9`, 1.2, '#a8434f', 1);
      one('M4,-324L20,-326L21,-257L5,-257Z');
      one('M-19,-346C-8,-338 8,-338 19,-346L23,-326C10,-314 -10,-314 -23,-326Z');
    },
  },
  beanie: {
    slot: 'hat',
    shop: 'corbeline',
    style: 'casual',
    price: 10,
    name: 'Pompom beanie',
    note: 'The pompom is doing most of the work.',
    box: [-36, -470, 72, 80],
    draw(c) {
      const p = 'M-31,-400C-34,-432 -18,-446 0,-446C18,-446 34,-432 31,-400Z',
        b = 'M-34,-412C-16,-423 16,-423 34,-412L33,-396C16,-407 -16,-407 -33,-396Z';
      paint(c, O(0, -455, 11), '#f6efe2', { pool: 5, sc: '#7d83a6' });
      for (let i = 0; i < 14; i++)
        ink(
          c,
          `M${Math.cos(i * 0.45) * 5},${-455 + Math.sin(i * 0.45) * 5}l${Math.cos(i * 0.45) * 5},${Math.sin(i * 0.45) * 5}`,
          0.8,
          INK,
          0.4,
        );
      paint(c, p, '#6d8fae', { pool: 7 });
      ribs(c, p, -446, -396, 32);
      paint(c, b, '#86a6c2', { pool: 4 });
      ribs(c, b, -424, -394, 34);
    },
  },
  tote: {
    slot: 'bag',
    shop: 'tournelle',
    style: 'casual',
    price: 16,
    name: 'Everyday leather tote',
    note: 'Swallows a book, a baguette and your keys.',
    box: [8, -232, 66, 84],
    draw(c) {
      ink(c, 'M30,-194C30,-234 52,-234 52,-194', 3.4, '#6d4527', 1);
      paint(c, 'M13,-196L69,-196L64,-150L18,-150Z', '#b87d4b', {
        pool: 8,
        sh: 'M50,-198L72,-198L68,-148L52,-148Z',
        hi: 'M19,-190L23,-156L27,-156L24,-190Z',
      });
      ink(c, 'M16,-190H66', 1, '#f0d9b0', 0.9);
      paint(c, R(36, -190, 10, 13), '#8f5a33', { pool: 2, ink: 1 });
    },
  },
  bucket: {
    slot: 'bag',
    shop: 'tournelle',
    style: 'casual',
    price: 16,
    name: 'Sage bucket bag',
    note: 'Drawstring, tassel, no nonsense.',
    draw(c) {
      ink(c, 'M24,-190C24,-228 58,-228 58,-190', 2.8, '#55684f', 1);
      paint(
        c,
        'M20,-194C28,-189 34,-198 41,-192C48,-198 54,-189 62,-194L65,-164C52,-158 30,-158 17,-164Z',
        '#93a888',
        { pool: 7, sh: 'M48,-196L68,-196L68,-158L52,-158Z' },
      );
      ink(c, 'M19,-183C32,-179 50,-179 63,-183', 1.8, '#55684f', 1);
      [30, 41, 52].forEach((x) =>
        paint(c, O(x, -181, 1.8), '#d6b26a', { pool: 1, ink: 0.7 }),
      );
      ink(c, 'M36,-181V-170M36,-170l-3,9M36,-170v10M36,-170l3,9', 1.6, '#55684f', 1);
    },
  },
  sneaker: {
    slot: 'shoes',
    shop: 'lorette',
    style: 'casual',
    price: 12,
    box: [-14, -28, 46, 30],
    name: 'White sneakers',
    note: 'Clean for one glorious day.',
    draw(c) {
      paint(
        c,
        'M-7,-20C-9,-12 -9,-6 -8,-3L23,-3C24,-9 17,-11 11,-14C8,-16 7,-19 6,-21C2,-17 -3,-17 -7,-20Z',
        '#faf7f0',
        { pool: 3, ink: 1.2, sc: '#7d83a6' },
      );
      paint(c, 'M-9,-4L24,-4L23,1.5L-8,1.5Z', '#e4dccf', { pool: 1, ink: 1.1 });
      ink(c, 'M6,-14l5,-1M9,-11l5,-1.4M12,-8.6l5,-1.4', 1.2, '#7d83a6', 1);
      paint(c, 'M-8,-17L-3,-17L-4,-9L-9,-9Z', '#b5404b', { pool: 1, ink: 0.8 });
    },
  },
  loafer: {
    slot: 'shoes',
    shop: 'lorette',
    style: 'casual',
    price: 14,
    box: [-14, -24, 46, 26],
    name: 'Chestnut loafers',
    note: 'Sensible, and quietly proud of it.',
    draw(c) {
      paint(
        c,
        'M-7,-15C-9,-8 -8,-3 -7,1L0,1L1,-2L23,1C25,-5 18,-9 10,-12C7,-13 6,-14 6,-16C2,-12 -3,-12 -7,-15Z',
        '#7d4a2f',
        { pool: 3, ink: 1.2, hi: 'M12,-9L20,-5L19,-3L11,-7Z' },
      );
      paint(c, 'M4,-12L13,-9L12,-4L2,-7Z', '#96603f', { pool: 1, ink: 0.9 });
      ink(c, 'M6,-9L10,-7.6', 1.5, '#3f2317', 1);
    },
  },
  ankle: {
    slot: 'shoes',
    shop: 'lorette',
    style: 'casual',
    price: 18,
    box: [-14, -42, 46, 44],
    name: 'Black ankle boots',
    note: 'Go with everything. Go everywhere.',
    draw(c) {
      paint(
        c,
        'M-9,-36C-8,-26 -8,-16 -8,-8L-6,1L0,1L1,-4C8,-3 13,1 22,1C25,-6 18,-10 8,-14C7,-22 8,-30 9,-36C4,-32 -3,-32 -9,-36Z',
        '#38333a',
        { pool: 4, ink: 1.2, hi: 'M-5,-30L-4,-14L-2,-14L-2,-30Z' },
      );
      paint(c, 'M1,-34L7,-35L6,-19L1,-20Z', '#5a5463', { pool: 1, ink: 0.8 });
    },
  },
  hoops: {
    slot: 'ear',
    shop: 'perdelune',
    style: 'casual',
    price: 10,
    name: 'Gold hoops',
    note: 'Small effort, large result.',
    draw(c) {
      mir(c, () => {
        ink(c, O(26, -365, 6), 3.4, INK, 0.9);
        ink(c, O(26, -365, 6), 1.8, '#e2b64f', 1);
      });
    },
  },
  disc: {
    slot: 'neck',
    shop: 'perdelune',
    style: 'casual',
    price: 12,
    name: 'Fine chain & gold disc',
    note: 'Barely there, always noticed.',
    draw(c) {
      ink(c, 'M-12,-337C-9,-322 -4,-315 0,-313C4,-315 9,-322 12,-337', 1.6, '#c79a43', 1);
      paint(c, O(0, -309, 4.6), '#ecc35f', { pool: 2, ink: 1 });
    },
  },
  navy: {
    slot: 'outfit',
    shop: 'marivelle',
    style: 'formal',
    price: 40,
    box: [-86, -335, 172, 342],
    long: 1,
    name: 'Midnight off-shoulder gown',
    note: 'The colour the sky goes just before the bells.',
    draw(c) {
      gown(c, '#33426e', 80);
      [-58, -32, -6, 24, 48, 66].forEach((x) =>
        ink(c, `M${x * 0.22},-252Q${x * 0.6},-150 ${x},0`, 1.1, INK, 0.5),
      );
      inside(c, 'M-80,-262h160v262h-160Z', () => {
        const r = rng(14);
        for (let i = 0; i < 90; i++) {
          const y = -90 + r() * 90;
          c.fillStyle = '#e8d9a8';
          c.globalAlpha = 0.4 + r() * 0.5;
          c.fillRect((r() * 2 - 1) * (50 + (y + 90) * 0.3), y, 1.8, 1.8);
        }
        c.globalAlpha = 1;
      });
      paint(c, BOD, '#33426e', { sh: BSH });
      paint(c, 'M-24,-328C-14,-318 14,-318 24,-328L22,-318L-22,-318Z', '#33426e', {
        ink: 0,
      });
      paint(
        c,
        'M-41,-311C-34,-324 -16,-322 0,-315C16,-322 34,-324 41,-311C41,-302 38,-296 34,-294C20,-303 8,-303 0,-300C-8,-303 -20,-303 -34,-294C-38,-296 -41,-302 -41,-311Z',
        '#46588c',
        { pool: 4 },
      );
    },
  },
  column: {
    slot: 'outfit',
    shop: 'marivelle',
    style: 'formal',
    price: 34,
    box: [-56, -345, 112, 352],
    long: 1,
    name: 'Black one-shoulder gown',
    note: 'One line, drawn once, and correct.',
    draw(c) {
      gown(c, '#38333a', 44);
      folds(c, [-26, 0, 26], -240, 0);
      inside(c, 'M-60,-262h120v270h-120Z', () =>
        ink(c, 'M-15,-248C-24,-160 -26,-80 -28,0', 5, '#8b8794', 0.4),
      );
      paint(
        c,
        'M-25,-305C-10,-306 6,-320 14,-337L27,-330C30,-312 27,-298 25,-288C22,-275 20,-268 20,-258L-20,-258C-20,-268 -22,-275 -25,-288Z',
        '#38333a',
        { sh: BSH },
      );
      ink(
        c,
        'M-20,-268C-4,-284 12,-300 20,-326M-18,-262C0,-276 16,-290 24,-308',
        1,
        '#8b8794',
        0.6,
      );
      paint(c, O(20, -330, 4.5), '#d6b26a', { pool: 2, ink: 1 });
    },
  },
  wrapvelvet: {
    slot: 'outfit',
    shop: 'marivelle',
    style: 'formal',
    price: 28,
    box: [-66, -345, 132, 252],
    name: 'Burgundy velvet wrap dress',
    note: 'Dinner at eight, stories until two.',
    draw(c) {
      paint(
        c,
        'M-20,-262C-32,-220 -44,-160 -50,-104C-28,-94 -4,-94 12,-102C22,-98 38,-100 50,-108C44,-160 32,-220 20,-262Z',
        '#7b2c40',
        {
          pool: 11,
          sh: 'M10,-262C22,-200 26,-140 26,-96L58,-96L40,-262Z',
          sa: 0.24,
          hi: 'M-16,-248L-34,-112L-27,-110L-11,-248Z',
        },
      );
      ink(c, 'M8,-258C20,-200 18,-150 12,-102', 1.4);
      limb(c, SL_R, 12, '#7b2c40');
      limb(c, SL_L, 12, '#7b2c40');
      paint(
        c,
        'M-24,-329L-11,-333C-6,-312 0,-298 4,-290C10,-304 12,-318 11,-333L24,-329C30,-312 27,-298 25,-288C22,-275 20,-268 20,-258L-20,-258C-20,-268 -22,-275 -25,-288C-27,-298 -30,-312 -24,-329Z',
        '#7b2c40',
        { sh: BSH },
      );
      ink(c, 'M4,-290L-18,-262', 1.3);
      bow(c, -14, -259, 0.7, '#97405a');
    },
  },
  cocktail: {
    slot: 'outfit',
    shop: 'marivelle',
    style: 'formal',
    price: 30,
    box: [-58, -345, 116, 214],
    name: 'Silver pleated cocktail dress',
    note: 'Catches the light and refuses to give it back.',
    draw(c) {
      paint(
        c,
        'M-20,-262C-30,-230 -42,-180 -48,-138L-38,-133L-28,-138L-18,-132L-8,-137L2,-132L12,-137L22,-132L32,-137L40,-133L48,-138C42,-180 30,-230 20,-262Z',
        '#c3c6d6',
        { pool: 10, sh: 'M8,-262C18,-210 22,-160 22,-130L56,-130L36,-262Z' },
      );
      for (let x = -42; x < 46; x += 6)
        ink(
          c,
          `M${x * 0.42},-256L${x},-137`,
          0.9,
          x % 12 ? '#fffdf6' : INK,
          x % 12 ? 0.9 : 0.5,
        );
      paint(c, HIGH, '#c3c6d6', { sh: BSH });
      inside(c, HIGH, () => {
        for (let x = -26; x < 28; x += 6)
          ink(c, `M${x * 0.5},-338L${x},-258`, 0.9, INK, 0.35);
      });
      paint(c, R(-21, -264, 42, 7), '#8086a6', { pool: 2, ink: 1.1 });
    },
  },
  clutch: {
    slot: 'bag',
    shop: 'tournelle',
    style: 'formal',
    price: 18,
    name: 'Gold satin clutch',
    note: 'Lipstick, ticket, nerve.',
    box: [12, -216, 58, 40],
    draw(c) {
      paint(c, 'M17,-209L65,-209L63,-181L19,-181Z', '#d9b765', {
        pool: 6,
        sh: 'M48,-210L68,-210L66,-180L50,-180Z',
        hi: 'M22,-204L23,-186L27,-186L26,-204Z',
      });
      ink(c, 'M17,-208L41,-193L65,-208', 1.4);
      paint(c, O(41, -193, 3.6), '#f4efe6', { pool: 1, ink: 1 });
    },
  },
  stiletto: {
    slot: 'shoes',
    shop: 'lorette',
    style: 'formal',
    price: 18,
    box: [-14, -28, 48, 30],
    name: 'Black evening heels',
    note: 'Bring the flats too. No one will tell.',
    draw(c) {
      heel(c, '#38333a');
      ink(c, 'M12,-7L18,-4', 1.4, '#8b8794', 0.8);
    },
  },
  sandal: {
    slot: 'shoes',
    shop: 'lorette',
    style: 'formal',
    price: 22,
    box: [-14, -30, 48, 32],
    name: 'Silver strappy sandals',
    note: 'Mostly air, some sparkle.',
    draw(c) {
      paint(
        c,
        'M-6,-8L-4,0L-1,0L1,-6C6,-5 10,0 16,1L24,1L24,-1L15,-2C9,-5 4,-9 -4,-11Z',
        '#aeb3c8',
        { pool: 2, ink: 1.1 },
      );
      ink(
        c,
        'M-6,-20C-1,-16 4,-16 7,-19M-6,-20L-5,-9M9,-9C13,-9 17,-7 19,-2M14,-8C10,-6 9,-5 9,-4',
        3,
        INK,
        0.8,
      );
      ink(
        c,
        'M-6,-20C-1,-16 4,-16 7,-19M-6,-20L-5,-9M9,-9C13,-9 17,-7 19,-2M14,-8C10,-6 9,-5 9,-4',
        1.7,
        '#d5d9e6',
        1,
      );
    },
  },
  crystal: {
    slot: 'neck',
    shop: 'perdelune',
    style: 'formal',
    price: 34,
    name: 'Ice-crystal collar',
    note: 'Worn once a year, remembered all year.',
    draw(c) {
      ink(c, 'M-13,-336C-9,-324 9,-324 13,-336', 2, '#8c8fa6', 1);
      for (let i = 0; i < 7; i++) {
        const u = Math.PI * (0.1 + (0.8 * i) / 6),
          l = 6 + 4 * Math.sin(u),
          X = Math.cos(u) * 14,
          y = -337 + Math.sin(u) * 12;
        paint(
          c,
          `M${X},${y - 2}L${X + 3},${y + l * 0.4}L${X},${y + l}L${X - 3},${y + l * 0.4}Z`,
          i % 2 ? '#dcebf5' : '#b9cfe6',
          { pool: 1, ink: 0.9 },
        );
      }
    },
  },
});

const CAMI =
  'M-23,-309C-15,-313 -8,-308 0,-303C8,-308 15,-313 23,-309C27,-300 26,-293 25,-288C22,-275 20,-268 20,-258L-20,-258C-20,-268 -22,-275 -25,-288C-26,-293 -27,-300 -23,-309Z';
const TANK =
  'M-20,-331C-17,-314 -9,-306 0,-306C9,-306 17,-314 20,-331L27,-328C25,-312 27,-298 25,-288C22,-275 20,-268 20,-258L-20,-258C-20,-268 -22,-275 -25,-288C-27,-298 -25,-312 -27,-328Z';
const MIDI =
  'M-20,-262C-34,-225 -42,-160 -50,-98C-28,-88 28,-88 50,-98C42,-160 34,-225 20,-262Z';
const straps = (c, col) =>
  mir(c, () => {
    ink(c, 'M20,-310L17,-333', 3.4, INK, 0.85);
    ink(c, 'M20,-310L17,-333', 1.8, col, 1);
  });
const lace = (c, d, col) => {
  ink(c, d, 4.6, INK, 0.7);
  ink(c, d, 3, col, 1);
  c.save();
  c.setLineDash([1.4, 3]);
  c.lineWidth = 1.4;
  c.strokeStyle = INK;
  c.globalAlpha = 0.45;
  c.stroke(P(d));
  c.restore();
};
suit('pinkcami', {
  shop: 'corbeline',
  style: 'chic',
  price: 20,
  pants: '#7f97b0',
  wide: 1.3,
  flare: 1,
  name: 'Pink cami & flared jeans',
  note: 'For sitting on steps and looking at buses.',
  draw(c) {
    hips(c, '#7f97b0');
    ink(c, 'M-22,-250C-12,-246 12,-246 22,-250', 1, INK, 0.5);
    paint(c, O(0, -254, 2), '#d6b26a', { pool: 1, ink: 0.8 });
    straps(c, '#e6a3ac');
    const p = CAMI.replace(/-258/g, '-248');
    paint(c, p, '#eab0b6', { sh: BSH });
    lace(c, 'M-22,-309C-15,-312 -8,-307 0,-302C8,-307 15,-312 22,-309', '#fbf3ec');
    [-14, 0, 14].forEach((x) =>
      ink(c, `M${x},-288Q${x * 0.9},-268 ${x},-250`, 0.8, INK, 0.3),
    );
    bow(c, 0, -299, 0.42, '#c4737f');
  },
});
suit('dotblouse', {
  shop: 'corbeline',
  style: 'chic',
  price: 24,
  pants: '#38333a',
  wide: 1.15,
  name: 'Polka-dot blouse & black trousers',
  note: 'Three dots of mischief to every one of manners.',
  draw(c) {
    hips(c, '#38333a');
    limb(c, SL_R, 14, '#fbf6ec');
    limb(c, SL_L, 14, '#fbf6ec');
    for (const s of [SL_R, SL_L])
      for (const [d, o] of [
        [11, 0],
        [11, 5.5],
      ]) {
        c.save();
        c.lineCap = 'round';
        c.setLineDash([0.1, d]);
        c.lineDashOffset = o;
        c.lineWidth = 3.4;
        c.strokeStyle = '#38333a';
        c.translate(o ? 3 : -3, 0);
        c.stroke(P(s));
        c.restore();
      }
    paint(c, BOD, '#fbf6ec', { sh: BSH, sc: '#7d83a6' });
    dots(c, BOD, '#38333a', 10, 1.9);
    ink(c, BOD, 1.4);
    paint(
      c,
      'M-11,-342C-4,-338 4,-338 11,-342L13,-329C5,-323 -5,-323 -13,-329Z',
      '#38333a',
      { pool: 2, ink: 1.1 },
    );
    bow(c, 0, -326, 0.9, '#38333a');
    ink(c, 'M-20,-260L20,-260', 2.4);
  },
});
suit('lounge', {
  shop: 'corbeline',
  style: 'chic',
  price: 14,
  pants: '#f6ddda',
  wide: 1.55,
  stripes: '#d98a93',
  name: 'Lace cami & striped lounge set',
  note: 'Technically pyjamas. Nobody needs to know.',
  draw(c) {
    hips(c, '#f6ddda');
    const hp = 'M-20,-263C-28,-245 -32,-222 -33,-196L33,-196C32,-222 28,-245 20,-263Z';
    inside(c, hp, () => {
      for (let x = -30; x < 34; x += 7)
        ink(c, `M${x * 0.75},-263L${x},-196`, 2, '#d98a93', 0.9);
    });
    straps(c, '#fbf6ec');
    paint(c, CAMI, '#fbf6ec', { sh: BSH, sc: '#7d83a6' });
    lace(c, 'M-22,-309C-15,-312 -8,-307 0,-302C8,-307 15,-312 22,-309', '#ffffff');
    bow(c, 0, -256, 0.6, '#d98a93');
  },
});
Object.assign(ITEMS, {
  dotskirt: {
    slot: 'outfit',
    shop: 'corbeline',
    style: 'chic',
    price: 22,
    box: [-62, -345, 124, 256],
    name: 'Black tank & polka-dot skirt',
    note: 'Coffee first. Then the whole afternoon.',
    draw(c) {
      paint(c, MIDI, '#fbf3e4', {
        pool: 10,
        sc: '#7d83a6',
        sh: 'M10,-262C24,-200 26,-140 28,-86L60,-86L40,-262Z',
      });
      dots(c, MIDI, '#38333a', 13, 2.3);
      [-28, -4, 22].forEach((x) =>
        ink(c, `M${x * 0.4},-256Q${x * 0.8},-170 ${x},-92`, 1, INK, 0.4),
      );
      ink(c, MIDI, 1.4);
      paint(c, TANK, '#38333a', { hi: 'M-15,-300L-17,-272L-12,-272Z' });
    },
  },
  leather: {
    slot: 'outfit',
    shop: 'corbeline',
    style: 'chic',
    price: 28,
    tights: 1,
    box: [-62, -352, 124, 184],
    name: 'Black jacket & leather mini',
    note: 'Comes with sheer tights and somewhere to be.',
    draw(c) {
      paint(c, MINI, '#6b4335', {
        sh: 'M12,-262L42,-262L42,-170L18,-170Z',
        hi: 'M-26,-232L-31,-186L-24,-184L-19,-232Z',
      });
      limb(c, SL_R, 16, '#35303a');
      limb(c, SL_L, 16, '#35303a');
      paint(
        c,
        'M-20,-262C-28,-246 -36,-228 -42,-212C-34,-206 -30,-214 -22,-208C-14,-203 -8,-213 0,-206C8,-203 14,-213 22,-208C30,-204 34,-212 42,-212C36,-228 28,-246 20,-262Z',
        '#35303a',
        { pool: 5, hi: 'M-14,-252L-28,-216L-22,-216Z' },
      );
      paint(c, BOD, '#35303a', { hi: 'M-15,-312L-18,-280L-12,-280Z' });
      paint(
        c,
        'M-11,-350C-4,-346 4,-346 11,-350L15,-328C6,-321 -6,-321 -15,-328Z',
        '#35303a',
        { pool: 3, ink: 1.2 },
      );
      ink(c, 'M0,-326V-212', 1, '#8b8794', 0.7);
      paint(c, R(-22, -267, 44, 9), '#1f1b22', { pool: 2, ink: 1.1 });
      paint(c, O(0, -262.5, 5), '#d6b26a', { pool: 1, ink: 1 });
    },
  },
  slip: {
    slot: 'outfit',
    shop: 'marivelle',
    style: 'chic',
    price: 24,
    box: [-50, -340, 100, 214],
    name: 'Rose lace slip dress',
    note: 'Hangs on the wardrobe door just to be admired.',
    draw(c) {
      const p =
        'M-20,-262C-30,-225 -36,-180 -41,-140C-20,-132 20,-132 41,-140C36,-180 30,-225 20,-262Z';
      paint(c, p, '#efb3bd', {
        pool: 10,
        sh: 'M10,-262C20,-200 20,-160 22,-130L50,-130L36,-262Z',
        sa: 0.2,
      });
      folds(c, [-24, -4, 20], -252, -142, 0.9);
      lace(c, 'M-40,-141C-20,-133 20,-133 40,-141', '#fbeef0');
      lace(c, 'M-38,-152C-20,-145 20,-145 38,-152', '#fbeef0');
      straps(c, '#efb3bd');
      paint(c, CAMI, '#efb3bd', { sh: BSH, sa: 0.2 });
      lace(c, 'M-22,-309C-15,-312 -8,-307 0,-302C8,-307 15,-312 22,-309', '#fbeef0');
      lace(c, 'M-20,-260Q0,-255 20,-260', '#fbeef0');
      bow(c, 0, -299, 0.45, '#c4737f');
    },
  },
  dothalter: {
    slot: 'outfit',
    shop: 'marivelle',
    style: 'chic',
    price: 28,
    box: [-66, -345, 132, 200],
    name: 'Black polka-dot halter dress',
    note: 'Flirts with the wind and usually wins.',
    draw(c) {
      const p =
          'M-20,-262C-32,-235 -48,-195 -58,-158C-48,-148 -40,-158 -29,-150C-18,-144 -10,-156 0,-148C10,-144 18,-156 29,-150C40,-146 48,-156 58,-158C48,-195 32,-235 20,-262Z',
        t =
          'M-9,-339L-3,-338L0,-316L3,-338L9,-339L23,-300C26,-294 25,-290 25,-288C22,-275 20,-268 20,-258L-20,-258C-20,-268 -22,-275 -25,-288C-25,-290 -26,-294 -23,-300Z';
      paint(c, p, '#35303a', { pool: 10 });
      dots(c, p, '#fbf3e4', 13, 2.3);
      [-34, -12, 14, 36].forEach((x) =>
        ink(c, `M${x * 0.4},-255L${x},-154`, 1.2, '#8b8794', 0.5),
      );
      paint(c, t, '#35303a');
      dots(c, t, '#fbf3e4', 11, 1.8);
      paint(c, R(-21, -265, 42, 8), '#c23c49', { pool: 2, ink: 1.1 });
      bow(c, 13, -261, 0.6, '#c23c49');
    },
  },
  dotmaxi: {
    slot: 'outfit',
    shop: 'marivelle',
    style: 'chic',
    price: 32,
    box: [-62, -345, 124, 352],
    long: 1,
    name: 'Chocolate polka-dot silk dress',
    note: 'Long, liquid, and very good at staircases.',
    draw(c) {
      const p =
          'M-20,-262C-32,-215 -30,-130 -34,-90C-40,-50 -48,-24 -58,-3C-26,8 26,8 58,-3C48,-24 40,-50 34,-90C30,-130 32,-215 20,-262Z',
        t =
          'M-24,-328L-14,-333C-8,-316 -2,-306 0,-302C2,-306 8,-316 14,-333L24,-328C29,-312 27,-298 25,-288C22,-275 20,-268 20,-258L-20,-258C-20,-268 -22,-275 -25,-288C-27,-298 -29,-312 -24,-328Z';
      paint(c, p, '#6b4335', {
        pool: 11,
        hi: 'M-16,-244C-24,-170 -20,-90 -32,-20L-26,-20C-14,-90 -18,-170 -11,-244Z',
      });
      dots(c, p, '#f3e2c8', 15, 2.4);
      ink(
        c,
        'M-24,-88C-10,-80 10,-80 24,-88M14,-80C16,-50 22,-24 28,2M-14,-80C-16,-50 -22,-24 -28,2',
        1,
        INK,
        0.5,
      );
      mir(c, () => limb(c, 'M29,-318C36,-306 40,-296 41,-288', 13, '#6b4335'));
      paint(c, t, '#6b4335', { sh: BSH });
      dots(c, t, '#f3e2c8', 12, 2);
      ink(c, 'M-20,-260Q0,-254 20,-260', 1.6);
    },
  },
  floralbag: {
    slot: 'bag',
    shop: 'tournelle',
    style: 'chic',
    price: 18,
    name: 'Rose-print top-handle bag',
    note: 'Small garden, brass clasp.',
    draw(c) {
      ink(c, 'M30,-198C30,-224 52,-224 52,-198', 5.4, INK, 0.9);
      ink(c, 'M30,-198C30,-224 52,-224 52,-198', 3.4, '#d98a93', 1);
      const p =
        'M19,-199L63,-199C67,-186 69,-174 69,-163L13,-163C13,-174 15,-186 19,-199Z';
      paint(c, p, '#f1c3c6', { pool: 6 });
      inside(c, p, () => {
        const r = rng(33);
        for (let i = 0; i < 24; i++) {
          const X = 14 + (i % 6) * 10.5 + r() * 5,
            y = -196 + ((i / 6) | 0) * 9.5 + r() * 4;
          c.fillStyle = '#c4616e';
          for (let k = 0; k < 5; k++) {
            c.beginPath();
            c.arc(X + Math.cos(k * 1.26) * 1.7, y + Math.sin(k * 1.26) * 1.7, 1.3, 0, 7);
            c.fill();
          }
          c.fillStyle = '#8ba287';
          c.fillRect(X + 3, y + 1, 2.4, 1.3);
        }
      });
      ink(c, p, 1.4);
      paint(c, R(36, -187, 10, 9), '#d6b26a', { pool: 1, ink: 1 });
    },
  },
  creambag: {
    slot: 'bag',
    shop: 'tournelle',
    style: 'chic',
    price: 18,
    name: 'Cream bag with a ribbon charm',
    note: 'The ribbon is the important part.',
    draw(c) {
      ink(c, 'M20,-194C24,-228 58,-228 62,-194', 5, INK, 0.9);
      ink(c, 'M20,-194C24,-228 58,-228 62,-194', 3, '#e6d8c4', 1);
      paint(
        c,
        'M17,-196C30,-201 52,-201 65,-196C70,-184 70,-172 66,-163C52,-159 30,-159 16,-163C12,-172 12,-184 17,-196Z',
        '#f3e9da',
        { pool: 8, sh: 'M50,-202L74,-196L70,-158L54,-158Z' },
      );
      ink(c, 'M16,-186C30,-181 52,-181 66,-186', 1.3);
      paint(c, R(38, -186, 6, 7), '#d6b26a', { pool: 1, ink: 0.9 });
      bow(c, 58, -180, 0.55, '#a13640');
    },
  },
  slouch: {
    slot: 'bag',
    shop: 'tournelle',
    style: 'chic',
    price: 22,
    name: 'Black slouchy buckle bag',
    note: 'Carries everything, admits nothing.',
    draw(c) {
      ink(c, 'M28,-196C26,-226 56,-226 54,-196', 4, '#2f2a33', 1);
      paint(
        c,
        'M16,-194C24,-200 58,-200 66,-194C73,-182 72,-166 65,-160C52,-155 30,-155 17,-160C10,-166 9,-182 16,-194Z',
        '#35303a',
        { pool: 8, hi: 'M20,-188L17,-170L22,-168L26,-188Z' },
      );
      ink(c, 'M14,-184C28,-176 54,-176 68,-184', 1.4, '#8b8794', 0.7);
      [27, 55].forEach((x) => {
        paint(c, R(x - 2.5, -196, 5, 22), '#4d4653', { pool: 1, ink: 1 });
        paint(c, R(x - 3.5, -184, 7, 6), '#d6b26a', { pool: 1, ink: 0.9 });
      });
    },
  },
  kneeboot: {
    slot: 'shoes',
    shop: 'lorette',
    style: 'chic',
    price: 26,
    box: [-16, -104, 46, 106],
    name: 'Black slouch heeled boots',
    note: 'Announce you from half a street away.',
    draw(c) {
      paint(
        c,
        'M-11,-98C-9,-80 -12,-70 -9,-56C-11,-44 -7,-34 -9,-20C-9,-12 -7,-8 -5,-6L-4,1L-1,1L0,-6C7,-6 12,0 17,1L25,1C26,-4 17,-8 9,-14C10,-28 8,-36 10,-46C8,-58 12,-70 11,-98C4,-93 -4,-93 -11,-98Z',
        '#35303a',
        {
          pool: 5,
          ink: 1.2,
          hi: 'M-6,-90L-6,-60L-3,-60L-3,-90ZM-5,-48L-5,-24L-2,-24L-2,-48Z',
        },
      );
      ink(
        c,
        'M-9,-56C-3,-50 4,-52 9,-58M-8,-32C-2,-26 4,-28 9,-33M-9,-76C-3,-71 4,-73 10,-78',
        1,
        '#8b8794',
        0.7,
      );
    },
  },
  leopard: {
    slot: 'shoes',
    shop: 'lorette',
    style: 'chic',
    price: 16,
    box: [-12, -24, 44, 26],
    name: 'Leopard-print flats',
    note: 'The smallest possible amount of wild.',
    draw(c) {
      const p =
        'M-6,-13C-8,-6 -7,-1 -5,1L22,1C23,-4 15,-6 9,-8C6,-9 5,-11 5,-13C2,-9 -3,-9 -6,-13Z';
      paint(c, p, '#cf9d62', { pool: 3, ink: 1.2 });
      inside(c, p, () => {
        const r = rng(9);
        for (let i = 0; i < 17; i++) {
          c.fillStyle = '#3f2a1c';
          c.beginPath();
          c.arc(-6 + r() * 28, -10 + r() * 10, 0.8 + r() * 0.7, 0, 7);
          c.fill();
        }
      });
      ink(c, p, 1.2);
    },
  },
  shades: {
    slot: 'eyes',
    shop: 'perdelune',
    style: 'chic',
    price: 14,
    name: 'Tortoiseshell sunglasses',
    note: 'It is December. Wear them anyway.',
    draw(c) {
      mir(c, () => {
        const p =
          'M3,-386C8,-391 20,-391 24,-387C25,-376 20,-369 13,-369C6,-369 3,-377 3,-386Z';
        paint(c, p, '#4a3530', { ink: 0, pool: 2 });
        c.save();
        c.globalAlpha = 0.35;
        c.fillStyle = '#e8b98a';
        c.fill(P('M8,-371L18,-389L22,-388L12,-370Z'));
        c.restore();
        ink(c, p, 3.2, INK, 0.9);
        ink(c, p, 1.8, '#96603f', 1);
      });
      ink(c, 'M-4,-385Q0,-388 4,-385', 2.4, '#6b4335', 1);
    },
  },
  bangles: {
    slot: 'wrist',
    shop: 'perdelune',
    style: 'chic',
    price: 12,
    box: [-52, -262, 100, 50],
    name: 'Stack of gold bangles',
    note: 'You will be heard stirring your coffee.',
    draw(c) {
      const one = (d) => {
        ink(c, d, 3.6, INK, 0.85);
        ink(c, d, 2, '#e2b64f', 1);
      };
      one('M35.5,-233Q41,-230 47,-232');
      one('M35.2,-228Q41,-225 46.6,-227');
      one('M35,-223Q40,-220 46,-222');
      one('M-46,-248Q-42,-253 -39.5,-258');
      one('M-42,-245.5Q-38,-250 -35.6,-255');
    },
  },
  hairbow: {
    slot: 'hat',
    shop: 'perdelune',
    style: 'chic',
    price: 8,
    name: 'Polka-dot hair bow',
    note: 'Solves most outfits.',
    box: [-10, -452, 50, 54],
    draw(c) {
      bow(c, 16, -428, 1.25, '#35303a');
      c.save();
      c.translate(16, -428);
      c.scale(1.25, 1.25);
      mir(c, () =>
        [
          [9, -4],
          [14, 1],
          [15, -5],
          [8, 2],
          [6, 12],
          [8, 19],
        ].forEach(([x, y]) => {
          c.fillStyle = '#fbf3e4';
          c.beginPath();
          c.arc(x, y, 1.15, 0, 7);
          c.fill();
        }),
      );
      c.restore();
    },
  },
});
ITEMS.bangles.icon = (c) =>
  [0, 1, 2].forEach((i) => {
    ink(c, O(i * 5 - 5, i * 9 - 9, 26, 11), 6, INK, 0.9);
    ink(c, O(i * 5 - 5, i * 9 - 9, 26, 11), 3.6, ['#e2b64f', '#f0d28a', '#c79a43'][i], 1);
  });
ITEMS.bangles.iconBox = [-38, -26, 76, 52];
BOX.eyes = [-30, -396, 60, 32];
BOX.wrist = [-52, -262, 100, 50];

for (const id of 'start beret bluebag trunk flats tall lace goldflat'.split(' '))
  ITEMS[id].style = 'casual';
for (const id of 'noir boucle inkcoat rose pine snow stole berry moon redheel pearl star choker tiara'.split(
  ' ',
))
  ITEMS[id].style = 'formal';
for (const k in ITEMS) ITEMS[k].style ||= 'vintage';
for (const k in ITEMS) ITEMS[k].id = k;

const HAIR = {
  wavy: {
    back(c, h) {
      paint(
        c,
        'M-31,-392C-37,-433 37,-433 31,-392C31,-368 45,-356 43,-338C41,-322 36,-314 41,-300C48,-284 42,-268 32,-262C18,-256 8,-264 0,-260C-8,-264 -18,-256 -32,-262C-42,-268 -48,-284 -41,-300C-36,-314 -41,-322 -43,-338C-45,-356 -31,-368 -31,-392Z',
        h,
        { pool: 12 },
      );
    },
    front(c, h) {
      mir(c, () => {
        paint(
          c,
          'M0,-426C31,-429 40,-400 35,-380C32,-366 46,-356 45,-340C44,-326 35,-320 39,-306C42,-295 51,-287 45,-271C39,-259 27,-262 20,-270C30,-279 25,-292 21,-303C17,-318 29,-327 29,-341C29,-354 22,-362 25,-377C24,-395 12,-408 0,-415Z',
          h,
          {
            pool: 7,
            hi: 'M19,-406C31,-394 31,-384 29,-374L25,-376C27,-386 24,-396 15,-405Z',
          },
        );
        ink(
          c,
          'M8,-419C27,-410 32,-392 30,-378C28,-364 39,-354 38,-340C37,-326 27,-319 31,-304C34,-293 40,-286 36,-272',
          0.9,
          INK,
          0.45,
        );
        ink(
          c,
          'M34,-372C37,-362 42,-354 42,-344M35,-318C32,-306 42,-296 43,-284',
          0.9,
          mix(h, '#fff2d8', 0.35),
          0.5,
        );
      });
    },
  },
  blowout: {
    back(c, h) {
      paint(
        c,
        'M-34,-392C-46,-446 46,-446 34,-392C48,-366 56,-334 52,-306C54,-292 62,-288 66,-292C64,-276 48,-268 34,-276C20,-284 -20,-284 -34,-276C-48,-268 -64,-276 -66,-292C-62,-288 -54,-292 -52,-306C-56,-334 -48,-366 -34,-392Z',
        h,
        { pool: 14 },
      );
    },
    front(c, h) {
      mir(c, () => {
        paint(
          c,
          'M0,-433C36,-439 49,-406 43,-380C41,-362 55,-342 54,-316C53,-300 58,-291 66,-292C60,-277 42,-271 29,-281C38,-288 38,-302 32,-317C24,-335 25,-352 29,-370C27,-392 14,-408 0,-416Z',
          h,
          {
            pool: 8,
            hi: 'M24,-418C40,-406 41,-390 38,-376L32,-378C34,-392 30,-406 18,-416Z',
          },
        );
        ink(
          c,
          'M36,-372C33,-350 47,-338 46,-314C45,-298 48,-288 56,-285M31,-368C28,-348 40,-332 40,-312C40,-298 40,-288 46,-280',
          0.9,
          INK,
          0.45,
        );
      });
      mir(c, () => {
        paint(
          c,
          'M0,-430C7,-410 17,-397 31,-390C41,-385 44,-375 38,-364C36,-372 31,-376 23,-380C10,-388 2,-400 0,-414Z',
          h,
          { pool: 4, ink: 1.2 },
        );
        ink(c, 'M3,-414C10,-399 20,-391 32,-384', 0.9, mix(h, '#fff2d8', 0.35), 0.6);
      });
    },
  },
  long: {
    back(c, h) {
      paint(
        c,
        'M-31,-392C-36,-432 36,-432 31,-392C35,-350 43,-310 39,-272C20,-262 -20,-262 -39,-272C-43,-310 -35,-350 -31,-392Z',
        h,
        { pool: 12 },
      );
    },
    front(c, h) {
      mir(c, () => {
        paint(
          c,
          'M0,-424C30,-426 38,-396 34,-362C33,-332 41,-302 37,-273C30,-266 23,-270 20,-277C22,-308 27,-340 25,-370C24,-392 12,-408 0,-415Z',
          h,
          {
            pool: 7,
            hi: 'M20,-404C30,-392 29,-376 28,-362L25,-362C26,-380 24,-394 16,-404Z',
          },
        );
        ink(
          c,
          'M10,-416C28,-406 31,-384 30,-356C30,-330 35,-304 33,-280M6,-415C24,-405 28,-384 27,-352',
          0.8,
          INK,
          0.45,
        );
      });
    },
  },
  bob: {
    back(c, h) {
      paint(
        c,
        'M-31,-392C-36,-432 36,-432 31,-392C38,-370 42,-352 37,-336C20,-330 -20,-330 -37,-336C-42,-352 -38,-370 -31,-392Z',
        h,
        { pool: 12 },
      );
    },
    front(c, h) {
      paint(
        c,
        'M-29,-388C-36,-428 0,-430 6,-425C34,-424 38,-392 29,-386C27,-396 20,-404 10,-409C-6,-398 -20,-396 -27,-394Z',
        h,
        { pool: 7 },
      );
      mir(c, () => {
        paint(
          c,
          'M29,-402C38,-380 43,-352 36,-336C30,-332 24,-338 25,-346C28,-362 26,-382 24,-396Z',
          h,
          { pool: 5 },
        );
      });
      ink(
        c,
        'M4,-422C-14,-418 -24,-408 -27,-396M8,-420C24,-416 31,-404 32,-392',
        0.8,
        INK,
        0.45,
      );
    },
  },
  bun: {
    back(c, h) {
      paint(c, O(0, -432, 17, 15), h, { pool: 8 });
      ink(c, 'M-12,-436C-4,-444 8,-442 12,-432M-8,-428C0,-422 8,-424 12,-430', 0.9);
      paint(
        c,
        'M-29,-388C-36,-430 36,-430 29,-388C28,-372 22,-360 18,-356L-18,-356C-22,-360 -28,-372 -29,-388Z',
        h,
        { pool: 10 },
      );
    },
    front(c, h) {
      paint(
        c,
        'M-27,-382C-34,-424 -10,-426 0,-426C10,-426 34,-424 27,-382C25,-398 14,-410 0,-411C-14,-410 -25,-398 -27,-382Z',
        h,
        {
          pool: 7,
          hi: 'M8,-423C18,-420 24,-412 25,-402L21,-404C18,-412 12,-418 6,-419Z',
        },
      );
      mir(c, () => ink(c, 'M26,-386C30,-372 25,-362 28,-350', 1.8, h, 1));
    },
  },
  curls: {
    back(c, h) {
      const r = rng(8);
      for (let i = 0; i < 34; i++) {
        const t = i / 33,
          s = i % 2 ? 1 : -1,
          y = -424 + t * 132,
          x = s * (22 + Math.sin(t * 3.1) * 24 - 2 + r() * 4);
        paint(c, O(x, y, 12 + r() * 3), h, { pool: 7, ink: 1.1 });
      }
      paint(c, 'M-32,-410C-20,-432 20,-432 32,-410L36,-310L-36,-310Z', h, { ink: 0 });
    },
    front(c, h) {
      const r = rng(5);
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * (1 + i / 10);
        const x = Math.cos(a) * 27,
          y = -394 + Math.sin(a) * 24;
        paint(c, O(x, y, 9 + r() * 2.5), h, { pool: 5, ink: 1 });
        ink(c, `M${x - 4},${y + 2}c1,-6 8,-6 7,0`, 0.8, INK, 0.5);
      }
      mir(c, () =>
        [
          [33, -378],
          [36, -360],
          [35, -342],
          [38, -324],
        ].forEach(([x, y]) => {
          paint(c, O(x, y, 10), h, { pool: 5, ink: 1 });
          ink(c, `M${x - 4},${y + 2}c1,-7 8,-6 7,1`, 0.8, INK, 0.5);
        }),
      );
    },
  },
  short: {
    back(c, h) {
      paint(c, 'M-28,-386C-36,-430 36,-430 28,-386L24,-366L-24,-366Z', h, { pool: 9 });
    },
    front(c, h) {
      paint(
        c,
        'M-28,-382C-36,-420 -16,-432 4,-430C26,-430 34,-414 28,-382C26,-394 22,-402 14,-406C2,-400 -14,-402 -22,-406C-26,-398 -26,-392 -28,-382Z',
        h,
        { pool: 7 },
      );
      ink(
        c,
        'M-20,-412C-6,-424 10,-424 22,-414M-10,-408C2,-416 14,-414 20,-408',
        0.8,
        INK,
        0.5,
      );
    },
  },
};

function face(c, L) {
  const s = L.skin;
  paint(
    c,
    'M-25,-394C-27,-372 -16,-350 0,-343C16,-350 27,-372 25,-394C24,-417 -24,-417 -25,-394Z',
    s,
    {
      pool: 8,
      ink: 1.3,
      sh: 'M10,-416C18,-392 16,-366 2,-343L30,-350L30,-416Z',
      sa: 0.12,
    },
  );
  c.save();
  c.globalAlpha = 0.3;
  c.fillStyle = '#c4565a';
  mir(c, () => {
    c.beginPath();
    c.ellipse(15, -368, 6.5, 4.5, -0.2, 0, 7);
    c.fill();
  });
  c.restore();
  if (!L.man)
    mir(c, () =>
      [
        [12, -370],
        [16, -368],
        [14, -365.5],
        [18, -371],
      ].forEach(([x, y]) => {
        c.fillStyle = dark(s, 0.45);
        c.globalAlpha = 0.5;
        c.fillRect(x, y, 1, 1);
        c.globalAlpha = 1;
      }),
    );
  mir(c, () => {
    ink(
      c,
      L.man ? 'M5,-392C10,-395 16,-394 20,-391' : 'M5,-391C10,-395 16,-395 21,-390',
      L.man ? 2.4 : 1.9,
      dark(L.hair, 0.4),
      0.9,
    );
    paint(c, 'M5,-380C8,-386 15,-386 19,-381C15,-376 8,-376 5,-380Z', '#fbf6ee', {
      ink: 0,
      pool: 1,
    });
  });
  for (const x of [-11, 13]) {
    c.fillStyle = L.eyes || '#4a3026';
    c.beginPath();
    c.arc(x + 0.6, -381, 3.5, 0, 7);
    c.fill();
    c.fillStyle = '#1d1614';
    c.beginPath();
    c.arc(x + 0.6, -381, 1.8, 0, 7);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(x - 0.4, -382.4, 0.95, 0, 7);
    c.fill();
  }
  mir(c, () => {
    ink(
      c,
      L.man
        ? 'M5,-381C8,-386 15,-386 19,-382'
        : 'M4.6,-380C8,-387 15,-387 20,-381.5L24,-385',
      L.man ? 1.5 : 2,
      INK,
      1,
    );
    if (!L.man) ink(c, 'M18,-383L21,-388M15,-385L17,-389', 1, INK, 0.9);
    ink(c, 'M8,-377C11,-375.6 14,-375.8 17,-378', 0.7, INK, 0.5);
  });
  ink(
    c,
    'M1,-378C3,-374 4,-371 2,-369M-2.5,-368.4C-1,-367 1,-367 2.6,-368.6',
    0.9,
    INK,
    0.6,
  );
  if (L.beard)
    paint(
      c,
      'M-25,-382C-22,-376 -20,-368 -12,-367C-4,-370 4,-370 12,-367C20,-368 22,-376 25,-382C27,-350 12,-334 0,-334C-12,-334 -27,-350 -25,-382Z',
      L.hair,
      { pool: 6, ink: 1.2 },
    );
  if (L.man) ink(c, 'M-6,-358C-2,-355 3,-355 7,-359', 1.6, '#7d3b38', 1);
  else {
    const lip = L.lip || '#b04a52';
    c.fillStyle = lip;
    c.fill(
      P(
        'M-8,-358.5C-5,-361 -2,-362 0,-360.6C2,-362 5,-361 8,-359C5,-353.6 -5,-353.6 -8,-358.5Z',
      ),
    );
    ink(c, 'M-8.4,-358.6C-4,-357 4,-357 8.6,-359.4', 1, '#5d2027', 0.9);
  }
}

function legSkin(c, L, seg) {
  if (L.flare && seg === 1) {
    const p = 'M-10,-109C-9,-75 -13,-35 -17,-5C-6,-1 8,-1 18,-5C14,-35 9,-75 10,-109Z';
    paint(c, p, L.pants, {
      ink: 0,
      pool: 3,
      sh: 'M4,-110L12,-110L20,-2L8,-2Z',
      sa: 0.16,
    });
    ink(
      c,
      'M-10,-108C-9,-75 -13,-35 -17,-5C-6,-1 8,-1 18,-5C14,-35 9,-75 10,-108',
      1.3,
      INK,
      0.9,
    );
    return;
  }
  const col = L.pants || L.skin,
    k = L.pants ? L.wide || 1.35 : 1;
  c.save();
  c.scale(k, 1);
  if (seg === 0)
    (paint(
      c,
      'M-12,-214C-14,-175 -9,-130 -7.5,-104C-3,-101 3,-101 7.5,-104C9,-130 14,-175 12,-214Z',
      col,
      { pool: 3, ink: 0, sh: 'M3,-214L14,-214L8,-102L2,-102Z', sa: 0.16 },
    ),
      ink(
        c,
        'M-12,-214C-14,-175 -9,-130 -7.5,-104M12,-214C14,-175 9,-130 7.5,-104',
        1.3,
        INK,
        0.9,
      ));
  else
    (paint(
      c,
      'M-7.4,-108C-10,-80 -6,-40 -4.6,-9L5,-9C5.4,-40 9.6,-80 7.4,-108C3,-111 -3,-111 -7.4,-108Z',
      col,
      { pool: 3, ink: 0, sh: 'M2,-110L10,-110L6,-9L2,-9Z', sa: 0.16 },
    ),
      ink(
        c,
        'M-7.4,-107C-10,-80 -6,-40 -4.6,-9M5,-9C5.4,-40 9.6,-80 7.4,-107',
        1.3,
        INK,
        0.9,
      ));
  if (L.stripes)
    inside(
      c,
      seg
        ? 'M-7,-108L-4.6,-9L5,-9L7,-108Z'
        : 'M-12,-214C-14,-175 -9,-130 -7.5,-104L7.5,-104C9,-130 14,-175 12,-214Z',
      () => {
        for (let x = -10.5; x < 12; x += 4.4)
          ink(
            c,
            seg ? `M${x * 0.62},-108L${x * 0.42},-8` : `M${x},-214L${x * 0.62},-103`,
            1.4,
            L.stripes,
            0.9,
          );
      },
    );
  c.restore();
}
const BX = -120,
  BY = -480,
  BW = 240,
  BH = 505;
function sprite(S, f, amp) {
  const v = canvas(BW * S, BH * S),
    c = v.getContext('2d');
  c.scale(S, S);
  c.translate(-BX, -BY);
  f(c);
  return soak(v, amp ?? S * 0.55, 0.75);
}

const TOTES = {
  aubepin: [
    '#a9c2a4',
    '#45694f',
    (c) =>
      paint(c, 'M0,20C-9,31 -6,39 0,39C6,39 9,31 0,20Z', '#e6c06e', { pool: 2, ink: 1 }),
  ],
  corbeline: [
    '#fbf6ec',
    '#38333a',
    (c) =>
      [-13, -4.5, 4, 12.5].forEach((x) => {
        c.fillStyle = '#38333a';
        c.fillRect(x - 1.6, 8, 3.4, 46);
      }),
  ],
  marivelle: [
    '#d9c6e0',
    '#6e6493',
    (c) => {
      c.save();
      c.translate(0, 31);
      c.scale(0.62, 0.62);
      paint(c, STAR, '#fbf3e4', { pool: 2, ink: 1.6 });
      c.restore();
    },
  ],
  tournelle: [
    '#a9c6d6',
    '#456f93',
    (c) =>
      [
        [-10, 20],
        [0, 20],
        [10, 20],
        [-5, 29],
        [5, 29],
        [-10, 38],
        [0, 38],
        [10, 38],
      ].forEach(([x, y]) => {
        c.fillStyle = '#fbf6ec';
        c.beginPath();
        c.arc(x, y, 2.3, 0, 7);
        c.fill();
      }),
  ],
  lorette: [
    '#c2505a',
    '#7b2632',
    (c) =>
      paint(
        c,
        'M0,40C-14,30 -10,19 -4,20C-1,20 0,23 0,25C0,23 1,20 4,20C10,19 14,30 0,40Z',
        '#fbe9e4',
        { pool: 2, ink: 1 },
      ),
  ],
  perdelune: [
    '#7480ac',
    '#3f4c80',
    (c) => paint(c, 'M-9,24L-5,18L5,18L9,24L0,38Z', '#e4eef5', { pool: 2, ink: 1 }),
  ],
};
function shoppingBag(c, shop, x, y, s, turn) {
  const [col, trim, art] = TOTES[shop];
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(s, s);
  ink(c, 'M-9,10C-9,-6 -3,-14 0,-14C3,-14 9,-6 9,10', 2, trim, 1);
  const p = 'M-18,8L18,8L17,54L-17,54Z';
  paint(c, p, col, { pool: 6, ink: 1.3, sh: 'M9,6L20,6L19,56L10,56Z', sa: 0.2 });
  inside(c, p, () => art(c));
  ink(c, p, 1.3);
  ink(c, 'M-18,12L18,12', 1, INK, 0.4);
  bow(c, 0, 9, 0.42, trim);
  c.restore();
}

function person(L, worn, S = 2, bags = []) {
  const it = (s) => worn[s] && ITEMS[worn[s]];
  const o = it('outfit'),
    legs = o?.tights
      ? { ...L, pants: mix(L.skin, '#2f2a33', 0.62), wide: 1 }
      : o?.pants
        ? { ...L, pants: o.pants, wide: o.wide, flare: o.flare, stripes: o.stripes }
        : L;
  const upper = sprite(S, (c) => {
    HAIR[L.style].back(c, L.hair);
    paint(c, TORSO, L.skin, {
      pool: 7,
      ink: 1.3,
      sh: ['M-8,-350C-4,-338 6,-336 10,-338L10,-352Z'],
      sa: 0.3,
    });
    limb(c, ARM_R, 8.6, L.skin, 1.2);
    limb(c, ARM_L, 8.6, L.skin, 1.2);
    mir(c, () => paint(c, O(28.5, -314, 5.2), L.skin, { ink: 0, pool: 0.1 }));
    paint(c, 'M36,-216C34,-206 36,-200 40,-198C45,-200 46,-208 44,-216Z', L.skin, {
      pool: 3,
      ink: 1.1,
    });
    const co = it('coat');
    if (L.shirt) L.shirt(c);
    it('outfit')?.draw(c);
    it('neck')?.draw(c);
    it('gloves')?.draw(c);
    co?.draw(c);
    if (!co?.cape) it('wrist')?.draw(c);
    if (!co?.cape)
      paint(
        c,
        'M-34,-246C-28,-248 -22,-244 -20,-240C-22,-235 -30,-235 -35,-240Z',
        it('gloves')?.hand || L.skin,
        {
          pool: 2,
          ink: 1.1,
        },
      );
    bags.slice(-3).forEach((b, i, all) => {
      const k = all.length - 1 - i;
      if (TOTES[b])
        shoppingBag(
          c,
          b,
          [-40, -61, -81][k],
          [-243, -256, -262][k],
          [1.35, 1.3, 1.2][k],
          [-0.04, 0.04, 0.1][k],
        );
    });
    it('bag')?.draw(c);
    face(c, L);
    it('eyes')?.draw(c);
    HAIR[L.style].front(c, L.hair);
    it('ear')?.draw(c);
    it('hat')?.draw(c);
  });
  return {
    upper,
    thigh: sprite(S, (c) => legSkin(c, legs, 0)),
    shin: sprite(S, (c) => {
      if (legs.flare) it('shoes')?.draw(c);
      legSkin(c, legs, 1);
      if (!legs.flare) it('shoes')?.draw(c);
    }),
    long: it('outfit')?.long,
    pants: legs.pants,
  };
}

function drawPerson(c, sp, x, y, s, { dir = 1, ph = 0, go = 0, t = 0 } = {}) {
  c.save();
  c.translate(x, y);
  c.save();
  c.globalAlpha = 0.25;
  c.fillStyle = '#4a4d78';
  c.beginPath();
  c.ellipse(4, 2, (sp.long ? 84 : 36) * s, 7 * s, 0, 0, 7);
  c.fill();
  c.restore();
  c.scale(s * dir, s);
  const bob = go * Math.abs(Math.sin(ph)) * -3.5;
  c.translate(0, bob);
  const img = (v) => c.drawImage(v, BX, BY, BW, BH);
  for (const k of [-1, 1]) {
    const a = Math.sin(ph + (k > 0 ? Math.PI : 0)) * 0.34 * go,
      b = Math.max(0, Math.cos(ph + (k > 0 ? Math.PI : 0))) * 0.6 * go;
    c.save();
    c.translate(k * (sp.pants ? 13 : 12.5), -208);
    c.rotate(-a);
    c.translate(0, 208);
    c.save();
    c.translate(0, -105);
    c.rotate(b);
    c.translate(0, 105);
    img(sp.shin);
    c.restore();
    img(sp.thigh);
    c.restore();
  }
  c.save();
  c.translate(0, -200);
  c.transform(1, 0, Math.sin(ph) * 0.022 * go + Math.sin(t * 1.3) * 0.004, 1, 0, 0);
  c.translate(0, 200);
  img(sp.upper);
  c.restore();
  c.restore();
}

const FW = 560,
  GROUND = 745;

const SHOPS = [
  {
    id: 'minou',
    name: 'Glacier Hudson',
    sub: 'glaces & chocolat chaud',
    no: 6,
    wall: '#f0e4d0',
    trim: '#c4838a',
    door: '#d98f8c',
    sign: '#a8434f',
    aw: '#d77f80',
  },
  {
    id: 'aubepin',
    name: 'Dorlique',
    sub: 'parfumeur',
    no: 7,
    wall: '#efe6d2',
    trim: '#6f8f78',
    door: '#7fa184',
    sign: '#45694f',
  },
  {
    id: 'corbeline',
    name: 'Cléo Charmont',
    sub: 'couture',
    no: 8,
    wall: '#f3ede2',
    trim: '#4d4852',
    door: '#4a4552',
    sign: '#2f2a33',
  },
  {
    id: 'marivelle',
    name: 'Élise Sorabelle',
    sub: 'robes de bal',
    no: 9,
    wall: '#ece3e0',
    trim: '#9b93b5',
    door: '#b9a3b8',
    sign: '#6e6493',
  },
  {
    id: 'tournelle',
    name: 'Cristabel Doré',
    sub: 'fashion and beauty',
    no: 11,
    wall: '#f1e8d8',
    trim: '#7f9db3',
    door: '#e0b04f',
    sign: '#456f93',
    aw: '#8fb0c4',
  },
  {
    id: 'lorette',
    name: 'Célestin Lourmarin',
    sub: 'bottier',
    no: 13,
    wall: '#efe2d2',
    trim: '#a4454c',
    door: '#b4474f',
    sign: '#a13640',
  },
  {
    id: 'perdelune',
    name: 'Van Linden & Aurelle',
    sub: 'jewelry',
    no: 15,
    wall: '#e8e4e2',
    trim: '#5d6b9b',
    door: '#5a6797',
    sign: '#3f4c80',
  },
];

function windowDisplay(c, s, x, y, w, h) {
  const b = y + h;
  const stand = (X, H, W = 54) =>
    paint(c, R(X - W / 2, b - H, W, H), '#e9dcc4', {
      pool: 5,
      ink: 1.1,
      sh: R(X + W / 6, b - H, W / 3, H),
    });
  if (s.id === 'minou') {
    [
      [60, '#e9b9b6'],
      [125, '#f4e3b4'],
      [190, '#b9cfae'],
      [255, '#8a5b46'],
    ].forEach(([X, k], i) => {
      const H = 30 + (i % 2) * 34;
      stand(x + X, H, 50);
      paint(
        c,
        `M${x + X - 20},${b - H - 30}L${x + X},${b - H}L${x + X + 20},${b - H - 30}Z`,
        '#d9a868',
        { ink: 1.1 },
      );
      paint(c, O(x + X, b - H - 42, 20, 18), k, { ink: 1.2 });
      paint(c, O(x + X - 3, b - H - 68, 15, 14), pale(k, 0.35), { ink: 1.2 });
      paint(c, O(x + X + 2, b - H - 85, 4), '#b5353f', { ink: 1, pool: 2 });
    });
  }
  if (s.id === 'aubepin') {
    stand(x + 60, 60, 70);
    stand(x + 155, 100, 80);
    stand(x + 250, 46, 70);
    perfume(c, x + 45, b - 60, 1, '#e6c06e', 0);
    perfume(c, x + 76, b - 60, 0.8, '#c9d6b0', 2);
    perfume(c, x + 155, b - 100, 1.7, '#e9b9b6', 2);
    perfume(c, x + 235, b - 46, 1, '#bfd0e2', 1);
    perfume(c, x + 266, b - 46, 0.9, '#e0a45e', 0);
    fir(c, swag(x + 100, x + 210, b - 98, 6, 14), 3, 9);
  }
  if (s.id === 'corbeline') {
    mannequin(c, x + 85, b + 20, 0.86, ['polka']);
    mannequin(c, x + 225, b + 20, 0.86, ['charleston']);
  }
  if (s.id === 'marivelle') {
    mannequin(c, x + 90, b, 0.88, ['opera']);
    mannequin(c, x + 230, b, 0.88, ['snow']);
  }
  if (s.id === 'tournelle') {
    stand(x + 60, 44, 76);
    stand(x + 155, 92, 80);
    stand(x + 250, 58, 76);
    icon(c, 'trunk', x + 60, b - 44, 1.15);
    icon(c, 'berry', x + 155, b - 92, 1.25);
    icon(c, 'moon', x + 250, b - 58, 1.15);
  }
  if (s.id === 'lorette') {
    stand(x + 60, 70, 76);
    stand(x + 155, 30, 80);
    stand(x + 250, 90, 76);
    icon(c, 'redheel', x + 60, b - 70, 1.7);
    icon(c, 'tall', x + 145, b - 30, 1.25);
    icon(c, 'tall', x + 172, b - 28, 1.25);
    icon(c, 'lace', x + 250, b - 90, 1.5);
  }
  if (s.id === 'perdelune') {
    for (const [X, H, i] of [
      [62, 34, 'pearl'],
      [155, 80, 'choker'],
      [248, 34, 'pearl'],
    ]) {
      stand(x + X, H, 80);
      c.save();
      c.translate(x + X, b - H + 330 * 1.15 - 26);
      c.scale(1.15, 1.15);
      inside(c, 'M-50,-372h100v72h-100Z', () => {
        paint(c, TORSO, '#5a5f88', { ink: 1.1 });
        ITEMS[i].draw(c);
      });
      c.restore();
    }
    icon(c, 'tiara', x + 155, b - 196, 1);
  }
}

function facade(s, i, S) {
  const v = canvas(FW * S, 900 * S),
    c = v.getContext('2d'),
    r = rng(i * 77 + 5);
  c.scale(S, S);
  paint(c, R(-5, -5, FW + 10, 755), s.wall, { ink: 0 });
  c.save();
  c.globalAlpha = 0.3;
  c.fillStyle = SHADOW;
  c.fillRect(0, 0, 26, GROUND);
  c.fillRect(FW - 10, 0, 10, GROUND);
  c.restore();
  ink(c, `M26,0V${GROUND}M${FW - 10},0V205`, 1);
  for (const x of [150, 395]) {
    paint(c, R(x - 38, -10, 76, 186), '#c9c3cf', {
      pool: 16,
      sh: R(x - 38, -10, 76, 40),
    });
    ink(c, `M${x},-5V176M${x - 38},84H${x + 38}`, 1.8, '#fbf5ea', 1);
    ink(c, `M${x},-5V176M${x - 38},84H${x + 38}`, 0.8);
    for (const k of [-1, 1]) {
      const X = k < 0 ? x - 82 : x + 40;
      paint(c, R(X, -10, 42, 190), pale(s.trim, 0.5), { pool: 7 });
      for (let y = 4; y < 172; y += 8.5)
        ink(c, `M${X + 5},${y + r() * 2}L${X + 37},${y + 2 + r() * 2}`, 1, INK, 0.55);
    }
    paint(c, R(x - 50, 176, 100, 11), '#e9e0d2', { pool: 4 });
    snowcap(c, x - 50, 176, 100, i * 9 + x);
    fir(c, swag(x - 44, x + 44, 183, 16, 18), x + i, 10);
  }
  paint(c, R(-5, 212, FW + 10, 12), pale(SHADOW, 0.55), { pool: 4 });
  paint(c, R(-5, 224, FW + 10, 17), s.wall, { pool: 4, ink: 1 });
  for (let x = 3; x < FW; x += 11.5)
    paint(c, R(x, 226, 6.5, 12), pale(SHADOW, 0.35), { pool: 2, ink: 0.9 });
  paint(c, R(-5, 241, FW + 10, 8), pale(SHADOW, 0.45), { pool: 3 });
  snowcap(c, -6, 212, FW + 12, i + 40, 11);
  paint(c, R(26, 249, FW - 36, 78), '#f8f2e6', {
    pool: 12,
    ink: 1.2,
    sh: R(26, 249, FW - 36, 9),
    sc: SHADOW,
  });
  paint(c, R(44, 268, 38, 38), '#f8f2e6', { pool: 4, ink: 1 });
  ink(c, R(47.5, 271.5, 31, 31), 1.8, s.sign, 1);
  sign(c, String(s.no), 63, 288, 21, s.sign);
  sign(c, s.name, 318, 282, 50, s.sign, undefined, 400);
  sign(c, s.sub, 318, 313, 17, dark(s.sign, 0.2), '400 SIZEpx Delius');
  paint(c, R(26, 327, FW - 36, GROUND - 327), pale(s.trim, 0.38), { pool: 14 });
  for (const x of [30, 354, 536])
    paint(c, R(x, 331, 18, GROUND - 331), pale(s.trim, 0.15), {
      pool: 5,
      ink: 1.1,
      sh: R(x + 12, 331, 6, 420),
    });
  const wx = 56,
    wy = 348,
    ww = 290,
    wh = 312;
  paint(c, R(wx - 7, wy - 7, ww + 14, wh + 14), s.trim, { pool: 5 });
  const g = c.createLinearGradient(0, wy, 0, wy + wh);
  g.addColorStop(0, '#d7cdb8');
  g.addColorStop(0.5, '#ecd9a8');
  g.addColorStop(1, '#e2c48b');
  c.fillStyle = g;
  c.fillRect(wx, wy, ww, wh);
  c.save();
  c.beginPath();
  c.rect(wx, wy, ww, wh);
  c.clip();
  c.globalAlpha = 0.35;
  c.fillStyle = '#a07c68';
  c.fill(P(`M${wx},${wy}h${ww}v26q${-ww / 2},34 ${-ww},0Z`));
  c.globalAlpha = 1;
  windowDisplay(c, s, wx, wy, ww, wh);
  c.globalAlpha = 0.22;
  c.fillStyle = '#fffdf6';
  c.fill(P(`M${wx + 30},${wy}h46l-90,${wh}h-46ZM${wx + 210},${wy}h22l-90,${wh}h-22Z`));
  c.restore();
  ink(c, R(wx, wy, ww, wh), 1.4);
  fir(
    c,
    [
      ...swag(wx, wx + ww / 2, wy + 4, 24, 24),
      ...swag(wx + ww / 2, wx + ww, wy + 4, 24, 24),
    ],
    i + 3,
    12,
  );
  paint(c, R(48, 667, 306, 70), pale(s.trim, 0.15), { pool: 9, ink: 1.1 });
  for (const x of [60, 160, 260]) ink(c, R(x, 679, 84, 46), 1.1, INK, 0.6);
  snowcap(c, 48, 667, 306, i + 80, 6);
  paint(c, R(378, 340, 152, GROUND - 340), dark(s.door, 0.25), { pool: 6 });
  paint(c, R(388, 352, 132, 60), '#e8d3a0', { pool: 9, ink: 1.2 });
  ink(c, 'M432,352V412M476,352V412', 1.6, s.door, 1);
  paint(c, R(388, 420, 132, GROUND - 420), s.door, {
    pool: 11,
    sh: R(502, 420, 20, 330),
  });
  paint(c, R(404, 438, 100, 150), '#e8cf95', { pool: 14, ink: 1.3 });
  ink(c, 'M454,438V588M404,512H504', 2.4, s.door, 1);
  ink(c, 'M454,438V588M404,512H504', 0.7);
  paint(c, R(404, 606, 100, 112), pale(s.door, 0.12), { pool: 7, ink: 1.1 });
  paint(c, O(512, 604, 5), '#d6b26a', { pool: 2, ink: 1.1 });
  wreath(c, 454, 520, 33, i + 12);
  paint(c, R(372, 738, 164, 10), '#d8d0c6', { pool: 3, ink: 1.1 });
  if (s.aw) {
    let d = 'M40,330H362L376,392';
    for (let k = 0; k < 9; k++) d += `q${-19.4},16 ${-38.8},0`;
    const p = d + 'Z';
    paint(c, p, '#f8f2e6', { pool: 7 });
    inside(c, p, () => {
      for (let k = 0; k < 9; k += 2) {
        const a = 40 + k * 35.8,
          b = 26 + k * 38.9;
        c.fillStyle = s.aw;
        c.globalAlpha = 0.85;
        c.fill(P(`M${a},330h35.8L${b + 38.9},410H${b}Z`));
        c.globalAlpha = 1;
      }
    });
    ink(c, p, 1.4);
    snowcap(c, 40, 330, 322, i + 21, 7);
  }
  pavement(c, 0, FW, i);
  if (i % 2) tub(c, 365, 752);
  else rack(c, s, 20);
  const out = soak(v, S * 1.15, 1, i * 137);
  return out;
}

function pavement(c, x0, w, seed) {
  const r = rng(seed + 90);
  const g = c.createLinearGradient(0, GROUND, 0, 900);
  g.addColorStop(0, '#cfc8c9');
  g.addColorStop(1, '#eee6da');
  c.fillStyle = g;
  c.fillRect(x0 - 5, GROUND, w + 10, 160);
  c.fillStyle = '#fbf7ef';
  for (let i = 0; i < 9; i++) {
    c.globalAlpha = 0.55;
    c.beginPath();
    c.ellipse(x0 + r() * w, GROUND + 12 + r() * 140, 40 + r() * 70, 5 + r() * 9, 0, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
  let y = GROUND;
  [18, 24, 32, 42, 54].forEach((h, k) => {
    ink(c, `M${x0 - 4},${y + h}H${x0 + w + 4}`, 1, INK, 0.35);
    for (let x = x0 + (k % 2) * 35; x < x0 + w; x += 70)
      ink(c, `M${x - k * 3},${y}l${-4 - k * 2},${h}`, 1, INK, 0.32);
    y += h;
  });
  ink(c, `M${x0 - 4},${GROUND}H${x0 + w + 4}`, 1.6);
  c.globalAlpha = 0.25;
  c.fillStyle = SHADOW;
  c.fillRect(x0 - 5, GROUND, w + 10, 12);
  c.globalAlpha = 1;
}
function tub(c, x, y) {
  fir(
    c,
    Array.from({ length: 46 }, (_, i) => [
      x - 24 + ((i * 37) % 48) * (1 - (i / 46) * 0.75) + (i / 46) * 18,
      y - 44 - i * 2.4,
    ]),
    x,
    13,
  );
  paint(c, `M${x - 24},${y - 44}h48l-6,46h-36Z`, '#b98663', { pool: 7 });
  ink(c, `M${x - 22},${y - 34}h44`, 1);
}
function rack(c, s, x) {
  const r = rng(s.no * 4);
  ink(c, `M${x + 17},470V762`, 4, '#6b5a50', 1);
  for (let k = 0; k < 6; k++)
    for (let j = 0; j < 2; j++)
      paint(
        c,
        `M${x + j * 18 + r() * 3},${486 + k * 40 + r() * 3}l16,${r() * 3}l-1,28l-16,-2Z`,
        ['#f8f2e6', '#dfe5ee', '#e9d3c6', '#c9d6c6', '#b9c6dc'][(r() * 5) | 0],
        { pool: 4, ink: 1 },
      );
}

function lampPost(S) {
  const v = canvas(190 * S, 640 * S),
    c = v.getContext('2d');
  c.scale(S, S);
  c.translate(95, 630);
  const b = '#9a7558',
    o = { pool: 5 };
  paint(c, 'M-5,-470L-7,-150L7,-150L5,-470Z', b, { ...o, sh: R(1, -470, 8, 330) });
  paint(
    c,
    'M-9,-150C-16,-130 -8,-110 -15,-90C-10,-60 -16,-30 -24,0L24,0C16,-30 10,-60 15,-90C8,-110 16,-130 9,-150Z',
    b,
    { pool: 8, sh: 'M3,-150L28,0L6,0Z' },
  );
  for (const [y, w] of [
    [-152, 12],
    [-92, 17],
    [-8, 25],
    [-440, 9],
    [-470, 9],
  ])
    paint(c, R(-w, y, w * 2, 7), dark(b, 0.12), { pool: 3, ink: 1.2 });
  paint(c, 'M-3,-470C-6,-490 -3,-500 0,-508C3,-500 6,-490 3,-470Z', b, o);
  mir(c, () => {
    ink(c, 'M4,-446C20,-430 52,-430 54,-462', 7, INK, 1);
    ink(c, 'M4,-446C20,-430 52,-430 54,-462', 4.4, b, 1);
    ink(c, O(20, -450, 8), 3, b, 1);
    paint(c, 'M42,-468L30,-540L78,-540L66,-468Z', '#f0dba6', { pool: 12, ink: 1.8 });
    ink(c, 'M49,-468L46,-540M59,-468L62,-540', 1.8, '#6d523d', 1);
    paint(c, R(40, -470, 28, 6), b, { pool: 2 });
    paint(
      c,
      'M24,-540L84,-540C78,-560 66,-566 60,-576L48,-576C42,-566 30,-560 24,-540Z',
      b,
      { pool: 6 },
    );
    paint(c, O(54, -580, 5), b, o);
    snowcap(c, 38, -570, 32, 4, 6);
  });
  fir(
    c,
    Array.from({ length: 44 }, (_, i) => [Math.sin(i * 0.55) * 9, -160 - i * 6.2]),
    6,
    9,
  );
  bow(c, 0, -428, 1.05, '#b5353f');
  return soak(v, S * 0.8, 0.9);
}
const PW = 900;

function place(S) {
  const v = canvas(PW * S, 900 * S),
    c = v.getContext('2d');
  c.scale(S, S);
  const g = c.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, '#cfd3e3');
  g.addColorStop(1, '#f3e6d6');
  c.fillStyle = g;
  c.fillRect(0, 0, PW, 900);
  const r = rng(31);
  for (const [y, h, k] of [
    [430, 330, 0.7],
    [520, 240, 0.45],
  ]) {
    let x = -10;
    while (x < PW) {
      const w = 70 + r() * 70,
        H = h + r() * 70 - 30,
        col = pale(['#aeb3cf', '#d8c0ae', '#c9b7c2'][(r() * 3) | 0], k);
      paint(
        c,
        `M${x},${GROUND}V${GROUND - H}l${w * 0.14},-26h${w * 0.72}l${w * 0.14},26V${GROUND}Z`,
        col,
        { pool: 12, ink: 1 },
      );
      snowcap(c, x + w * 0.14, GROUND - H - 26, w * 0.72, x | 0, 6);
      for (let yy = GROUND - H + 18; yy < GROUND - 40; yy += 46)
        for (let xx = x + 14; xx < x + w - 16; xx += 26)
          paint(c, R(xx, yy, 11, 24), r() < 0.4 ? '#ecca7e' : '#b9b5c6', {
            pool: 3,
            ink: 0.8,
          });
      x += w;
    }
  }
  paint(c, `M690,${GROUND}V250L735,130L780,250V${GROUND}Z`, '#d9cfd0', {
    pool: 14,
    sh: `M740,130L780,250V${GROUND}H745Z`,
  });
  paint(c, O(735, 300, 26), '#f8f2e6', { pool: 6 });
  ink(c, 'M735,300V282M735,300L747,306', 2);
  paint(c, `M714,${GROUND}V640a21,26 0 0,1 42,0V${GROUND}Z`, '#8a7f8f', { pool: 5 });
  snowcap(c, 690, 250, 90, 8, 7);
  pavement(c, 0, PW, 55);
  return soak(v, S * 1.2, 1, 99);
}

function tree(S) {
  const v = canvas(560 * S, 760 * S),
    c = v.getContext('2d');
  c.scale(S, S);
  c.translate(280, 740);
  const r = rng(12);
  paint(c, 'M-22,-10L-18,-90L18,-90L22,-10Z', '#8a644a');
  paint(c, 'M-46,8L-54,-42H54L46,8Z', '#b4474f', { pool: 9, sh: 'M10,-42H60V10H10Z' });
  ink(c, 'M-52,-30H52', 1.2);
  for (let k = 0; k < 5; k++) {
    const y = -52 - k * 116,
      w = 225 - k * 41,
      top = y - 190 + k * 8;
    let d = `M0,${top}C${w * 0.2},${top + 80} ${w * 0.6},${y - 46} ${w},${y - 10}`;
    const n = 8 - k;
    for (let j = 0; j < n; j++) {
      const x = w - ((j + 1) * 2 * w) / n,
        dx = (-2 * w) / n;
      d += `q${dx * 0.4},${26} ${dx},${j < n / 2 - 1 ? 9 : j >= n / 2 ? -9 : 0}`;
    }
    d += `C${-w * 0.6},${y - 46} ${-w * 0.2},${top + 80} 0,${top}Z`;
    paint(c, d, ['#3f6350', '#466c57', '#4f775f', '#598168', '#648b70'][k], {
      pool: 18,
      sh: `M10,${top}C${w * 0.3},${y - 90} ${w * 0.4},${y} ${w * 0.3},${y + 40}L${w + 20},${y + 30}L${w},${top}Z`,
      sa: 0.3,
    });
    inside(c, d, () => {
      for (let j = 0; j < 150 - k * 18; j++) {
        const x = (r() * 2 - 1) * w,
          yy = top + r() * (y - top + 20);
        ink(
          c,
          `M${x},${yy}l${x > 0 ? 7 : -7},${7 + r() * 5}`,
          1.6,
          r() < 0.5 ? '#2c4a3c' : '#86a885',
          0.6,
        );
      }
    });
    for (const s of [-1, 1])
      snowcap(
        c,
        s > 0 ? w * 0.42 : -w * 0.86,
        y - 30 + (s > 0 ? -4 : 0),
        w * 0.44,
        k * 3 + s + 9,
        7,
      );
  }
  return soak(v, S * 1.1, 1, 60);
}

const treeBulbs = (() => {
  const r = rng(44),
    o = [];
  for (let k = 0; k < 5; k++) {
    const y = -52 - k * 116,
      w = 225 - k * 41,
      n = 11 - k;
    for (let j = 0; j < n; j++) {
      const t = j / (n - 1);
      o.push({
        k,
        x: (t * 2 - 1) * w * 0.8,
        y: y - 26 - Math.sin(t * 3.14) * -20 + r() * 10 - 5,
        c: BULB[(j + k) % 4],
      });
      if (j % 2)
        o.push({
          k,
          x: (t * 2 - 1) * w * 0.42,
          y: y - 84 + r() * 12,
          c: BULB[(j + k + 2) % 4],
        });
    }
  }
  return o;
})();

const PAPERS = ['#b5404b', '#5f83a8', '#e6c27a', '#6d9478'],
  RIBBONS = ['#f8f2e6', '#d6b26a', '#38333a'];

function present(c, x, y, s, p, q) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  paint(c, R(-26, -40, 52, 40), PAPERS[p], { pool: 9, sh: R(8, -40, 20, 40) });
  paint(c, R(-29, -46, 58, 12), PAPERS[p], { pool: 4 });
  paint(c, R(-5, -46, 10, 46), RIBBONS[q], { pool: 3, ink: 1 });
  bow(c, 0, -50, 0.85, RIBBONS[q]);
  c.restore();
}
const STAR =
  'M0,-17L4.6,-5.6L17,-5L7.4,2.8L10.6,15L0,8.2L-10.6,15L-7.4,2.8L-17,-5L-4.6,-5.6Z';

function starSprite(S) {
  const v = canvas(44 * S, 44 * S),
    c = v.getContext('2d');
  c.scale(S, S);
  c.translate(22, 22);
  paint(c, STAR, '#ecc35f', { pool: 6, hi: 'M0,-17L-4,-5L-14,-4L0,2Z' });
  ink(c, 'M0,-14V6M-14,-4L6,2', 0.8, INK, 0.35);
  return soak(v, S * 0.4, 0.7);
}
function interior(s, S) {
  const v = canvas(1000 * S, 700 * S),
    c = v.getContext('2d');
  c.scale(S, S);
  const w = pale(s.trim, 0.62);
  paint(c, R(-5, -5, 1010, 550), w, { ink: 0 });
  for (let x = 0; x < 1000; x += 125) {
    ink(c, R(x + 14, 40, 97, 330), 1.2, INK, 0.35);
    ink(c, R(x + 20, 46, 85, 318), 1, '#fffaf0', 0.9);
    ink(c, R(x + 14, 400, 97, 110), 1.2, INK, 0.35);
  }
  paint(c, R(-5, 378, 1010, 9), pale(s.trim, 0.3), { pool: 3, ink: 1 });
  paint(c, R(-5, 522, 1010, 20), pale(s.trim, 0.3), { pool: 5, ink: 1.1 });
  c.fillStyle = '#d9b98f';
  c.fillRect(0, 541, 1000, 160);
  for (let k = 0; k < 24; k++)
    ink(c, `M${500 + (k - 12) * 60},541L${500 + (k - 12) * 105},700`, 1, INK, 0.35);
  ink(c, 'M0,541H1000', 1.5);
  paint(c, O(500, 590, 270, 38), s.door, { pool: 16, ink: 1.2 });
  ink(c, O(500, 590, 250, 31), 1.4, '#f8f2e6', 0.8);
  paint(c, 'M385,536V190C385,90 615,90 615,190V536Z', '#c79f5a', { pool: 8 });
  paint(c, 'M398,536V194C398,106 602,106 602,194V536Z', '#dfe2e8', {
    pool: 22,
    hi: 'M420,536L520,130L560,130L460,536Z',
    ink: 1.2,
  });
  bow(c, 500, 118, 1.5, '#b5353f');
  for (const X of [250, 750]) {
    paint(c, R(X - 70, 250, 140, 8), '#8a644a', { pool: 3 });
    paint(c, R(X - 70, 350, 140, 8), '#8a644a', { pool: 3 });
    paint(c, R(X - 75, 430, 150, 110), pale(s.door, 0.1), { pool: 10 });
    paint(c, R(X - 82, 420, 164, 12), '#f1e5cf', { pool: 4 });
  }
  const put = {
    minou: () =>
      [215, 285, 715, 785].forEach((X, i) => {
        for (const y of [250, 350])
          paint(
            c,
            `M${X - 16},${y}v-34h32v34Z`,
            ['#e9b9b6', '#f4e3b4', '#b9cfae', '#8a5b46'][((i + y / 50) % 4) | 0],
            { pool: 5 },
          );
      }),
    aubepin: () =>
      [205, 250, 295, 705, 750, 795].forEach((X, i) => {
        for (const y of [250, 350, 420])
          perfume(
            c,
            X,
            y,
            1 + (i % 2) * 0.25,
            ['#e6c06e', '#e9b9b6', '#c9d6b0', '#bfd0e2', '#e0a45e'][
              ((i * 2 + y / 50) | 0) % 5
            ],
            ((i + y / 50) | 0) % 3,
          );
      }),
  }[s.id];
  if (put) put();
  else {
    const a = Object.values(ITEMS).filter((i) => i.shop === s.id);
    const small = a.filter((i) => !['outfit', 'coat', 'gloves'].includes(i.slot));
    if (small.length)
      [
        [215, 250],
        [285, 250],
        [215, 350],
        [285, 350],
        [250, 420],
        [715, 250],
        [785, 250],
        [715, 350],
        [785, 350],
        [750, 420],
      ].forEach(([X, y], i) => {
        const it = small[i % small.length],
          b = it.box || BOX[it.slot];
        icon(c, it.id, X, y, Math.min(1.1, 62 / b[3]));
      });
    if (a.some((i) => i.slot === 'outfit')) {
      const o = a.filter((i) => i.slot === 'outfit');
      mannequin(c, 90, 560, 1.02, [o[0].id]);
      mannequin(c, 910, 560, 1.02, [o[o.length - 1].id]);
    }
  }
  fir(
    c,
    [
      ...swag(-10, 250, 26, 46, 40),
      ...swag(250, 500, 26, 46, 40),
      ...swag(500, 750, 26, 46, 40),
      ...swag(750, 1010, 26, 46, 40),
    ],
    s.no,
    15,
  );
  return soak(v, S * 1.1, 1, s.no * 31);
}
