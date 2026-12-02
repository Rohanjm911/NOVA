import React, { useEffect, useRef } from "react";
import type { AccentTheme, OrbState } from "../types/nova";

interface NovaOrbProps {
  state: OrbState;
  size?: number;
  accentTheme?: AccentTheme;
  reducedMotion?: boolean;
  intensity?: "subtle" | "normal" | "dynamic";
  showLabel?: boolean;
}

interface PaletteConfig {
  core: [number, number, number];
  mid: [number, number, number];
  outer: [number, number, number];
  speed: number;
  pulse: number;
  ringExpand: number;
}

const ACCENT_IDLE: Record<AccentTheme, PaletteConfig> = {
  cyan: {
    core: [103, 232, 249],
    mid: [14, 165, 233],
    outer: [79, 70, 229],
    speed: 0.85,
    pulse: 0.035,
    ringExpand: 1.0,
  },
  blue: {
    core: [147, 197, 253],
    mid: [59, 130, 246],
    outer: [30, 64, 175],
    speed: 0.85,
    pulse: 0.035,
    ringExpand: 1.0,
  },
  violet: {
    core: [216, 180, 254],
    mid: [139, 92, 246],
    outer: [76, 29, 149],
    speed: 0.85,
    pulse: 0.035,
    ringExpand: 1.0,
  },
};

function getPalette(state: OrbState, accent: AccentTheme): PaletteConfig {
  switch (state) {
    case "listening":
      return {
        core: [110, 231, 183],
        mid: [16, 185, 129],
        outer: [6, 182, 212],
        speed: 1.75,
        pulse: 0.085,
        ringExpand: 1.14,
      };
    case "thinking":
      return {
        core: [196, 181, 253],
        mid: [139, 92, 246],
        outer: [56, 189, 248],
        speed: 2.2,
        pulse: 0.06,
        ringExpand: 1.06,
      };
    case "processing":
      return {
        core: [125, 211, 252],
        mid: [59, 130, 246],
        outer: [124, 58, 237],
        speed: 2.6,
        pulse: 0.08,
        ringExpand: 1.1,
      };
    case "executing":
      return {
        core: [253, 230, 138],
        mid: [245, 158, 11],
        outer: [14, 165, 233],
        speed: 2.9,
        pulse: 0.09,
        ringExpand: 1.12,
      };
    case "speaking":
      return {
        core: [165, 243, 252],
        mid: [6, 182, 212],
        outer: [99, 102, 241],
        speed: 2.0,
        pulse: 0.1,
        ringExpand: 1.12,
      };
    case "success":
      return {
        core: [167, 243, 208],
        mid: [16, 185, 129],
        outer: [5, 150, 105],
        speed: 1.2,
        pulse: 0.075,
        ringExpand: 1.15,
      };
    case "error":
      return {
        core: [253, 164, 175],
        mid: [244, 63, 94],
        outer: [159, 18, 57],
        speed: 1.1,
        pulse: 0.05,
        ringExpand: 0.96,
      };
    case "idle":
    default:
      return ACCENT_IDLE[accent];
  }
}

