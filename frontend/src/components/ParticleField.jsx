import { useEffect, useRef } from 'react';

const PARTICLE_COLOR = '255, 255, 255';
const supportsOffscreenCanvas = (
  typeof Worker !== 'undefined'
  && typeof OffscreenCanvas !== 'undefined'
  && typeof HTMLCanvasElement !== 'undefined'
  && 'transferControlToOffscreen' in HTMLCanvasElement.prototype
);

export default function ParticleField({ className = '' }) {
  const canvasRef = useRef(null);
  const nebulaCanvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const nebulaCanvas = nebulaCanvasRef.current;
    if (supportsOffscreenCanvas && nebulaCanvas) {
      let worker = null;
      let resizeObserver = null;
      const resize = () => {
        if (worker) {
          const rect = canvas.getBoundingClientRect();
          worker.postMessage({
            type: 'resize',
            width: rect.width,
            height: rect.height,
            devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
          });
        }
      };

      const updateVisibility = () => {
        if (worker) {
          worker.postMessage({ type: 'visibility', visible: !document.hidden });
        }
      };

      const initializationTimeout = window.setTimeout(() => {
        try {
          worker = new Worker(new URL('./particleFieldWorker.js', import.meta.url), { type: 'module' });
          worker.onerror = (error) => {
            console.error('Falló la animación del fondo en segundo plano:', error.message);
          };
          const bounds = canvas.getBoundingClientRect();
          const particleCanvas = canvas.transferControlToOffscreen();
          const offscreenNebulaCanvas = nebulaCanvas.transferControlToOffscreen();
          worker.postMessage({
            type: 'init',
            particleCanvas,
            nebulaCanvas: offscreenNebulaCanvas,
            width: bounds.width,
            height: bounds.height,
            devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
          }, [particleCanvas, offscreenNebulaCanvas]);

          resizeObserver = new ResizeObserver(resize);
          resizeObserver.observe(canvas);
          window.addEventListener('resize', resize);
          document.addEventListener('visibilitychange', updateVisibility);
        } catch (error) {
          console.error('No se pudo iniciar el worker para animar el fondo:', error);
          worker?.terminate();
          worker = null;
        }
      }, 0);

      return () => {
        window.clearTimeout(initializationTimeout);
        resizeObserver?.disconnect();
        window.removeEventListener('resize', resize);
        document.removeEventListener('visibilitychange', updateVisibility);
        if (worker) {
          worker.terminate();
        }
      };
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const particleSprite = document.createElement('canvas');
    particleSprite.width = 64;
    particleSprite.height = 64;
    const spriteCtx = particleSprite.getContext('2d');
    if (spriteCtx) {
      const gradient = spriteCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, `rgba(${PARTICLE_COLOR}, 0.95)`);
      gradient.addColorStop(0.2, `rgba(${PARTICLE_COLOR}, 0.5)`);
      gradient.addColorStop(1, `rgba(${PARTICLE_COLOR}, 0)`);
      spriteCtx.fillStyle = gradient;
      spriteCtx.fillRect(0, 0, 64, 64);
    }

    let animationId = 0;
    let lastFrameTimestamp = 0;
    let width = 0;
    let height = 0;
    let ambientParticles = [];
    let shootingStars = [];
    let nextShootingStarAt = 0;
    let mobileViewport = false;
    let scrollY = window.scrollY;
    let scrollDrift = 0;
    let pageVisible = !document.hidden;

    const createAmbientParticle = () => {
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
    };

    const createShootingStar = () => {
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
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const isMobile = rect.width < 640;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
      const previousWidth = width;
      const previousHeight = height;
      width = rect.width;
      height = rect.height;
      const pixelWidth = Math.max(1, Math.floor(width * dpr));
      const pixelHeight = Math.max(1, Math.floor(height * dpr));
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = isMobile ? 240 : 400;
      mobileViewport = isMobile;
      if (!mobileViewport) scrollDrift = 0;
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
        ambientParticles = ambientParticles.slice(0, count);
        while (ambientParticles.length < count) {
          ambientParticles.push(createAmbientParticle());
        }
      } else {
        ambientParticles = Array.from({ length: count }, () => createAmbientParticle());
      }
    };

    const drawAmbientParticle = (particle, opacity) => {
      const glowRadius = particle.radius * 2.6;
      if (spriteCtx) {
        ctx.globalAlpha = opacity;
        ctx.drawImage(
          particleSprite,
          particle.x - glowRadius,
          particle.y - glowRadius,
          glowRadius * 2,
          glowRadius * 2,
        );
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = `rgba(${PARTICLE_COLOR}, ${opacity})`;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, Math.max(0.25, particle.radius * 0.7), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawShootingStar = (star) => {
      const opacity = star.life / star.maxLife;
      const tailX = star.x - star.vx * star.length / 10;
      const tailY = star.y - star.vy * star.length / 10;
      ctx.strokeStyle = `rgba(${PARTICLE_COLOR}, ${opacity * 0.7})`;
      ctx.globalAlpha = opacity;
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(star.x, star.y);
      ctx.stroke();

      ctx.fillStyle = `rgba(${PARTICLE_COLOR}, ${opacity})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    };

    const renderFrame = (timestamp) => {
      if (!pageVisible) {
        animationId = 0;
        return;
      }
      if (mobileViewport && timestamp - lastFrameTimestamp < 1000 / 30) {
        animationId = window.requestAnimationFrame(renderFrame);
        return;
      }
      const frameScale = lastFrameTimestamp
        ? Math.min((timestamp - lastFrameTimestamp) / (1000 / 60), 2)
        : 1;
      lastFrameTimestamp = timestamp;
      ctx.clearRect(0, 0, width, height);
      scrollDrift *= 0.94 ** frameScale;

      for (const particle of ambientParticles) {
        particle.x += particle.vx * frameScale;
        particle.y += (particle.vy + (mobileViewport ? scrollDrift : 0)) * frameScale;
        particle.life -= frameScale;
        if (particle.x < -3) particle.x = width + 3;
        if (particle.x > width + 3) particle.x = -3;
        if (particle.y < -3) particle.y = height + 3;
        if (particle.y > height + 3) particle.y = -3;
        if (particle.life <= 0) Object.assign(particle, createAmbientParticle());
        const progress = particle.life / particle.maxLife;
        const fadeOut = Math.min(1, progress / 0.2);
        const opacity = particle.alpha * fadeOut;
        drawAmbientParticle(particle, opacity);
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

      animationId = window.requestAnimationFrame(renderFrame);
    };

    const handleVisibilityChange = () => {
      pageVisible = !document.hidden;
      if (!pageVisible && animationId) {
        window.cancelAnimationFrame(animationId);
        animationId = 0;
        return;
      }
      if (pageVisible && !animationId) {
        lastFrameTimestamp = 0;
        animationId = window.requestAnimationFrame(renderFrame);
      }
    };

    const handleResize = () => {
      resize();
    };
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (mobileViewport) {
        scrollDrift = Math.max(-3.2, Math.min(3.2, (currentScrollY - scrollY) * 0.1));
      }
      scrollY = currentScrollY;
    };

    handleResize();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    nextShootingStarAt = performance.now() + 500;
    animationId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return (
    <>
      {supportsOffscreenCanvas ? (
        <canvas
          ref={nebulaCanvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 h-[100lvh] w-[100lvw]"
        />
      ) : (
        <div className="nebula-layer" aria-hidden="true" />
      )}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 h-[100lvh] w-[100lvw] ${className}`}
      />
    </>
  );
}
