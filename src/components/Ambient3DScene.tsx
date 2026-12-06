import React from 'react';

interface Ambient3DSceneProps {
  variant?: 'hero' | 'dashboard' | 'recommendation';
  className?: string;
}

/**
 * Lightweight, hardware-accelerated layered 3D AI ambient backdrop.
 * - Light mode: preserves crisp indigo/cyan atmospheric geometry.
 * - Dark mode: warm coral (#FF806F) & soft peach (#FFA18F) radial glows on deep navy.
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
      {/* Light mode radial atmospheric mesh */}
      <div
        className="dark:hidden absolute -top-28 -left-24 w-[460px] h-[460px] rounded-full opacity-55 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 35% 35%, rgba(81, 69, 229, 0.24), rgba(124, 58, 237, 0.10) 55%, transparent 75%)',
        }}
      />
      <div
        className="dark:hidden absolute -bottom-28 right-0 w-[440px] h-[440px] rounded-full opacity-55 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 60% 50%, rgba(6, 182, 212, 0.22), rgba(81, 69, 229, 0.08) 55%, transparent 75%)',
        }}
      />

      {/* Dark mode futuristic coral & deep-blue ambient glows */}
      <div
        className="hidden dark:block absolute -top-28 -left-20 w-[440px] h-[440px] rounded-full opacity-50 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 35% 35%, rgba(255, 128, 111, 0.22), rgba(255, 161, 143, 0.08) 52%, transparent 75%)',
        }}
      />
      <div
        className="hidden dark:block absolute -bottom-28 right-0 w-[440px] h-[440px] rounded-full opacity-45 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 60% 50%, rgba(100, 181, 246, 0.18), rgba(255, 128, 111, 0.09) 55%, transparent 75%)',
        }}
      />

      {/* Fine tech grid texture */}
      <div className="absolute inset-0 bg-tech-grid opacity-70 dark:opacity-55" />

      {/* 3D Soft Spheres & Glass Geometric Planes */}
      {variant === 'hero' && (
        <>
          <div
            className="hidden md:block dark:hidden absolute top-14 right-[10%] w-24 h-24 rounded-full animate-float-slow opacity-80"
            style={{
              background:
                'radial-gradient(circle at 30% 28%, rgba(255,255,255,0.95) 0%, rgba(124,58,237,0.28) 42%, rgba(81,69,229,0.52) 100%)',
              boxShadow:
                '0 22px 45px -12px rgba(81, 69, 229, 0.28), inset -8px -10px 18px rgba(81, 69, 229, 0.22)',
            }}
          />
          <div
            className="hidden dark:md:block absolute top-14 right-[10%] w-24 h-24 rounded-full animate-float-slow opacity-60"
            style={{
              background:
                'radial-gradient(circle at 30% 28%, rgba(255,209,199,0.85) 0%, rgba(255,128,111,0.34) 45%, rgba(16,27,45,0.85) 100%)',
              boxShadow:
                '0 22px 48px -10px rgba(255, 128, 111, 0.32), inset -6px -8px 16px rgba(5, 11, 24, 0.65)',
            }}
          />

          <div
            className="hidden lg:block dark:hidden absolute bottom-20 left-[4%] w-16 h-16 rounded-full animate-float-medium opacity-75"
            style={{
              background:
                'radial-gradient(circle at 32% 30%, rgba(255,255,255,0.95) 0%, rgba(6,182,212,0.34) 48%, rgba(81,69,229,0.4) 100%)',
              boxShadow: '0 18px 34px -10px rgba(6, 182, 212, 0.26)',
            }}
          />
          <div
            className="hidden dark:lg:block absolute bottom-20 left-[4%] w-16 h-16 rounded-full animate-float-medium opacity-55"
            style={{
              background:
                'radial-gradient(circle at 32% 30%, rgba(255,161,143,0.85) 0%, rgba(255,128,111,0.3) 50%, rgba(8,20,38,0.85) 100%)',
              boxShadow: '0 18px 36px -10px rgba(255, 128, 111, 0.28)',
            }}
          />

          <div
            className="hidden lg:block absolute top-32 left-[46%] w-36 h-36 rounded-3xl border border-white/70 dark:border-[#FF806F]/20 bg-white/30 dark:bg-[#142238]/30 backdrop-blur-md animate-float-medium"
            style={{
              transform: 'perspective(900px) rotateX(22deg) rotateY(-18deg) rotateZ(12deg)',
              boxShadow: '0 20px 40px -18px rgba(255, 128, 111, 0.16)',
            }}
          />
        </>
      )}

      {variant === 'dashboard' && (
        <>
          <div
            className="hidden sm:block dark:hidden absolute -top-10 right-16 w-28 h-28 rounded-full animate-float-slow opacity-65"
            style={{
              background:
                'radial-gradient(circle at 32% 30%, rgba(255,255,255,0.92) 0%, rgba(81,69,229,0.22) 55%, rgba(124,58,237,0.38) 100%)',
              boxShadow: '0 16px 32px -12px rgba(81, 69, 229, 0.22)',
            }}
          />
          <div
            className="hidden dark:sm:block absolute -top-12 right-14 w-32 h-32 rounded-full animate-float-slow opacity-55"
            style={{
              background:
                'radial-gradient(circle at 32% 30%, rgba(255,161,143,0.75) 0%, rgba(255,128,111,0.26) 48%, rgba(16,27,45,0.6) 100%)',
              boxShadow: '0 18px 40px -12px rgba(255, 128, 111, 0.30)',
            }}
          />
          <div
            className="hidden md:block absolute -bottom-8 right-52 w-20 h-20 rounded-2xl border border-white/70 dark:border-[#FF806F]/20 bg-white/35 dark:bg-[#142238]/35 backdrop-blur-sm animate-float-medium"
            style={{
              transform: 'perspective(800px) rotateX(18deg) rotateY(20deg) rotateZ(-8deg)',
            }}
          />
        </>
      )}

      {variant === 'recommendation' && (
        <>
          <div
            className="hidden sm:block dark:hidden absolute -top-12 right-20 w-32 h-32 rounded-full animate-float-slow opacity-60"
            style={{
              background:
                'radial-gradient(circle at 30% 28%, rgba(255,255,255,0.95) 0%, rgba(6,182,212,0.28) 50%, rgba(81,69,229,0.36) 100%)',
              boxShadow: '0 20px 38px -12px rgba(6, 182, 212, 0.25)',
            }}
          />
          <div
            className="hidden dark:sm:block absolute -top-12 right-20 w-32 h-32 rounded-full animate-float-slow opacity-50"
            style={{
              background:
                'radial-gradient(circle at 30% 28%, rgba(255,161,143,0.72) 0%, rgba(255,128,111,0.24) 50%, rgba(8,20,38,0.7) 100%)',
              boxShadow: '0 20px 42px -12px rgba(255, 128, 111, 0.28)',
            }}
          />
          {/* Subtle neural vector arcs */}
          <svg
            className="hidden lg:block dark:hidden absolute right-6 top-2 w-72 h-44 opacity-25"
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
          <svg
            className="hidden dark:lg:block absolute right-6 top-2 w-72 h-44 opacity-35"
            viewBox="0 0 320 180"
            fill="none"
          >
            <path
              d="M20 140 C 90 40, 200 150, 300 35"
              stroke="url(#co-arc-dark-1)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <path
              d="M40 30 C 120 130, 210 30, 295 135"
              stroke="url(#co-arc-dark-2)"
              strokeWidth="1.5"
            />
            <circle cx="95" cy="82" r="4" fill="#FF806F" />
            <circle cx="205" cy="95" r="4" fill="#FFA18F" />
            <circle cx="295" cy="36" r="4" fill="#64B5F6" />
            <defs>
              <linearGradient id="co-arc-dark-1" x1="0" y1="0" x2="320" y2="180" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FF806F" />
                <stop offset="1" stopColor="#FFA18F" />
              </linearGradient>
              <linearGradient id="co-arc-dark-2" x1="0" y1="180" x2="320" y2="0" gradientUnits="userSpaceOnUse">
                <stop stopColor="#64B5F6" />
                <stop offset="1" stopColor="#FF806F" />
              </linearGradient>
            </defs>
          </svg>
        </>
      )}
    </div>
  );
};
