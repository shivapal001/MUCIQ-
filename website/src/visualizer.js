const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const lerp = (a, b, amount) => a + (b - a) * amount;

export function initVisualizer(canvas, { reducedMotion = false } = {}) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const section = canvas.closest('.sound');
  if (!ctx || !section) return { dispose() {} };

  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    pointerX: 0,
    pointerY: 0,
    targetX: 0,
    targetY: 0,
    progress: 0,
    visible: false
  };

  const particles = Array.from({ length: 90 }, () => ({
    x: (Math.random() - 0.5) * 2,
    y: (Math.random() - 0.5) * 2,
    z: Math.random(),
    speed: 0.01 + Math.random() * 0.025,
    phase: Math.random() * TAU
  }));

  let raf = 0;
  let lastTime = 0;
  let elapsed = 0;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    state.width = Math.max(rect.width, 1);
    state.height = Math.max(rect.height, 1);
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(state.width * state.dpr);
    canvas.height = Math.round(state.height * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    if (reducedMotion) {
      state.pointerX = 0;
      state.pointerY = 0;
      elapsed = 4.2;
      draw();
    }
  };

  const readScroll = () => {
    const rect = section.getBoundingClientRect();
    const travel = Math.max(rect.height - window.innerHeight, 1);
    state.progress = clamp(-rect.top / travel, 0, 1);
  };

  const draw = () => {
    const { width: w, height: h } = state;
    if (!w || !h) return;

    const isWide = w > 900;
    const base = Math.min(w, h) * (isWide ? 0.31 : 0.29) * (1 + state.progress * 0.2);
    const cx = (isWide ? w * 0.65 : w * 0.5) + state.pointerX * 18;
    const cy = (isWide ? h * 0.52 : h * 0.62) + state.pointerY * 12;
    const time = reducedMotion ? 4.2 : elapsed;
    const rotation = reducedMotion ? 0 : time * 0.055;

    ctx.fillStyle = '#030402';
    ctx.fillRect(0, 0, w, h);

    const backdrop = ctx.createRadialGradient(cx, cy, 0, cx, cy, base * 2.8);
    backdrop.addColorStop(0, 'rgba(200, 255, 46, 0.12)');
    backdrop.addColorStop(0.35, 'rgba(200, 255, 46, 0.035)');
    backdrop.addColorStop(1, 'rgba(3, 4, 2, 0)');
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, w, h);

    /* perspective floor */
    ctx.save();
    ctx.strokeStyle = 'rgba(200, 255, 46, 0.055)';
    ctx.lineWidth = 1;
    const horizon = cy + base * 0.5;

    for (let index = -9; index <= 9; index += 1) {
      ctx.beginPath();
      ctx.moveTo(cx + index * base * 0.12, horizon);
      ctx.lineTo(cx + index * base * 0.88, h + 40);
      ctx.stroke();
    }

    for (let index = 0; index < 10; index += 1) {
      const ratio = index / 10;
      const y = horizon + (h - horizon) * ratio * ratio;
      ctx.globalAlpha = 0.1 + ratio * 0.3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();

    /* receding rings */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let index = 0; index < 7; index += 1) {
      const phase = (time * 0.055 + index / 7) % 1;
      const radius = base * (0.78 + phase * 1.15);
      const alpha = (1 - phase) * 0.22;
      ctx.strokeStyle = `rgba(200, 255, 46, ${alpha})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, radius, radius * 0.4, -0.06, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();

    /* spectral halo */
    const bands = isWide ? 84 : 56;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    for (let pass = 0; pass < 2; pass += 1) {
      for (let index = 0; index < bands; index += 1) {
        const angle = (index / bands) * TAU + rotation;
        const depth = (Math.sin(angle) + 1) * 0.5;
        const scale = 0.82 + depth * 0.2;
        const noise =
          Math.sin(index * 1.71 + time * 2.1) * 0.5 +
          Math.sin(index * 0.53 - time * 1.35) * 0.5;
        const level = 0.22 + (noise * 0.5 + 0.5) * 0.72;
        const radius = base * 0.98 * scale;
        const length = base * 0.34 * level * scale;
        const x1 = cx + Math.cos(angle) * radius;
        const y1 = cy + Math.sin(angle) * radius * 0.41;
        const x2 = cx + Math.cos(angle) * (radius + length);
        const y2 = cy + Math.sin(angle) * (radius + length) * 0.41;
        const alpha = (0.12 + depth * 0.5) * (pass === 0 ? 0.28 : 1);

        ctx.strokeStyle =
          index % 9 === 0
            ? `rgba(242, 245, 234, ${alpha * 0.7})`
            : `rgba(200, 255, 46, ${alpha})`;
        ctx.lineWidth = (pass === 0 ? 3.2 : 1.15) * (0.7 + depth * 0.5);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
    ctx.restore();

    /* waveform ring */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(200, 255, 46, 0.78)';
    ctx.lineWidth = 1.4;
    ctx.shadowColor = 'rgba(200, 255, 46, 0.8)';
    ctx.shadowBlur = 16;
    ctx.beginPath();

    const points = 220;
    for (let index = 0; index <= points; index += 1) {
      const angle = (index / points) * TAU + rotation * 0.8;
      const wobble =
        Math.sin(angle * 6 + time * 1.8) * 0.018 +
        Math.sin(angle * 13 - time * 2.4) * 0.011 +
        Math.sin(angle * 3 + time * 0.7) * 0.014;
      const radius = base * (0.83 + wobble);
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius * 0.41;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(242, 245, 234, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, cy, base * 0.62, base * 0.254, -0.06, 0, TAU);
    ctx.stroke();
    ctx.restore();

    /* particles */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    particles.forEach((particle) => {
      const scale = 1.1 + particle.z * 0.9;
      const x = cx + particle.x * base * scale + state.pointerX * 24 * particle.z;
      const y =
        cy + particle.y * base * 0.62 * scale + state.pointerY * 16 * particle.z;
      const radius = (0.5 + particle.z * 1.5) * (isWide ? 1 : 0.8);
      ctx.fillStyle = `rgba(200, 255, 46, ${0.12 + particle.z * 0.45})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fill();
    });
    ctx.restore();

    /* center core */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, base * 0.28);
    core.addColorStop(0, 'rgba(200, 255, 46, 0.2)');
    core.addColorStop(0.5, 'rgba(200, 255, 46, 0.04)');
    core.addColorStop(1, 'rgba(200, 255, 46, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, base * 0.28, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  function frame(now) {
    raf = 0;
    if (!state.visible || document.hidden) return;
    if (!lastTime) lastTime = now;
    const delta = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += delta;

    state.pointerX = lerp(state.pointerX, state.targetX, 0.045);
    state.pointerY = lerp(state.pointerY, state.targetY, 0.045);

    particles.forEach((particle) => {
      particle.z -= delta * particle.speed;
      if (particle.z <= 0.02) {
        particle.z = 1;
        particle.x = (Math.random() - 0.5) * 2;
        particle.y = (Math.random() - 0.5) * 2;
      }
    });

    draw();
    raf = window.requestAnimationFrame(frame);
  }

  const start = () => {
    if (raf || reducedMotion) return;
    lastTime = 0;
    raf = window.requestAnimationFrame(frame);
  };

  const stop = () => {
    if (!raf) return;
    window.cancelAnimationFrame(raf);
    raf = 0;
  };

  const onPointerMove = (event) => {
    state.targetX = (event.clientX / window.innerWidth - 0.5) * 2;
    state.targetY = (event.clientY / window.innerHeight - 0.5) * 2;
  };

  const onPointerLeave = () => {
    state.targetX = 0;
    state.targetY = 0;
  };

  const observer = new IntersectionObserver(
    (entries) => {
      state.visible = entries[0].isIntersecting;
      if (state.visible) start();
      else stop();
    },
    { threshold: 0 }
  );
  observer.observe(section);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();
  readScroll();

  window.addEventListener('scroll', readScroll, { passive: true });

  if (!reducedMotion && window.matchMedia('(pointer: fine)').matches) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (state.visible) start();
  });

  return {
    dispose() {
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('scroll', readScroll);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
    }
  };
}
