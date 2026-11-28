import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import { CONFIG } from './config.js';

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const delay = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointerQuery = window.matchMedia('(pointer: fine)');

let reducedMotion = reducedMotionQuery.matches;

/* ------------------------------------------------------------
   Shared UI
   ------------------------------------------------------------ */

function initYear() {
  $$('[data-year]').forEach((node) => {
    node.textContent = String(new Date().getFullYear());
  });
}

function initHeader() {
  const header = $('[data-header]');
  const menuBtn = $('[data-menu-btn]');
  const mobileNav = $('[data-mobile-nav]');

  const setMenu = (open) => {
    if (!menuBtn || !mobileNav) return;
    document.body.classList.toggle('menu-open', open);
    mobileNav.classList.toggle('is-open', open);
    mobileNav.setAttribute('aria-hidden', String(!open));
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) {
      const firstLink = $('a', mobileNav);
      window.setTimeout(() => firstLink?.focus(), 120);
    }
  };

  menuBtn?.addEventListener('click', () => {
    setMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
  });

  $$('a', mobileNav || document.createElement('div')).forEach((link) => {
    link.addEventListener('click', () => setMenu(false));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.body.classList.contains('menu-open')) {
      setMenu(false);
      menuBtn?.focus();
    }

    if (event.key !== 'Tab' || !document.body.classList.contains('menu-open') || !mobileNav) {
      return;
    }

    const focusable = $$('a[href], button:not([disabled])', mobileNav).filter(
      (node) => node.offsetParent !== null
    );
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  const onScroll = () => {
    header?.classList.toggle('is-scrolled', window.scrollY > 32);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  window.addEventListener('resize', () => {
    if (window.innerWidth > 900) setMenu(false);
  });
}

function initReveal() {
  const nodes = $$('[data-reveal]');
  if (!nodes.length) return;

  if (!('IntersectionObserver' in window) || reducedMotion) {
    nodes.forEach((node) => node.classList.add('is-in'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
  );

  nodes.forEach((node) => observer.observe(node));
}

function initCursorGlow() {
  const glow = $('[data-cursor]');
  if (!glow || !finePointerQuery.matches || reducedMotion) return;

  document.documentElement.classList.add('has-fine-pointer');

  window.addEventListener(
    'pointermove',
    (event) => {
      glow.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
    },
    { passive: true }
  );
}

function initDownloadLinks() {
  $$('[data-download]').forEach((link) => {
    link.setAttribute('href', CONFIG.apkUrl);
  });
}

function initSupportLinks() {
  const upiIdNodes = $$('[data-upi-id]');
  upiIdNodes.forEach((node) => {
    node.textContent = CONFIG.supportUpiId;
  });

  const upiUri = `upi://pay?pa=${encodeURIComponent(CONFIG.supportUpiId)}&pn=${encodeURIComponent(
    CONFIG.supportUpiName
  )}&cu=INR&tn=${encodeURIComponent('Support MUSIQ')}`;

  $$('[data-upi-link]').forEach((link) => {
    link.setAttribute('href', upiUri);
  });

  const copyBtn = $('[data-copy-upi]');
  if (!copyBtn) return;

  copyBtn.addEventListener('click', async () => {
    const original = copyBtn.textContent;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(CONFIG.supportUpiId);
      } else {
        const field = document.createElement('textarea');
        field.value = CONFIG.supportUpiId;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        document.execCommand('copy');
        field.remove();
      }
      copyBtn.textContent = 'Copied';
    } catch (error) {
      copyBtn.textContent = 'Copy failed';
    }
    window.setTimeout(() => {
      copyBtn.textContent = original;
    }, 1800);
  });
}

function initHeroProgress() {
  const hero = $('#experience');
  const bar = $('[data-hero-progress]');
  if (!hero || !bar) return;

  let frame = 0;
  const update = () => {
    const rect = hero.getBoundingClientRect();
    const travel = Math.max(rect.height - window.innerHeight, 1);
    const progress = clamp(-rect.top / travel, 0, 1);
    bar.style.transform = `scaleY(${progress})`;
    frame = 0;
  };

  window.addEventListener(
    'scroll',
    () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    },
    { passive: true }
  );
  update();
}

/* ------------------------------------------------------------
   Intro
   ------------------------------------------------------------ */

