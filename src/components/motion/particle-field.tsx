"use client";

import { useEffect, useRef } from "react";

/* The CCS shield's own gradient, from its blue top to its green base. Each
   ring dash takes its colour from its angle around the centre, so the field
   reads as the logo spread out into the page. */
const BLUE: [number, number, number] = [10, 124, 224];
const GREEN: [number, number, number] = [0, 191, 90];
const STOPS: Array<[number, [number, number, number]]> = [
  [0, BLUE],
  [0.22, BLUE],
  [0.38, [0, 170, 190]],
  [0.5, GREEN],
  [0.72, GREEN],
  [0.88, [0, 170, 190]],
  [1, BLUE],
];

function colourAt(t: number): string {
  for (let index = 1; index < STOPS.length; index++) {
    const [end, to] = STOPS[index];
    const [start, from] = STOPS[index - 1];
    if (t <= end) {
      const k = (t - start) / (end - start);
      const mix = (channel: number) => Math.round(from[channel] + (to[channel] - from[channel]) * k);
      return `${mix(0)}, ${mix(1)}, ${mix(2)}`;
    }
  }
  return BLUE.join(", ");
}

/* The shield's fill runs from the logo's blue at the top to its green at the
   base, so it stands out of the ring dashes around it. */
const SHIELD_TOP: [number, number, number] = [10, 124, 224];
const SHIELD_BASE: [number, number, number] = [0, 191, 90];

function shieldColour(t: number): string {
  const k = Math.min(1, Math.max(0, (t - 0.15) / 0.7));
  return SHIELD_TOP.map((channel, index) => Math.round(channel + (SHIELD_BASE[index] - channel) * k)).join(", ");
}

type Dash = {
  radius: number;
  angle: number;
  length: number;
  /* Index into RING_COLOURS. */
  ci: number;
  alpha: number;
  phase: number;
  /* Current displacement from the cursor, eased back to zero. */
  dx: number;
  dy: number;
};

/* A dash that belongs to the logo: where it rests inside the shield (relative
   to the logo's centre, in logo-size units) and where it flies in from. */
type LogoDash = {
  ink: boolean;
  homeX: number;
  homeY: number;
  fromAngle: number;
  fromRadius: number;
  angle: number;
  length: number;
  /* Index into LOGO_COLOURS. */
  ci: number;
  alpha: number;
  delay: number;
  phase: number;
  dx: number;
  dy: number;
};

const RING_GAP = 22;
const DASH_GAP = 21;
const PUSH_RADIUS = 150;
const PUSH_STRENGTH = 34;
/* Cells across the logo when it is sampled. 48 keeps the shield's outline,
   the circuit branches and their round nodes legible as dashes. */
const LOGO_GRID = 48;
const ASSEMBLE_SECONDS = 1.6;
const LOGO_SRC = "/ccs-logo-96.webp";
const LOGO_MIN_WIDTH = 900;
/* The field redraws at 30fps: the rings turn slowly, so it reads the same as
   60 and costs half the main-thread time. */
const FRAME_MS = 28;
/* Colours and opacities are quantized so the thousands of dashes in a frame
   are drawn as a few dozen batched paths, not one stroke each. */
const RING_STEPS = 24;
const RING_COLOURS = Array.from({ length: RING_STEPS }, (_, i) => colourAt((i + 0.5) / RING_STEPS));
const SHIELD_STEPS = 12;
const INK_INDEX = SHIELD_STEPS;
const LOGO_COLOURS = [
  ...Array.from({ length: SHIELD_STEPS }, (_, i) => shieldColour((i + 0.5) / SHIELD_STEPS)),
  "18, 19, 23",
];
const ALPHA_LEVELS = 8;

/* One path and one style per (colour, opacity) pair. */
type Batch = Map<number, { path: Path2D; style: string }>;

function addToBatch(
  batch: Batch,
  palette: string[],
  ci: number,
  alpha: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
) {
  const level = Math.min(ALPHA_LEVELS - 1, Math.max(0, Math.ceil(alpha * ALPHA_LEVELS) - 1));
  const key = ci * ALPHA_LEVELS + level;
  let entry = batch.get(key);
  if (!entry) {
    entry = { path: new Path2D(), style: `rgba(${palette[ci]}, ${(level + 1) / ALPHA_LEVELS})` };
    batch.set(key, entry);
  }
  entry.path.moveTo(x0, y0);
  entry.path.lineTo(x1, y1);
}

