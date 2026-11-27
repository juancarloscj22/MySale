const PARTICLE_COLOR = '255, 255, 255';
const PARTICLE_COUNT = { mobile: 240, desktop: 400 };
const MAX_DEVICE_PIXEL_RATIO = 2;

let particleCanvas;
let nebulaCanvas;
let particleContext;
let nebulaContext;
let particleSprite;
let width = 0;
let height = 0;
let devicePixelRatio = 1;
let mobileViewport = false;
let ambientParticles = [];
let shootingStars = [];
let nextShootingStarAt = 0;
let previousFrameTimestamp = 0;
let frameTimer = 0;
let pageVisible = true;

function createParticle() {
  const maxLife = 70 + Math.random() * 210;
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * 0.6,
    vy: (Math.random() - 0.5) * 0.6,
    radius: Math.random() * 0.28 + 0.2,
    alpha: Math.random() * 0.5 + 0.35,
    life: maxLife,
    maxLife,
  };
}

function createShootingStar() {
  const speed = Math.random() * 3 + 3;
  const angle = Math.random() * Math.PI * 2;
  shootingStars.push({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: 20,
    maxLife: 20,
    length: Math.random() * 16 + 18,
  });
}

function setCanvasSize(canvas, context) {
  const pixelWidth = Math.max(1, Math.floor(width * devicePixelRatio));
  const pixelHeight = Math.max(1, Math.floor(height * devicePixelRatio));
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}

function resize(nextWidth, nextHeight, nextDevicePixelRatio) {
  if (!nextWidth || !nextHeight || !particleContext || !nebulaContext) return;

  const previousWidth = width;
  const previousHeight = height;
  width = nextWidth;
  height = nextHeight;
  devicePixelRatio = Math.min(nextDevicePixelRatio || 1, MAX_DEVICE_PIXEL_RATIO);
  mobileViewport = width < 640;

  setCanvasSize(particleCanvas, particleContext);
  setCanvasSize(nebulaCanvas, nebulaContext);

  if (previousWidth && previousHeight) {
    const scaleX = width / previousWidth;
    const scaleY = height / previousHeight;
    for (const particle of ambientParticles) {
      particle.x *= scaleX;
      particle.y *= scaleY;
    }
    for (const star of shootingStars) {
      star.x *= scaleX;
      star.y *= scaleY;
    }
  }

  const count = mobileViewport ? PARTICLE_COUNT.mobile : PARTICLE_COUNT.desktop;
  ambientParticles = ambientParticles.slice(0, count);
  while (ambientParticles.length < count) ambientParticles.push(createParticle());
}

function drawNebulaGlow(x, y, radiusX, radiusY, color, strength) {
  nebulaContext.save();
  nebulaContext.translate(x, y);
  nebulaContext.scale(radiusX, radiusY);
  const gradient = nebulaContext.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, `rgba(${color}, ${strength})`);
  gradient.addColorStop(1, `rgba(${color}, 0)`);
  nebulaContext.fillStyle = gradient;
  nebulaContext.fillRect(-1, -1, 2, 2);
  nebulaContext.restore();
}

function drawNebula(timestamp) {
  nebulaContext.clearRect(0, 0, width, height);

  const cycleDuration = mobileViewport ? 24000 : 18000;
  const cycleProgress = (timestamp % cycleDuration) / cycleDuration;
  const opacity = Math.sin(Math.PI * cycleProgress) * (mobileViewport ? 0.68 : 0.82);
  const drift = timestamp / (mobileViewport ? 28000 : 20000) * Math.PI * 2;
  const offsetX = Math.sin(drift) * width * 0.04;
  const offsetY = Math.cos(drift) * height * 0.03;

  nebulaContext.globalAlpha = opacity;
  drawNebulaGlow(
    width * 0.18 + offsetX,
    height * 0.28 + offsetY,
    width * 0.42,
    height * 0.34,
    '0, 255, 90',
    0.3,
  );
  drawNebulaGlow(
    width * 0.78 - offsetX,
    height * 0.36 - offsetY,
    width * 0.46,
    height * 0.38,
    '35, 205, 72',
    0.24,
  );
  drawNebulaGlow(
    width * 0.48 + offsetX * 0.6,
    height * 0.82 - offsetY,
    width * 0.48,
    height * 0.4,
    '0, 220, 70',
    0.2,
  );
  drawNebulaGlow(
    width * 0.55 - offsetX * 0.5,
    height * 0.52 + offsetY * 0.5,
    width * 0.54,
    height * 0.46,
    '0, 120, 40',
    0.12,
  );
  nebulaContext.globalAlpha = 1;
}

