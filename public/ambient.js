const THEME_PALETTES = {
  dark: ['#6D4AFF', '#1FB8A6', '#C2478F', '#9AA1AD'],
  light: ['#2B2620', '#6F6557', '#8F4C38', '#4F6351', '#6D5B7B'],
};

const ALPHA_RANGE = {
  dark: [0.16, 0.42],
  light: [0.18, 0.38],
};

export function initAmbientPixels(canvas) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: -9999, y: -9999, active: false };
  let width = 0;
  let height = 0;
  let dpr = 1;
  let pixels = [];
  let rafId = 0;
  let lastTime = 0;
  let elapsed = 0;
  let resizeTimer;

  function activeTheme() {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  }

  function targetCount() {
    if (width < 600) return 14;
    if (width < 960) return 22;
    return 34;
  }

  function pickColor(index, theme) {
    const palette = THEME_PALETTES[theme];
    return palette[index % palette.length];
  }

  function createPixel(index, randomY) {
    const [minA, maxA] = ALPHA_RANGE[activeTheme()];
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + Math.random() * 40,
      size: Math.random() < 0.35 ? 4 : Math.random() < 0.7 ? 3 : 2,
      speed: 7 + Math.random() * 13,
      drift: (Math.random() - 0.5) * 6,
      phase: Math.random() * Math.PI * 2,
      twinkle: 0.9 + Math.random() * 1.4,
      baseAlpha: minA + Math.random() * (maxA - minA),
      ox: 0,
      oy: 0,
      colorIndex: index,
    };
  }

  function populatePixels() {
    const count = targetCount();
    pixels = Array.from({ length: count }, (_, index) => createPixel(index, true));
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (pixels.length !== targetCount()) {
      populatePixels();
    } else {
      for (const p of pixels) {
        p.x = Math.min(Math.max(p.x, 0), width);
        p.y = Math.min(Math.max(p.y, 0), height);
      }
    }

    drawFrame(0);
  }

  function drawFrame(dt) {
    const theme = activeTheme();
    elapsed += dt;
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < pixels.length; i += 1) {
      const p = pixels[i];

      if (dt > 0) {
        p.y -= p.speed * dt;
        p.x += p.drift * dt + Math.sin(elapsed * 0.45 + p.phase) * 3.5 * dt;

        if (p.y < -12) {
          pixels[i] = createPixel(p.colorIndex, false);
          continue;
        }
        if (p.x < -12) p.x = width + 8;
        if (p.x > width + 12) p.x = -8;

        let targetOx = 0;
        let targetOy = 0;
        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          const radius = 140;
          if (distSq > 1 && distSq < radius * radius) {
            const dist = Math.sqrt(distSq);
            const force = (1 - dist / radius) * 14;
            targetOx = (dx / dist) * force;
            targetOy = (dy / dist) * force;
          }
        }
        const relax = 1 - Math.exp(-5 * dt);
        p.ox += (targetOx - p.ox) * relax;
        p.oy += (targetOy - p.oy) * relax;
      }

      const flicker = 0.55 + 0.45 * Math.sin(elapsed * p.twinkle + p.phase);
      ctx.globalAlpha = p.baseAlpha * flicker;
      ctx.fillStyle = pickColor(p.colorIndex, theme);
      ctx.fillRect(Math.round(p.x + p.ox), Math.round(p.y + p.oy), p.size, p.size);
    }

    ctx.globalAlpha = 1;
  }

  function tick(now) {
    if (document.hidden || motionQuery.matches) {
      rafId = 0;
      return;
    }
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0.016;
    lastTime = now;
    drawFrame(dt);
    rafId = requestAnimationFrame(tick);
  }

  function start() {
    if (rafId || document.hidden || motionQuery.matches) return;
    lastTime = 0;
    rafId = requestAnimationFrame(tick);
  }

  function stop() {
    if (!rafId) return;
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function handlePointerMove(event) {
    if (event.pointerType === 'touch') return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
  }

  function handlePointerLeave() {
    pointer.active = false;
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      stop();
    } else {
      start();
    }
  }

  function handleMotionChange() {
    if (motionQuery.matches) {
      stop();
      drawFrame(0);
    } else {
      start();
    }
  }

  function handleResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  }

  function refreshTheme() {
    const [minA, maxA] = ALPHA_RANGE[activeTheme()];
    for (const p of pixels) {
      p.baseAlpha = minA + Math.random() * (maxA - minA);
    }
    if (motionQuery.matches || !rafId) {
      drawFrame(0);
    }
  }

  resize();
  start();

  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('pointerleave', handlePointerLeave);
  window.addEventListener('resize', handleResize);
  window.addEventListener('maets:themechange', refreshTheme);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  motionQuery.addEventListener('change', handleMotionChange);

  return () => {
    stop();
    clearTimeout(resizeTimer);
    window.removeEventListener('pointermove', handlePointerMove);
    window.removeEventListener('pointerleave', handlePointerLeave);
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('maets:themechange', refreshTheme);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    motionQuery.removeEventListener('change', handleMotionChange);
  };
}