const STATE_LABELS: Record<OrbState, string> = {
  idle: "Standby",
  listening: "Listening",
  thinking: "Thinking",
  processing: "Processing",
  executing: "Executing",
  speaking: "Speaking",
  success: "Verified",
  error: "Attention",
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function rgb(c: [number, number, number], alpha = 1): string {
  return `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${alpha})`;
}

export const NovaOrb: React.FC<NovaOrbProps> = ({
  state,
  size = 180,
  accentTheme = "cyan",
  reducedMotion = false,
  intensity = "normal",
  showLabel = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<OrbState>(state);
  const accentRef = useRef<AccentTheme>(accentTheme);
  const reducedRef = useRef<boolean>(reducedMotion);
  const intensityRef = useRef(intensity);

  stateRef.current = state;
  accentRef.current = accentTheme;
  reducedRef.current = reducedMotion;
  intensityRef.current = intensity;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const particles = Array.from({ length: 24 }, (_, i) => ({
      angle: (i / 24) * Math.PI * 2,
      radiusOffset: (i % 5) * 2.8,
      speed: 0.35 + (i % 6) * 0.11,
      size: 1.0 + (i % 3) * 0.6,
    }));

    const current: PaletteConfig = {
      ...getPalette(stateRef.current, accentRef.current),
      core: [...getPalette(stateRef.current, accentRef.current).core],
      mid: [...getPalette(stateRef.current, accentRef.current).mid],
      outer: [...getPalette(stateRef.current, accentRef.current).outer],
    };

    let frameId = 0;
    let t = 0;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const drawFrame = (staticOnly: boolean) => {
      const target = getPalette(stateRef.current, accentRef.current);
      const mult =
        intensityRef.current === "subtle"
          ? 0.65
          : intensityRef.current === "dynamic"
          ? 1.3
          : 1.0;

      for (let i = 0; i < 3; i++) {
        current.core[i] = lerp(current.core[i], target.core[i], 0.08);
        current.mid[i] = lerp(current.mid[i], target.mid[i], 0.08);
        current.outer[i] = lerp(current.outer[i], target.outer[i], 0.08);
      }
      current.speed = lerp(current.speed, target.speed * mult, 0.08);
      current.pulse = lerp(current.pulse, target.pulse * mult, 0.08);
      current.ringExpand = lerp(current.ringExpand, target.ringExpand, 0.08);

      if (!staticOnly) {
        t += 0.015 * current.speed;
      }

      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2 + (staticOnly ? 0 : Math.sin(t * 1.1) * 1.5);
      const baseRadius = size * 0.24;
      const breathe = staticOnly ? 1 : 1 + Math.sin(t * 2.0) * current.pulse;
      const r = baseRadius * breathe;

      // Ambient halo
      const halo = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, size * 0.47);
      halo.addColorStop(0, rgb(current.core, 0.25));
      halo.addColorStop(0.55, rgb(current.outer, 0.1));
      halo.addColorStop(1, "rgba(5, 8, 20, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.47, 0, Math.PI * 2);
      ctx.fill();

      // Translucent orbital rings
      for (let ring = 0; ring < 3; ring++) {
        ctx.save();
        ctx.translate(cx, cy);
        const dir = ring % 2 === 0 ? 0.55 : -0.42;
        ctx.rotate((staticOnly ? 0 : t * dir) + ring * 1.05);
        ctx.scale(1, 0.72 + ring * 0.1);
        ctx.beginPath();
        ctx.arc(
          0,
          0,
          r * (1.28 + ring * 0.16) * current.ringExpand,
          0,
          Math.PI * 2
        );
        ctx.strokeStyle =
          ring === 0 ? rgb(current.core, 0.5) : rgb(current.mid, 0.26);
        ctx.lineWidth = ring === 0 ? 1.5 : 1.0;
        ctx.stroke();
        ctx.restore();
      }

      // Wavy plasma sphere
      ctx.save();
      ctx.beginPath();
      const steps = 84;
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        const wave = staticOnly
          ? 0
          : Math.sin(theta * 4 + t * 2.3) * (r * 0.038) +
            Math.cos(theta * 7 - t * 1.7) * (r * 0.02);
        const px = cx + Math.cos(theta) * (r + wave);
        const py = cy + Math.sin(theta) * (r + wave);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const coreGrad = ctx.createRadialGradient(
        cx - r * 0.24,
        cy - r * 0.24,
        r * 0.08,
        cx,
        cy,
        r * 1.12
      );
      coreGrad.addColorStop(0, "rgba(255,255,255,0.95)");
      coreGrad.addColorStop(0.28, rgb(current.core, 0.95));
      coreGrad.addColorStop(0.72, rgb(current.mid, 0.88));
      coreGrad.addColorStop(1, rgb(current.outer, 0.85));
      ctx.fillStyle = coreGrad;
      ctx.fill();
      ctx.restore();

      // Orbiting particles
      if (!staticOnly) {
        for (const p of particles) {
          const a = p.angle + t * p.speed;
          const orbitR =
            r * 1.36 * current.ringExpand +
            p.radiusOffset +
            Math.sin(t * 1.8 + p.angle) * 2.5;
          const px = cx + Math.cos(a) * orbitR;
          const py = cy + Math.sin(a) * orbitR * 0.85;
          ctx.beginPath();
          ctx.arc(px, py, p.size, 0, Math.PI * 2);
          ctx.fillStyle = rgb(current.core, 0.65);
          ctx.fill();
        }
      }
    };

    const tick = () => {
      if (document.hidden) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      const isReduced = reducedRef.current || mediaQuery.matches;
      drawFrame(isReduced);
      if (!isReduced) {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();
    return () => cancelAnimationFrame(frameId);
  }, [size, reducedMotion, state, accentTheme, intensity]);

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        aria-label={`NOVA Energy Orb status: ${STATE_LABELS[state]}`}
      />
      {showLabel && (
        <span className="mt-1 font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-slate-400">
          {STATE_LABELS[state]}
        </span>
      )}
    </div>
  );
};
