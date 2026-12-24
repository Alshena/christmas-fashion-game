const INK = '#2e2723',
  PAPER = '#f3ecdf',
  SHADOW = '#767ca6';

// Turn "#rrggbb" into [r, g, b]
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

// Blend two colours; t = 0 gives a, t = 1 gives b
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

// Darker version of a colour
const dark = (c, t = 0.25) => mix(c, '#33293f', t),
  pale = (c, t = 0.4) => mix(c, PAPER, t);

// Repeatable random numbers from a seed
function rng(s) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Make an off-screen canvas
const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
};

// ---- tileable noise, 512 x 512
const N = 512;

// Smooth random texture, used for the paper and pigment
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

// The watercolour effect: wobbles the lines and makes the paint uneven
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

// ---- brush strokes
const P = (d) => (typeof d === 'string' ? new Path2D(d) : d);

// Fill a shape with paint, shade it, then outline it in ink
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

// Draw one ink line
function ink(c, d, w = 1.1, col = INK, a = 0.8) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = col;
  c.globalAlpha = a;
  c.lineWidth = w;
  c.stroke(P(d));
  c.restore();
}

// Rectangle path
const R = (x, y, w, h) => `M${x},${y}h${w}v${h}h${-w}Z`;

// Circle or oval path
const O = (x, y, r, q = r) =>
  `M${x - r},${y}a${r},${q} 0 1,0 ${2 * r},0a${r},${q} 0 1,0 ${-2 * r},0Z`;

// Draw something twice, mirrored left and right
const mir = (c, f) => {
  f(c);
  c.save();
  c.scale(-1, 1);
  f(c);
  c.restore();
};

// Draw an arm or sleeve as a thick line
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

// Hand-lettered shop sign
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

// ---- fir, bulbs, snow
const BULB = ['#c8404c', '#e2ab46', '#f6e6bd', '#5f7fb0'];

// Fir branches with coloured bulbs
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

// Points along a hanging garland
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

// Ribbon bow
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

// Door wreath
function wreath(c, x, y, r, seed, col = '#b5353f') {
  fir(c, ring(x, y, r), seed, r * 0.42);
  bow(c, x, y + r, r / 30, col);
}

// Snow sitting on a ledge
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

// ---- things in the windows
// Perfume bottle (kind 0, 1 or 2)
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

// Shop-window mannequin wearing items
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

// One item drawn by itself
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

// ---- the people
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

// EVERY PIECE OF CLOTHING: slot, shop, price, name, note, and how to draw it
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
for (const k in ITEMS) ITEMS[k].id = k;

// HAIRSTYLES: the back layer, then the front layer
const HAIR = {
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

// Eyes, brows, nose, lips and beard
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

// Upper leg (seg 0) or lower leg (seg 1)
function legSkin(c, L, seg) {
  const col = L.pants || L.skin,
    k = L.pants ? 1.35 : 1;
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
  c.restore();
}
// a whole person becomes three soaked sprites: thigh, shin + shoe, and everything above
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

// Build a whole person from a look and the items worn
function person(L, worn, S = 2) {
  const it = (s) => worn[s] && ITEMS[worn[s]];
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
    co?.draw(c);
    paint(c, 'M-34,-246C-28,-248 -22,-244 -20,-240C-22,-235 -30,-235 -35,-240Z', L.skin, {
      pool: 2,
      ink: 1.1,
    });
    it('bag')?.draw(c);
    face(c, L);
    HAIR[L.style].front(c, L.hair);
    it('ear')?.draw(c);
    it('hat')?.draw(c);
  });
  return {
    upper,
    thigh: sprite(S, (c) => legSkin(c, L, 0)),
    shin: sprite(S, (c) => {
      legSkin(c, L, 1);
      it('shoes')?.draw(c);
    }),
    long: it('outfit')?.long,
    pants: L.pants,
  };
}

// Draw a person on screen, with the walking animation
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

// ---- buildings
const FW = 560,
  GROUND = 745;