function buildField(width: number, height: number, originX: number, originY: number): Dash[] {
  const reach = Math.hypot(Math.max(originX, width - originX), Math.max(originY, height - originY));
  const dashes: Dash[] = [];
  for (let radius = 70; radius < reach + RING_GAP; radius += RING_GAP) {
    const count = Math.max(10, Math.floor((Math.PI * 2 * radius) / DASH_GAP));
    const offset = Math.random() * Math.PI * 2;
    for (let index = 0; index < count; index++) {
      // Thin the field irregularly so the rings read as a drift of dashes,
      // not as a printed pattern.
      if (Math.random() < 0.22) continue;
      const angle = offset + (index / count) * Math.PI * 2;
      const turn = (((angle / (Math.PI * 2)) % 1) + 1) % 1;
      dashes.push({
        radius: radius + (Math.random() - 0.5) * RING_GAP * 0.7,
        angle,
        length: 6 + Math.random() * 6,
        ci: Math.min(RING_STEPS - 1, Math.floor(turn * RING_STEPS)),
        alpha: 0.8 + Math.random() * 0.2,
        phase: Math.random() * Math.PI * 2,
        dx: 0,
        dy: 0,
      });
    }
  }
  return dashes;
}

/* Reads the logo into a coarse grid: dark cells are the shield's outline and
   circuit (drawn as ink dashes), coloured cells its fill (drawn in the
   logo's blue to green). Transparent cells stay empty. */
function sampleLogo(image: HTMLImageElement): LogoDash[] {
  const sampler = document.createElement("canvas");
  sampler.width = LOGO_GRID;
  sampler.height = LOGO_GRID;
  const context = sampler.getContext("2d", { willReadFrequently: true });
  if (!context) return [];
  context.drawImage(image, 0, 0, LOGO_GRID, LOGO_GRID);
  const { data } = context.getImageData(0, 0, LOGO_GRID, LOGO_GRID);
  const kind = new Uint8Array(LOGO_GRID * LOGO_GRID); // 0 empty, 1 fill, 2 ink
  for (let cell = 0; cell < kind.length; cell++) {
    const [r, g, b, a] = [data[cell * 4], data[cell * 4 + 1], data[cell * 4 + 2], data[cell * 4 + 3]];
    if (a < 140) continue;
    kind[cell] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.25 ? 2 : 1;
  }
  const isInk = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < LOGO_GRID && y < LOGO_GRID && kind[y * LOGO_GRID + x] === 2;
  /* An ink dash lies along the line it belongs to (the shield's outline or a
     circuit branch): the direction with the longest run of ink through it. */
  const AXES: Array<[number, number]> = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const inkAngle = (x: number, y: number) => {
    let best = AXES[0];
    let bestRun = -1;
    for (const axis of AXES) {
      let run = 0;
      for (const sign of [1, -1]) {
        for (let step = 1; step <= 3 && isInk(x + axis[0] * step * sign, y + axis[1] * step * sign); step++) run++;
      }
      if (run > bestRun) {
        bestRun = run;
        best = axis;
      }
    }
    return Math.atan2(best[1], best[0]);
  };

  const dashes: LogoDash[] = [];
  for (let y = 0; y < LOGO_GRID; y++) {
    for (let x = 0; x < LOGO_GRID; x++) {
      const cell = y * LOGO_GRID + x;
      if (!kind[cell]) continue;
      const ink = kind[cell] === 2;
      // Unit coordinates around the logo's centre, -0.5 to 0.5.
      const homeX = (x + 0.5) / LOGO_GRID - 0.5;
      const homeY = (y + 0.5) / LOGO_GRID - 0.5;
      const distance = Math.hypot(homeX, homeY);
      dashes.push({
        ink,
        homeX,
        homeY,
        fromAngle: Math.random() * Math.PI * 2,
        fromRadius: 0.9 + Math.random() * 1.4,
        // Ink dashes join into the logo's lines; the fill is an even, light
        // hatch, so the lines stand out of it.
        angle: ink ? inkAngle(x, y) : -Math.PI / 3 + (Math.random() - 0.5) * 0.25,
        length: ink ? 1.05 : 0.68,
        ci: ink ? INK_INDEX : Math.min(SHIELD_STEPS - 1, Math.floor((y / LOGO_GRID) * SHIELD_STEPS)),
        alpha: ink ? 1 : 0.82 + Math.random() * 0.18,
        // The shield gathers from the centre outwards.
        delay: distance * 0.9 + Math.random() * 0.25,
        phase: Math.random() * Math.PI * 2,
        dx: 0,
        dy: 0,
      });
    }
  }
  return dashes;
}