function formatTime(seconds) {
  const safe = Number.isFinite(seconds) ? Math.max(seconds, 0) : 0;
  const minutes = Math.floor(safe / 60);
  const remainder = Math.floor(safe % 60);
  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

function pickPromoSource() {
  const promo = CONFIG.promoVideo;
  if (!promo) return '';
  if (typeof promo === 'string') return promo;

  const portrait = window.innerHeight > window.innerWidth;
  return (portrait ? promo.mobile : promo.desktop) || promo.desktop || promo.mobile || '';
}

function initIntro(onEnter) {
  const intro = $('[data-intro]');
  if (!intro) {
    onEnter();
    return { start() {} };
  }

  const video = $('[data-video]', intro);
  const playBtn = $('[data-intro-play]', intro);
  const skipBtn = $('[data-intro-skip]', intro);
  const progressBar = $('[data-intro-progress]', intro);
  const timeLabel = $('[data-intro-time]', intro);
  const formatLabel = $('[data-intro-format]', intro);

  const promoSource = video ? pickPromoSource() : '';
  const total = CONFIG.introDuration * 1000;

  let videoReady = false;
  let videoFailed = false;
  let playing = true;
  let elapsed = 0;
  let lastFrame = 0;
  let raf = 0;
  let finished = false;
  let started = false;
  let startRequested = false;
  let playRequest = false;
  // The film's own soundtrack is always on: there is no mute control anywhere.
  // Browsers can still refuse audible autoplay, so the film starts muted in that
  // case and quietly unmutes at the first tap or key press.
  let soundBlocked = false;

  const failVideo = () => {
    videoReady = false;
    playRequest = false;
    intro.classList.remove('has-video');
  };

  // Browsers refuse audible autoplay until the visitor interacts with the page.
  // Try the film with its soundtrack first; when the attempt is refused, start
  // it muted and let the first tap or key press bring the sound in.
  const startVideoPlayback = () => {
    if (!video || videoFailed || videoReady || playRequest) return;
    playRequest = true;
    video.muted = false;

    video
      .play()
      .then(() => {
        playRequest = false;
        videoReady = true;
        intro.classList.add('has-video');
      })
      .catch((error) => {
        if (error?.name !== 'NotAllowedError') {
          failVideo();
          return;
        }

        playRequest = false;
        soundBlocked = true;
        video.muted = true;
        video
          .play()
          .then(() => {
            playRequest = false;
            videoReady = true;
            intro.classList.add('has-video');
          })
          .catch(failVideo);
      });
  };

  if (promoSource && video) {
    formatLabel.textContent = 'Intro film';
    video.preload = 'auto';
    video.src = promoSource;
    video.muted = false;
    video.load();

    video.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        elapsed = Math.min(elapsed, video.duration * 1000);
        timeLabel.textContent = `0:00 / ${formatTime(video.duration)}`;
      }
    });

    video.addEventListener('canplay', () => {
      if (videoFailed || !startRequested) return;
      startVideoPlayback();
    });

    video.addEventListener('error', () => {
      videoFailed = true;
      soundBlocked = false;
      failVideo();
      formatLabel.textContent = 'Animated intro';
    });

    video.addEventListener('ended', () => enter('ended'));
  } else {
    formatLabel.textContent = 'Animated intro';
  }

  const paint = () => {
    const duration = videoReady && Number.isFinite(video.duration) && video.duration > 0
      ? video.duration * 1000
      : total;
    const current = videoReady ? video.currentTime * 1000 : elapsed;
    const percent = clamp(current / duration, 0, 1);
    progressBar.style.width = `${percent * 100}%`;
    timeLabel.textContent = `${formatTime(current / 1000)} / ${formatTime(duration / 1000)}`;
  };

  const tick = (now) => {
    if (finished) return;
    if (!lastFrame) lastFrame = now;
    const delta = Math.min(now - lastFrame, 120);
    lastFrame = now;

    if (playing && !videoReady) {
      elapsed += delta;
      if (elapsed >= total) {
        paint();
        enter('timeline');
        return;
      }
    }

    paint();
    raf = window.requestAnimationFrame(tick);
  };

  // If the browser refused audible autoplay, any interaction turns the film's
  // sound on mid-playback. The listeners stay attached until they succeed, so a
  // click during the loading screen never swallows the only chance to unmute.
  const unmuteOnInteraction = () => {
    if (!soundBlocked || finished) return;
    soundBlocked = false;
    if (video) video.muted = false;
    stopListeningForUnmute();
  };

  const interactionEvents = ['pointerdown', 'touchstart', 'keydown'];
  const stopListeningForUnmute = () => {
    interactionEvents.forEach((type) => {
      document.removeEventListener(type, unmuteOnInteraction);
    });
  };

  interactionEvents.forEach((type) => {
    document.addEventListener(type, unmuteOnInteraction, { passive: true });
  });

  const togglePlay = () => {
    if (videoReady && video) {
      if (video.paused) {
        video.play().catch(() => {});
        intro.classList.remove('is-paused');
        playing = true;
      } else {
        video.pause();
        intro.classList.add('is-paused');
        playing = false;
      }
      return;
    }

    playing = !playing;
    lastFrame = 0;
    intro.classList.toggle('is-paused', !playing);
  };

  const enter = (reason) => {
    if (finished) return;
    finished = true;
    playing = false;
    window.cancelAnimationFrame(raf);

    if (video) video.pause();
    stopListeningForUnmute();

    intro.classList.add('is-leaving');
    intro.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('intro-locked');
    try {
      sessionStorage.setItem('musiq-intro-seen', '1');
    } catch (error) {
      /* storage can be unavailable */
    }

    const wait = reducedMotion ? 40 : 850;
    window.setTimeout(() => {
      intro.hidden = true;
      onEnter(reason);
    }, wait);
  };

  playBtn?.addEventListener('click', togglePlay);
  skipBtn?.addEventListener('click', () => enter('skip'));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !finished) enter('escape');
  });

  paint();

  return {
    start() {
      if (started || finished) return;
      started = true;
      startRequested = true;
      lastFrame = 0;
      // Start the film only once the loading screen is gone, so its music
      // never plays over the boot screen.
      startVideoPlayback();
      raf = window.requestAnimationFrame(tick);
    },
    enter
  };
}