// THE BOUTIQUES
const SHOPS = [
  {
    id: 'minou',
    name: 'Glace Newyork',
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
    name: 'Diptyque',
    sub: 'parfumeur',
    no: 7,
    wall: '#efe6d2',
    trim: '#6f8f78',
    door: '#7fa184',
    sign: '#45694f',
  },
  {
    id: 'corbeline',
    name: 'Coco Chanel',
    sub: 'couture',
    no: 8,
    wall: '#f3ede2',
    trim: '#4d4852',
    door: '#4a4552',
    sign: '#2f2a33',
  },
  {
    id: 'marivelle',
    name: 'Elie Saab',
    sub: 'robes de bal',
    no: 9,
    wall: '#ece3e0',
    trim: '#9b93b5',
    door: '#b9a3b8',
    sign: '#6e6493',
  },
  {
    id: 'tournelle',
    name: 'Christian Dior',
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
    name: 'Christian Louboutin',
    sub: 'bottier',
    no: 13,
    wall: '#efe2d2',
    trim: '#a4454c',
    door: '#b4474f',
    sign: '#a13640',
  },
  {
    id: 'perdelune',
    name: 'Van Cleef & Arpels',
    sub: 'Jewelry',
    no: 15,
    wall: '#e8e4e2',
    trim: '#5d6b9b',
    door: '#5a6797',
    sign: '#3f4c80',
  },
];

// What stands in each shop window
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
    mannequin(c, x + 85, b + 20, 0.86, ['boucle']);
    mannequin(c, x + 225, b + 20, 0.86, ['noir']);
  }
  if (s.id === 'marivelle') {
    mannequin(c, x + 90, b, 0.88, ['rose']);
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

// Paint one whole shop front
function facade(s, i, S) {
  const v = canvas(FW * S, 900 * S),
    c = v.getContext('2d'),
    r = rng(i * 77 + 5);
  c.scale(S, S);
  paint(c, R(-5, -5, FW + 10, 755), s.wall, { ink: 0 });
  // upper storey: shutters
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
  // cornice with dentils
  paint(c, R(-5, 212, FW + 10, 12), pale(SHADOW, 0.55), { pool: 4 });
  paint(c, R(-5, 224, FW + 10, 17), s.wall, { pool: 4, ink: 1 });
  for (let x = 3; x < FW; x += 11.5)
    paint(c, R(x, 226, 6.5, 12), pale(SHADOW, 0.35), { pool: 2, ink: 0.9 });
  paint(c, R(-5, 241, FW + 10, 8), pale(SHADOW, 0.45), { pool: 3 });
  snowcap(c, -6, 212, FW + 12, i + 40, 11);
  // fascia and sign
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
  // shopfront joinery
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
  // door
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
  // little things on the pavement
  if (i % 2) tub(c, 365, 752);
  else rack(c, s, 20);
  const out = soak(v, S * 1.15, 1, i * 137);
  return out;
}

// Snowy pavement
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

// Street lamp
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
// ---- the square at the end of the street, and its tree
const PW = 900;

// The square at the end of the street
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

// The big Christmas tree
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

// Positions and colours of the tree lights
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

// GIFT WRAP: paper colours, then ribbon colours
const PAPERS = ['#b5404b', '#5f83a8', '#e6c27a', '#6d9478'],
  RIBBONS = ['#f8f2e6', '#d6b26a', '#38333a'];

// A wrapped present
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

// The paper star you collect
function starSprite(S) {
  const v = canvas(44 * S, 44 * S),
    c = v.getContext('2d');
  c.scale(S, S);
  c.translate(22, 22);
  paint(c, STAR, '#ecc35f', { pool: 6, hi: 'M0,-17L-4,-5L-14,-4L0,2Z' });
  ink(c, 'M0,-14V6M-14,-4L6,2', 0.8, INK, 0.35);
  return soak(v, S * 0.4, 0.7);
}
// ---- shop interiors, floor line at y = 540 of 600
// The room inside a shop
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
    const small = a.filter((i) => !['outfit', 'coat'].includes(i.slot));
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
