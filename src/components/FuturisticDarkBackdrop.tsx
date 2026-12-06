import React, { useEffect, useRef } from 'react';

interface FuturisticDarkBackdropProps {
  active: boolean;
}

interface NetworkNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  isCoral: boolean;
  phase: number;
}

/**
 * Full-viewport futuristic dark-mode atmosphere inspired by deep-navy & coral AI platforms.
 * Renders ONLY when dark mode is active:
 * - Deep navy (#050B18) to midnight-blue (#081426) ambient lighting
 * - Subtle masked architectural grid
 * - Soft radial coral (#FF806F) & peach (#FFA18F) glow pools
 * - Hardware-friendly HTML5 canvas with 3D undulating particle waves in both bottom corners
 *   and subtle floating particles connected by thin network lines
 * - Respects prefers-reduced-motion and pauses when tab is hidden
 */
export const FuturisticDarkBackdrop: React.FC<FuturisticDarkBackdropProps> = ({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rafId = 0;
    let isHidden = document.hidden;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Generate subtle constellation network nodes
    const nodeCount = width < 768 ? 22 : 38;
    const nodes: NetworkNode[] = Array.from({ length: nodeCount }, (_, i) => ({
      x: ((i * 197.3) % 100) * (width / 100),
      y: ((i * 73.1 + 11) % 86) * (height / 100),
      vx: (((i % 5) - 2) * 0.08 + 0.04) * (i % 2 === 0 ? 1 : -1),
      vy: (((i % 3) - 1) * 0.06 + 0.025) * (i % 3 === 0 ? -1 : 1),
      radius: i % 5 === 0 ? 2.1 : i % 3 === 0 ? 1.5 : 1.1,
      isCoral: i % 3 === 0,
      phase: i * 0.85,
    }));

    const drawParticleWaveCorner = (
      side: 'left' | 'right',
      time: number
    ) => {
      const cols = width < 768 ? 16 : 26;
      const rows = width < 768 ? 9 : 13;
      const waveSpanX = Math.min(width * 0.56, 720);
      const baseOriginX = side === 'left' ? -40 : width + 40;
      const dir = side === 'left' ? 1 : -1;
      const baseY = height + 18;

      // Draw faint filament lines first for sleek 3D ribbon topology
      for (let r = 0; r < rows; r++) {
        const depth = r / (rows - 1); // 0 = near, 1 = far
        const perspective = 1 - depth * 0.42;
        const rowAlpha = (1 - depth) * 0.16;

        ctx.beginPath();
        for (let c = 0; c < cols; c++) {
          const u = c / (cols - 1);
          const xNorm = u * waveSpanX * perspective;
          const x = baseOriginX + dir * xNorm;

          const wave1 = Math.sin(u * 4.4 + depth * 2.6 + time * 0.55 + (side === 'right' ? 1.8 : 0));
          const wave2 = Math.cos(u * 2.7 - depth * 3.1 + time * 0.35);
          const crest = (wave1 * 24 + wave2 * 14) * (1 - u * 0.45) * perspective;

          // Sweep gently upward toward corner edge
          const cornerLift = Math.pow(1 - u, 1.35) * 145 + depth * 115;
          const y = baseY - cornerLift - crest;

          if (c === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle =
          r % 2 === 0
            ? `rgba(255, 128, 111, ${rowAlpha.toFixed(3)})`
            : `rgba(100, 181, 246, ${(rowAlpha * 0.72).toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }

      // Draw glowing 3D particle points
      for (let r = 0; r < rows; r++) {
        const depth = r / (rows - 1);
        const perspective = 1 - depth * 0.42;

        for (let c = 0; c < cols; c++) {
          const u = c / (cols - 1);
          const edgeFade = Math.max(0, 1 - Math.pow(u, 1.65)) * (1 - depth * 0.72);
          if (edgeFade < 0.04) continue;

          const xNorm = u * waveSpanX * perspective;
          const x = baseOriginX + dir * xNorm;

          const wave1 = Math.sin(u * 4.4 + depth * 2.6 + time * 0.55 + (side === 'right' ? 1.8 : 0));
          const wave2 = Math.cos(u * 2.7 - depth * 3.1 + time * 0.35);
          const crest = (wave1 * 24 + wave2 * 14) * (1 - u * 0.45) * perspective;

          const cornerLift = Math.pow(1 - u, 1.35) * 145 + depth * 115;
          const y = baseY - cornerLift - crest;

          const crestBoost = Math.max(0, (wave1 + 1) * 0.5);
          const radius = (0.95 + crestBoost * 1.15) * perspective;
          const alpha = edgeFade * (0.28 + crestBoost * 0.55);

          // Blend coral on wave crests, peach on mid, soft cool slate-blue in troughs
          if (crestBoost > 0.62) {
            ctx.fillStyle = `rgba(255, 161, 143, ${alpha.toFixed(3)})`;
          } else if (crestBoost > 0.34) {
            ctx.fillStyle = `rgba(255, 128, 111, ${(alpha * 0.92).toFixed(3)})`;
          } else {
            ctx.fillStyle = `rgba(116, 178, 255, ${(alpha * 0.65).toFixed(3)})`;
          }

          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();

          // Subtle soft halo on prominent foreground crests
          if (crestBoost > 0.84 && depth < 0.45 && (c + r) % 3 === 0) {
            ctx.fillStyle = `rgba(255, 128, 111, ${(alpha * 0.22).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(x, y, radius * 3.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    };

    const drawNetworkConstellation = (time: number, animate: boolean) => {
      const maxDist = width < 768 ? 115 : 155;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (animate) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < -10) n.x = width + 10;
          if (n.x > width + 10) n.x = -10;
          if (n.y < -10) n.y = height * 0.88;
          if (n.y > height * 0.88) n.y = -10;
        }
      }

      // Connect nearby particles with ultra-thin network lines
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const strength = (1 - dist / maxDist) * 0.14;
            ctx.strokeStyle =
              a.isCoral || b.isCoral
                ? `rgba(255, 161, 143, ${strength.toFixed(3)})`
                : `rgba(148, 163, 184, ${(strength * 0.78).toFixed(3)})`;
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Draw soft glowing dots
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const pulse = 0.7 + 0.3 * Math.sin(time * 1.1 + n.phase);
        ctx.fillStyle = n.isCoral
          ? `rgba(255, 148, 132, ${(0.48 * pulse).toFixed(3)})`
          : `rgba(186, 212, 245, ${(0.34 * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fill();

        if (n.isCoral && n.radius > 1.6) {
          ctx.fillStyle = `rgba(255, 128, 111, ${(0.12 * pulse).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.radius * 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const renderFrame = (now: number, animate: boolean) => {
      const time = now * 0.001;
      ctx.clearRect(0, 0, width, height);
      drawNetworkConstellation(time, animate);
      drawParticleWaveCorner('left', time);
      drawParticleWaveCorner('right', time);
    };

    const loop = (now: number) => {
      if (!isHidden) {
        renderFrame(now, true);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    const onVisibilityChange = () => {
      isHidden = document.hidden;
    };

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (prefersReducedMotion) {
      renderFrame(1200, false);
    } else {
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {/* Base deep-navy to midnight-blue gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 60% at 50% -12%, rgba(16, 42, 79, 0.72) 0%, rgba(8, 20, 38, 0.92) 48%, #050B18 100%)',
        }}
      />

      {/* Subtle architectural grid faded smoothly toward viewport edges */}
      <div
        className="absolute inset-0 bg-tech-grid opacity-75"
        style={{
          maskImage:
            'radial-gradient(ellipse 85% 75% at 50% 42%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.35) 65%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 75% at 50% 42%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.35) 65%, transparent 100%)',
        }}
      />

      {/* Top subtle midnight-cyan/coral atmospheric glow behind primary header */}
      <div
        className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[420px] rounded-full blur-3xl opacity-45"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(255, 128, 111, 0.14) 0%, rgba(56, 114, 196, 0.14) 45%, transparent 74%)',
        }}
      />

      {/* Bottom-left warm coral ambient wave light */}
      <div
        className="absolute -bottom-36 -left-32 w-[560px] h-[440px] rounded-full blur-3xl opacity-65 animate-float-slow"
        style={{
          background:
            'radial-gradient(circle at 42% 58%, rgba(255, 128, 111, 0.24) 0%, rgba(255, 161, 143, 0.10) 42%, transparent 72%)',
        }}
      />

      {/* Bottom-right soft peach-coral ambient wave light */}
      <div
        className="absolute -bottom-40 -right-28 w-[580px] h-[460px] rounded-full blur-3xl opacity-60 animate-float-medium"
        style={{
          background:
            'radial-gradient(circle at 58% 58%, rgba(255, 128, 111, 0.22) 0%, rgba(100, 181, 246, 0.09) 48%, transparent 74%)',
        }}
      />

      {/* Subtle mid-right deep blue volumetric light */}
      <div
        className="absolute top-[28%] right-[12%] w-[420px] h-[420px] rounded-full blur-3xl opacity-35"
        style={{
          background:
            'radial-gradient(circle, rgba(37, 99, 235, 0.18) 0%, transparent 70%)',
        }}
      />

      {/* Animated 3D particle waves & connected network constellation */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-95" />
    </div>
  );
};