function drawParticle(particle, opacity) {
  const glowRadius = particle.radius * 2.6;
  particleContext.globalAlpha = opacity;
  particleContext.drawImage(
    particleSprite,
    particle.x - glowRadius,
    particle.y - glowRadius,
    glowRadius * 2,
    glowRadius * 2,
  );
  particleContext.globalAlpha = 1;
}

function drawShootingStar(star) {
  const opacity = star.life / star.maxLife;
  const tailX = star.x - star.vx * star.length / 10;
  const tailY = star.y - star.vy * star.length / 10;
  particleContext.strokeStyle = `rgba(${PARTICLE_COLOR}, ${opacity * 0.7})`;
  particleContext.globalAlpha = opacity;
  particleContext.lineWidth = 0.5;
  particleContext.beginPath();
  particleContext.moveTo(tailX, tailY);
  particleContext.lineTo(star.x, star.y);
  particleContext.stroke();
  particleContext.fillStyle = `rgba(${PARTICLE_COLOR}, ${opacity})`;
  particleContext.beginPath();
  particleContext.arc(star.x, star.y, 0.6, 0, Math.PI * 2);
  particleContext.fill();
  particleContext.globalAlpha = 1;
}

function renderFrame(timestamp) {
  if (!pageVisible || !particleContext || !nebulaContext) return;

  const frameScale = previousFrameTimestamp
    ? Math.min((timestamp - previousFrameTimestamp) / (1000 / 60), 2)
    : 1;
  previousFrameTimestamp = timestamp;

  drawNebula(timestamp);
  particleContext.clearRect(0, 0, width, height);

  for (const particle of ambientParticles) {
    particle.x += particle.vx * frameScale;
    particle.y += particle.vy * frameScale;
    particle.life -= frameScale;
    if (particle.x < -3) particle.x = width + 3;
    if (particle.x > width + 3) particle.x = -3;
    if (particle.y < -3) particle.y = height + 3;
    if (particle.y > height + 3) particle.y = -3;
    if (particle.life <= 0) Object.assign(particle, createParticle());
    const progress = particle.life / particle.maxLife;
    drawParticle(particle, particle.alpha * Math.min(1, progress / 0.2));
  }

  if (timestamp >= nextShootingStarAt) {
    createShootingStar();
    nextShootingStarAt = timestamp + 450 + Math.random() * 650;
  }

  shootingStars = shootingStars.filter((star) => (
    star.life > 0 && star.x < width + star.length && star.y < height + star.length
  ));
  for (const star of shootingStars) {
    drawShootingStar(star);
    star.x += star.vx * frameScale;
    star.y += star.vy * frameScale;
    star.life -= frameScale;
  }
}

function scheduleNextFrame() {
  if (!pageVisible || frameTimer) return;
  const frameInterval = mobileViewport ? 1000 / 30 : 1000 / 60;
  frameTimer = setTimeout(() => {
    frameTimer = 0;
    renderFrame(performance.now());
    scheduleNextFrame();
  }, frameInterval);
}

function initialize(message) {
  particleCanvas = message.particleCanvas;
  nebulaCanvas = message.nebulaCanvas;
  particleContext = particleCanvas.getContext('2d');
  nebulaContext = nebulaCanvas.getContext('2d');

  particleSprite = new OffscreenCanvas(64, 64);
  const spriteContext = particleSprite.getContext('2d');
  const gradient = spriteContext.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, `rgba(${PARTICLE_COLOR}, 0.95)`);
  gradient.addColorStop(0.2, `rgba(${PARTICLE_COLOR}, 0.5)`);
  gradient.addColorStop(1, `rgba(${PARTICLE_COLOR}, 0)`);
  spriteContext.fillStyle = gradient;
  spriteContext.fillRect(0, 0, 64, 64);

  resize(message.width, message.height, message.devicePixelRatio);
  nextShootingStarAt = performance.now() + 500;
  scheduleNextFrame();
}

self.addEventListener('message', (event) => {
  const message = event.data;
  if (message.type === 'init') {
    initialize(message);
    return;
  }

  if (message.type === 'resize') {
    resize(message.width, message.height, message.devicePixelRatio);
    return;
  }

  if (message.type === 'visibility') {
    pageVisible = message.visible;
    if (!pageVisible && frameTimer) {
      clearTimeout(frameTimer);
      frameTimer = 0;
    } else if (pageVisible) {
      previousFrameTimestamp = 0;
      scheduleNextFrame();
    }
  }
});
