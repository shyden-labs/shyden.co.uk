/**
 * Draws the "All together" celebration (#1339) over the results, from the
 * plan in `src/lib/celebrationPlan.ts`: confetti cannons, fireworks and gold
 * stars on one canvas, and the cards' wave, shine and glow as CSS classes
 * (styled in `ClassroomGroupsPage.astro`'s global block, since every card is
 * made by script). The host (`#cg-results`) carries `data-celebrating` while
 * it runs and `data-celebration-stage` as each stage fires. With reduced
 * motion the plan holds the glow alone, and the canvas is never drawn on.
 * The canvas takes no pointer, so a tap or a key under it always lands.
 */
import { itemAt } from '../lib/item-at.ts';
import {
  celebrationPlan,
  CELEBRATION_END_S,
  GLOW_END_S,
  type CelebrationStage,
} from '../lib/celebrationPlan';

export interface Celebration {
  /** Clears everything at once: the canvas, the classes, the timers. */
  stop(): void;
}

interface Particle {
  kind: 'confetti' | 'spark' | 'star';
  x: number;
  y: number;
  vx: number;
  vy: number;
  colour: string;
  life: number;
  rotation: number;
  spin: number;
  w: number;
  h: number;
  delayS: number;
}

const CLASSES = ['cel-wave', 'cel-shine', 'cel-glow'] as const;

/** Restarts a CSS animation class on every element that matches. */
const replay = (host: HTMLElement, selector: string, name: string): void => {
  const elements = host.querySelectorAll<HTMLElement>(selector);
  elements.forEach((el) => {
    el.classList.remove(name);
  });
  host.getBoundingClientRect(); // a layout read, so the class added back plays again
  elements.forEach((el, k) => {
    el.style.setProperty('--cel-k', String(k));
    el.classList.add(name);
  });
};

export function startCelebration(
  host: HTMLElement,
  options: { reduceMotion: boolean; rng: () => number },
): Celebration {
  const { reduceMotion, rng } = options;
  const plan = celebrationPlan(reduceMotion, rng);
  const timers: number[] = [];
  const particles: Particle[] = [];
  let frame = 0;
  let startedAt = 0;

  const canvas = document.createElement('canvas');
  canvas.className = 'cel';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  host.dataset.celebrating = '';
  const box = host.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(box.width * ratio));
  canvas.height = Math.max(1, Math.round(box.height * ratio));
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);

  const style = getComputedStyle(canvas);
  /** The stars' gold, a token (`--celebration-star`, tokens.css). */
  const star = style.getPropertyValue('--cel-star').trim();
  const colours = (): string[] =>
    [1, 2, 3, 4, 5, 6].map(
      (k) => style.getPropertyValue(`--group-${k}`).trim() || star,
    );

  const launch = (stage: CelebrationStage): void => {
    const palette = colours();
    const { width, height } = box;
    for (const volley of stage.cannons) {
      for (let i = 0; i < volley.count; i++) {
        const angle = -Math.PI / 2 + volley.dir * (0.25 + rng() * 0.7);
        const speed = 11 + rng() * 9;
        particles.push({
          kind: 'confetti',
          x: volley.x * width,
          y: volley.y * height,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          colour: itemAt(palette, i % palette.length),
          life: 1,
          rotation: rng() * 6,
          spin: (rng() - 0.5) * 0.4,
          w: 12 + rng() * 10,
          h: 7 + rng() * 6,
          delayS: 0,
        });
      }
    }
    for (const burst of stage.fireworks) {
      const colour = itemAt(palette, Math.floor(rng() * palette.length));
      for (let i = 0; i < burst.count; i++) {
        const angle = (i / burst.count) * Math.PI * 2;
        const speed = 4 + rng() * 6;
        particles.push({
          kind: 'spark',
          x: burst.x * width,
          y: burst.y * height,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          colour,
          life: 1,
          rotation: 0,
          spin: 0,
          w: 4,
          h: 4,
          delayS: 0,
        });
      }
    }
    for (let i = 0; i < stage.twinkles; i++) {
      particles.push({
        kind: 'star',
        x: rng() * width,
        y: rng() * height,
        vx: 0,
        vy: 0,
        colour: star,
        life: 1,
        rotation: 0,
        spin: 0,
        w: 7 + rng() * 8,
        h: 0,
        delayS: (performance.now() - startedAt) / 1000 + rng() * 4.5,
      });
    }
  };

  const draw = (now: number): void => {
    if (!ctx) return;
    const elapsedS = (now - startedAt) / 1000;
    ctx.clearRect(0, 0, box.width, box.height);
    for (const p of particles) {
      if (p.kind === 'confetti') {
        p.vy = Math.min(p.vy + 0.22, 3.2);
        p.vx *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.spin;
        p.life -= 0.0028;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.colour;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      } else if (p.kind === 'spark') {
        p.vy = (p.vy + 0.06) * 0.985;
        p.vx *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.009;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.colour;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.w, 0, Math.PI * 2);
        ctx.fill();
      } else if (elapsedS > p.delayS) {
        const k = elapsedS - p.delayS;
        ctx.globalAlpha = Math.max(0, Math.sin(k * 3) * (1 - k / 3));
        ctx.fillStyle = p.colour;
        ctx.beginPath();
        for (let j = 0; j < 8; j++) {
          const r = j % 2 ? p.w * 0.35 : p.w;
          const a = (j * Math.PI) / 4;
          ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
        }
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    frame = requestAnimationFrame(draw);
  };

  const stop = (): void => {
    timers.forEach((id) => {
      clearTimeout(id);
    });
    timers.length = 0;
    cancelAnimationFrame(frame);
    particles.length = 0;
    canvas.remove();
    for (const name of CLASSES) {
      host.querySelectorAll(`.${name}`).forEach((el) => {
        el.classList.remove(name);
      });
    }
    delete host.dataset.celebrating;
    delete host.dataset.celebrationStage;
  };

  const at = (seconds: number, run: () => void): void => {
    timers.push(window.setTimeout(run, seconds * 1000));
  };

  startedAt = performance.now();
  plan.forEach((stage, n) => {
    at(stage.atS, () => {
      host.dataset.celebrationStage = String(n + 1);
      if (stage.effects.includes('wave')) replay(host, '.group', 'cel-wave');
      if (stage.effects.includes('shine')) {
        replay(host, '.group-mark', 'cel-shine');
      }
      if (stage.effects.includes('glow')) {
        host.querySelectorAll('.group').forEach((el) => {
          el.classList.add('cel-glow');
        });
      }
      launch(stage);
      if (!reduceMotion && frame === 0) frame = requestAnimationFrame(draw);
    });
  });
  at(GLOW_END_S, () => {
    host.querySelectorAll('.cel-glow').forEach((el) => {
      el.classList.remove('cel-glow');
    });
  });
  at(CELEBRATION_END_S, stop);

  return { stop };
}
