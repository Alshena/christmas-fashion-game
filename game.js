{
  const $ = (q) => document.querySelector(q),
    cv = $('#world'),
    g = cv.getContext('2d'),
    calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

  // SKIN TONES, HAIR COLOURS and HAIRSTYLES to choose from
  const SKINS = ['#f0c9a8', '#dfa77f', '#c98a62', '#a9683f', '#6f432e'],
    HAIRS = ['#33261f', '#6b3f28', '#a8552f', '#d3a75e', '#8b8a94'],
    CUTS = [
      ['long', 'Long'],
      ['wavy', 'Wavy'],
      ['blowout', 'Blowout'],
      ['bob', 'Bob'],
      ['bun', 'Bun'],
      ['curls', 'Curls'],
    ];

  // PERFUME NOTES
  const NOTES = [
    [
      'First note',
      [
        ['orange', 'Orange peel', '#eda24e'],
        ['pear', 'Winter pear', '#c5cf80'],
        ['mint', 'Frosted mint', '#9ccdbb'],
        ['bergamot', 'Bergamot', '#d9d77a'],
      ],
    ],
    [
      'Heart',
      [
        ['rose', 'Garden rose', '#dd8b95'],
        ['thorn', 'Hawthorn', '#f0dfe2'],
        ['violet', 'Violet', '#9a86c0'],
        ['jasmine', 'Jasmine', '#f3ead0'],
      ],
    ],
    [
      'Last note',
      [
        ['smoke', 'Wood smoke', '#a5795a'],
        ['vanilla', 'Vanilla', '#ecd6a0'],
        ['cedar', 'Cedar', '#b98a62'],
        ['amber', 'Amber', '#d99a4a'],
      ],
    ],
  ];
  const noteName = (id) => NOTES.flatMap((n) => n[1]).find((n) => n[0] === id);

  // Reads a shop's name from the SHOPS list in art.js, so you only rename it there
  const shopName = (id) => SHOPS.find((s) => s.id === id).name;

  // THE FIVE FRIENDS: position (x), the item they want, and what they say
  const FRIENDS = [
    {
      id: 'baptiste',
      name: 'Baptiste',
      x: 735,
      want: 'scent',
      ask: 'I need a perfume for Maman. She peels oranges by the fire, and her hands always smell of the roses she won’t stop pruning.',
      hint: `Orange first, then her roses, then that fireplace. ${shopName('aubepin')} can blend it.`,
      yes: 'That’s her. That’s the whole kitchen. She’ll cry, and then she’ll feed me.',
      look: {
        skin: '#dfa77f',
        hair: '#6b3f28',
        style: 'short',
        man: 1,
        pants: '#5d6478',
      },
      wear: { shoes: 'flats' },
      top: '#7d8f73',
      scarf: '#d9a94e',
    },
    {
      id: 'anselme',
      name: 'Monsieur Anselme',
      x: 1290,
      want: 'lace',
      ask: 'Forty Christmases, and my wife still dances when the pond freezes. Something white, that laces up snugly at the ankle?',
      hint: `Something for her feet, white, with laces. ${shopName('lorette')} would know.`,
      yes: 'Ha! She’ll be out on the ice before the coffee’s ready.',
      look: {
        skin: '#f0c9a8',
        hair: '#c9c6cc',
        style: 'short',
        man: 1,
        beard: 1,
        pants: '#4a4552',
      },
      wear: { shoes: 'flats' },
      top: '#5f6d92',
      scarf: '#b5404b',
    },
    {
      id: 'margot',
      name: 'Margot',
      x: 1850,
      want: 'beret',
      ask: 'My studio has no heating. My ears turn blue and then my paintings do too. Find me something soft, and very, very red.',
      hint: `Red, wool, and it goes on my head! Try ${shopName('corbeline')}.`,
      yes: 'Oh, it’s perfect. Expect a much warmer painting by New Year.',
      look: { skin: '#a9683f', hair: '#33261f', style: 'curls' },
      wear: { outfit: 'noir', shoes: 'tall' },
    },
    {
      id: 'ines',
      name: 'Colette',
      x: 2970,
      want: 'star',
      ask: 'I’m singing the midnight solo. The church is all candles, and I’d love something tiny by my face that catches the light.',
      hint: `Small, starry, for my ears. ${shopName('perdelune')} is just down the street.`,
      yes: 'They’re already twinkling! Listen for the high note. That one’s yours.',
      look: { skin: '#6f432e', hair: '#33261f', style: 'bun' },
      wear: { outfit: 'pine', shoes: 'flats' },
    },
    {
      id: 'colette',
      name: 'Zhrry',
      x: 3530,
      want: 'moon',
      ask: 'I dropped my evening bag off the ferry. It was round and silvery, like the moon sitting on the water.',
      hint: `A round, pale bag with a silver clasp. ${shopName('tournelle')} had one in the window.`,
      yes: 'The moon came back! Dinner’s on me. Bring your shoes and your gossip.',
      look: { skin: '#f0c9a8', hair: '#a8552f', style: 'bob' },
      wear: { outfit: 'boucle', shoes: 'redheel' },
    },
  ];
  for (const f of FRIENDS)
    if (f.top)
      f.look.shirt = (c) => {
        const col = f.top;
        limb(c, SL_R, 15, col);
        limb(c, SL_L, 15, col);
        paint(
          c,
          'M-30,-328C-12,-334 12,-334 30,-328C37,-300 33,-250 36,-188C12,-180 -12,-180 -36,-188C-33,-250 -37,-300 -30,-328Z',
          col,
          { pool: 10, sh: 'M10,-335L40,-320L40,-180L12,-180Z' },
        );
        ink(c, 'M0,-326V-184', 1.2);
        [-300, -270, -240, -210].forEach((y) =>
          paint(c, O(5, y, 2.2), '#d6b26a', { pool: 1, ink: 0.8 }),
        );
        paint(
          c,
          'M-17,-342C-6,-334 8,-334 17,-342L19,-328C8,-320 -8,-320 -19,-328Z',
          f.scarf,
          { pool: 4 },
        );
        paint(c, 'M-13,-328L-2,-325L-5,-272L-18,-274Z', f.scarf, { pool: 4 });
      };

  // Small text under each "Enter shop" button
  const HINTS = {
    minou: 'Catch falling scoops for stars',
    aubepin: 'Blend a perfume',
    corbeline: 'Knits, trousers, coats, hats',
    marivelle: 'Gowns, cocktail dresses, a suit',
    tournelle: 'Bags',
    lorette: 'Shoes and boots',
    perdelune: 'Jewels, sunglasses, hair bows',
  };
  const DOOR = (i) => i * FW + 454,
    PX = SHOPS.length * FW,
    TREE = PX + 430,
    END = PX + PW - 60,
    KEY = 'rue-de-noel-1';

  // ---- saved state
  let st = {
    name: '',
    look: { skin: SKINS[2], hair: HAIRS[0], style: 'long' },
    stars: 12,
    owned: ['start', 'flats'],
    worn: { outfit: 'start', shoes: 'flats' },
    scents: [],
    scent: null,
    bags: [], // shop ids of the shopping bags she carries
    gifts: {},
    best: 0,
    x: 1000,
    begun: false,
    party: false,
  };
  const load = (d) => {
    if (d && d.look && Array.isArray(d.owned)) {
      st = { ...st, ...d };
      if (!HAIR[st.look.style]) st.look.style = 'long';
      st.owned = st.owned.filter((i) => ITEMS[i]);
      if (!Array.isArray(st.bags)) st.bags = [];
      for (const k in st.worn) if (!ITEMS[st.worn[k]]) delete st.worn[k];
    }
  };
  // Start over: open index.html#reset and refresh
  try {
    if (location.hash === '#reset') localStorage.removeItem(KEY);
  } catch (e) {}
  try {
    load(JSON.parse(localStorage.getItem(KEY)));
  } catch (e) {}
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch (e) {}
  };
  try {
    window.claude?.hot?.snapshot(() => st);
  } catch (e) {}

  // How many gifts are delivered
  const given = () => Object.keys(st.gifts).length;

  let ac,
    sound = false,
    nextNote = 0,
    ni = 0;

  // MUSIC: note:length
  const TUNE =
    'G5:3 F5:1 E5:2 D5:2 C5:2 D5:2 E5:2 C5:2 D5:1 E5:1 F5:1 D5:1 E5:3 D5:1 C5:2 B4:2 C5:4 -:2 E5:2 E5:2 E5:4 E5:2 E5:2 E5:4 E5:2 G5:2 C5:3 D5:1 E5:8 F5:2 F5:2 F5:3 F5:1 F5:2 E5:2 E5:2 E5:2 G5:2 G5:2 F5:2 D5:2 C5:8 -:4'
      .split(' ')
      .map((n) => {
        const [a, b] = n.split(':');
        if (a === '-') return [0, +b];
        const k = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[a[0]] + 12 * (+a[1] + 1);
        return [440 * 2 ** ((k - 69) / 12), +b];
      });

  // Play one music-box note
  function ting(f, t, v = 0.09, l = 1.3) {
    if (!ac || !sound || !f) return;
    for (const [m, a] of [
      [1, 1],
      [3.01, 0.22],
      [5.4, 0.07],
    ]) {
      const o = ac.createOscillator(),
        q = ac.createGain();
      o.frequency.value = f * m;
      q.gain.setValueAtTime(v * a, t);
      q.gain.exponentialRampToValueAtTime(0.0001, t + l / m ** 0.5);
      o.connect(q).connect(ac.destination);
      o.start(t);
      o.stop(t + l);
    }
  }
  const chime = (...n) => {
    if (ac) n.forEach((f, i) => ting(f, ac.currentTime + i * 0.09, 0.13, 1));
  };

  // Turn music on or off
  function setSound(on) {
    sound = on;
    if (on) {
      try {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        ac.resume();
        nextNote = ac.currentTime + 0.2;
      } catch (e) {
        sound = false;
      }
    }
    $('#snd').setAttribute('aria-pressed', sound);
    $('#snd').querySelector('.off').style.display = sound ? 'none' : '';
  }
  function music() {
    if (!ac || !sound || document.hidden) return;
    if (nextNote < ac.currentTime - 1) nextNote = ac.currentTime + 0.1;
    while (nextNote < ac.currentTime + 0.3) {
      const [f, l] = TUNE[(ni = (ni + 1) % TUNE.length)];
      ting(f, nextNote);
      if (ni % 4 === 0) ting(f / 4, nextNote, 0.05, 1.6);
      nextNote += l * 0.17;
    }
  }

  // ---- sprites
  let W = 0,
    H = 0,
    K = 1,
    S = 1,
    dpr = 1,
    me,
    town = [],
    lamp,
    square,
    fur,
    starImg,
    room,
    roomId;
  const folk = {};
  const dress = (w = st.worn) => {
    me = person(st.look, w, Math.min(2.6, Math.max(2, S * 1.5)), st.bags);
  };

  // Fit the game to the window
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth;
    H = innerHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    K = H / 900;
  }
  addEventListener('resize', size);

  // ---- world state
  let x = st.x,
    tx = null,
    dir = 1,
    ph = 0,
    go = 0,
    cam = 0,
    mode = 'title',
    keys = {},
    stars = [],
    parts = [],
    flakes = [],
    dusk = 0,
    near = null,
    T = 0,
    last = 0,
    trail = 0,
    glow = 0;
  const SR = rng(Date.now() & 65535);

  // Add one star to the street
  const spawnStar = () =>
    stars.push({ x: 120 + SR() * (PX + 500), y: 560 + SR() * 140, p: SR() * 6 });
  for (let i = 0; i < 14; i++) spawnStar();
  for (let i = 0; i < (calm ? 40 : 130); i++)
    flakes.push({
      x: SR(),
      y: SR(),
      r: 1 + SR() * 3.2,
      v: 0.03 + SR() * 0.05,
      s: SR() * 6,
    });

  // Burst of confetti
  const puff = (X, Y, n, cols) => {
    for (let i = 0; i < n; i++)
      parts.push({
        x: X,
        y: Y,
        vx: (SR() - 0.5) * 160,
        vy: -SR() * 170 - 20,
        l: 1,
        c: cols[(SR() * cols.length) | 0],
        r: 2 + SR() * 4,
      });
  };

  // Draw the street, evening light and tree
  function drawTown() {
    const vw = W / K;
    cam = Math.max(0, Math.min(PX + PW - vw, cam));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#e6ded4';
    g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(
      dpr * K,
      0,
      0,
      dpr * K,
      -cam * K * dpr,
      mode === 'title' && W <= 760 ? -$('#title').offsetHeight * 0.62 * dpr : 0,
    );
    if (square && cam + vw > PX) {
      g.drawImage(square, PX, 0, PW, 900);
      g.drawImage(fur, TREE - 280, 58, 560, 760);
      FRIENDS.forEach((f, i) => {
        const G = st.gifts[f.id];
        if (G && G.img)
          g.drawImage(G.img, TREE - 215 + i * 92, GROUND + 2 + (i % 2) * 22, 96, 96);
      });
    }
    SHOPS.forEach((s, i) => {
      if (town[i] && cam + vw > i * FW && cam < (i + 1) * FW)
        g.drawImage(town[i], i * FW, 0, FW + 0.6, 900);
    });
    if (lamp)
      for (let i = 1; i <= SHOPS.length; i++)
        if (Math.abs(i * FW - cam - vw / 2) < vw / 2 + 100)
          g.drawImage(lamp, i * FW - 74, 290, 148, 499);
    // dusk settles with every gift; the windows do the rest
    if (dusk > 0.01) {
      g.save();
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = mix('#ffffff', '#5a609c', dusk);
      g.fillRect(cam - 2, 0, vw + 4, 900);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = Math.min(1, dusk * 1.05);
      SHOPS.forEach((s, i) => {
        const t = town[i];
        if (!t || cam + vw < i * FW || cam > (i + 1) * FW) return;
        const z = t.height / 900;
        for (const [a, b, w, h] of [
          [56, s.aw ? 396 : 350, 290, s.aw ? 262 : 308],
          [390, 354, 128, 56],
          [406, 440, 96, 146],
        ])
          g.drawImage(t, a * z, b * z, w * z, h * z, i * FW + a, b, w, h);
      });
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'screen';
      const lit = (X, Y, r, a, c = '255,190,90') => {
        if (X + r < cam || X - r > cam + vw) return;
        const q = g.createRadialGradient(X, Y, 0, X, Y, r);
        q.addColorStop(0, `rgba(${c},${a * dusk})`);
        q.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = q;
        g.fillRect(X - r, Y - r, 2 * r, 2 * r);
      };
      SHOPS.forEach((s, i) => {
        lit(i * FW + 200, 510, 290, 0.3);
        lit(i * FW + 454, 500, 170, 0.3);
        lit(i * FW + 240, 790, 260, 0.24);
      });
      for (let i = 1; i <= SHOPS.length; i++)
        for (const k of [-1, 1]) lit(i * FW + k * 42, 392, 120, 0.8, '255,206,120');
      g.restore();
    }
    const n = given();
    if (n && cam + vw > PX) {
      g.save();
      for (const b of treeBulbs) {
        if (b.k >= n) continue;
        const X = TREE + b.x,
          Y = 798 + b.y,
          a = 0.75 + 0.25 * Math.sin(T * 2 + b.x);
        g.globalCompositeOperation = 'screen';
        g.globalAlpha = 0.5 * a;
        g.fillStyle = b.c;
        g.beginPath();
        g.arc(X, Y, 13, 0, 7);
        g.fill();
        g.globalAlpha = 0.35 * a;
        g.beginPath();
        g.arc(X, Y, 22, 0, 7);
        g.fill();
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = 1;
        g.fillStyle = mix(b.c, '#fff4d6', 0.45);
        g.beginPath();
        g.arc(X, Y, 5.5, 0, 7);
        g.fill();
        g.strokeStyle = INK;
        g.lineWidth = 1;
        g.stroke();
      }
      if (n >= 5) {
        const q = g.createRadialGradient(TREE, 84, 0, TREE, 84, 170);
        q.addColorStop(0, 'rgba(255,220,130,.9)');
        q.addColorStop(1, 'rgba(255,220,130,0)');
        g.globalCompositeOperation = 'screen';
        g.fillStyle = q;
        g.fillRect(TREE - 170, -90, 340, 340);
      }
      g.restore();
      if (n >= 5) g.drawImage(starImg, TREE - 46, 38, 92, 92);
    }
  }

  // Draw the friends and their speech bubbles
  function drawFolk() {
    const vw = W / K;
    for (const f of FRIENDS)
      if (folk[f.id] && f.x > cam - 120 && f.x < cam + vw + 120) {
        drawPerson(g, folk[f.id], f.x, 806, f.id === 'anselme' ? 0.96 : 0.98, {
          dir: x < f.x ? -1 : 1,
          t: T + f.x,
        });
        if (!st.gifts[f.id]) {
          const y = 340 + Math.sin(T * 2.2 + f.x) * 5;
          g.save();
          g.translate(f.x, y);
          paint(
            g,
            'M-24,-22C-26,-36 26,-36 24,-22C28,-4 20,4 6,4L0,16L-5,4C-20,4 -28,-4 -24,-22Z',
            '#fdf8ee',
            { pool: 4 },
          );
          g.translate(0, -3);
          g.scale(0.42, 0.42);
          paint(g, R(-26, -24, 52, 34), '#b5404b', { pool: 4, ink: 2.4 });
          paint(g, R(-4, -24, 8, 34), '#f8f2e6', { pool: 1, ink: 1.6 });
          bow(g, 0, -26, 1, '#e6c27a');
          g.restore();
        }
      }
  }

  // Falling snow
  function drawSnow(dt) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#fffdf8';
    g.strokeStyle = 'rgba(110,116,160,.35)';
    g.lineWidth = 0.7;
    for (const f of flakes) {
      if (!calm) {
        f.y += f.v * dt * (1 + f.r * 0.3);
        f.x += Math.sin(T + f.s) * 0.0004;
      }
      if (f.y > 1.02) {
        f.y = -0.02;
        f.x = SR();
      }
      const X =
        (((f.x * W * 1.3 - cam * K * 0.25 * f.r * 0.3) % (W * 1.3)) + W * 1.3) %
        (W * 1.3);
      g.beginPath();
      g.arc(X, f.y * H, f.r, 0, 7);
      g.fill();
      g.stroke();
    }
  }

  // THE GAME LOOP: runs about 60 times a second
  function step(t) {
    requestAnimationFrame(step);
    t /= 1000;
    const dt = Math.min(0.05, t - last || 0.016);
    last = t;
    T += dt;
    music();
    dusk += ((given() / 5) * 0.92 - dusk) * Math.min(1, dt * 0.9);
    if (mode === 'shop') return drawShop();
    if (mode === 'scoops') return scoops(dt);
    let v = 0;
    if (mode === 'walk') {
      if (keys.l) v = -1;
      if (keys.r) v = 1;
      if (v) tx = null;
      else if (tx !== null) {
        const d = tx - x;
        if (Math.abs(d) < 6) {
          tx = null;
          arrive();
        } else v = Math.sign(d);
      }
    }
    const sp = 290;
    if (v) {
      x = Math.max(50, Math.min(END, x + v * sp * dt));
      dir = v;
      ph += dt * 8.2;
      go = Math.min(1, go + dt * 6);
    } else go = Math.max(0, go - dt * 6);
    const vw = W / K;
    cam +=
      (x -
        vw * (mode === 'title' ? (W > 760 ? 0.68 : 0.5) : 0.5) +
        dir * 30 * (vw > 700 ? 1 : 0.4) -
        cam) *
      Math.min(1, dt * (mode === 'title' ? 9 : 4));
    drawTown();
    for (const s of stars) {
      const y = s.y + Math.sin(T * 2 + s.p) * 8;
      if (s.x > cam - 30 && s.x < cam + vw + 30 && starImg) {
        g.save();
        g.translate(s.x, y);
        g.rotate(Math.sin(T + s.p) * 0.25);
        g.drawImage(starImg, -26, -26, 52, 52);
        g.restore();
      }
      if (mode === 'walk' && Math.abs(s.x - x) < 44) {
        s.dead = 1;
        st.stars += 2;
        hud();
        puff(s.x, y, 9, ['#ecc35f', '#fff3cf', '#d99a4a']);
        chime(1047, 1319, 1568);
        setTimeout(spawnStar, 7000);
      }
    }
    stars = stars.filter((s) => !s.dead);
    drawFolk();
    if (st.scent && v && (trail += dt) > 0.07) {
      trail = 0;
      const c = st.scent.map((n) => noteName(n)[2]);
      parts.push({
        x: x - dir * 20,
        y: 560 + SR() * 180,
        vx: -dir * 20,
        vy: -24,
        l: 1.3,
        c: c[(SR() * 3) | 0],
        r: 4 + SR() * 5,
        soft: 1,
      });
    }
    if (me) drawPerson(g, me, x, 842, 1.04, { dir, ph, go, t: T });
    for (const p of parts) {
      p.l -= dt * 1.1;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.soft) p.vy += 320 * dt;
      g.globalAlpha = Math.max(0, p.l) * (p.soft ? 0.55 : 1);
      g.fillStyle = p.c;
      g.beginPath();
      g.arc(p.x, p.y, p.r, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    parts = parts.filter((p) => p.l > 0);
    drawSnow(dt);
    if (mode === 'walk') findNear();
  }

  // ---- what is close enough to touch
  // Every place you can interact with
  function spots() {
    return [
      ...SHOPS.map((s, i) => ({
        k: 'shop',
        i,
        x: DOOR(i),
        r: 74,
        l: `Enter ${s.name}`,
        s: HINTS[s.id],
      })),
      ...FRIENDS.map((f) => ({
        k: 'friend',
        f,
        x: f.x,
        r: 104,
        l: st.gifts[f.id] ? `Say hello to ${f.name}` : `Talk to ${f.name}`,
        s: st.gifts[f.id] ? 'Gift delivered' : 'Has a Christmas wish',
      })),
      {
        k: 'tree',
        x: TREE,
        r: 170,
        l: given() >= 5 ? 'Light the star' : 'Look at the tree',
        s: given() >= 5 ? 'Everyone is waiting' : `${given()} of 5 rings lit`,
      },
    ];
  }

  // Find what is close enough and show its button
  function findNear() {
    let b = null;
    for (const s of spots()) {
      const d = Math.abs(s.x - x);
      if (d < s.r && (!b || d / s.r < b.d)) b = { ...s, d: d / s.r };
    }
    const key = b && b.l + b.s;
    if (key !== near?.l + near?.s || !b !== !near) {
      near = b;
      const e = $('#act');
      e.hidden = !b;
      if (b) e.innerHTML = `<b>${esc(b.l)}</b><span>${esc(b.s)}</span>`;
    } else if (b) near = b;
  }
  let goal = null;
  function arrive() {
    if (goal) {
      const G = goal;
      goal = null;
      findNear();
      if (near && near.l === G) act();
    }
  }

  // What the red button does
  function act() {
    if (mode !== 'walk' || !near) return;
    const n = near;
    tx = null;
    goal = null;
    if (n.k === 'shop') enter(n.i);
    if (n.k === 'friend') talk(n.f);
    if (n.k === 'tree')
      given() >= 5
        ? party()
        : say(
            'The Christmas tree',
            'Every gift you deliver lights one ring of the tree, and evening comes a little closer. Five gifts, five rings.',
          );
  }
  let held = false;
  const point = (e) => {
    tx = Math.max(50, Math.min(END, cam + e.clientX / K));
    goal = null;
  };
  cv.addEventListener('pointerdown', (e) => {
    if (mode === 'scoops') {
      cone = e.clientX;
      return;
    }
    if (mode !== 'walk') return;
    held = true;
    const X = cam + e.clientX / K,
      Y = e.clientY / K;
    point(e);
    const s = spots().find(
      (s) => Math.abs(s.x - X) < Math.min(s.r, 72) && Y > 330 && Y < 830,
    );
    if (s) {
      tx =
        Math.abs(s.x - x) < 8
          ? x + 0.1
          : s.x - (s.k === 'friend' ? 90 * Math.sign(s.x - x || 1) : 0);
      goal = s.l;
    }
  });
  cv.addEventListener('pointermove', (e) => {
    if (mode === 'scoops') cone = e.clientX;
    else if (held && mode === 'walk' && Math.abs(cam + e.clientX / K - tx) > 60) point(e);
  });
  addEventListener('pointerup', () => (held = false));
  addEventListener('pointercancel', () => (held = false));
  const KM = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r' };
  addEventListener('keydown', (e) => {
    if (e.target.matches('input')) return;
    if (e.key === 'Escape' && !$('#sheet').hidden) return $('#x').click();
    if (e.key === 'Escape' && mode === 'scoops') return endScoops();
    const k = KM[e.key];
    if (k) {
      keys[k] = true;
      if (mode === 'scoops') e.preventDefault();
    }
    if (
      (e.key === 'Enter' || e.key === 'e' || e.key === 'ArrowUp') &&
      mode === 'walk' &&
      e.target === document.body
    )
      act();
  });
  addEventListener('keyup', (e) => {
    const k = KM[e.key];
    if (k) keys[k] = false;
  });
  addEventListener('blur', () => (keys = {}));

  // ---- sheets
  // Refresh the star and gift counters
  function hud() {
    $('#n').textContent = st.stars;
    $('#gn').textContent = given() + '/5';
    save();
  }
  let onClose = null;

  // Open a panel
  function sheet(title, html, close, cls = '') {
    keys = {};
    $('#sheet').className = cls;
    $('#st').textContent = title;
    $('#sb').innerHTML = html;
    $('#sheet').hidden = false;
    document.body.classList.add('open');
    $('#toast').hidden = true;
    $('#act').hidden = true;
    near = null;
    onClose = close;
    $('#sb').scrollTop = 0;
    $('#st').focus({ preventScroll: true });
  }
  function closeSheet() {
    $('#sheet').hidden = true;
    document.body.classList.remove('open');
    const f = onClose;
    onClose = null;
    f?.();
  }
  $('#x').onclick = closeSheet;
  $('#act').onclick = act;

  // Go back to walking
  const walk = () => {
    mode = 'walk';
    dress();
    $('#hud').hidden = false;
  };
  const say = (t, h) => {
    mode = 'talk';
    sheet(
      t,
      `<p>${esc(h)}</p><button class="go" data-close>Back to the street</button>`,
      walk,
      'talk',
    );
  };
  $('#sb').addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) closeSheet();
  });
  let tm;

  // Short yellow message
  const toast = (t) => {
    const e = $('#toast');
    e.textContent = t;
    e.hidden = false;
    clearTimeout(tm);
    tm = setTimeout(() => (e.hidden = true), 2600);
  };
  const thumbs = {};

  // Small picture of an item
  function thumb(id) {
    if (thumbs[id]) return thumbs[id];
    const it = ITEMS[id],
      b = it.icon
        ? it.iconBox || [-36, -44, 72, id === 'operagloves' ? 112 : 66]
        : it.box || BOX[it.slot],
      v = canvas(190, 190),
      c = v.getContext('2d'),
      k = Math.min(158 / b[2], 158 / b[3]);
    c.translate(95, 95);
    c.scale(k, k);
    c.translate(-(b[0] + b[2] / 2), -(b[1] + b[3] / 2));
    (it.icon || it.draw)(c);
    return (thumbs[id] = soak(v, 1, 0.8).toDataURL());
  }

  // Picture of the blended perfume
  function bottle(notes, s = 1) {
    const v = canvas(150 * s, 170 * s),
      c = v.getContext('2d');
    c.scale(s, s);
    const k = notes.map((n) => (n ? noteName(n)[2] : '#eef0f0'));
    const m = mix(mix(k[0], k[1], 0.5), k[2], 0.33);
    perfume(c, 75, 152, 2.35, m, 0);
    k.forEach(
      (q, i) =>
        notes[i] &&
        inside(c, `M40,${128 - i * 22}h70v22h-70Z`, () => {
          c.globalAlpha = 0.55;
          perfume(c, 75, 152, 2.35, q, 0);
        }),
    );
    return soak(v, 1.2, 0.8).toDataURL();
  }
  const scentName = (s) => {
    const n = s.map((q) => noteName(q)[1].split(' ').pop());
    return `${n[1][0].toUpperCase() + n[1].slice(1)} & ${n[2]}`;
  };

  // ---- in the shop
  let shop,
    trying = {},
    pick;

  // Go into a shop
  function enter(i) {
    shop = SHOPS[i];
    if (shop.id === 'minou') return minou();
    mode = 'shop';
    room = roomId === shop.id ? room : interior(shop, Math.min(1.5, Math.max(1, S)));
    roomId = shop.id;
    trying = { ...st.worn };
    pick = null;
    chime(784, 1047);
    shop.id === 'aubepin' ? blend() : shelf();
  }

  // Ice cream shop
  function minou() {
    mode = 'shop';
    room = roomId === 'minou' ? room : interior(shop, Math.min(1.5, Math.max(1, S)));
    roomId = 'minou';
    trying = { ...st.worn };
    sheet(
      shopName('minou'),
      `<p>“The scoops are escaping again! Hold the cone, catch what you can, and I’ll pay you in stars. Mind the lumps of coal.”</p><p class="s">Slide your finger or mouse, or use the arrow keys. One star for every scoop${st.best ? `. Your best is ${st.best}` : ''}.</p><button class="go" id="play">Hold the cone</button>`,
      walk,
      'shop',
    );
    $('#play').onclick = () => {
      onClose = null;
      $('#sheet').hidden = true;
      startScoops();
    };
  }

  // Every purchase adds a shopping bag to her arm (she keeps the last six)
  function addBag(id) {
    st.bags = [...st.bags, id].slice(-6);
  }

  // Filter buttons: All, Casual, Formal, Chic, Vintage
  const STYLES = [
    ['casual', 'Casual'],
    ['formal', 'Formal'],
    ['chic', 'Chic'],
    ['vintage', 'Vintage'],
  ];
  function filters(list) {
    const has = STYLES.filter(([v]) => list.some((i) => i.style === v));
    if (has.length < 2) return '';
    return `<div class="tabs" role="group" aria-label="Style">${[['', 'All'], ...has].map(([v, n]) => `<button class="note" data-f="${v}" aria-pressed="${!v}">${n}</button>`).join('')}</div>`;
  }
  function bindFilters() {
    const tabs = $('#sb').querySelectorAll('[data-f]');
    tabs.forEach(
      (t) =>
        (t.onclick = () => {
          tabs.forEach((o) => o.setAttribute('aria-pressed', o === t));
          $('#sb')
            .querySelectorAll('.it')
            .forEach(
              (b) =>
                (b.hidden = !!t.dataset.f && ITEMS[b.dataset.id].style !== t.dataset.f),
            );
          $('#sb').scrollTop = 0;
        }),
    );
  }

  // Show the items for sale
  function shelf() {
    const list = Object.values(ITEMS).filter((i) => i.shop === shop.id);
    sheet(
      shop.name,
      `${filters(list)}<div class="grid">${list.map((i) => `<button class="it" data-id="${i.id}"><img alt="" src="${thumb(i.id)}"><b>${esc(i.name)}</b><span></span></button>`).join('')}</div><div id="pick" aria-live="polite"><p class="s">Tap a piece to try it on.</p></div>`,
      walk,
      'shop',
    );
    bindFilters();
    tags();
    $('#sb')
      .querySelectorAll('.it')
      .forEach(
        (b) =>
          (b.onclick = () => {
            pick = ITEMS[b.dataset.id];
            trying = { ...st.worn, [pick.slot]: pick.id };
            dress(trying);
            ting(880, ac?.currentTime, 0.08);
            info();
          }),
      );
  }
  function tags() {
    $('#sb')
      .querySelectorAll('.it')
      .forEach((b) => {
        const id = b.dataset.id,
          o = st.owned.includes(id);
        b.setAttribute('aria-pressed', pick?.id === id);
        b.querySelector('span').innerHTML =
          st.worn[ITEMS[id].slot] === id
            ? 'Wearing'
            : o
              ? 'Yours'
              : `${starI} ${ITEMS[id].price}`;
      });
  }

  // Description and Buy button of the chosen item
  function info() {
    tags();
    const o = st.owned.includes(pick.id),
      w = st.worn[pick.slot] === pick.id,
      short = pick.price - st.stars;
    $('#pick').innerHTML =
      `<p>${esc(pick.note)}</p>${o ? `<button class="go" id="buy">${w ? 'Take it off' : 'Wear it out'}</button>` : short > 0 ? `<button class="go" disabled>${short} more ${short > 1 ? 'stars' : 'star'} needed</button><p class="s">Catch paper stars on the street, or help at ${esc(shopName('minou'))}.</p>` : `<button class="go" id="buy">Buy for ${pick.price} stars</button>`}`;
    const b = $('#buy');
    if (b)
      b.onclick = () => {
        if (!o) {
          st.stars -= pick.price;
          st.owned.push(pick.id);
          addBag(pick.shop);
          st.worn[pick.slot] = pick.id;
          chime(1047, 1319, 1568, 2093);
        } else toggle(pick.id);
        hud();
        dress(st.worn);
        info();
      };
  }

  // Put an item on or take it off
  function toggle(id) {
    const s = ITEMS[id].slot;
    if (st.worn[s] !== id) st.worn[s] = id;
    else if (s === 'outfit') st.worn[s] = 'start';
    else if (s === 'shoes') st.worn[s] = 'flats';
    else delete st.worn[s];
  }
  let mixv = [null, null, null];

  // Perfume mixing
  function blend() {
    mixv = [null, null, null];
    sheet(
      shopName('aubepin'),
      `<div class="blend"><img id="bt" alt="Your perfume bottle"><div>${NOTES.map(([t, o], i) => `<fieldset><legend>${t}</legend>${o.map((n) => `<button class="note" data-i="${i}" data-n="${n[0]}" aria-pressed="false"><i style="background:${n[2]}"></i>${n[1]}</button>`).join('')}</fieldset>`).join('')}</div></div><button class="go" id="mk" disabled>Choose three notes</button><p class="s" id="bs" role="status">Wear a perfume and it follows you down the street as a trail of colour.</p>`,
      walk,
      'shop',
    );
    const up = () => {
      $('#bt').src = bottle(mixv, 1.4);
      $('#sb')
        .querySelectorAll('.note')
        .forEach((b) =>
          b.setAttribute('aria-pressed', mixv[b.dataset.i] === b.dataset.n),
        );
      const ok = mixv.every(Boolean),
        b = $('#mk');
      b.disabled = !ok || st.stars < 10;
      b.textContent = !ok
        ? 'Choose three notes'
        : st.stars < 10
          ? `${10 - st.stars} more stars needed`
          : `Bottle “${scentName(mixv)}” for 10 stars`;
    };
    up();
    $('#sb')
      .querySelectorAll('.note')
      .forEach(
        (b) =>
          (b.onclick = () => {
            mixv[b.dataset.i] = b.dataset.n;
            ting([659, 784, 988][b.dataset.i], ac?.currentTime, 0.1);
            up();
          }),
      );
    $('#mk').onclick = () => {
      st.stars -= 10;
      st.scents.push([...mixv]);
      addBag('aubepin');
      st.scent = [...mixv];
      dress();
      hud();
      chime(784, 988, 1319);
      up();
      $('#bs').textContent = `“${scentName(mixv)}” is yours, and you’re wearing it.`;
    };
  }

  // Draw the inside of a shop
  function drawShop() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#d9b98f';
    g.fillRect(0, 0, W, H);
    const r = $('#sheet').getBoundingClientRect(),
      side = r.top < H * 0.2 && r.width < W * 0.9,
      aw = side ? r.left : W,
      ah = side ? H : Math.max(200, r.top);
    const k = Math.max(aw / 1000, ah / 640, ah / 620),
      fy = ah * 0.93,
      cx = aw / 2;
    g.drawImage(room, cx - 500 * k, fy - 588 * k, 1000 * k, 700 * k);
    const s = Math.min(((ah - 64) * 0.9) / 455, aw / 260);
    drawPerson(g, me, cx, fy, s, { t: T });
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ---- wardrobe
  $('#ward').onclick = () => {
    if (mode !== 'walk') return;
    mode = 'shop';
    shop = null;
    room =
      roomId === 'marivelle' ? room : interior(SHOPS[3], Math.min(1.5, Math.max(1, S)));
    roomId = 'marivelle';
    wardrobe();
  };

  // Your wardrobe
  function wardrobe() {
    const L = st.look;
    sheet(
      'Wardrobe',
      `${filters(st.owned.map((i) => ITEMS[i]))}<div class="grid">${st.owned.map((i) => `<button class="it" data-id="${i}"><img alt="" src="${thumb(i)}"><b>${esc(ITEMS[i].name)}</b><span></span></button>`).join('')}</div>${st.scents.length ? `<h3>Perfumes</h3><div class="row">${st.scents.map((s, i) => `<button class="note" data-s="${i}">${s.map((n) => `<i style="background:${noteName(n)[2]}"></i>`).join('')}${scentName(s)}</button>`).join('')}</div>` : ''}${st.bags.length ? '<button class="go alt" id="putaway">Put the shopping bags down</button>' : ''}<h3>Your look</h3>${looks('w')}`,
      walk,
      'shop',
    );
    const down = $('#putaway');
    if (down)
      down.onclick = () => {
        st.bags = [];
        down.hidden = true;
        dress();
        save();
      };
    bindFilters();
    const up = () => {
      tags();
      $('#sb')
        .querySelectorAll('[data-s]')
        .forEach((b) =>
          b.setAttribute(
            'aria-pressed',
            st.scent === st.scents[b.dataset.s] ||
              JSON.stringify(st.scent) === JSON.stringify(st.scents[b.dataset.s]),
          ),
        );
    };
    pick = null;
    up();
    $('#sb')
      .querySelectorAll('.it')
      .forEach(
        (b) =>
          (b.onclick = () => {
            toggle(b.dataset.id);
            ting(880, ac?.currentTime, 0.08);
            dress();
            save();
            up();
          }),
      );
    $('#sb')
      .querySelectorAll('[data-s]')
      .forEach(
        (b) =>
          (b.onclick = () => {
            const s = st.scents[b.dataset.s];
            st.scent = JSON.stringify(st.scent) === JSON.stringify(s) ? null : s;
            save();
            up();
          }),
      );
    bindLooks($('#sb'));
  }
  function looks(p) {
    return `<div class="looks"><div role="group" aria-label="Skin">${SKINS.map((c) => `<button class="dot" data-k="skin" data-v="${c}" style="--c:${c}" aria-label="Skin tone"></button>`).join('')}</div><div role="group" aria-label="Hair colour">${HAIRS.map((c, i) => `<button class="dot" data-k="hair" data-v="${c}" style="--c:${c}" aria-label="${['Black', 'Brown', 'Auburn', 'Blonde', 'Silver'][i]} hair"></button>`).join('')}</div><div role="group" aria-label="Hair style">${CUTS.map(([v, n]) => `<button class="note" data-k="style" data-v="${v}">${n}</button>`).join('')}</div></div>`;
  }
  function bindLooks(root) {
    const up = () =>
      root
        .querySelectorAll('[data-k]')
        .forEach((b) =>
          b.setAttribute('aria-pressed', st.look[b.dataset.k] === b.dataset.v),
        );
    up();
    root.querySelectorAll('[data-k]').forEach(
      (b) =>
        (b.onclick = () => {
          st.look[b.dataset.k] = b.dataset.v;
          dress();
          save();
          up();
        }),
    );
  }

  // ---- the list and the gifts
  $('#list').onclick = () => {
    if (mode !== 'walk') return;
    mode = 'talk';
    sheet(
      'Christmas list',
      `<ul class="wish">${FRIENDS.map((f) => `<li class="${st.gifts[f.id] ? 'done' : ''}"><b>${f.name}</b><span>${st.gifts[f.id] ? 'Delivered' : esc(f.hint)}</span></li>`).join('')}</ul><button class="go" data-close>Back to the street</button>`,
      walk,
      'talk',
    );
  };

  // Talk to a friend and offer a gift
  function talk(f) {
    mode = 'talk';
    const done = st.gifts[f.id];
    if (done) return say(f.name, f.yes);
    const opts = [
      ...st.owned
        .filter((i) => ITEMS[i].price)
        .map((i) => ({ v: i, n: ITEMS[i].name, img: thumb(i) })),
      ...st.scents.map((s, i) => ({ v: 'scent:' + i, n: scentName(s), img: bottle(s) })),
    ];
    sheet(
      f.name,
      `<p>“${esc(f.ask)}”</p>${opts.length ? `<h3>Give something you own</h3><div class="grid">${opts.map((o) => `<button class="it" data-v="${o.v}"><img alt="" src="${o.img}"><b>${esc(o.n)}</b></button>`).join('')}</div>` : ''}<button class="go" data-close>${opts.length ? 'Not yet' : 'I’ll find it'}</button>`,
      walk,
      'talk',
    );
    $('#sb')
      .querySelectorAll('[data-v]')
      .forEach(
        (b) =>
          (b.onclick = () => {
            const v = b.dataset.v,
              ok = v.startsWith('scent:')
                ? f.want === 'scent' &&
                  st.scents[+v.slice(6)].join() === 'orange,rose,smoke'
                : f.want === v;
            if (ok) wrap(f, v);
            else {
              chime(392, 330);
              toast(
                v.startsWith('scent:') && f.want === 'scent'
                  ? 'Lovely, but not quite Maman. ' + f.hint
                  : 'Not quite. ' + f.hint,
              );
            }
          }),
      );
  }

  // Choose paper and ribbon, then give the gift
  function wrap(f, v) {
    let p = 0,
      q = 0;
    sheet(
      `Wrap it for ${f.name}`,
      `<div class="wrap"><img id="pk" alt="The wrapped present"><div><h3>Paper</h3><div class="row">${PAPERS.map((c, i) => `<button class="dot" data-p="${i}" style="--c:${c}" aria-label="${['Red', 'Blue', 'Gold', 'Green'][i]} paper"></button>`).join('')}</div><h3>Ribbon</h3><div class="row">${RIBBONS.map((c, i) => `<button class="dot" data-q="${i}" style="--c:${c}" aria-label="${['Cream', 'Gold', 'Black'][i]} ribbon"></button>`).join('')}</div></div></div><button class="go" id="gv">Give it to ${f.name}</button>`,
      walk,
      'talk',
    );
    const up = () => {
      const c = canvas(200, 200),
        k = c.getContext('2d');
      present(k, 100, 185, 2.35, p, q);
      $('#pk').src = soak(c, 1.6, 0.9).toDataURL();
      $('#sb')
        .querySelectorAll('.dot')
        .forEach((b) =>
          b.setAttribute(
            'aria-pressed',
            b.dataset.p ? +b.dataset.p === p : +b.dataset.q === q,
          ),
        );
    };
    up();
    $('#sb')
      .querySelectorAll('.dot')
      .forEach(
        (b) =>
          (b.onclick = () => {
            b.dataset.p ? (p = +b.dataset.p) : (q = +b.dataset.q);
            up();
          }),
      );
    $('#gv').onclick = () => {
      if (v.startsWith('scent:')) {
        const s = st.scents.splice(+v.slice(6), 1)[0];
        if (JSON.stringify(s) === JSON.stringify(st.scent)) st.scent = null;
      } else {
        st.owned = st.owned.filter((i) => i !== v);
        if (st.worn[ITEMS[v].slot] === v) toggle(v);
      }
      st.gifts[f.id] = { p, q };
      st.stars += 10;
      gimg();
      dressFolk(f);
      hud();
      chime(784, 988, 1175, 1568, 1976);
      const n = given();
      sheet(
        f.name,
        `<p>“${esc(f.yes)}”</p><p class="s">${n < 5 ? `Ring ${n} of the tree is glowing, and 10 stars are tucked in your pocket.` : 'The whole tree is glowing. Put on your best and go to the square to light the star.'}</p><button class="go" data-close>Merry Christmas, ${esc(f.name)}</button>`,
        () => {
          walk();
          puff(f.x, 520, 30, ['#ecc35f', '#b5404b', '#fff3cf', '#6d9478']);
        },
        'talk',
      );
    };
  }
  function gimg() {
    FRIENDS.forEach((f) => {
      const G = st.gifts[f.id];
      if (G && !(G.img instanceof HTMLCanvasElement)) {
        const c = canvas(192, 192),
          k = c.getContext('2d');
        present(k, 96, 180, 2, G.p, G.q);
        soak(c, 1.4, 0.9);
        Object.defineProperty(G, 'img', {
          value: c,
          enumerable: false,
          configurable: true,
        });
      }
    });
  }
  function dressFolk(f) {
    const w = { ...f.wear };
    if (st.gifts[f.id] && f.id === 'margot') w.hat = 'beret';
    if (st.gifts[f.id] && f.id === 'ines') w.ear = 'star';
    if (st.gifts[f.id] && f.id === 'colette') w.bag = 'moon';
    folk[f.id] = person(f.look, w, Math.min(2, Math.max(1.5, S * 1.2)));
  }

  // ---- the scoop game
  let cone = 0,
    cx = 0,
    fall = [],
    stack = [],
    left = 0,
    got = 0,
    nextS = 0,
    sway = 0;
  const FL = ['#e9a9ae', '#f4e3b4', '#b9cfae', '#8a5b46', '#c5b6dc', '#f3bd84'],
    scoopImg = {};
  function scoopSprite(k) {
    if (scoopImg[k]) return scoopImg[k];
    const v = canvas(120, 100),
      c = v.getContext('2d');
    c.scale(1.6, 1.6);
    c.translate(37, 34);
    if (k === 'coal')
      paint(c, 'M-20,6L-14,-14L4,-20L20,-8L18,12L-4,18Z', '#48434e', {
        sh: 'M4,-20L20,-8L18,12L6,4Z',
        hi: 'M-12,-12L2,-17L0,-6Z',
      });
    else
      paint(
        c,
        'M-28,8C-30,-34 30,-34 28,8C24,18 18,8 12,14C5,20 -1,9 -8,15C-15,19 -24,16 -28,8Z',
        k,
        { hi: 'M-20,-2C-18,-16 -8,-22 0,-22C-8,-16 -12,-8 -13,2Z' },
      );
    return (scoopImg[k] = soak(v, 1.4, 1));
  }

  // Start the ice cream game
  function startScoops() {
    mode = 'scoops';
    cone = cx = W / 2;
    fall = [];
    stack = [];
    left = 30;
    got = 0;
    nextS = 0;
    $('#sheet').hidden = true;
    $('#hud').hidden = true;
    $('#sc').hidden = false;
    $('#act').hidden = true;
  }

  // Finish the ice cream game and pay stars
  function endScoops() {
    mode = 'shop';
    $('#sc').hidden = true;
    $('#hud').hidden = false;
    const best = got > st.best;
    st.best = Math.max(best ? got : 0, st.best);
    st.stars += got;
    hud();
    chime(784, 1047, 1319);
    sheet(
      shopName('minou'),
      `<p>“${got > 24 ? 'Magnificent. I’m naming a sundae after you.' : got > 12 ? 'Look at that tower! You’ve done this before.' : 'Every scoop counts. The pigeons thank you for the rest.'}”</p><p class="s">You caught ${got} ${got === 1 ? 'scoop' : 'scoops'} and earned ${got} ${got === 1 ? 'star' : 'stars'}${best && got ? ', your best so far' : ''}.</p><button class="go" id="play">Play again</button><button class="go alt" data-close>Back to the street</button>`,
      walk,
      'shop',
    );
    $('#play').onclick = () => {
      onClose = null;
      startScoops();
    };
  }

  // One frame of the ice cream game
  function scoops(dt) {
    left -= dt;
    if (left <= 0) return endScoops();
    $('#tl').textContent = Math.ceil(left);
    $('#sg').textContent = got;
    if (keys.l) cone -= W * 0.95 * dt;
    if (keys.r) cone += W * 0.95 * dt;
    const u = Math.min(W / 420, H / 760, 1.5);
    cone = Math.max(34 * u, Math.min(W - 34 * u, cone));
    const old = cx;
    cx += (cone - cx) * Math.min(1, dt * 16);
    sway += ((old - cx) * 0.9 - sway) * Math.min(1, dt * 7);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const k = Math.max(W / 1000, H / 690);
    g.drawImage(room, W / 2 - 500 * k, H - 690 * k, 1000 * k, 700 * k);
    g.fillStyle = 'rgba(243,236,223,.35)';
    g.fillRect(0, 0, W, H);
    nextS -= dt;
    if (nextS < 0) {
      nextS = 0.62 - Math.min(0.25, (30 - left) * 0.01);
      fall.push({
        x: 40 * u + SR() * (W - 80 * u),
        y: -40,
        k: SR() < 0.17 ? 'coal' : FL[(SR() * FL.length) | 0],
        v: ((190 + (30 - left) * 7 + SR() * 60) * H) / 760,
      });
    }
    const show = stack.slice(-6),
      base = H - 130 * u,
      top = base - show.length * 25 * u;
    g.save();
    g.translate(cx, base);
    g.scale(u, u);
    paint(g, 'M-30,0L0,104L30,0Z', '#d9a868', { sh: 'M4,0H34L0,110Z' });
    inside(g, 'M-30,0L0,104L30,0Z', () => {
      for (let i = -5; i < 6; i++)
        ink(g, `M${i * 13},0l50,104M${i * 13},0l-50,104`, 1, '#7c522c', 0.6);
    });
    paint(g, 'M-33,-6H33L29,8H-29Z', '#e3b87b', { pool: 4 });
    g.restore();
    show.forEach((s, i) =>
      g.drawImage(
        scoopSprite(s),
        cx - 37.5 * u + sway * (i + 1) * 0.45,
        base - (i * 25 + 44) * u,
        75 * u,
        62 * u,
      ),
    );
    for (const f of fall) {
      f.y += f.v * dt;
      g.drawImage(scoopSprite(f.k), f.x - 37.5 * u, f.y - 31 * u, 75 * u, 62 * u);
      if (
        !f.hit &&
        f.y > top - 16 * u &&
        f.y < top + 34 * u &&
        Math.abs(f.x - cx - sway * show.length * 0.4) < 42 * u
      ) {
        f.hit = 1;
        if (f.k === 'coal') {
          got = Math.max(0, got - 2);
          stack.splice(-2);
          chime(220, 185);
        } else {
          got++;
          stack.push(f.k);
          ting([523, 587, 659, 784, 880][got % 5] * 2, ac?.currentTime, 0.1, 0.7);
        }
      }
    }
    fall = fall.filter((f) => !f.hit && f.y < H + 60);
    drawSnow(dt);
  }
  $('#sq').onclick = endScoops;

  // ---- the last page
  // The ending and the Christmas card
  function party() {
    mode = 'talk';
    st.party = true;
    save();
    chime(1047, 1319, 1568, 2093, 2637);
    const v = canvas(900, 1200),
      c = v.getContext('2d');
    c.drawImage(
      square,
      (150 * square.width) / PW,
      0,
      (675 * square.width) / PW,
      square.height,
      0,
      0,
      900,
      1200,
    );
    c.save();
    c.translate(-200, 0);
    c.scale(4 / 3, 4 / 3);
    c.drawImage(fur, TREE - PX - 280, 58, 560, 760);
    c.restore();
    c.save();
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = '#6d72ab';
    c.fillRect(0, 0, 900, 1200);
    c.globalCompositeOperation = 'screen';
    const q = c.createRadialGradient(375, 640, 50, 375, 640, 640);
    q.addColorStop(0, 'rgba(255,196,96,.55)');
    q.addColorStop(1, 'rgba(255,196,96,0)');
    c.fillStyle = q;
    c.fillRect(0, 0, 900, 1200);
    c.restore();
    const X = (n) => ((TREE - PX + n) * 4) / 3 - 200;
    for (const b of treeBulbs) {
      const a = X(b.x),
        y = ((798 + b.y) * 4) / 3;
      c.globalAlpha = 0.35;
      c.fillStyle = b.c;
      c.beginPath();
      c.arc(a, y, 24, 0, 7);
      c.fill();
      c.globalAlpha = 1;
      c.fillStyle = mix(b.c, '#fff4d6', 0.45);
      c.beginPath();
      c.arc(a, y, 8, 0, 7);
      c.fill();
    }
    c.drawImage(starImg, X(0) - 75, 40, 150, 150);
    FRIENDS.forEach((f, i) => {
      const G = st.gifts[f.id];
      if (G?.img) c.drawImage(G.img, 20 + i * 92, 960 + (i % 2) * 26, 150, 150);
    });
    const sp = person(st.look, st.worn, 3.4, st.bags);
    drawPerson(c, sp, 645, 1110, 1.72);
    const r = rng(6);
    c.fillStyle = '#fffdf8';
    for (let i = 0; i < 150; i++) {
      c.globalAlpha = 0.85;
      c.beginPath();
      c.arc(r() * 900, r() * 1200, 1.5 + r() * 4, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    const out = canvas(980, 1390),
      o = out.getContext('2d');
    o.fillStyle = '#fbf6ec';
    o.fillRect(0, 0, 980, 1390);
    o.drawImage(v, 40, 40);
    ink(o, R(40, 40, 900, 1200), 3);
    sign(
      o,
      `Joyeux Noël${st.name ? ', ' + st.name : ''}`,
      490,
      1300,
      60,
      '#a13640',
      undefined,
      860,
    );
    sign(o, 'Rue de Noël · 24 décembre', 490, 1354, 26, INK, '400 SIZEpx Delius');
    sheet(
      'The star is lit',
      `<img class="card" alt="A watercolour Christmas card of you beside the tree" src="${out.toDataURL('image/jpeg', 0.9)}"><p class="s">Press and hold, or right-click, the card to save it. Change outfits and come back for another.</p><button class="go" data-close>Keep strolling</button>`,
      () => {
        walk();
        for (let i = 0; i < 4; i++) puff(TREE - 150 + i * 100, 300, 26, BULB);
      },
      'talk',
    );
  }

  // ---- beginning
  const starI =
    '<svg viewBox="-19 -19 38 38" aria-hidden="true"><path d="' +
    STAR +
    '" fill="#ecc35f" stroke="#2e2723" stroke-width="2.4" stroke-linejoin="round"/></svg>';
  document.querySelectorAll('.si').forEach((e) => (e.innerHTML = starI));
  $('#tlook').innerHTML = looks('t');
  $('#nm').value = st.name;
  $('#nm').oninput = (e) => {
    st.name = e.target.value.trim().slice(0, 16);
    save();
  };
  $('#begin').onclick = () => {
    st.begun = true;
    $('#title').hidden = true;
    setSound(true);
    walk();
    hud();
    chime(784, 1047, 1319);
    if (!given())
      toast(
        'Tap or hold where you want to walk. Look for people with a present over their heads.',
      );
  };
  $('#snd').onclick = () => setSound(!sound);
  addEventListener('pagehide', () => {
    st.x = x;
    save();
  });
  setInterval(() => {
    st.x = x;
    save();
  }, 5000);

  // Load everything and begin
  async function start(d) {
    if (d && d.look) load(d);
    x = st.x || 1000;
    size();
    S = Math.min(2, Math.max(1, K * dpr));
    try {
      await Promise.race([
        Promise.all([
          document.fonts.load("800 40px 'Life Savers'"),
          document.fonts.load('16px Delius'),
        ]),
        new Promise((r) => setTimeout(r, 3000)),
      ]);
    } catch (e) {}
    const rest = () => new Promise((r) => setTimeout(r));
    cam = x - (W / K) * (W > 760 ? 0.68 : 0.5);
    const at = Math.max(0, Math.min(6, (x / FW) | 0));
    bindLooks($('#tlook'));
    dress();
    starImg = starSprite(2);
    lamp = lampPost(S);
    town[at] = facade(SHOPS[at], at, S);
    requestAnimationFrame(step);
    await rest();
    for (const i of [0, 1, 2, 3, 4, 5, 6].sort(
      (a, b) => Math.abs(a - at) - Math.abs(b - at),
    ))
      if (!town[i]) {
        town[i] = facade(SHOPS[i], i, S);
        await rest();
      }
    for (const f of FRIENDS) {
      dressFolk(f);
      await rest();
    }
    gimg();
    square = place(S);
    await rest();
    fur = tree(S * 1.2);
    const b = $('#begin');
    b.disabled = false;
    b.textContent = st.begun ? 'Back to the street' : 'Step outside';
  }
  const hot = window.claude?.hot;
  hot?.ready ? hot.ready(start) : start(hot?.data);
}
