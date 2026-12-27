import React, { useEffect, useRef } from 'react';

const MATRIX_CHARS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ#$%*+-=<>';

export const MatrixRain: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fontSize = 15;
    let width = 0;
    let height = 0;
    let columns = 0;
    let drops: number[] = [];
    let rafId = 0;
    let lastTick = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
      columns = Math.max(1, Math.floor(width / fontSize));
      drops = Array.from({ length: columns }, () => Math.floor(Math.random() * (height / fontSize)));
    };

    const drawFrame = () => {
      ctx.fillStyle = 'rgba(0, 6, 0, 0.14)';
      ctx.fillRect(0, 0, width, height);

      ctx.font = `${fontSize}px "JetBrains Mono", monospace`;

      for (let i = 0; i < drops.length; i++) {
        const ch = MATRIX_CHARS.charAt(Math.floor(Math.random() * MATRIX_CHARS.length));
        const x = i * fontSize;
        const y = drops[i] * fontSize;

        // Occasional bright white-green head glyph
        if (Math.random() > 0.88) {
          ctx.fillStyle = '#c8ffd4';
        } else {
          ctx.fillStyle = Math.random() > 0.4 ? '#00ff41' : '#00b32c';
        }
        ctx.fillText(ch, x, y);

        if (y > height && Math.random() > 0.965) {
          drops[i] = 0;
        }
        drops[i] += 1;
      }
    };

    resize();
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
    drawFrame();

    if (!prefersReduced) {
      const loop = (now: number) => {
        if (now - lastTick >= 65) {
          drawFrame();
          lastTick = now;
        }
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    }

    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none opacity-25"
    />
  );
};
