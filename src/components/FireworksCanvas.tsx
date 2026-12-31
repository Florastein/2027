import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { soundEngine } from '../utils/sound';

export interface FireworksCanvasHandle {
  launchAt: (x: number, y: number) => void;
  launchVolley: (count?: number) => void;
}

interface FireworksCanvasProps {
  celebrating: boolean;
  intensity: number; // 0 = calm countdown, 0..1 = building urgency in final minute
}

interface AmbientEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  color: string;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  trail: { x: number; y: number }[];
  shellType: 'chrysanthemum' | 'willow' | 'doubleRing';
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  size: number;
  color: string;
  gravity: number;
  drag: number;
  twinkle: boolean;
  prevX: number;
  prevY: number;
}

const PALETTES = [
  ['#F6DFAC', '#E5C687', '#FFFDF7'], // Champagne & ivory
  ['#F0D39A', '#D4A85C', '#FAF2DF'], // Warm antique gold
  ['#EED0C2', '#D9A798', '#FFF8F3'], // Rose champagne
  ['#E8B09A', '#C86D5E', '#FFEFE6'], // Festive warm ruby-gold
  ['#EDE8DA', '#CFC5B0', '#FFFFFF'], // Pearl silver-white
  ['#F7DCA0', '#C99B52', '#FFEEC9'], // Imperial brass
];

const EMBER_COLORS = ['#E5C687', '#F2DFB3', '#C9A769', '#FFF4DC'];