/* ------------------------------------------------------------
   3D experience
   ------------------------------------------------------------ */

let experienceStarted = false;
let experienceImport = null;

function supportsWebGL() {
  try {
    const probe = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (probe.getContext('webgl2') || probe.getContext('webgl'))
    );
  } catch (error) {
    return false;
  }
}

function loadExperience() {
  if (!experienceImport) experienceImport = import('./experience.js');
  return experienceImport;
}

function startExperience() {
  if (experienceStarted) return;
  experienceStarted = true;

  const canvas = $('#scene');
  const hero = $('#experience');
  if (!canvas || !hero) return;

  if (!supportsWebGL()) {
    hero.classList.add('no-webgl');
    return;
  }

  loadExperience()
    .then(({ initExperience }) =>
      initExperience(canvas, { reducedMotion })
    )
    .then(() => {
      hero.classList.add('scene-ready');
    })
    .catch((error) => {
      console.warn('MUSIQ 3D experience unavailable, using static fallback.', error);
      hero.classList.add('no-webgl');
    });
}

function initVisualizer() {
  const section = $('#sound');
  const canvas = $('#visualizer');
  if (!section || !canvas) return;

  let loaded = false;
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries[0].isIntersecting || loaded) return;
      loaded = true;
      observer.disconnect();
      import('./visualizer.js')
        .then(({ initVisualizer: init }) => init(canvas, { reducedMotion }))
        .catch((error) => {
          console.warn('MUSIQ sound field unavailable.', error);
        });
    },
    { rootMargin: '700px 0px' }
  );

  observer.observe(section);
}

/* ------------------------------------------------------------
   Boot + page start
   ------------------------------------------------------------ */

async function runBoot() {
  const boot = $('[data-boot]');
  if (!boot) return;

  const bar = $('[data-boot-bar]');
  const percent = $('[data-boot-percent]');

  let value = 0;
  const paint = () => {
    if (bar) bar.style.width = `${value}%`;
    if (percent) percent.textContent = String(Math.round(value)).padStart(2, '0');
  };

  paint();

  const timer = window.setInterval(() => {
    value = Math.min(value + Math.random() * 10 + 2, 88);
    paint();
  }, 140);

  await Promise.race([
    Promise.allSettled([
      document.fonts?.ready,
      new Promise((resolve) => {
        const image = new Image();
        image.onload = resolve;
        image.onerror = resolve;
        image.src = './assets/musiq-home.png';
      })
    ]),
    delay(2200)
  ]);

  await delay(520);
  window.clearInterval(timer);
  value = 100;
  paint();

  await delay(240);
  boot.classList.add('is-done');
  await delay(700);
  boot.hidden = true;
}

async function main() {
  initYear();
  initHeader();
  initReveal();
  initCursorGlow();
  initDownloadLinks();
  initSupportLinks();
  initHeroProgress();
  initVisualizer();

  const skipIntro = document.documentElement.classList.contains('skip-intro');

  if (skipIntro) {
    const bootPromise = runBoot();
    startExperience();
    await bootPromise;
  } else {
    const intro = initIntro(() => {
      startExperience();
    });
    const bootPromise = runBoot();
    await bootPromise;
    intro.start();
  }

  reducedMotionQuery.addEventListener?.('change', (event) => {
    reducedMotion = event.matches;
  });
}

main();
