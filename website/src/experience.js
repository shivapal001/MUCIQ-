import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const lerp = (a, b, amount) => a + (b - a) * amount;

function roundedRectShape(width, height, radius) {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

function remapRoundedUv(geometry, width, height) {
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let index = 0; index < position.count; index += 1) {
    uv.setXY(
      index,
      (position.getX(index) + width / 2) / width,
      (position.getY(index) + height / 2) / height
    );
  }
  uv.needsUpdate = true;
}

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(200,255,46,0.75)');
  gradient.addColorStop(0.35, 'rgba(200,255,46,0.24)');
  gradient.addColorStop(1, 'rgba(200,255,46,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeGlareTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 512, 512);
  gradient.addColorStop(0, 'rgba(255,255,255,0.4)');
  gradient.addColorStop(0.28, 'rgba(255,255,255,0.06)');
  gradient.addColorStop(0.52, 'rgba(255,255,255,0)');
  gradient.addColorStop(0.8, 'rgba(255,255,255,0.045)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeFallbackScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#050604';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#c8ff2e';
  for (let index = 0; index < 5; index += 1) {
    const height = [110, 180, 280, 200, 130][index];
    ctx.beginPath();
    ctx.roundRect(430 + index * 90, 360 - height / 2, 34, height, 17);
    ctx.fill();
  }
  ctx.fillStyle = '#f2f5ea';
  ctx.font = '600 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MUSIQ', 640, 570);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export async function initExperience(canvas, { reducedMotion = false } = {}) {
  const hero = canvas.closest('.hero') || canvas.parentElement;
  const section = hero?.id === 'experience' ? hero : canvas.closest('section');

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050604, 0.035);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
  camera.position.set(0, 0.05, 8.5);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04).texture;
  scene.environment = environment;
  room.dispose?.();
  pmrem.dispose();

  const phone = new THREE.Group();
  scene.add(phone);

  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x11140e,
    metalness: 0.88,
    roughness: 0.24,
    clearcoat: 0.7,
    clearcoatRoughness: 0.22,
    envMapIntensity: 0.75
  });

  const body = new THREE.Mesh(
    new RoundedBoxGeometry(4, 2.34, 0.19, 10, 0.15),
    bodyMaterial
  );
  body.castShadow = true;
  body.receiveShadow = true;
  phone.add(body);

  const screenWidth = 3.64;
  const screenHeight = 2.047;

  const bezelShape = roundedRectShape(3.8, 2.2, 0.13);
  const bezelGeometry = new THREE.ShapeGeometry(bezelShape, 16);
  const bezel = new THREE.Mesh(
    bezelGeometry,
    new THREE.MeshStandardMaterial({
      color: 0x020202,
      roughness: 0.32,
      metalness: 0.2
    })
  );
  bezel.position.z = 0.096;
  phone.add(bezel);

  let screenTexture = null;
  try {
    const textureUrl = new URL('./assets/musiq-home.png', document.baseURI).href;
    screenTexture = await new THREE.TextureLoader().loadAsync(textureUrl);
    screenTexture.colorSpace = THREE.SRGBColorSpace;
    screenTexture.minFilter = THREE.LinearFilter;
    screenTexture.magFilter = THREE.LinearFilter;
    screenTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  } catch (error) {
    screenTexture = makeFallbackScreenTexture();
  }

  const screenShape = roundedRectShape(screenWidth, screenHeight, 0.1);
  const screenGeometry = new THREE.ShapeGeometry(screenShape, 20);
  remapRoundedUv(screenGeometry, screenWidth, screenHeight);

  const screen = new THREE.Mesh(
    screenGeometry,
    new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false })
  );
  screen.position.z = 0.105;
  phone.add(screen);

  const glareGeometry = new THREE.ShapeGeometry(screenShape, 20);
  remapRoundedUv(glareGeometry, screenWidth, screenHeight);
  const glare = new THREE.Mesh(
    glareGeometry,
    new THREE.MeshBasicMaterial({
      map: makeGlareTexture(),
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    })
  );
  glare.position.z = 0.106;
  phone.add(glare);

  const cameraIsland = new THREE.Mesh(
    new RoundedBoxGeometry(0.86, 0.86, 0.07, 5, 0.12),
    new THREE.MeshPhysicalMaterial({
      color: 0x0a0d08,
      metalness: 0.7,
      roughness: 0.28
    })
  );
  cameraIsland.position.set(-1.18, 0.56, -0.12);
  cameraIsland.castShadow = true;
  phone.add(cameraIsland);

  const lensMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0a1911,
    metalness: 1,
    roughness: 0.08,
    clearcoat: 1,
    envMapIntensity: 1.2
  });
  const lensRingMaterial = new THREE.MeshStandardMaterial({
    color: 0x30372b,
    metalness: 0.9,
    roughness: 0.24
  });

  [-1.37, -0.99].forEach((x) => {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.145, 0.045, 32),
      lensRingMaterial
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 0.56, -0.16);
    phone.add(ring);

    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.105, 0.05, 32),
      lensMaterial
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(x, 0.56, -0.178);
    phone.add(lens);
  });

  const sideButton = new THREE.Mesh(
    new THREE.BoxGeometry(0.025, 0.32, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x3b4235, metalness: 0.9, roughness: 0.2 })
  );
  sideButton.position.set(2.0, 0.4, 0);
  phone.add(sideButton);

  const volumeButton = sideButton.clone();
  volumeButton.position.set(2.0, -0.12, 0);
  phone.add(volumeButton);

  phone.rotation.set(-0.04, -0.34, -0.025);

  /* lights */
  scene.add(new THREE.AmbientLight(0xdfe9d0, 0.35));

  const keyLight = new THREE.DirectionalLight(0xfff7e6, 3.1);
  keyLight.position.set(4.5, 5.5, 6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.left = -7;
  keyLight.shadow.camera.right = 7;
  keyLight.shadow.camera.top = 6;
  keyLight.shadow.camera.bottom = -6;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 25;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const limeLight = new THREE.PointLight(0xc8ff2e, 26, 11, 2);
  limeLight.position.set(2.6, 0.8, 2.6);
  scene.add(limeLight);

  const rimLight = new THREE.PointLight(0xc8ff2e, 34, 12, 2);
  rimLight.position.set(-2.8, 1.4, -2.4);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight(0xd8e6ff, 12, 12, 2);
  fillLight.position.set(-3.4, -1.4, 2.6);
  scene.add(fillLight);

  /* floor */
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshStandardMaterial({
      color: 0x050604,
      metalness: 0.55,
      roughness: 0.42
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.05;
  floor.receiveShadow = true;
  scene.add(floor);

  const glowTexture = makeGlowTexture();
  const floorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 4.2),
    new THREE.MeshBasicMaterial({
      map: glowTexture,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    })
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.set(1.1, -2.03, 0.2);
  scene.add(floorGlow);

  const grid = new THREE.GridHelper(30, 50, 0x2b3a10, 0x101806);
  grid.position.y = -2.04;
  grid.material.transparent = true;
  grid.material.opacity = 0.3;
  grid.material.depthWrite = false;
  scene.add(grid);

  /* rings */
  const ringGroup = new THREE.Group();
  ringGroup.position.set(1.1, 0.1, -1.4);
  ringGroup.rotation.set(0.22, -0.16, 0);
  scene.add(ringGroup);

  const rings = [3.0, 3.5, 4.05].map((radius, index) => {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.006 + index * 0.0015, 8, 160),
      new THREE.MeshBasicMaterial({
        color: 0xc8ff2e,
        transparent: true,
        opacity: 0.2 - index * 0.04,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false
      })
    );
    ringGroup.add(mesh);
    return mesh;
  });

  /* equalizer bars behind the phone */
  const barGroup = new THREE.Group();
  barGroup.position.set(1.1, -1.9, -2.7);
  scene.add(barGroup);

  const barCount = 42;
  const bars = [];
  const barGeometry = new THREE.BoxGeometry(0.045, 1, 0.045);
  const barMaterial = new THREE.MeshBasicMaterial({
    color: 0xc8ff2e,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  });

  for (let index = 0; index < barCount; index += 1) {
    const bar = new THREE.Mesh(barGeometry, barMaterial);
    const x = (index / (barCount - 1) - 0.5) * 9.6;
    bar.position.x = x;
    bar.position.y = 0.5;
    bar.userData.phase = index * 0.42;
    bar.userData.base = 0.16 + Math.abs(Math.sin(index * 0.7)) * 0.74;
    barGroup.add(bar);
    bars.push(bar);
  }

  /* particles */
  const particleCount = window.innerWidth < 760 ? 100 : 220;
  const particlePositions = new Float32Array(particleCount * 3);
  const particleSeeds = new Float32Array(particleCount);

  for (let index = 0; index < particleCount; index += 1) {
    particlePositions[index * 3] = (Math.random() - 0.5) * 10;
    particlePositions[index * 3 + 1] = (Math.random() - 0.5) * 6;
    particlePositions[index * 3 + 2] = (Math.random() - 0.5) * 5 - 0.5;
    particleSeeds[index] = Math.random() * Math.PI * 2;
  }

  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const particleMaterial = new THREE.PointsMaterial({
    color: 0xc8ff2e,
    size: 0.026,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  });
  const particles = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particles);

  // Everything except the camera and lights lives on one stage so the whole
  // composition can be re-framed for stacked tablet and mobile layouts.
  const stage = new THREE.Group();
  scene.add(stage);
  stage.add(phone, floor, floorGlow, grid, ringGroup, barGroup, particles);

  /* layout */
  let width = 0;
  let height = 0;
  let compact = false;

  const resize = () => {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    compact = width < 1100;

    const dpr = Math.min(window.devicePixelRatio || 1, width < 760 ? 1.6 : 1.8);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(height, 1);
    camera.fov = compact ? 46 : 38;
    camera.updateProjectionMatrix();

    const landscape = width > height;
    if (!compact) stage.position.y = 0;
    else if (landscape) stage.position.y = -1.95;
    else if (width < 600) stage.position.y = -0.5;
    else stage.position.y = 1.1;
  };

  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(hero || canvas);

  /* scroll + pointer state */
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let scrollTarget = 0;
  let scroll = 0;

  const readScroll = () => {
    if (!section) return;
    const rect = section.getBoundingClientRect();
    const travel = Math.max(rect.height - window.innerHeight, 1);
    scrollTarget = clamp(-rect.top / travel, 0, 1);
  };

  readScroll();
  window.addEventListener('scroll', readScroll, { passive: true });

  if (!reducedMotion && window.matchMedia('(pointer: fine)').matches) {
    window.addEventListener(
      'pointermove',
      (event) => {
        pointer.targetX = (event.clientX / window.innerWidth - 0.5) * 2;
        pointer.targetY = (event.clientY / window.innerHeight - 0.5) * 2;
      },
      { passive: true }
    );

    document.addEventListener('pointerleave', () => {
      pointer.targetX = 0;
      pointer.targetY = 0;
    });
  }

  let visible = false;
  let raf = 0;
  let lastTime = 0;
  const startTime = performance.now();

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

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;

    if (!lastTime) lastTime = now;
    const delta = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const time = (now - startTime) / 1000;

    scroll = lerp(scroll, scrollTarget, 0.075);
    pointer.x = lerp(pointer.x, pointer.targetX, 0.06);
    pointer.y = lerp(pointer.y, pointer.targetY, 0.06);

    const sway = reducedMotion ? 0 : Math.sin(time * 0.28) * 0.025;

    if (compact) {
      const landscape = width > height;
      const cameraLift = 1.78;
      camera.position.x = pointer.x * 0.16;
      camera.position.y = cameraLift + scroll * 0.42 + pointer.y * 0.09;
      camera.position.z = (landscape ? 9.5 : width >= 600 ? 11.8 : 13.1) - scroll * 1.05;
      camera.lookAt(pointer.x * 0.08, 0.14 + scroll * 0.18, 0);

      phone.position.x = 0;
      phone.position.y = (landscape ? -0.6 : -1.72) + scroll * 0.22 + (reducedMotion ? 0 : Math.sin(time * 0.6) * 0.025);
      phone.rotation.y = -0.26 + scroll * 0.46 + pointer.x * 0.08 + sway;
      phone.rotation.x = -0.035 + scroll * 0.07 - pointer.y * 0.035;
    } else {
      camera.position.x = pointer.x * 0.22;
      camera.position.y = 0.06 + scroll * 0.5 + pointer.y * 0.1;
      camera.position.z = (width < 1350 ? 9.6 : 8.5) - scroll * 1.4;
      camera.lookAt(0.6 + pointer.x * 0.12, 0.02 + scroll * 0.1, 0);

      phone.position.x = 1.42;
      phone.position.y = -0.03 + scroll * 0.1 + (reducedMotion ? 0 : Math.sin(time * 0.6) * 0.03);
      phone.rotation.y = -0.34 + scroll * 0.64 + pointer.x * 0.1 + sway;
      phone.rotation.x = -0.04 + scroll * 0.1 - pointer.y * 0.04;
    }

    phone.rotation.z = -0.025 + scroll * 0.025;

    ringGroup.rotation.z = reducedMotion ? 0 : time * 0.035;
    ringGroup.rotation.x = 0.22 + scroll * 0.1;
    rings.forEach((ring, index) => {
      ring.rotation.z = (reducedMotion ? 0 : time * (0.015 + index * 0.008)) * (index % 2 ? -1 : 1);
      ring.material.opacity = (0.2 - index * 0.04) + Math.sin(time * 0.8 + index) * 0.035;
    });

    bars.forEach((bar, index) => {
      const wave = Math.sin(time * 1.5 + bar.userData.phase) * 0.5 + 0.5;
      const level = bar.userData.base * (0.35 + wave * 0.75 + scroll * 0.25);
      bar.scale.y = level;
      bar.position.y = level * 0.5;
      bar.material.opacity = 0.2 + wave * 0.2;
    });

    if (!reducedMotion) {
      const positions = particleGeometry.attributes.position;
      for (let index = 0; index < particleCount; index += 1) {
        let y = positions.getY(index) + delta * (0.08 + (index % 5) * 0.018);
        if (y > 3.2) y = -3.2;
        positions.setY(index, y);
        positions.setX(
          index,
          positions.getX(index) + Math.sin(time * 0.3 + particleSeeds[index]) * delta * 0.02
        );
      }
      positions.needsUpdate = true;
      particles.rotation.y = time * 0.018;
      particles.rotation.z = Math.sin(time * 0.08) * 0.04;
    }

    phone.updateMatrixWorld();
    renderer.render(scene, camera);

    if (visible) raf = window.requestAnimationFrame(frame);
  }

  const visibilityObserver = new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      if (visible) start();
      else stop();
    },
    { threshold: 0 }
  );
  visibilityObserver.observe(section || hero);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (visible) start();
  });

  if (reducedMotion) {
    visible = true;
    scroll = scrollTarget;
    pointer.x = pointer.targetX;
    pointer.y = pointer.targetY;
    renderer.render(scene, camera);
  }

  return {
    scene,
    camera,
    renderer,
    dispose() {
      stop();
      visibilityObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('scroll', readScroll);
      renderer.dispose();
    }
  };
}
