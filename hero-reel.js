(() => {
  const container = document.querySelector('[role="img"][aria-label*="How TrueLabel works"]');
  if (!container) return;

  const aspectBox = container.querySelector('[style*="aspect-ratio"]');
  const clipBox = aspectBox && aspectBox.firstElementChild;
  const player = clipBox && clipBox.querySelector('.__remotion-player');
  if (!aspectBox || !clipBox || !player) return;

  const FPS = 30;
  const COMP_SIZE = 720;
  const SCENE_LEN = Math.round(3.4 * FPS); // 102 frames
  const TOTAL_FRAMES = 714; // 7 * 102

  const ORANGE = '#ff5b1f';
  const BROWN = '#3a1d16';
  const MUTED = '#6b5a52';
  const LINE = '#ecdcc8';
  const RED = '#dc2626';
  const AMBER = '#f59e0b';
  const GREEN = '#16a34a';
  const CREAM = '#fff5e8';
  const FONT_ANTON = 'var(--font-anton), "Impact", sans-serif';

  // Responsive 720x720 scaling so desktop & mobile never clip or overflow.
  const applyScale = () => {
    const size = aspectBox.getBoundingClientRect().width || aspectBox.offsetWidth;
    if (!size) return;
    const scale = size / COMP_SIZE;
    const offset = (size - COMP_SIZE) / 2;
    clipBox.style.width = `${size}px`;
    clipBox.style.height = `${size}px`;
    player.style.transform = `scale(${scale})`;
    player.style.marginLeft = `${offset}px`;
    player.style.marginTop = `${offset}px`;
  };

  applyScale();
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(applyScale);
    ro.observe(aspectBox);
  }
  window.addEventListener('resize', applyScale, { passive: true });

  // Respect prefers-reduced-motion: leave the finished static Scene 2 fallback scaled cleanly.
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  // Math helpers matching Remotion's interpolate, spring, and easing.
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // Cubic bezier evaluator (x1, y1, x2, y2).
  const createCubicBezier = (x1, y1, x2, y2) => {
    const sampleX = (t) => ((1 - 3 * x2 + 3 * x1) * t + (3 * x2 - 6 * x1)) * t * t + 3 * x1 * t;
    const sampleY = (t) => ((1 - 3 * y2 + 3 * y1) * t + (3 * y2 - 6 * y1)) * t * t + 3 * y1 * t;
    const slopeX = (t) => 3 * (1 - 3 * x2 + 3 * x1) * t * t + 2 * (3 * x2 - 6 * x1) * t + 3 * x1;
    return (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) {
        const dx = slopeX(t);
        if (Math.abs(dx) < 1e-6) break;
        t = clamp(t - (sampleX(t) - x) / dx, 0, 1);
      }
      return sampleY(t);
    };
  };

  const easeBezier = createCubicBezier(0.16, 1, 0.3, 1);
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const interpolate = (value, inputRange, outputRange, easing) => {
    const last = inputRange.length - 1;
    if (value <= inputRange[0]) return outputRange[0];
    if (value >= inputRange[last]) return outputRange[last];
    for (let i = 0; i < last; i++) {
      const a = inputRange[i];
      const b = inputRange[i + 1];
      if (value >= a && value <= b) {
        let t = b === a ? 1 : (value - a) / (b - a);
        if (easing) t = easing(clamp(t, 0, 1));
        return outputRange[i] + (outputRange[i + 1] - outputRange[i]) * t;
      }
    }
    return outputRange[last];
  };

  const parseColor = (str) => {
    const s = str.trim();
    if (s.startsWith('#')) {
      const hex = s.slice(1);
      const n = parseInt(hex, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
    }
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (m) {
      const parts = m[1].split(',').map((p) => parseFloat(p.trim()));
      return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
    }
    return [0, 0, 0, 0];
  };

  const interpolateColor = (value, inputRange, colors) => {
    const parsed = colors.map(parseColor);
    const r = Math.round(interpolate(value, inputRange, parsed.map((c) => c[0])));
    const g = Math.round(interpolate(value, inputRange, parsed.map((c) => c[1])));
    const b = Math.round(interpolate(value, inputRange, parsed.map((c) => c[2])));
    const a = interpolate(value, inputRange, parsed.map((c) => c[3]));
    return a >= 0.999 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a.toFixed(4)})`;
  };

  const spring = (frame, fps, { damping = 10, stiffness = 100, mass = 1 } = {}) => {
    if (frame <= 0) return 0;
    const t = frame / fps;
    const c = damping;
    const k = stiffness;
    const m = mass;
    const omega0 = Math.sqrt(k / m);
    const zeta = c / (2 * Math.sqrt(k * m));

    if (zeta < 1) {
      const omega1 = omega0 * Math.sqrt(1 - zeta * zeta);
      const env = Math.exp(-zeta * omega0 * t);
      return 1 - env * (Math.cos(omega1 * t) + ((zeta * omega0) / omega1) * Math.sin(omega1 * t));
    }
    if (zeta === 1) {
      const env = Math.exp(-omega0 * t);
      return 1 - env * (1 + omega0 * t);
    }
    const s = Math.sqrt(zeta * zeta - 1);
    const r1 = -omega0 * (zeta - s);
    const r2 = -omega0 * (zeta + s);
    const c2 = -r1 / (r2 - r1);
    const c1 = 1 - c2;
    return 1 - (c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t));
  };

  // DOM creation helper
  const el = (tag, style, attrs, children) => {
    const node = document.createElement(tag);
    if (style) Object.assign(node.style, style);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    }
    if (children) {
      for (const ch of children) {
        if (ch == null) continue;
        node.appendChild(typeof ch === 'string' ? document.createTextNode(ch) : ch);
      }
    }
    return node;
  };

  const createNoodlesSvg = (size) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', BROWN);
    svg.setAttribute('stroke-width', '3');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.innerHTML =
      '<g><path d="M22 16c-3-3 3-5 0-9"></path><path d="M32 14c-3-3 3-5 0-9"></path></g>' +
      '<path d="M46 6 30 30M54 10 36 30"></path>' +
      '<path d="M12 31c0-7 9-11 20-11s20 4 20 11z" fill="#ffe13b"></path>' +
      '<path d="M17 26c3-4 5 4 8 0s5 4 8 0 5 4 8 0 4 3 6 1" stroke-width="2.4"></path>' +
      '<path d="M7 31h50c0 13-11 24-25 24S7 44 7 31z" fill="#ff5b1f"></path>' +
      '<path d="M17 41h30" stroke="#fff5e8" stroke-width="2.4"></path>';
    return svg;
  };

  const createHeader = (step, caption) => {
    const wrap = el('div', {
      position: 'absolute',
      top: '48px',
      left: '0px',
      right: '0px',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      gap: '16px',
      opacity: '1',
      translate: '0px',
    }, null, [
      el('span', {
        width: '48px',
        height: '48px',
        borderRadius: '24px',
        background: ORANGE,
        color: '#fff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '26px',
        fontFamily: FONT_ANTON,
      }, null, [String(step)]),
      el('span', {
        fontSize: '50px',
        fontFamily: FONT_ANTON,
        textTransform: 'uppercase',
        lineHeight: '1',
      }, null, [caption]),
    ]);
    return {
      el: wrap,
      update: (f) => {
        wrap.style.opacity = String(interpolate(f, [0, 12], [0, 1]));
        const y = interpolate(f, [0, 18], [20, 0], easeBezier);
        wrap.style.translate = `0px ${y}px`;
      },
    };
  };

  const createAbsoluteLayer = (extraStyle, children) =>
    el('div', {
      position: 'absolute',
      inset: '0px',
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      ...extraStyle,
    }, null, children);

  const createSceneShell = (step, caption, body) => {
    const header = createHeader(step, caption);
    const root = el('div', {
      position: 'absolute',
      inset: '0px',
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      opacity: '1',
    }, null, [header.el, body.el]);
    return {
      el: root,
      update: (f) => {
        root.style.opacity = String(interpolate(f, [0, 8, SCENE_LEN - 8, SCENE_LEN], [0, 1, 1, 0]));
        header.update(f);
        body.update(f);
      },
    };
  };

  // Scene 1: Scan the barcode
  const BAR_WIDTHS = [6, 3, 4, 8, 3, 5, 3, 7, 4, 3, 6, 3, 5, 8, 3, 4, 6, 3, 7, 3, 4, 5];
  const buildScanScene = () => {
    const barcodeBox = el('div', {
      position: 'relative',
      background: '#fff',
      padding: '14px 18px 8px',
      borderRadius: '10px',
      border: '3px solid transparent',
    });

    const bars = el('div', { display: 'flex', gap: '4px', height: '90px' }, null,
      BAR_WIDTHS.map((w) =>
        el('div', { width: `${w}px`, height: '100%', background: BROWN, borderRadius: '1px' })
      )
    );
    const codeText = el('div', {
      fontSize: '16px',
      textAlign: 'center',
      letterSpacing: '4px',
      marginTop: '4px',
    }, null, ['8901058000290']);
    const laser = el('div', {
      position: 'absolute',
      left: '-16px',
      right: '-16px',
      height: '4px',
      borderRadius: '2px',
      background: RED,
      boxShadow: `0 0 18px ${RED}`,
      top: '8px',
      opacity: '0',
    });
    barcodeBox.append(bars, codeText, laser);

    const card = el('div', {
      width: '380px',
      height: '440px',
      borderRadius: '36px',
      background: '#ffe13b',
      border: `4px solid ${BROWN}`,
      boxShadow: `0 8px 0 0 ${BROWN}`,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '40px 0 44px',
      opacity: '0',
      scale: '0.85',
    }, null, [
      el('div', { textAlign: 'center' }, null, [
        el('div', { display: 'flex', justifyContent: 'center' }, null, [createNoodlesSvg(96)]),
        el('div', { fontSize: '40px', fontFamily: FONT_ANTON, textTransform: 'uppercase' }, null, ['Masala Noodles']),
        el('div', { fontSize: '22px', color: MUTED }, null, ['70 g']),
      ]),
      barcodeBox,
    ]);

    const viewfinder = el('div', {
      position: 'absolute',
      width: '300px',
      height: '200px',
      bottom: '82px',
      borderRadius: '28px',
      border: `10px solid ${BROWN}`,
      translate: '320px 0px',
    });

    const foundPill = el('div', {
      position: 'absolute',
      bottom: '40px',
      background: GREEN,
      color: '#fff',
      fontSize: '26px',
      fontWeight: '800',
      padding: '10px 24px',
      borderRadius: '999px',
      scale: '0',
    }, null, ['\u2713 Product found']);

    const layer = createAbsoluteLayer({ alignItems: 'center', justifyContent: 'center', paddingTop: '80px' }, [
      card,
      viewfinder,
      foundPill,
    ]);

    return {
      el: layer,
      update: (f) => {
        const n = spring(f, FPS, { damping: 200 });
        const found = f > 2.4 * FPS;
        card.style.scale = String(interpolate(n, [0, 1], [0.85, 1]));
        card.style.opacity = String(n);
        barcodeBox.style.borderColor = found ? GREEN : 'transparent';
        laser.style.display = found ? 'none' : 'block';
        if (!found) {
          laser.style.top = `${interpolate(f % 30, [0, 15, 30], [8, 100, 8])}px`;
          laser.style.opacity = String(interpolate(f, [0.6 * FPS, 0.8 * FPS], [0, 1]));
        }
        viewfinder.style.translate = `${interpolate(f, [0.2 * FPS, 0.9 * FPS], [320, 0], easeBezier)}px 0px`;
        foundPill.style.scale = String(found ? spring(f - 2.4 * FPS, FPS, { damping: 12 }) : 0);
      },
    };
  };

  // Scene 2: We read the tiny print
  const INGREDIENTS = [
    { text: 'Refined wheat flour', hit: 'Maida', tone: AMBER },
    { text: ', ' },
    { text: 'Palmolein', hit: 'Palm oil', tone: AMBER },
    { text: ', Salt, ' },
    { text: 'Sugar', hit: 'Added sugar', tone: AMBER },
    { text: ', Flavour enhancer ' },
    { text: '(INS 621)', hit: 'MSG', tone: RED },
    { text: ', Spices.' },
  ];

  const buildDecodeScene = () => {
    const hits = INGREDIENTS.filter((item) => item.hit);
    const hitSpans = [];
    const textRow = el('div', { fontSize: '28px', lineHeight: '1.55' });
    INGREDIENTS.forEach((item) => {
      if (!item.hit) {
        textRow.appendChild(el('span', null, null, [item.text]));
      } else {
        const span = el('span', {
          borderRadius: '8px',
          padding: '0px 4px',
          fontWeight: '700',
          background: 'rgba(0, 0, 0, 0)',
          boxShadow: 'rgba(0, 0, 0, 0) 0px -4px 0px inset',
        }, null, [item.text]);
        hitSpans.push({ el: span, idx: hits.indexOf(item), tone: item.tone });
        textRow.appendChild(span);
      }
    });

    const card = el('div', {
      width: '600px',
      background: '#fff',
      border: `3px solid ${LINE}`,
      borderRadius: '28px',
      padding: '30px',
      opacity: '0',
    }, null, [
      el('div', {
        fontSize: '18px',
        fontWeight: '800',
        letterSpacing: '3px',
        color: MUTED,
        marginBottom: '10px',
      }, null, ['INGREDIENTS']),
      textRow,
    ]);

    const pills = hits.map((item, idx) => {
      const pill = el('div', {
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        background: '#fff',
        border: `3px solid ${item.tone}`,
        borderRadius: '999px',
        padding: '8px 18px',
        fontSize: '24px',
        opacity: '0',
        translate: '0px 24px',
      }, null, [
        el('span', { color: MUTED }, null, [item.text.replace(/[()]/g, '')]),
        el('span', null, null, ['\u2192']),
        el('b', null, null, [item.hit]),
      ]);
      return { el: pill, idx };
    });

    const pillRow = el('div', {
      display: 'flex',
      flexWrap: 'wrap',
      gap: '14px',
      width: '600px',
      marginTop: '28px',
    }, null, pills.map((p) => p.el));

    const layer = createAbsoluteLayer({ alignItems: 'center', justifyContent: 'center', paddingTop: '70px' }, [
      card,
      pillRow,
    ]);

    return {
      el: layer,
      update: (f) => {
        card.style.opacity = String(interpolate(f, [0, 10], [0, 1]));
        hitSpans.forEach(({ el: span, idx, tone }) => {
          const a = 0.6 * FPS + 0.7 * idx * FPS;
          span.style.background = interpolateColor(f, [a, a + 8], ['rgba(0, 0, 0, 0)', `${tone}33`]);
          span.style.boxShadow = `inset 0 -4px 0 ${interpolateColor(f, [a, a + 8], ['rgba(0, 0, 0, 0)', tone])}`;
        });
        pills.forEach(({ el: pill, idx }) => {
          const i = 0.6 * FPS + 0.7 * idx * FPS + 6;
          pill.style.opacity = String(interpolate(f, [i, i + 8], [0, 1]));
          const y = interpolate(f, [i, i + 14], [24, 0], easeBezier);
          pill.style.translate = `0px ${y}px`;
        });
      },
    };
  };

  // Scene 3: You get a simple answer
  const buildScoreScene = () => {
    const circ = 2 * Math.PI * 120;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '300');
    svg.setAttribute('height', '300');
    svg.style.rotate = '-90deg';

    const track = document.createElementNS(ns, 'circle');
    track.setAttribute('cx', '150');
    track.setAttribute('cy', '150');
    track.setAttribute('r', '120');
    track.setAttribute('stroke', LINE);
    track.setAttribute('stroke-width', '26');
    track.setAttribute('fill', 'none');

    const progress = document.createElementNS(ns, 'circle');
    progress.setAttribute('cx', '150');
    progress.setAttribute('cy', '150');
    progress.setAttribute('r', '120');
    progress.setAttribute('stroke', GREEN);
    progress.setAttribute('stroke-width', '26');
    progress.setAttribute('fill', 'none');
    progress.setAttribute('stroke-linecap', 'round');
    progress.setAttribute('stroke-dasharray', String(circ));
    progress.setAttribute('stroke-dashoffset', '0');

    svg.append(track, progress);

    const numSpan = el('span', {
      fontSize: '120px',
      fontFamily: FONT_ANTON,
      color: GREEN,
      lineHeight: '1',
    }, null, ['100']);

    const ring = el('div', { position: 'relative', width: '300px', height: '300px' }, null, [
      svg,
      el('div', {
        position: 'absolute',
        inset: '0px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }, null, [
        numSpan,
        el('span', { fontSize: '24px', color: MUTED }, null, ['out of 100']),
      ]),
    ]);

    const badge = el('div', {
      marginTop: '30px',
      background: RED,
      color: '#fff',
      fontSize: '46px',
      fontFamily: FONT_ANTON,
      textTransform: 'uppercase',
      padding: '14px 34px',
      borderRadius: '24px',
      scale: '0',
    }, null, ['Better to avoid']);

    const legendItems = [
      { c: GREEN, t: 'Good' },
      { c: AMBER, t: 'Sometimes' },
      { c: RED, t: 'Avoid' },
    ].map((item) =>
      el('span', {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        color: MUTED,
        opacity: '0',
      }, null, [
        el('span', { width: '16px', height: '16px', borderRadius: '8px', background: item.c }),
        item.t,
      ])
    );

    const legend = el('div', {
      display: 'flex',
      gap: '22px',
      marginTop: '26px',
      fontSize: '24px',
    }, null, legendItems);

    const layer = createAbsoluteLayer({ alignItems: 'center', justifyContent: 'center', paddingTop: '60px' }, [
      ring,
      badge,
      legend,
    ]);

    return {
      el: layer,
      update: (f) => {
        const n = Math.round(interpolate(f, [0.2 * FPS, 1.8 * FPS], [100, 39], easeOutCubic));
        const color = interpolateColor(n, [39, 60, 100], [RED, AMBER, GREEN]);
        progress.setAttribute('stroke', color);
        progress.setAttribute('stroke-dashoffset', String(circ * (1 - n / 100)));
        numSpan.textContent = String(n);
        numSpan.style.color = color;
        badge.style.scale = String(f > 1.8 * FPS ? spring(f - 1.8 * FPS, FPS, { damping: 12 }) : 0);
        legendItems.forEach((node, idx) => {
          node.style.opacity = String(interpolate(f, [2.2 * FPS + 5 * idx, 2.2 * FPS + 5 * idx + 10], [0, 1]));
        });
      },
    };
  };

  // Scene 4: Find a healthier swap
  const createSwapCard = (name, score, tone, tag) =>
    el('div', {
      width: '250px',
      background: '#fff',
      border: `4px solid ${BROWN}`,
      borderRadius: '28px',
      boxShadow: `0 6px 0 0 ${BROWN}`,
      padding: '22px 20px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '10px',
    }, null, [
      createNoodlesSvg(84),
      el('div', {
        fontSize: '30px',
        fontFamily: FONT_ANTON,
        textTransform: 'uppercase',
        textAlign: 'center',
        lineHeight: '1',
      }, null, [name]),
      el('div', {
        background: tone,
        color: '#fff',
        borderRadius: '18px',
        padding: '6px 22px',
        fontSize: '54px',
        fontFamily: FONT_ANTON,
        lineHeight: '1.1',
      }, null, [String(score)]),
      el('div', { fontSize: '20px', color: MUTED, fontWeight: '700' }, null, [tag]),
    ]);

  const buildSwapScene = () => {
    const leftWrap = el('div', { opacity: '0', translate: '-60px 0px', rotate: '-3deg' }, null, [
      createSwapCard('Masala Noodles', 39, RED, 'Maida \u00b7 Palm oil'),
    ]);
    const arrow = el('div', { fontSize: '64px', fontFamily: FONT_ANTON, color: ORANGE, opacity: '0' }, null, ['\u2192']);
    const rightWrap = el('div', { opacity: '0', scale: '0.6', rotate: '3deg' }, null, [
      createSwapCard('Millet Noodles', 77, GREEN, 'Whole grain'),
    ]);
    const pill = el('div', {
      marginTop: '34px',
      background: BROWN,
      color: '#fff',
      fontSize: '26px',
      fontWeight: '800',
      padding: '12px 26px',
      borderRadius: '999px',
      opacity: '0',
      translate: '0px 16px',
    }, null, ['Ranked against 50+ instant noodles']);

    const layer = createAbsoluteLayer({ alignItems: 'center', justifyContent: 'center', paddingTop: '70px' }, [
      el('div', { display: 'flex', alignItems: 'center', gap: '18px' }, null, [leftWrap, arrow, rightWrap]),
      pill,
    ]);

    return {
      el: layer,
      update: (f) => {
        const n = spring(f, FPS, { damping: 200 });
        const o = spring(f - 0.7 * FPS, FPS, { damping: 14 });
        const i = interpolate(f, [1.5 * FPS, 1.8 * FPS], [0, 1]);
        leftWrap.style.opacity = String(n);
        leftWrap.style.translate = `${interpolate(n, [0, 1], [-60, 0])}px 0px`;
        arrow.style.opacity = String(o);
        rightWrap.style.scale = String(interpolate(o, [0, 1], [0.6, 1]));
        rightWrap.style.opacity = String(o);
        pill.style.opacity = String(i);
        pill.style.translate = `0px ${interpolate(i, [0, 1], [16, 0])}px`;
      },
    };
  };

  // Scene 5: Share it on WhatsApp
  const buildShareScene = () => {
    const sentBubble = el('div', {
      alignSelf: 'flex-end',
      width: '300px',
      background: '#dcf8c6',
      borderRadius: '16px',
      padding: '8px',
      scale: '0',
      transformOrigin: 'right bottom',
    }, null, [
      el('div', {
        background: '#fff',
        borderRadius: '12px',
        padding: '12px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
      }, null, [
        createNoodlesSvg(52),
        el('div', { flex: '1' }, null, [
          el('div', {
            fontSize: '20px',
            fontFamily: FONT_ANTON,
            textTransform: 'uppercase',
            lineHeight: '1',
          }, null, ['Masala Noodles']),
          el('div', {
            fontSize: '15px',
            color: RED,
            fontWeight: '800',
            marginTop: '4px',
          }, null, ['Better to avoid']),
        ]),
        el('div', {
          background: RED,
          color: '#fff',
          borderRadius: '10px',
          padding: '4px 10px',
          fontSize: '30px',
          fontFamily: FONT_ANTON,
        }, null, ['39']),
      ]),
      el('div', { fontSize: '17px', padding: '8px 6px 2px' }, null, [
        'Palm oil, maida, high salt. Check it yourself (free) \ud83d\udc47',
      ]),
    ]);

    const replyBubble = el('div', {
      alignSelf: 'flex-start',
      background: '#fff',
      borderRadius: '16px',
      padding: '10px 14px',
      fontSize: '19px',
      maxWidth: '280px',
      scale: '0',
      transformOrigin: 'left bottom',
    }, null, ['Oh! Switching to the millet one \ud83d\ude4f']);

    const phone = el('div', {
      width: '420px',
      height: '500px',
      borderRadius: '40px',
      border: `10px solid ${BROWN}`,
      background: '#e7ddd3',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      translate: '0px 120px',
      opacity: '0',
    }, null, [
      el('div', {
        background: '#075e54',
        color: '#fff',
        padding: '16px 20px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
      }, null, [
        el('div', { width: '36px', height: '36px', borderRadius: '18px', background: '#25D366' }),
        el('div', { fontSize: '22px', fontWeight: '800' }, null, ['Family group']),
      ]),
      el('div', {
        flex: '1',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }, null, [sentBubble, replyBubble]),
    ]);

    const layer = createAbsoluteLayer({ alignItems: 'center', justifyContent: 'center', paddingTop: '80px' }, [phone]);

    return {
      el: layer,
      update: (f) => {
        const n = spring(f, FPS, { damping: 200 });
        const o = spring(f - 0.5 * FPS, FPS, { damping: 14 });
        const i = spring(f - 1.7 * FPS, FPS, { damping: 14 });
        phone.style.translate = `0px ${interpolate(n, [0, 1], [120, 0])}px`;
        phone.style.opacity = String(n);
        sentBubble.style.scale = String(o);
        replyBubble.style.scale = String(i);
      },
    };
  };

  // Scene 6: See what India scans
  const BOARD_ROWS = [
    { name: 'Salted potato chips', score: 11, tone: RED, shares: 128 },
    { name: 'Masala noodles', score: 39, tone: RED, shares: 96 },
    { name: 'Tomato ketchup', score: 40, tone: AMBER, shares: 71 },
    { name: 'Chocolate cookies', score: 45, tone: AMBER, shares: 54 },
  ];

  const buildBoardScene = () => {
    const title = el('div', {
      fontSize: '22px',
      fontWeight: '800',
      letterSpacing: '3px',
      color: MUTED,
      opacity: '0',
    }, null, ['PUBLIC BOARD \u00b7 LOWEST SCORES']);

    const rows = BOARD_ROWS.map((item, idx) => {
      const sharesEl = el('div', { fontSize: '18px', color: MUTED }, null, ['0 shares']);
      const rowEl = el('div', {
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        background: '#fff',
        border: `3px solid ${LINE}`,
        borderRadius: '22px',
        padding: '12px 16px',
        opacity: '0',
        translate: '80px 0px',
      }, null, [
        el('span', {
          width: '30px',
          fontSize: '32px',
          fontFamily: FONT_ANTON,
          color: MUTED,
          textAlign: 'center',
        }, null, [String(idx + 1)]),
        el('div', { flex: '1' }, null, [
          el('div', { fontSize: '26px', fontWeight: '800' }, null, [item.name]),
          sharesEl,
        ]),
        el('span', {
          background: item.tone,
          color: '#fff',
          borderRadius: '14px',
          padding: '4px 14px',
          fontSize: '40px',
          fontFamily: FONT_ANTON,
        }, null, [String(item.score)]),
      ]);
      return { el: rowEl, sharesEl, shares: item.shares, idx };
    });

    const wrap = el('div', {
      width: '560px',
      display: 'flex',
      flexDirection: 'column',
      gap: '12px',
    }, null, [title, ...rows.map((r) => r.el)]);

    const layer = createAbsoluteLayer({ alignItems: 'center', justifyContent: 'center', paddingTop: '80px' }, [wrap]);

    return {
      el: layer,
      update: (f) => {
        title.style.opacity = String(interpolate(f, [0, 10], [0, 1]));
        rows.forEach(({ el: rowEl, sharesEl, shares, idx }) => {
          const s = spring(f - 6 - 6 * idx, FPS, { damping: 200 });
          rowEl.style.opacity = String(s);
          rowEl.style.translate = `${interpolate(s, [0, 1], [80, 0])}px 0px`;
          const count = Math.round(interpolate(f, [10, 2 * FPS], [0, shares]));
          sharesEl.textContent = `${count} shares`;
        });
      },
    };
  };

  // Scene 7: Save a free PDF report
  const PDF_BARS = [0.9, 0.7, 0.8, 0.55, 0.75, 0.6];
  const buildPdfScene = () => {
    const bars = PDF_BARS.map((ratio) =>
      el('div', {
        height: '14px',
        borderRadius: '7px',
        marginTop: '18px',
        background: LINE,
        width: `${100 * ratio}%`,
        opacity: '0',
      })
    );

    const card = el('div', {
      width: '330px',
      height: '420px',
      background: '#fff',
      borderRadius: '20px',
      border: `3px solid ${LINE}`,
      boxShadow: '0 30px 60px -20px rgba(20,24,31,0.25)',
      overflow: 'hidden',
      translate: '0px 160px',
      opacity: '0',
    }, null, [
      el('div', {
        background: ORANGE,
        height: '54px',
        color: '#fff',
        fontWeight: '800',
        fontSize: '20px',
        padding: '14px 20px',
      }, null, ['TrueLabel Report']),
      el('div', { padding: '20px' }, null, [
        el('div', {
          background: RED,
          borderRadius: '12px',
          height: '64px',
          color: '#fff',
          fontWeight: '800',
          fontSize: '22px',
          padding: '10px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }, null, [
          el('span', null, null, ['Better to avoid']),
          el('span', { fontSize: '30px' }, null, ['39']),
        ]),
        ...bars,
      ]),
    ]);

    const arrowSpan = el('span', { translate: '0px -4px' }, null, ['\u2b07']);
    const pill = el('div', {
      marginTop: '28px',
      display: 'flex',
      alignItems: 'center',
      gap: '14px',
      background: BROWN,
      color: '#fff',
      fontSize: '30px',
      fontWeight: '800',
      padding: '14px 30px',
      borderRadius: '20px',
      scale: '0.8',
      opacity: '0',
    }, null, [arrowSpan, 'Free \u00b7 No sign-up']);

    const layer = createAbsoluteLayer({ alignItems: 'center', justifyContent: 'center', paddingTop: '60px' }, [
      card,
      pill,
    ]);

    return {
      el: layer,
      update: (f) => {
        const n = spring(f, FPS, { damping: 200 });
        const o = spring(f - 0.9 * FPS, FPS, { damping: 10 });
        card.style.translate = `0px ${interpolate(n, [0, 1], [160, 0])}px`;
        card.style.opacity = String(n);
        bars.forEach((b, idx) => {
          b.style.opacity = String(interpolate(f, [10 + 3 * idx, 18 + 3 * idx], [0, 1]));
        });
        pill.style.scale = String(interpolate(o, [0, 1], [0.8, 1]));
        pill.style.opacity = String(interpolate(o, [0, 1], [0, 1]));
        arrowSpan.style.translate = `0px ${interpolate(f % 24, [0, 12, 24], [-4, 6, -4])}px`;
      },
    };
  };

  const SCENES = [
    { caption: 'Scan the barcode', build: buildScanScene },
    { caption: 'We read the tiny print', build: buildDecodeScene },
    { caption: 'You get a simple answer', build: buildScoreScene },
    { caption: 'Find a healthier swap', build: buildSwapScene },
    { caption: 'Share it on WhatsApp', build: buildShareScene },
    { caption: 'See what India scans', build: buildBoardScene },
    { caption: 'Save a free PDF report', build: buildPdfScene },
  ];

  // Build stage once, replacing the frozen Sitepeel frame inside .__remotion-player.
  const stage = el('div', {
    position: 'absolute',
    inset: '0px',
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    background: CREAM,
    color: BROWN,
    fontFamily: 'inherit',
  });

  const sceneHost = el('div', {
    position: 'absolute',
    inset: '0px',
    width: '100%',
    height: '100%',
    display: 'flex',
  });

  const progressFills = [];
  const progressRow = el('div', {
    position: 'absolute',
    bottom: '18px',
    left: '0px',
    right: '0px',
    display: 'flex',
    justifyContent: 'center',
    gap: '8px',
  }, null, SCENES.map(() => {
    const fill = el('div', { height: '100%', background: ORANGE, width: '0%' });
    progressFills.push(fill);
    return el('div', {
      width: '44px',
      height: '6px',
      borderRadius: '3px',
      background: LINE,
      overflow: 'hidden',
    }, null, [fill]);
  }));

  stage.append(sceneHost, progressRow);
  player.replaceChildren(stage);

  // Pre-build all 7 scenes so scene transitions have zero GC/DOM churn.
  const builtScenes = SCENES.map((s, idx) => createSceneShell(idx + 1, s.caption, s.build()));
  let activeSceneIdx = -1;

  const renderFrame = (frame) => {
    const safeFrame = Math.max(0, frame % TOTAL_FRAMES);
    const sceneIdx = clamp(Math.floor(safeFrame / SCENE_LEN), 0, SCENES.length - 1);
    const localFrame = safeFrame % SCENE_LEN;

    if (sceneIdx !== activeSceneIdx) {
      sceneHost.replaceChildren(builtScenes[sceneIdx].el);
      activeSceneIdx = sceneIdx;
    }

    builtScenes[sceneIdx].update(localFrame);

    for (let i = 0; i < progressFills.length; i++) {
      if (i < sceneIdx) progressFills[i].style.width = '100%';
      else if (i > sceneIdx) progressFills[i].style.width = '0%';
      else progressFills[i].style.width = `${(localFrame / SCENE_LEN) * 100}%`;
    }
  };

  let startTime = performance.now();
  renderFrame(0);

  const tick = (now) => {
    const elapsedSec = Math.max(0, (now - startTime) / 1000);
    const frame = (elapsedSec * FPS) % TOTAL_FRAMES;
    renderFrame(frame);
    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
})();
