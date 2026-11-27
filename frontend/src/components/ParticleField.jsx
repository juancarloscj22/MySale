import { useEffect, useRef } from 'react';

const PARTICLE_COLOR = '255, 255, 255';

export default function ParticleField({ className = '' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let animationId = 0;
    let width = 0;
    let height = 0;
    let ambientParticles = [];
    let shootingStars = [];
    let nextShootingStarAt = 0;

    const createAmbientParticle = () => {
      const maxLife = 70 + Math.random() * 210;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 1.4,
        vy: (Math.random() - 0.5) * 1.4,
        radius: Math.random() * 0.35 + 0.12,
        alpha: Math.random() * 0.5 + 0.35,
        life: maxLife,
        maxLife,
      };
    };

    const createShootingStar = () => {
      const speed = Math.random() * 6 + 8;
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

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const previousWidth = width;
      const previousHeight = height;
      width = rect.width;
      height = rect.height;
      const pixelWidth = Math.max(1, Math.floor(width * dpr));
      const pixelHeight = Math.max(1, Math.floor(height * dpr));
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = width < 640 ? 60 : 100;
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
      const glowRadius = particle.radius * 2.8;
      const gradient = ctx.createRadialGradient(
        particle.x,
        particle.y,
        0,
        particle.x,
        particle.y,
        glowRadius,
      );
      gradient.addColorStop(0, `rgba(${PARTICLE_COLOR}, ${opacity})`);
      gradient.addColorStop(1, `rgba(${PARTICLE_COLOR}, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(${PARTICLE_COLOR}, ${opacity})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, Math.max(0.3, particle.radius * 0.75), 0, Math.PI * 2);
      ctx.fill();
    };

    const drawShootingStar = (star) => {
      const opacity = star.life / star.maxLife;
      const tailX = star.x - star.vx * star.length / 10;
      const tailY = star.y - star.vy * star.length / 10;
      const gradient = ctx.createLinearGradient(tailX, tailY, star.x, star.y);
      gradient.addColorStop(0, `rgba(${PARTICLE_COLOR}, 0)`);
      gradient.addColorStop(1, `rgba(${PARTICLE_COLOR}, ${opacity})`);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(star.x, star.y);
      ctx.stroke();

      ctx.fillStyle = `rgba(${PARTICLE_COLOR}, ${opacity})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, 0.7, 0, Math.PI * 2);
      ctx.fill();
    };

    const renderFrame = (timestamp) => {
      ctx.clearRect(0, 0, width, height);

      for (const particle of ambientParticles) {
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.life -= 1;
        if (particle.x < 0) particle.x = width;
        if (particle.x > width) particle.x = 0;
        if (particle.y < 0) particle.y = height;
        if (particle.y > height) particle.y = 0;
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
        star.x += star.vx;
        star.y += star.vy;
        star.life -= 1;
      }

      animationId = window.requestAnimationFrame(renderFrame);
    };

    const handleResize = () => {
      resize();
    };

    handleResize();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);
    window.addEventListener('resize', handleResize);

    nextShootingStarAt = performance.now() + 500;
    animationId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 h-[100lvh] w-[100lvw] ${className}`}
    />
  );
}
