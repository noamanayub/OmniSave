import { useEffect, useRef } from "react";

export interface FeedbackEffect {
  type: "success" | "failed";
  id: number;
}

interface FeedbackOverlayProps {
  effect: FeedbackEffect | null;
  onComplete: () => void;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rotation: number;
  vRot: number;
  opacity: number;
}

const CONFETTI_COLORS = [
  "#FF2A5F",
  "#FFB800",
  "#00D26A",
  "#2952E3",
  "#9B51E0",
  "#00C2FF",
  "#FF6B00",
  "#FFFFFF",
];

export function FeedbackOverlay({ effect, onComplete }: FeedbackOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!effect) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      const t = window.setTimeout(onComplete, 400);
      return () => window.clearTimeout(t);
    }

    if (effect.type === "failed") {
      const timer = window.setTimeout(onComplete, 720);
      return () => window.clearTimeout(timer);
    }

    // Success: 60fps full-screen party confetti canvas
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pieces: ConfettiPiece[] = [];
    const total = 150;

    for (let i = 0; i < total; i += 1) {
      const origin = i % 3;
      let x = width * Math.random();
      let y = -20 - Math.random() * 80;
      let vx = (Math.random() - 0.5) * 8;
      let vy = 3 + Math.random() * 6;

      if (origin === 0) {
        // Left corner cannon
        x = 20;
        y = height - 20;
        vx = 7 + Math.random() * 12;
        vy = -(13 + Math.random() * 11);
      } else if (origin === 1) {
        // Right corner cannon
        x = width - 20;
        y = height - 20;
        vx = -(7 + Math.random() * 12);
        vy = -(13 + Math.random() * 11);
      }

      pieces.push({
        x,
        y,
        vx,
        vy,
        w: 6 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.28,
        opacity: 1,
      });
    }

    let rafId = 0;
    const start = performance.now();
    const durationMs = 2800;

    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);

      const fadeStart = durationMs * 0.65;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.34;
        p.vx *= 0.985;
        p.rotation += p.vRot;
        if (elapsed > fadeStart) {
          p.opacity = Math.max(0, 1 - (elapsed - fadeStart) / (durationMs - fadeStart));
        }

        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (elapsed < durationMs) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
        onComplete();
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [effect, onComplete]);

  if (!effect) return null;

  if (effect.type === "success") {
    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[100] h-screen w-screen"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="screen-glitch-overlay pointer-events-none fixed inset-0 z-[100] overflow-hidden"
    >
      <div className="screen-glitch-rgb-red absolute inset-0" />
      <div className="screen-glitch-rgb-cyan absolute inset-0" />
      <div className="screen-glitch-scanlines absolute inset-0" />
      <div className="screen-glitch-bar screen-glitch-bar-1" />
      <div className="screen-glitch-bar screen-glitch-bar-2" />
      <div className="screen-glitch-bar screen-glitch-bar-3" />
    </div>
  );
}