export const FireworksCanvas = forwardRef<FireworksCanvasHandle, FireworksCanvasProps>(
  function FireworksCanvas({ celebrating, intensity }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const celebratingRef = useRef(celebrating);
    const intensityRef = useRef(intensity);
    const launchFnRef = useRef<(x: number, y: number) => void>(() => {});
    const volleyFnRef = useRef<(count?: number) => void>(() => {});

    useEffect(() => {
      celebratingRef.current = celebrating;
    }, [celebrating]);

    useEffect(() => {
      intensityRef.current = intensity;
    }, [intensity]);

    useImperativeHandle(ref, () => ({
      launchAt: (x: number, y: number) => launchFnRef.current(x, y),
      launchVolley: (count?: number) => volleyFnRef.current(count),
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      let width = 0;
      let height = 0;
      let dpr = 1;
      let rafId = 0;
      let lastTime = performance.now();
      let launchCooldown = 0;

      const embers: AmbientEmber[] = [];
      const rockets: Rocket[] = [];
      const sparks: Spark[] = [];

      const seedEmbers = () => {
        embers.length = 0;
        const count = prefersReducedMotion ? 16 : Math.min(58, Math.max(26, Math.floor(width / 28)));
        for (let i = 0; i < count; i++) {
          embers.push({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 10,
            vy: -(6 + Math.random() * 14),
            size: 0.7 + Math.random() * 1.9,
            alpha: 0.16 + Math.random() * 0.42,
            phase: Math.random() * Math.PI * 2,
            color: EMBER_COLORS[Math.floor(Math.random() * EMBER_COLORS.length)],
          });
        }
      };

      const resize = () => {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (embers.length === 0) {
          seedEmbers();
        }
      };

      const createExplosion = (
        x: number,
        y: number,
        palette: string[],
        shellType: Rocket['shellType']
      ) => {
        soundEngine.playFireworkBurst();
        const isWillow = shellType === 'willow';
        const isDouble = shellType === 'doubleRing';
        const primaryCount = prefersReducedMotion ? 24 : isWillow ? 64 : isDouble ? 54 : 78;

        for (let i = 0; i < primaryCount; i++) {
          const angle = (Math.PI * 2 * i) / primaryCount + (Math.random() - 0.5) * 0.18;
          const speed = isWillow
            ? 85 + Math.random() * 140
            : 120 + Math.random() * 185;
          const color = palette[Math.floor(Math.random() * palette.length)];

          sparks.push({
            x,
            y,
            prevX: x,
            prevY: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            alpha: 1,
            decay: isWillow ? 0.4 + Math.random() * 0.25 : 0.65 + Math.random() * 0.42,
            size: isWillow ? 1.5 + Math.random() * 1.1 : 1.3 + Math.random() * 1.5,
            color,
            gravity: isWillow ? 88 : 112,
            drag: isWillow ? 0.968 : 0.975,
            twinkle: Math.random() > 0.45,
          });
        }

        if (isDouble && !prefersReducedMotion) {
          const innerCount = 28;
          const innerColor = '#FFFDF7';
          for (let i = 0; i < innerCount; i++) {
            const angle = (Math.PI * 2 * i) / innerCount + (Math.random() - 0.5) * 0.1;
            const speed = 72 + Math.random() * 52;
            sparks.push({
              x,
              y,
              prevX: x,
              prevY: y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              alpha: 1,
              decay: 0.78 + Math.random() * 0.3,
              size: 1.4,
              color: innerColor,
              gravity: 96,
              drag: 0.972,
              twinkle: true,
            });
          }
        }
      };

      const spawnRocket = (targetX?: number, targetY?: number) => {
        const startX =
          targetX !== undefined
            ? targetX + (Math.random() - 0.5) * 60
            : width * (0.14 + Math.random() * 0.72);
        const startY = height + 12;
        const destX = targetX !== undefined ? targetX : startX + (Math.random() - 0.5) * 110;
        const destY =
          targetY !== undefined
            ? Math.min(Math.max(targetY, height * 0.1), height * 0.62)
            : height * (0.14 + Math.random() * 0.36);

        const flightTime = 0.72 + Math.random() * 0.28;
        const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
        const shellRoll = Math.random();
        const shellType: Rocket['shellType'] =
          shellRoll < 0.36 ? 'willow' : shellRoll < 0.68 ? 'doubleRing' : 'chrysanthemum';

        rockets.push({
          x: startX,
          y: startY,
          vx: (destX - startX) / flightTime,
          vy: (destY - startY) / flightTime,
          targetY: destY,
          color: palette[0],
          trail: [],
          shellType,
        });
      };

      launchFnRef.current = (x: number, y: number) => {
        const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
        if (y < height * 0.68) {
          const shellType: Rocket['shellType'] =
            Math.random() < 0.4 ? 'willow' : Math.random() < 0.7 ? 'doubleRing' : 'chrysanthemum';
          createExplosion(x, y, palette, shellType);
        } else {
          spawnRocket(x, height * (0.2 + Math.random() * 0.25));
        }
      };

      volleyFnRef.current = (count = 5) => {
        for (let i = 0; i < count; i++) {
          window.setTimeout(() => {
            const x = width * (0.16 + (0.68 * i) / Math.max(count - 1, 1)) + (Math.random() - 0.5) * 55;
            const y = height * (0.16 + Math.random() * 0.26);
            spawnRocket(x, y);
          }, i * 190);
        }
      };

      resize();
      window.addEventListener('resize', resize);

      const frame = (now: number) => {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        ctx.clearRect(0, 0, width, height);

        const isCelebrating = celebratingRef.current;
        const urgency = intensityRef.current;

        // 1. Update & render drifting ambient golden embers
        for (let i = 0; i < embers.length; i++) {
          const e = embers[i];
          if (!prefersReducedMotion) {
            const speedBoost = isCelebrating ? 1.8 : 1 + urgency * 2.2;
            e.x += (e.vx + Math.sin(now * 0.0007 + e.phase) * 6) * dt;
            e.y += e.vy * speedBoost * dt;

            if (e.y < -12) {
              e.y = height + 10;
              e.x = Math.random() * width;
            }
            if (e.x < -12) e.x = width + 10;
            if (e.x > width + 12) e.x = -10;
          }

          const twinkle = 0.72 + Math.sin(now * 0.002 + e.phase) * 0.28;
          const alpha = Math.min(1, e.alpha * twinkle * (1 + urgency * 0.65));

          ctx.beginPath();
          ctx.arc(e.x, e.y, e.size * (1 + urgency * 0.25), 0, Math.PI * 2);
          ctx.fillStyle = e.color;
          ctx.globalAlpha = alpha;
          ctx.fill();
        }

        // 2. Spawn celebratory rockets periodically when midnight hits
        if (isCelebrating && !prefersReducedMotion) {
          launchCooldown -= dt;
          if (launchCooldown <= 0) {
            const burstCount = Math.random() < 0.35 ? 2 : 1;
            for (let b = 0; b < burstCount; b++) {
              spawnRocket();
            }
            launchCooldown = 0.72 + Math.random() * 0.85;
          }
        }

        // 3. Update & render ascending rockets
        ctx.globalCompositeOperation = 'lighter';
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          r.trail.push({ x: r.x, y: r.y });
          if (r.trail.length > 10) r.trail.shift();

          r.x += r.vx * dt;
          r.y += r.vy * dt;

          // Draw rising comet tail
          if (r.trail.length > 1) {
            ctx.beginPath();
            ctx.moveTo(r.trail[0].x, r.trail[0].y);
            for (let t = 1; t < r.trail.length; t++) {
              ctx.lineTo(r.trail[t].x, r.trail[t].y);
            }
            ctx.strokeStyle = r.color;
            ctx.lineWidth = 1.6;
            ctx.globalAlpha = 0.55;
            ctx.stroke();
          }

          ctx.beginPath();
          ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFDF7';
          ctx.globalAlpha = 0.92;
          ctx.fill();

          if (r.y <= r.targetY) {
            const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
            createExplosion(r.x, r.y, palette, r.shellType);
            rockets.splice(i, 1);
          }
        }

        // 4. Update & render firework sparks with silky motion trails
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.prevX = s.x;
          s.prevY = s.y;

          const dragFactor = Math.pow(s.drag, dt * 60);
          s.vx *= dragFactor;
          s.vy = s.vy * dragFactor + s.gravity * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.alpha -= s.decay * dt;

          if (s.alpha <= 0.01 || s.y > height + 20) {
            sparks.splice(i, 1);
            continue;
          }

          const twinkleFactor =
            s.twinkle && s.alpha < 0.55 ? (Math.sin(now * 0.032 + i * 2.1) > -0.25 ? 1 : 0.25) : 1;
          const renderAlpha = Math.max(0, s.alpha * twinkleFactor);

          ctx.beginPath();
          ctx.moveTo(s.prevX, s.prevY);
          ctx.lineTo(s.x, s.y);
          ctx.strokeStyle = s.color;
          ctx.lineWidth = s.size;
          ctx.lineCap = 'round';
          ctx.globalAlpha = renderAlpha * 0.85;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * 0.8, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFDF7';
          ctx.globalAlpha = renderAlpha * 0.6;
          ctx.fill();
        }

        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;

        rafId = requestAnimationFrame(frame);
      };

      rafId = requestAnimationFrame(frame);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
      };
    }, []);

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 h-full w-full"
      />
    );
  }
);