const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

/**
 * A field of short dashes on rings around a centre point, turning slowly and
 * parting around the cursor. With `logo`, dashes fly in and settle into the
 * CCS shield at that centre, sampled from the logo file itself. One canvas,
 * no library. It pauses when off screen or in a hidden tab, and draws one
 * still, finished frame for reduced motion.
 *
 * `originX`/`originY` place the centre as fractions of the box.
 */
export default function ParticleField({
  originX = 0.5,
  originY = 0.5,
  className = "particle-field",
  quietRadius = 0,
  logo = false,
}: {
  originX?: number;
  originY?: number;
  className?: string;
  /* Fraction of the shorter side kept clear at the centre, behind the text. */
  quietRadius?: number;
  /* Form the club's shield from dashes at the centre. */
  logo?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let dashes: Dash[] = [];
    let logoDashes: LogoDash[] = [];
    let logoStart = 0;
    let frame = 0;
    let onScreen = true;
    let disposed = false;
    let pointer: { x: number; y: number } | null = null;
    const start = performance.now();

    /* The shield's size and centre for the current box. It only forms where
       there is room beside the text; narrower boxes keep the plain rings. It
       is placed within the top 560px, so a tall box (a page opening that
       runs on behind a photo) keeps it beside the title. */
    const logoFrame = () => {
      if (width < LOGO_MIN_WIDTH) return null;
      const reach = Math.min(height, 560);
      const size = Math.min(reach * 0.66, width * 0.28, 400);
      return { size, cx: width * originX, cy: Math.max(reach * originY, size / 2 + 36) };
    };

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = box.width;
      height = box.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      dashes = buildField(width, height, width * originX, height * originY);
    };

    const push = (dash: { dx: number; dy: number }, x: number, y: number) => {
      let targetX = 0;
      let targetY = 0;
      if (pointer) {
        const ax = x - pointer.x;
        const ay = y - pointer.y;
        const distance = Math.hypot(ax, ay);
        if (distance < PUSH_RADIUS && distance > 0.001) {
          const force = (1 - distance / PUSH_RADIUS) ** 2 * PUSH_STRENGTH;
          targetX = (ax / distance) * force;
          targetY = (ay / distance) * force;
        }
      }
      // Per drawn frame at 30fps, so the ease is stronger than at 60.
      dash.dx += (targetX - dash.dx) * 0.2;
      dash.dy += (targetY - dash.dy) * 0.2;
    };

    const dashTo = (
      batch: Batch,
      palette: string[],
      ci: number,
      alpha: number,
      x: number,
      y: number,
      angle: number,
      length: number,
    ) => {
      const half = length / 2;
      const cos = Math.cos(angle) * half;
      const sin = Math.sin(angle) * half;
      addToBatch(batch, palette, ci, alpha, x - cos, y - sin, x + cos, y + sin);
    };

    const flush = (batch: Batch, lineWidth: number) => {
      context.lineWidth = lineWidth;
      for (const { path, style } of batch.values()) {
        context.strokeStyle = style;
        context.stroke(path);
      }
    };

    const draw = (now: number) => {
      const time = (now - start) / 1000;
      const still = motionQuery.matches;
      const cx = width * originX;
      const cy = height * originY;
      const quiet = Math.min(width, height) * quietRadius;
      const shield = logoDashes.length > 0 ? logoFrame() : null;
      // Clear space around the shield so its outline reads against white.
      const keepClear = shield ? shield.size * 0.6 : 0;
      context.clearRect(0, 0, width, height);
      context.lineCap = "round";
      const ringBatch: Batch = new Map();

      for (const dash of dashes) {
        // Inner rings turn a little faster than outer ones, and every ring
        // breathes in and out, so the field never looks like a rigid wheel.
        const angle = dash.angle + time * (0.035 + 9 / (dash.radius + 120));
        const radius = dash.radius * (1 + 0.035 * Math.sin(time * 0.6 + dash.phase));
        let x = cx + Math.cos(angle) * radius;
        let y = cy + Math.sin(angle) * radius;
        push(dash, x, y);
        x += dash.dx;
        y += dash.dy;
        if (x < -20 || y < -20 || x > width + 20 || y > height + 20) continue;

        // Fade towards the centre, behind the headline, and towards the
        // outer edge, so the field has a shape rather than a border.
        const fromCentre = Math.hypot(x - cx, y - cy);
        const inner = quiet > 0 ? Math.min(1, Math.max(0, (fromCentre - quiet) / (quiet * 0.9))) : 1;
        // The field is densest in a ring just outside the quiet centre.
        const ring = quiet > 0 ? Math.exp(-(((fromCentre - quiet * 1.9) / (quiet * 1.6)) ** 2)) : 1;
        const outer = Math.min(1, Math.max(0, 1.2 - fromCentre / (Math.max(width, height) * 0.6)));
        let shape = Math.max(ring, 0.5) * outer;
        if (shield) {
          const fromShield = Math.hypot(x - shield.cx, y - shield.cy);
          shape *= Math.min(1, Math.max(0, (fromShield - keepClear) / (shield.size * 0.25))) * 0.55;
        }
        const alpha = dash.alpha * inner * shape;
        if (alpha < 0.03) continue;
        dashTo(ringBatch, RING_COLOURS, dash.ci, alpha, x, y, angle, dash.length);
      }
      flush(ringBatch, 2.6);

      if (shield) {
        const elapsed = still ? Infinity : (now - logoStart) / 1000;
        const cell = shield.size / LOGO_GRID;
        const inkWidth = Math.max(2.6, Math.min(4.2, cell * 0.5));
        const fillWidth = Math.max(2, Math.min(3.2, cell * 0.38));
        const fillBatch: Batch = new Map();
        const inkBatch: Batch = new Map();
        for (const dash of logoDashes) {
          const progress = easeOutExpo(Math.max(0, (elapsed - dash.delay) / ASSEMBLE_SECONDS));
          if (progress <= 0) continue;
          const homeX = shield.cx + dash.homeX * shield.size;
          const homeY = shield.cy + dash.homeY * shield.size;
          const fromX = shield.cx + Math.cos(dash.fromAngle) * dash.fromRadius * shield.size;
          const fromY = shield.cy + Math.sin(dash.fromAngle) * dash.fromRadius * shield.size;
          // Settled dashes keep a slight shimmer so the logo stays alive.
          const drift = still ? 0 : Math.sin(time * 1.1 + dash.phase) * cell * 0.12;
          let x = fromX + (homeX - fromX) * progress + drift;
          let y = fromY + (homeY - fromY) * progress - drift;
          push(dash, x, y);
          x += dash.dx;
          y += dash.dy;
          dashTo(
            dash.ink ? inkBatch : fillBatch,
            LOGO_COLOURS,
            dash.ci,
            dash.alpha * Math.min(1, progress * 1.4),
            x,
            y,
            dash.angle,
            dash.length * cell,
          );
        }
        // Fill first, so the ink outline and circuit stay on top of it.
        flush(fillBatch, fillWidth);
        flush(inkBatch, inkWidth);
      }
    };

    const running = () => !motionQuery.matches && onScreen && !document.hidden;

    let lastDraw = 0;
    const loop = (now: number) => {
      if (now - lastDraw >= FRAME_MS) {
        lastDraw = now;
        draw(now);
      }
      frame = running() ? requestAnimationFrame(loop) : 0;
    };

    const resume = () => {
      if (!frame && running()) frame = requestAnimationFrame(loop);
    };

    const redraw = () => {
      resize();
      if (frame) return;
      draw(performance.now());
      resume();
    };

    // Listened for on the window, so the field still answers when it sits
    // behind content that takes the pointer itself.
    const onPointerMove = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      pointer = x < -PUSH_RADIUS || y < -PUSH_RADIUS || x > box.width + PUSH_RADIUS || y > box.height + PUSH_RADIUS
        ? null
        : { x, y };
    };
    const onPointerLeave = () => {
      pointer = null;
    };

    const resizeObserver = new ResizeObserver(redraw);
    resizeObserver.observe(canvas);
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      resume();
    });
    visibility.observe(canvas);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", resume);
    motionQuery.addEventListener("change", redraw);

    if (logo) {
      // Same-origin, so the pixels can be read back.
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        if (disposed) return;
        logoDashes = sampleLogo(image);
        logoStart = performance.now();
        if (!frame) draw(performance.now());
        resume();
      };
      image.src = LOGO_SRC;
    }

    redraw();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibility.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", resume);
      motionQuery.removeEventListener("change", redraw);
    };
  }, [originX, originY, quietRadius, logo]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
