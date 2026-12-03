import React from 'react';

interface Ambient3DSceneProps {
  variant?: 'hero' | 'dashboard' | 'recommendation';
  className?: string;
}

/**
 * Lightweight, hardware-accelerated layered 3D AI ambient backdrop.
 * Combines radial atmospheric lighting, glassmorphic 3D geometric shapes,
 * soft gradient spheres, and subtle vector node topology without blocking text readability.
 */
export const Ambient3DScene: React.FC<Ambient3DSceneProps> = ({
  variant = 'hero',
  className = '',
}) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
    >
      {/* Subtle radial atmospheric mesh */}
      <div
        className="absolute -top-28 -left-24 w-[460px] h-[460px] rounded-full opacity-55 dark:opacity-30 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 35% 35%, rgba(81, 69, 229, 0.24), rgba(124, 58, 237, 0.10) 55%, transparent 75%)',
        }}
      />
      <div
        className="absolute -bottom-28 right-0 w-[440px] h-[440px] rounded-full opacity-55 dark:opacity-30 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 60% 50%, rgba(6, 182, 212, 0.22), rgba(81, 69, 229, 0.08) 55%, transparent 75%)',
        }}
      />

      {/* Fine tech grid texture */}
      <div className="absolute inset-0 bg-tech-grid opacity-70" />

      {/* 3D Soft Spheres & Glass Geometric Planes */}
      {variant === 'hero' && (
        <>
          {/* Elevated 3D Sphere Top Right */}
          <div
            className="hidden md:block absolute top-14 right-[10%] w-24 h-24 rounded-full animate-float-slow opacity-80 dark:opacity-45"
            style={{
              background:
                'radial-gradient(circle at 30% 28%, rgba(255,255,255,0.95) 0%, rgba(124,58,237,0.28) 42%, rgba(81,69,229,0.52) 100%)',
              boxShadow:
                '0 22px 45px -12px rgba(81, 69, 229, 0.28), inset -8px -10px 18px rgba(81, 69, 229, 0.22)',
            }}
          />

          {/* Cyan Accent Orb Left Mid */}
          <div
            className="hidden lg:block absolute bottom-20 left-[4%] w-16 h-16 rounded-full animate-float-medium opacity-75 dark:opacity-40"
            style={{
              background:
                'radial-gradient(circle at 32% 30%, rgba(255,255,255,0.95) 0%, rgba(6,182,212,0.34) 48%, rgba(81,69,229,0.4) 100%)',
              boxShadow: '0 18px 34px -10px rgba(6, 182, 212, 0.26)',
            }}
          />

          {/* Tilted Glass Prism Plane */}
          <div
            className="hidden lg:block absolute top-32 left-[46%] w-36 h-36 rounded-3xl border border-white/70 dark:border-white/10 bg-white/30 dark:bg-white/5 backdrop-blur-md animate-float-medium"
            style={{
              transform: 'perspective(900px) rotateX(22deg) rotateY(-18deg) rotateZ(12deg)',
              boxShadow: '0 20px 40px -18px rgba(81, 69, 229, 0.2)',
            }}
          />
        </>
      )}

      {variant === 'dashboard' && (
        <>
          <div
            className="hidden sm:block absolute -top-10 right-16 w-28 h-28 rounded-full animate-float-slow opacity-65 dark:opacity-35"
            style={{
              background:
                'radial-gradient(circle at 32% 30%, rgba(255,255,255,0.92) 0%, rgba(81,69,229,0.22) 55%, rgba(124,58,237,0.38) 100%)',
              boxShadow: '0 16px 32px -12px rgba(81, 69, 229, 0.22)',
            }}
          />
          <div
            className="hidden md:block absolute -bottom-8 right-52 w-20 h-20 rounded-2xl border border-white/70 dark:border-white/10 bg-white/35 dark:bg-white/5 backdrop-blur-sm animate-float-medium"
            style={{
              transform: 'perspective(800px) rotateX(18deg) rotateY(20deg) rotateZ(-8deg)',
            }}
          />
        </>
      )}

      {variant === 'recommendation' && (
        <>
          <div
            className="hidden sm:block absolute -top-12 right-20 w-32 h-32 rounded-full animate-float-slow opacity-60 dark:opacity-35"
            style={{
              background:
                'radial-gradient(circle at 30% 28%, rgba(255,255,255,0.95) 0%, rgba(6,182,212,0.28) 50%, rgba(81,69,229,0.36) 100%)',
              boxShadow: '0 20px 38px -12px rgba(6, 182, 212, 0.25)',
            }}
          />
          {/* Subtle neural vector arcs */}
          <svg
            className="hidden lg:block absolute right-6 top-2 w-72 h-44 opacity-25 dark:opacity-20"
            viewBox="0 0 320 180"
            fill="none"
          >
            <path
              d="M20 140 C 90 40, 200 150, 300 35"
              stroke="url(#co-arc-1)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <path
              d="M40 30 C 120 130, 210 30, 295 135"
              stroke="url(#co-arc-2)"
              strokeWidth="1.5"
            />
            <circle cx="95" cy="82" r="4" fill="#5145E5" />
            <circle cx="205" cy="95" r="4" fill="#7C3AED" />
            <circle cx="295" cy="36" r="4" fill="#06B6D4" />
            <defs>
              <linearGradient id="co-arc-1" x1="0" y1="0" x2="320" y2="180" gradientUnits="userSpaceOnUse">
                <stop stopColor="#5145E5" />
                <stop offset="1" stopColor="#06B6D4" />
              </linearGradient>
              <linearGradient id="co-arc-2" x1="0" y1="180" x2="320" y2="0" gradientUnits="userSpaceOnUse">
                <stop stopColor="#7C3AED" />
                <stop offset="1" stopColor="#06B6D4" />
              </linearGradient>
            </defs>
          </svg>
        </>
      )}
    </div>
  );
};
