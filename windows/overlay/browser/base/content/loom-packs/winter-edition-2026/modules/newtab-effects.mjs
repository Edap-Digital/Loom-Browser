/**
 * Loom Texture Pack: Winter Edition 2026 — New Tab Effects Module
 * Provides interactive snowfall, snow accumulation & sweeping, animated snowmen,
 * reindeer & flying sleigh, Northern Lights (Aurora Borealis), ornaments, and frost cursor trail.
 * Lifecycle: controller.setOptions(opts), controller.setEnabled(bool),
 *            controller.pause(), controller.resume(), controller.destroy()
 */

const SVG_NS = "http://www.w3.org/2000/svg";

export function createSnowflakeSvg() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "15");
  svg.setAttribute("height", "15");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const paths = [
    "M12 2v20",
    "M2 12h20",
    "M4.93 4.93l14.14 14.14",
    "M19.07 4.93L4.93 19.07",
    "M9.5 4.5L12 7l2.5-2.5",
    "M9.5 19.5L12 17l2.5 2.5",
    "M4.5 9.5L7 12l-2.5 2.5",
    "M19.5 9.5L17 12l2.5 2.5",
  ];
  for (const d of paths) {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", d);
    svg.appendChild(p);
  }
  return svg;
}

export function createWinterModeController(hintEl = null) {
  const STEP = 4;
  const LIGHT_MOOD_SET = new Set(["alabaster", "sage", "contrast-light"]);
  const BULB_COLORS = [
    { hex: "#ffd166", glow: "rgba(255, 209, 102, 0.72)" },
    { hex: "#ff5c6c", glow: "rgba(255, 92, 108, 0.68)" },
    { hex: "#4cd98b", glow: "rgba(76, 217, 139, 0.65)" },
    { hex: "#7bdff2", glow: "rgba(123, 223, 242, 0.72)" },
    { hex: "#fff2cc", glow: "rgba(255, 242, 204, 0.75)" },
  ];
  const BAUBLE_PALETTES = [
    { main: "#e03e52", dark: "#8c1d2c", hi: "#ff9aa6" },
    { main: "#d9a441", dark: "#8a6016", hi: "#ffe39c" },
    { main: "#2f9e6f", dark: "#165c3e", hi: "#8be0ba" },
    { main: "#5aa9e6", dark: "#245d8c", hi: "#bfe4ff" },
    { main: "#b87ce8", dark: "#683694", hi: "#e5c7ff" },
  ];
  const SCARF_COLORS = [
    { primary: "#d93b4b", stripe: "#f7d06b" },
    { primary: "#2a8c62", stripe: "#f0e6d2" },
    { primary: "#3a7bd5", stripe: "#b8e1ff" },
  ];

  let enabled = false;
  let paused = false;
  let destroyed = false;
  let rafId = 0;
  let lastTs = 0;
  let elapsed = 0;
  let width = 0;
  let height = 0;
  let dpr = 1;

  const SNOWMAN_PALETTES = {
    classic: { primary: "#d93b4b", stripe: "#f7d06b" },
    emerald: { primary: "#2a8c62", stripe: "#f0e6d2" },
    frost: { primary: "#3a8ee6", stripe: "#cceeff" },
    royal: { primary: "#7c4dff", stripe: "#ffe082" },
  };

  let opts = {
    snowDensity: "normal",
    snowAccumulation: "fast",
    ornaments: true,
    ornamentStyle: "classic",
    ornamentLength: "medium",
    reindeer: true,
    interactive: true,
    aurora: true,
    cursorTrail: true,
    snowmanStyle: "classic",
  };

  let trailParticles = [];
  let lastTrailX = -999;
  let lastTrailY = -999;
  let blizzardTimer = 0;

  function getActiveBulbColors() {
    if (opts.ornamentStyle === "frost") {
      return [
        { hex: "#8be0ff", glow: "rgba(139, 224, 255, 0.76)" },
        { hex: "#d6f2ff", glow: "rgba(214, 242, 255, 0.78)" },
        { hex: "#5cb8ff", glow: "rgba(92, 184, 255, 0.72)" },
        { hex: "#ffffff", glow: "rgba(255, 255, 255, 0.75)" },
      ];
    }
    if (opts.ornamentStyle === "gold") {
      return [
        { hex: "#ffe082", glow: "rgba(255, 224, 130, 0.78)" },
        { hex: "#ffca58", glow: "rgba(255, 202, 88, 0.75)" },
        { hex: "#fff5d6", glow: "rgba(255, 245, 214, 0.8)" },
        { hex: "#f5b041", glow: "rgba(245, 176, 65, 0.72)" },
      ];
    }
    return BULB_COLORS;
  }

  function getActiveBaublePalettes() {
    if (opts.ornamentStyle === "frost") {
      return [
        { main: "#68c2ff", dark: "#22659c", hi: "#dcf3ff" },
        { main: "#b8dcff", dark: "#567fa8", hi: "#ffffff" },
        { main: "#4da3e8", dark: "#1b5387", hi: "#b8e3ff" },
      ];
    }
    if (opts.ornamentStyle === "gold") {
      return [
        { main: "#e6b84c", dark: "#8c6112", hi: "#fff1b8" },
        { main: "#d49b35", dark: "#7a4f0a", hi: "#ffe49e" },
        { main: "#f0d27a", dark: "#967222", hi: "#fff9db" },
      ];
    }
    return BAUBLE_PALETTES;
  }

  function getActiveOrnamentKinds() {
    if (opts.ornamentStyle === "frost") {
      return ["snowflake", "bauble", "snowflake", "star"];
    }
    if (opts.ornamentStyle === "gold") {
      return ["star", "bell", "bauble", "star"];
    }
    return ["bauble", "star", "candycane", "snowflake", "bell"];
  }

  function getOrnamentLengthScale() {
    if (opts.ornamentLength === "short") {
      return 0.62;
    }
    if (opts.ornamentLength === "long") {
      return 1.38;
    }
    return 1.0;
  }

  let canvas = null;
  let ctx = null;
  let listenersAC = null;
  let hintTimer = null;
  let hintShownOnce = false;

  let ground = new Float32Array(0);
  let flakes = [];
  let puffs = [];
  let ledges = [];
  let bulbs = [];
  let baubles = [];
  let snowballs = [];
  let snowmen = [];
  let lastLedgeScan = 0;

  // Interactive pointer state
  const pointer = {
    x: -999,
    y: -999,
    px: -999,
    py: -999,
    vx: 0,
    vy: 0,
    down: false,
    active: false,
  };
  let rollingBall = null;
  let groundReindeer = [];
  let sleigh = null;
  let nextSleighAt = 4.5;

  function initGroundReindeer() {
    groundReindeer = [];
    if (width < 420) {
      return;
    }
    const count = width > 1050 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      groundReindeer.push({
        x: i === 0 ? width * 0.16 : width * 0.84,
        dir,
        speed: 22 + i * 6,
        walkPhase: Math.random() * Math.PI * 2,
        state: "walk",
        stateTimer: 3 + Math.random() * 4,
        hop: 0,
        hopVel: 0,
        redNose: i === 0,
        scale: i === 0 ? 1.0 : 0.86,
      });
    }
  }

  function launchSleigh() {
    const fromLeft = Math.random() < 0.65;
    sleigh = {
      x: fromLeft ? -190 : width + 190,
      y: Math.max(96, Math.min(185, height * 0.19)),
      dir: fromLeft ? 1 : -1,
      speed: 92 + Math.random() * 24,
      phase: Math.random() * Math.PI * 2,
    };
  }

  function isLightMood() {
    const m = document.documentElement.getAttribute("data-loom-mood") || "";
    return LIGHT_MOOD_SET.has(m);
  }

  function isReducedMotion() {
    return (
      document.documentElement.getAttribute("data-loom-reduce-motion") ===
        "true" ||
      document.documentElement.getAttribute("data-loom-perf") === "ultra"
    );
  }

  function groundHeightAt(x) {
    if (!ground.length) {
      return 0;
    }
    const idx = Math.max(0, Math.min(ground.length - 1, Math.round(x / STEP)));
    return ground[idx];
  }

  function initGround() {
    const cols = Math.max(2, Math.ceil(width / STEP) + 1);
    const next = new Float32Array(cols);
    for (let i = 0; i < cols; i++) {
      const u = i / cols;
      // Cozy organic rolling starter snowdrifts at the bottom
      const base =
        28 +
        Math.sin(u * Math.PI * 3.1 + 0.6) * 9 +
        Math.sin(u * Math.PI * 7.4 + 1.9) * 4.5 +
        Math.cos(u * Math.PI * 1.4) * 6;
      next[i] = Math.max(14, base);
    }
    ground = next;
  }

  function buildGarland() {
    bulbs = [];
    baubles = [];
    const swagCount = Math.max(2, Math.min(6, Math.round(width / 320)));
    const swagWidth = width / swagCount;
    let colorIdx = 0;
    let baubleIdx = 0;

    const activeBulbs = getActiveBulbColors();
    const activePals = getActiveBaublePalettes();
    const ORNAMENT_TYPES = getActiveOrnamentKinds();
    const lenMult = getOrnamentLengthScale();

    for (let s = 0; s < swagCount; s++) {
      const x0 = s * swagWidth;
      const x1 = (s + 1) * swagWidth;
      const sag = Math.min(34, Math.max(22, swagWidth * 0.095));
      const bulbsPerSwag = Math.max(5, Math.round(swagWidth / 44));

      for (let b = 0; b <= bulbsPerSwag; b++) {
        if (s > 0 && b === 0) {
          continue;
        }
        const t = b / bulbsPerSwag;
        const bx = x0 + (x1 - x0) * t;
        const by = 4 + Math.sin(t * Math.PI) * sag;
        const col = activeBulbs[colorIdx % activeBulbs.length];
        colorIdx++;
        bulbs.push({
          x: bx,
          y: by,
          color: col.hex,
          glow: col.glow,
          phase: Math.random() * Math.PI * 2,
          speed: 1.4 + Math.random() * 1.6,
          sway: 0,
          swayVel: 0,
        });
      }

      // Richly varied, longer hanging Christmas ornaments along each swag
      const slots = [
        { t: 0.22, lenBase: 32, rBase: 8.5 },
        { t: 0.5, lenBase: 58, rBase: 11.5 },
        { t: 0.78, lenBase: 38, rBase: 9.0 },
      ];
      for (const slot of slots) {
        const ox = x0 + (x1 - x0) * slot.t;
        const oy = 4 + Math.sin(slot.t * Math.PI) * sag;
        const pal = activePals[baubleIdx % activePals.length];
        const kind = ORNAMENT_TYPES[baubleIdx % ORNAMENT_TYPES.length];
        const len = Math.round((slot.lenBase + ((baubleIdx * 13) % 24)) * lenMult);
        baubleIdx++;
        baubles.push({
          ax: ox,
          ay: oy,
          len,
          r: slot.rBase + (baubleIdx % 2) * 1.4,
          kind,
          angle: (Math.random() - 0.5) * 0.16,
          aVel: (Math.random() - 0.5) * 0.12,
          phase: Math.random() * Math.PI * 2,
          pal,
        });
      }
    }
  }

  function createFlake(randomY = false) {
    const layer = Math.random(); // 0 = far, 1 = close
    const r = 1.1 + layer * 2.7;
    return {
      x: Math.random() * Math.max(1, width),
      y: randomY ? Math.random() * Math.max(1, height) : -6 - Math.random() * 40,
      r,
      vy: 26 + layer * 54 + Math.random() * 14,
      vx: (Math.random() - 0.5) * 14,
      phase: Math.random() * Math.PI * 2,
      wobble: 8 + layer * 16,
      alpha: 0.42 + layer * 0.54,
      layer,
    };
  }

  function initFlakes() {
    const densityScale =
      opts.snowDensity === "light"
        ? 0.5
        : opts.snowDensity === "blizzard"
          ? 1.7
          : 1.0;
    const base = isReducedMotion()
      ? Math.min(42, Math.round(width / 32))
      : Math.max(95, Math.min(185, Math.round(width / 8.5)));
    const target = Math.max(24, Math.min(280, Math.round(base * densityScale)));
    flakes = [];
    for (let i = 0; i < target; i++) {
      flakes.push(createFlake(true));
    }
  }

  function scanLedges() {
    const selectors = [
      ".search-wrapper moz-urlbar",
      ".search-wrapper .search-handoff-button",
      "#loom-nt-scratch",
      "#loom-nt-timer",
      "#loom-nt-links-wrap",
    ];
    const prevMap = new Map();
    for (const l of ledges) {
      prevMap.set(l.el, l);
    }
    const nextLedges = [];
    const seen = new Set();

    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      for (const node of nodes) {
        if (seen.has(node) || node.hidden) {
          continue;
        }
        const rect = node.getBoundingClientRect();
        if (
          rect.width < 60 ||
          rect.height < 24 ||
          rect.top < 42 ||
          rect.top > height - 60
        ) {
          continue;
        }
        seen.add(node);
        const inset = 12;
        const lx = rect.left + inset;
        const lw = Math.max(24, rect.width - inset * 2);
        const cols = Math.max(4, Math.ceil(lw / STEP) + 1);
        const existing = prevMap.get(node);
        let caps;
        if (existing && existing.caps.length === cols) {
          caps = existing.caps;
        } else {
          caps = new Float32Array(cols);
          for (let i = 0; i < cols; i++) {
            const u = i / (cols - 1);
            const edgeFade = Math.sin(u * Math.PI);
            caps[i] = edgeFade * (3.2 + Math.sin(u * Math.PI * 3.5) * 1.1);
          }
        }
        nextLedges.push({
          el: node,
          x: lx,
          y: rect.top + 1,
          w: lw,
          caps,
        });
      }
    }
    ledges = nextLedges;
  }

  function spawnPuffs(x, y, vx, vy, count = 6, gold = false) {
    if (puffs.length > 220) {
      return;
    }
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 24 + Math.random() * 78;
      puffs.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 6,
        vx: vx * 0.35 + Math.cos(ang) * spd,
        vy: vy * 0.25 - Math.abs(Math.sin(ang) * spd) - 18,
        r: 1.5 + Math.random() * 2.8,
        life: 0.45 + Math.random() * 0.55,
        maxLife: 1.0,
        gold,
      });
    }
  }

  function sweepSnowAt(x, y, vx, vy) {
    const speed = Math.hypot(vx, vy);
    if (speed < 1.5) {
      return;
    }
    // Sweep ground snow
    const gh = groundHeightAt(x);
    const gy = height - gh;
    if (y >= gy - 16 && y <= height + 6) {
      const brushRadius = Math.min(34, 14 + speed * 0.35);
      const startCol = Math.max(0, Math.floor((x - brushRadius) / STEP));
      const endCol = Math.min(
        ground.length - 1,
        Math.ceil((x + brushRadius) / STEP)
      );
      let carved = 0;
      for (let c = startCol; c <= endCol; c++) {
        const cx = c * STEP;
        const dist = Math.abs(cx - x);
        const falloff = Math.max(0, 1 - dist / brushRadius);
        const remove = falloff * falloff * Math.min(4.2, speed * 0.14);
        if (ground[c] > 3) {
          const actual = Math.min(ground[c] - 3, remove);
          ground[c] -= actual;
          carved += actual;
        }
      }
      if (carved > 1.2) {
        spawnPuffs(x, Math.min(height - 4, Math.max(gy, y)), vx * 6, vy * 4, 4);
      }
    }

    // Sweep UI ledge snow caps
    for (const l of ledges) {
      if (x >= l.x - 10 && x <= l.x + l.w + 10 && Math.abs(y - l.y) < 18) {
        const brushCols = 5;
        const center = Math.round((x - l.x) / STEP);
        let carved = 0;
        for (let c = center - brushCols; c <= center + brushCols; c++) {
          if (c < 0 || c >= l.caps.length) {
            continue;
          }
          const falloff = 1 - Math.abs(c - center) / (brushCols + 1);
          const remove = falloff * Math.min(3.5, speed * 0.18);
          if (l.caps[c] > 0.2) {
            const actual = Math.min(l.caps[c], remove);
            l.caps[c] -= actual;
            carved += actual;
          }
        }
        if (carved > 0.8) {
          spawnPuffs(x, l.y - 2, vx * 5, vy * 3 - 20, 4);
        }
      }
    }

    // Brush top garland baubles and bulbs (longer reach + holiday sparkles!)
    if (y < 165) {
      for (const b of baubles) {
        const bx = b.ax + Math.sin(b.angle) * b.len;
        const by = b.ay + Math.cos(b.angle) * b.len;
        const d = Math.hypot(x - bx, y - by);
        if (d < b.r + 28) {
          const impulse = Math.max(-0.38, Math.min(0.38, vx * 0.022));
          b.aVel += impulse;
          if (Math.abs(vx) > 4 && Math.random() < 0.35) {
            spawnPuffs(bx, by, vx * 2.5, -18, 3, true);
          }
        }
      }
    }
  }

  function isInteractiveTarget(target) {
    if (!target || typeof target.closest !== "function") {
      return false;
    }
    return Boolean(
      target.closest(
        "button, a, input, textarea, select, [contenteditable], .search-wrapper, moz-urlbar, .loom-nt-card, #loom-nt-links-wrap, #loom-nt-footer"
      )
    );
  }

  function tryAttachSnowballToSnowman(ball) {
    // Check if falling ball physically landed on an existing 2-tier snowman (upgrade to 3-tier!)
    for (const sm of snowmen) {
      if (sm.tiers.length >= 3) {
        continue;
      }
      const topTier = sm.tiers[sm.tiers.length - 1];
      const dx = Math.abs(ball.x - sm.x);
      const topY = topTier.y - topTier.r;
      if (
        dx < topTier.r + ball.r * 0.85 &&
        ball.y + ball.r >= topY - 4 &&
        ball.y <= topTier.y + topTier.r * 0.65
      ) {
        const nextR = Math.max(9, Math.min(topTier.r * 0.82, ball.r));
        sm.tiers.push({
          r: nextR,
          y: topTier.y - topTier.r - nextR * 0.72,
        });
        sm.impactBounce = 1.0;
        sm.hatProgress = 0;
        sm.wiggle = 0.85;
        spawnPuffs(sm.x, topY, 0, -40, 12, false);
        spawnPuffs(sm.x, topY - nextR, 0, -55, 10, true);
        return true;
      }
    }

    // Check if falling ball physically landed on a loose snowball -> animated Snowman assembly!
    for (let i = 0; i < snowballs.length; i++) {
      const base = snowballs[i];
      const dx = Math.abs(ball.x - base.x);
      const baseTopY = base.y - base.r;
      if (
        dx < base.r + ball.r * 0.9 &&
        ball.y + ball.r >= baseTopY - 4 &&
        ball.y <= base.y + base.r * 0.55
      ) {
        snowballs.splice(i, 1);
        const baseR = Math.max(base.r, ball.r);
        const headR = Math.max(10, Math.min(baseR * 0.78, Math.min(base.r, ball.r)));
        const groundY = height - groundHeightAt(base.x) * 0.65;
        const baseY = Math.min(groundY, height - baseR * 0.75);
        const headY = baseY - baseR - headR * 0.72;
        const scarf =
          SNOWMAN_PALETTES[opts.snowmanStyle] ||
          SCARF_COLORS[snowmen.length % SCARF_COLORS.length];
        snowmen.push({
          x: base.x,
          tiers: [
            { r: baseR, y: baseY },
            { r: headR, y: headY },
          ],
          scarf,
          wiggle: 0.75,
          impactBounce: 1.0,
          buildProgress: 0,
          hatProgress: 1,
          celebrated: false,
          scarfPhase: Math.random() * Math.PI * 2,
        });
        if (snowmen.length > 6) {
          snowmen.shift();
        }
        // Landing impact snow dust puff
        spawnPuffs(base.x, baseTopY, 0, -36, 12, false);
        return true;
      }
    }
    return false;
  }

  function handleMouseDown(e) {
    if (!enabled || !opts.interactive || e.button !== 0 || isInteractiveTarget(e.target)) {
      return;
    }
    const x = e.clientX;
    const y = e.clientY;

    // Check if clicking a ground reindeer -> happy prance & sparkles!
    for (const rd of groundReindeer) {
      const ry = height - groundHeightAt(rd.x) * 0.65 - 16 * rd.scale;
      if (Math.hypot(x - rd.x, y - ry) < 34 * rd.scale) {
        rd.hopVel = -165;
        rd.state = "walk";
        rd.stateTimer = 4.5;
        spawnPuffs(rd.x, ry - 12, rd.dir * 35, -45, 9, true);
        return;
      }
    }

    // Check if clicking an existing snowman -> happy wiggle + sparkles!
    for (const sm of snowmen) {
      const bottom = sm.tiers[0];
      const top = sm.tiers[sm.tiers.length - 1];
      if (
        Math.abs(x - sm.x) < bottom.r + 12 &&
        y >= top.y - top.r - 16 &&
        y <= bottom.y + bottom.r
      ) {
        sm.wiggle = 1.0;
        spawnPuffs(sm.x, top.y - top.r, 0, -45, 10, true);
        return;
      }
    }

    // Check if picking up an existing loose snowball to stack it
    for (let i = snowballs.length - 1; i >= 0; i--) {
      const sb = snowballs[i];
      if (Math.hypot(x - sb.x, y - sb.y) <= sb.r + 10) {
        snowballs.splice(i, 1);
        rollingBall = {
          x,
          y,
          r: sb.r,
          lastX: x,
          pickedUp: true,
        };
        pointer.down = true;
        return;
      }
    }

    // Start rolling a new snowball in the lower snow area
    const gh = groundHeightAt(x);
    if (y >= height - Math.max(96, gh + 64)) {
      pointer.down = true;
      rollingBall = {
        x,
        y: Math.min(height - 10, Math.max(y, height - gh - 6)),
        r: 9,
        lastX: x,
        pickedUp: false,
      };
      spawnPuffs(x, rollingBall.y, 0, -25, 5);
    }
  }

  function handleMouseMove(e) {
    if (!enabled) {
      return;
    }
    const x = e.clientX;
    const y = e.clientY;
    pointer.vx = pointer.active ? x - pointer.x : 0;
    pointer.vy = pointer.active ? y - pointer.y : 0;
    pointer.px = pointer.x;
    pointer.py = pointer.y;
    pointer.x = x;
    pointer.y = y;
    pointer.active = true;

    if (rollingBall && pointer.down) {
      const prevX = rollingBall.lastX;
      const dx = Math.abs(x - prevX);
      rollingBall.lastX = x;
      rollingBall.x = x;
      if (rollingBall.pickedUp) {
        rollingBall.y = y;
      } else {
        // Rolling along the ground scoops visible snow from the drift and grows the ball!
        const gh = groundHeightAt(x);
        const targetY = Math.min(y, height - Math.max(6, gh * 0.55));
        rollingBall.y = rollingBall.y * 0.4 + targetY * 0.6;
        if (y > height - Math.max(72, gh + 48) && dx > 0.5) {
          const scoopR = Math.max(18, rollingBall.r * 1.15);
          const minX = Math.min(prevX, x) - scoopR;
          const maxX = Math.max(prevX, x) + scoopR;
          const startCol = Math.max(0, Math.floor(minX / STEP));
          const endCol = Math.min(ground.length - 1, Math.ceil(maxX / STEP));
          let scooped = 0;
          for (let c = startCol; c <= endCol; c++) {
            const cx = c * STEP;
            // Distance to the horizontal segment [min(prevX,x), max(prevX,x)]
            const segMin = Math.min(prevX, x);
            const segMax = Math.max(prevX, x);
            const dist =
              cx < segMin ? segMin - cx : cx > segMax ? cx - segMax : 0;
            const falloff = Math.max(0, 1 - dist / scoopR);
            const carve = falloff * falloff * Math.min(5.5, 1.4 + dx * 0.22);
            if (ground[c] > 1.5) {
              const actual = Math.min(ground[c] - 1.5, carve);
              ground[c] -= actual;
              scooped += actual;
            }
          }
          if (scooped > 0.15) {
            if (rollingBall.r < 34) {
              rollingBall.r = Math.min(
                34,
                rollingBall.r + Math.min(1.6, scooped * 0.045)
              );
            }
            if (Math.random() < 0.45) {
              spawnPuffs(
                x,
                Math.min(height - 3, rollingBall.y + rollingBall.r * 0.6),
                -pointer.vx * 2.5,
                -28,
                2
              );
            }
          }
        }
      }
      return;
    }

    if (opts.interactive) {
      sweepSnowAt(x, y, pointer.vx, pointer.vy);
    }

    // Delicate Frost Cursor Trail sparkles
    if (opts.cursorTrail && !isReducedMotion()) {
      const dist = Math.hypot(x - lastTrailX, y - lastTrailY);
      if (dist >= 14 && trailParticles.length < 75) {
        lastTrailX = x;
        lastTrailY = y;
        const isStar = Math.random() < 0.45;
        trailParticles.push({
          x: x + (Math.random() - 0.5) * 6,
          y: y + (Math.random() - 0.5) * 6,
          vx: pointer.vx * 0.08 + (Math.random() - 0.5) * 14,
          vy: 10 + Math.random() * 18,
          r: isStar ? 2.8 + Math.random() * 2.2 : 1.3 + Math.random() * 1.4,
          life: 0.55 + Math.random() * 0.35,
          maxLife: 0.9,
          isStar,
          rot: Math.random() * Math.PI,
          gold: Math.random() < 0.22,
        });
      }
    }
  }

  function handleMouseUp() {
    pointer.down = false;
    if (!rollingBall) {
      return;
    }
    // Always drop the snowball physically so it falls onto the base before assembling!
    const ball = {
      x: rollingBall.x,
      y: rollingBall.y,
      r: rollingBall.r,
      vx: Math.max(-140, Math.min(140, pointer.vx * 3.5)),
      vy: Math.max(18, Math.min(90, pointer.vy * 3 + 22)),
      settled: false,
    };
    rollingBall = null;
    snowballs.push(ball);
    if (snowballs.length > 10) {
      snowballs.shift();
    }
  }

  function resize() {
    const nextW = window.innerWidth;
    const nextH = window.innerHeight;
    if (nextW <= 0 || nextH <= 0) {
      return;
    }
    const prevW = width;
    width = nextW;
    height = nextH;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx = canvas.getContext("2d");
    }

    if (!ground.length || Math.abs(prevW - width) > 40) {
      initGround();
    }
    buildGarland();
    if (!flakes.length) {
      initFlakes();
    }
    if (!groundReindeer.length) {
      initGroundReindeer();
    }
    scanLedges();
  }

  function relaxHeightmap(arr, passes = 1) {
    for (let p = 0; p < passes; p++) {
      for (let i = 1; i < arr.length - 1; i++) {
        const diffL = arr[i] - arr[i - 1];
        const diffR = arr[i] - arr[i + 1];
        if (diffL > 3.4) {
          const move = (diffL - 3.4) * 0.16;
          arr[i] -= move;
          arr[i - 1] += move;
        }
        if (diffR > 3.4) {
          const move = (diffR - 3.4) * 0.16;
          arr[i] -= move;
          arr[i + 1] += move;
        }
      }
    }
  }

  function stepPhysics(dt) {
    elapsed += dt;
    const reduced = isReducedMotion();
    const inBlizzard = blizzardTimer > 0;
    if (inBlizzard) {
      blizzardTimer = Math.max(0, blizzardTimer - dt);
    }
    const wind =
      (Math.sin(elapsed * 0.35) * 14 + Math.cos(elapsed * 0.13) * 8) *
        (inBlizzard ? 3.2 : 1) +
      (inBlizzard ? 68 : 0);

    if (elapsed - lastLedgeScan > 0.75) {
      lastLedgeScan = elapsed;
      scanLedges();
    }

    // 1. Update hanging ornaments pendulum physics (lively breeze sway!)
    for (const b of baubles) {
      const lenScale = 42 / Math.max(24, b.len);
      const breeze =
        Math.sin(elapsed * (1.25 + lenScale * 0.4) + b.phase) * 0.022 +
        Math.cos(elapsed * 0.55 + b.ax * 0.008) * 0.012;
      const accel = -11.5 * lenScale * Math.sin(b.angle) + breeze * 8.5;
      b.aVel = (b.aVel + accel * dt) * Math.pow(0.45, dt);
      b.angle = Math.max(-0.65, Math.min(0.65, b.angle + b.aVel * dt));
    }

    // 2. Update falling snowflakes & accumulate on ledges and ground
    const speedScale = reduced ? 0.35 : inBlizzard ? 1.85 : 1;
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.vy * dt * speedScale;
      f.x +=
        (f.vx +
          wind * (0.4 + f.layer * 0.6) +
          Math.sin(elapsed * 1.4 + f.phase) * f.wobble) *
        dt *
        speedScale;

      // Soft cursor push on nearby flakes
      if (pointer.active && !reduced) {
        const dx = f.x - pointer.x;
        const dy = f.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 3600 && d2 > 4) {
          const inv = 1 / Math.sqrt(d2);
          f.x += (dx * inv * 18 + pointer.vx * 0.35) * dt * 6;
          f.y += (dy * inv * 10 + pointer.vy * 0.25) * dt * 6;
        }
      }

      if (f.x < -10) {
        f.x = width + 10;
      } else if (f.x > width + 10) {
        f.x = -10;
      }

      // Check collision with UI ledges
      let landed = false;
      for (let j = 0; j < ledges.length; j++) {
        const l = ledges[j];
        if (f.x >= l.x && f.x <= l.x + l.w) {
          const col = Math.max(
            0,
            Math.min(l.caps.length - 1, Math.round((f.x - l.x) / STEP))
          );
          const capTop = l.y - l.caps[col];
          if (f.y >= capTop && f.y <= l.y + 4) {
            const u = col / Math.max(1, l.caps.length - 1);
            const maxCap = 14 * Math.sin(u * Math.PI);
            if (l.caps[col] < maxCap) {
              l.caps[col] = Math.min(maxCap, l.caps[col] + f.r * 0.65);
            }
            landed = true;
            break;
          }
        }
      }

      // Check collision with ground snow
      if (!landed && ground.length) {
        const col = Math.max(
          0,
          Math.min(ground.length - 1, Math.round(f.x / STEP))
        );
        const groundTop = height - ground[col];
        if (f.y >= groundTop) {
          const accumScale =
            opts.snowAccumulation === "off"
              ? 0
              : inBlizzard
                ? 1.9
                : opts.snowAccumulation === "normal"
                  ? 0.5
                  : 1.0;
          const maxSnow = 92;
          if (accumScale > 0 && ground[col] < maxSnow) {
            const add = f.r * 0.78 * accumScale;
            const weights = [
              [-2, 0.35],
              [-1, 0.7],
              [0, 1.0],
              [1, 0.7],
              [2, 0.35],
            ];
            for (const [offset, w] of weights) {
              const idx = col + offset;
              if (idx >= 0 && idx < ground.length) {
                ground[idx] = Math.min(maxSnow, ground[idx] + add * w);
              }
            }
          }
          landed = true;
        }
      }

      if (landed || f.y > height + 12) {
        flakes[i] = createFlake(false);
      }
    }

    // Smooth snowdrifts naturally
    relaxHeightmap(ground, 1);
    for (const l of ledges) {
      relaxHeightmap(l.caps, 1);
    }

    // 3. Update loose snowballs (gravity + landing + snowman stacking)
    for (let i = snowballs.length - 1; i >= 0; i--) {
      if (i >= snowballs.length) {
        i = snowballs.length - 1;
        if (i < 0) {
          break;
        }
      }
      const sb = snowballs[i];
      if (!sb) {
        continue;
      }
      if (sb.settled) {
        const targetY = height - groundHeightAt(sb.x) * 0.65;
        sb.y += (Math.min(targetY, height - sb.r * 0.72) - sb.y) * Math.min(1, dt * 6);
        continue;
      }
      sb.vy += 680 * dt;
      sb.x += sb.vx * dt;
      sb.y += sb.vy * dt;
      sb.vx *= Math.pow(0.25, dt);

      if (sb.x < sb.r) {
        sb.x = sb.r;
        sb.vx *= -0.35;
      } else if (sb.x > width - sb.r) {
        sb.x = width - sb.r;
        sb.vx *= -0.35;
      }

      // Mid-air stack check onto snowmen or other snowballs
      if (sb.vy > 0) {
        snowballs.splice(i, 1);
        if (tryAttachSnowballToSnowman(sb)) {
          i = Math.min(i, snowballs.length);
          continue;
        }
        snowballs.splice(i, 0, sb);
      }

      const floorY = Math.min(
        height - groundHeightAt(sb.x) * 0.65,
        height - sb.r * 0.72
      );
      if (sb.y >= floorY) {
        sb.y = floorY;
        if (Math.abs(sb.vy) > 65) {
          spawnPuffs(sb.x, floorY + sb.r * 0.4, sb.vx * 0.3, -40, 6);
        }
        sb.vy = 0;
        sb.vx = 0;
        sb.settled = true;
      }
    }

    // 4. Update snowmen staged build animation & wiggle
    for (const sm of snowmen) {
      if (sm.wiggle > 0.001) {
        sm.wiggle = Math.max(0, sm.wiggle - dt * 1.9);
      }
      if (sm.impactBounce > 0.001) {
        sm.impactBounce = Math.max(0, sm.impactBounce - dt * 2.8);
      }
      if (typeof sm.buildProgress === "number" && sm.buildProgress < 1) {
        sm.buildProgress = Math.min(1, sm.buildProgress + dt * 1.05);
        if (sm.buildProgress >= 1 && !sm.celebrated) {
          sm.celebrated = true;
          const head = sm.tiers[sm.tiers.length - 1];
          spawnPuffs(sm.x, head.y - head.r, 0, -55, 16, true);
        }
      }
      if (typeof sm.hatProgress === "number" && sm.hatProgress < 1) {
        sm.hatProgress = Math.min(1, sm.hatProgress + dt * 1.6);
      }
      sm.scarfPhase += dt * 3.4;
    }

    // 4b. Update ground reindeer strolling & prancing
    if (!reduced) {
      for (const rd of groundReindeer) {
        rd.stateTimer -= dt;
        if (rd.stateTimer <= 0) {
          if (rd.state === "walk") {
            rd.state = "graze";
            rd.stateTimer = 2.4 + Math.random() * 2.6;
          } else {
            rd.state = "walk";
            rd.stateTimer = 4.0 + Math.random() * 4.5;
            if (Math.random() < 0.35) {
              rd.dir *= -1;
            }
          }
        }
        if (rd.state === "walk") {
          rd.x += rd.dir * rd.speed * dt;
          rd.walkPhase += dt * 7.2;
          if (rd.x < 48) {
            rd.x = 48;
            rd.dir = 1;
          } else if (rd.x > width - 48) {
            rd.x = width - 48;
            rd.dir = -1;
          }
          if (Math.random() < 0.06) {
            const gy = height - groundHeightAt(rd.x) * 0.6;
            spawnPuffs(rd.x - rd.dir * 8, gy, -rd.dir * 16, -14, 1, false);
          }
        }
        if (rd.hop > 0 || rd.hopVel !== 0) {
          rd.hopVel += 520 * dt;
          rd.hop -= rd.hopVel * dt;
          if (rd.hop <= 0) {
            rd.hop = 0;
            rd.hopVel = 0;
          }
        }
      }

      // 4c. Update periodic flying reindeer sleigh across upper sky
      if (!sleigh && elapsed >= nextSleighAt && width >= 540) {
        launchSleigh();
      }
      if (sleigh) {
        sleigh.x += sleigh.dir * sleigh.speed * dt;
        sleigh.phase += dt * 6.5;
        const sy = sleigh.y + Math.sin(sleigh.phase * 0.45) * 10;
        if (Math.random() < 0.45) {
          spawnPuffs(
            sleigh.x - sleigh.dir * 38,
            sy + 4,
            -sleigh.dir * 26,
            -6,
            1,
            true
          );
        }
        if (
          (sleigh.dir === 1 && sleigh.x > width + 240) ||
          (sleigh.dir === -1 && sleigh.x < -240)
        ) {
          sleigh = null;
          nextSleighAt = elapsed + 22 + Math.random() * 12;
        }
      }
    }

    // 5. Update snow puff particles & frost cursor trail
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life -= dt;
      if (p.life <= 0) {
        puffs.splice(i, 1);
        continue;
      }
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = trailParticles.length - 1; i >= 0; i--) {
      const tp = trailParticles[i];
      tp.life -= dt;
      if (tp.life <= 0) {
        trailParticles.splice(i, 1);
        continue;
      }
      tp.x += tp.vx * dt;
      tp.y += tp.vy * dt;
      tp.rot += dt * 1.4;
    }
  }

  function drawGarland(lightTheme) {
    if (!bulbs.length) {
      return;
    }
    ctx.save();

    // Lush evergreen pine garland swags
    const swagCount = Math.max(2, Math.min(6, Math.round(width / 320)));
    const swagWidth = width / swagCount;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    for (let s = 0; s < swagCount; s++) {
      const x0 = s * swagWidth;
      const x1 = (s + 1) * swagWidth;
      const sag = Math.min(34, Math.max(22, swagWidth * 0.095));
      ctx.quadraticCurveTo((x0 + x1) * 0.5, 4 + sag * 2, x1, 4);
    }
    ctx.strokeStyle = lightTheme
      ? "rgba(28, 74, 50, 0.72)"
      : "rgba(24, 68, 44, 0.95)";
    ctx.lineWidth = 4.6;
    ctx.stroke();

    // Layered pine needles & festive red holly berries along the garland
    for (let i = 0; i < bulbs.length; i++) {
      const b = bulbs[i];
      ctx.strokeStyle = lightTheme
        ? "rgba(34, 96, 62, 0.6)"
        : "rgba(46, 128, 82, 0.75)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(b.x - 10, b.y - 2);
      ctx.lineTo(b.x - 15, b.y + 6);
      ctx.moveTo(b.x - 4, b.y - 1);
      ctx.lineTo(b.x - 8, b.y + 7);
      ctx.moveTo(b.x + 4, b.y - 1);
      ctx.lineTo(b.x + 8, b.y + 7);
      ctx.moveTo(b.x + 10, b.y - 2);
      ctx.lineTo(b.x + 15, b.y + 6);
      ctx.stroke();

      // Tiny red holly berry cluster every other bulb
      if (i % 2 === 1) {
        ctx.fillStyle = "#e03546";
        ctx.beginPath();
        ctx.arc(b.x - 2.2, b.y - 1.5, 1.9, 0, Math.PI * 2);
        ctx.arc(b.x + 2.2, b.y - 1.2, 1.9, 0, Math.PI * 2);
        ctx.arc(b.x, b.y - 3.6, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Longer hanging animated Christmas ornaments
    for (const b of baubles) {
      const bx = b.ax + Math.sin(b.angle) * b.len;
      const by = b.ay + Math.cos(b.angle) * b.len;

      // Shimmering gold/silver hanging thread with tiny bead accents
      ctx.beginPath();
      ctx.moveTo(b.ax, b.ay);
      ctx.lineTo(bx, by - b.r * 0.9);
      ctx.strokeStyle = lightTheme
        ? "rgba(130, 110, 68, 0.55)"
        : "rgba(235, 215, 158, 0.52)";
      ctx.lineWidth = 1.15;
      ctx.stroke();

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(-b.angle * 0.85);

      if (b.kind === "star") {
        // 5-pointed shimmering golden Christmas star
        const tw = 0.78 + 0.22 * Math.sin(elapsed * 2.6 + b.phase);
        const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, b.r * 2.0 * tw);
        halo.addColorStop(0, "rgba(255, 224, 118, 0.55)");
        halo.addColorStop(1, "rgba(255, 224, 118, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, b.r * 2.0 * tw, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        for (let p = 0; p < 10; p++) {
          const rad = p % 2 === 0 ? b.r * 1.12 : b.r * 0.48;
          const ang = (p * Math.PI) / 5 - Math.PI / 2;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (p === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.closePath();
        const sGrad = ctx.createLinearGradient(-b.r, -b.r, b.r, b.r);
        sGrad.addColorStop(0, "#fff5bd");
        sGrad.addColorStop(0.5, "#f7c948");
        sGrad.addColorStop(1, "#c48414");
        ctx.fillStyle = sGrad;
        ctx.fill();
      } else if (b.kind === "candycane") {
        // Classic curved red & white striped candy cane
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(0, b.r * 1.05);
        ctx.lineTo(0, -b.r * 0.35);
        ctx.arc(b.r * 0.42, -b.r * 0.35, b.r * 0.42, Math.PI, 0, false);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = Math.max(3.6, b.r * 0.42);
        ctx.stroke();

        ctx.setLineDash([3.6, 3.6]);
        ctx.strokeStyle = "#e03546";
        ctx.lineWidth = Math.max(3.4, b.r * 0.4);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (b.kind === "snowflake") {
        // Delicate 6-pointed crystalline hanging snowflake
        const sr = b.r * 1.05;
        ctx.strokeStyle = lightTheme ? "#5694cf" : "#dff3ff";
        ctx.lineWidth = 1.5;
        ctx.lineCap = "round";
        for (let a = 0; a < 6; a++) {
          const ang = (a * Math.PI) / 3;
          const x2 = Math.cos(ang) * sr;
          const y2 = Math.sin(ang) * sr;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(x2, y2);
          const mx = Math.cos(ang) * (sr * 0.62);
          const my = Math.sin(ang) * (sr * 0.62);
          ctx.moveTo(mx, my);
          ctx.lineTo(
            mx + Math.cos(ang + 0.65) * (sr * 0.32),
            my + Math.sin(ang + 0.65) * (sr * 0.32)
          );
          ctx.moveTo(mx, my);
          ctx.lineTo(
            mx + Math.cos(ang - 0.65) * (sr * 0.32),
            my + Math.sin(ang - 0.65) * (sr * 0.32)
          );
          ctx.stroke();
        }
      } else if (b.kind === "bell") {
        // Golden jingle bell with red bow
        const br = b.r * 0.95;
        const bGrad = ctx.createLinearGradient(-br, -br, br, br);
        bGrad.addColorStop(0, "#fff2b2");
        bGrad.addColorStop(0.5, "#e6b43c");
        bGrad.addColorStop(1, "#9c6812");
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.moveTo(0, -br * 0.95);
        ctx.bezierCurveTo(br * 0.85, -br * 0.85, br * 0.9, br * 0.25, br * 1.05, br * 0.72);
        ctx.lineTo(-br * 1.05, br * 0.72);
        ctx.bezierCurveTo(-br * 0.9, br * 0.25, -br * 0.85, -br * 0.85, 0, -br * 0.95);
        ctx.closePath();
        ctx.fill();

        // Clapper
        ctx.fillStyle = "#c48414";
        ctx.beginPath();
        ctx.arc(0, br * 0.82, br * 0.26, 0, Math.PI * 2);
        ctx.fill();

        // Tiny red festive bow at top
        ctx.fillStyle = "#e03546";
        ctx.beginPath();
        ctx.ellipse(-br * 0.36, -br * 0.92, br * 0.36, br * 0.2, -0.3, 0, Math.PI * 2);
        ctx.ellipse(br * 0.36, -br * 0.92, br * 0.36, br * 0.2, 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Classic glossy striped Christmas bauble with gold crown cap
        ctx.fillStyle = "#e2bd62";
        ctx.fillRect(-2.8, -b.r - 3.2, 5.6, 3.8);

        const grad = ctx.createRadialGradient(
          -b.r * 0.32,
          -b.r * 0.34,
          b.r * 0.12,
          0,
          0,
          b.r
        );
        grad.addColorStop(0, b.pal.hi);
        grad.addColorStop(0.45, b.pal.main);
        grad.addColorStop(1, b.pal.dark);
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        // Gold festive equatorial band
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.clip();
        ctx.strokeStyle = "rgba(255, 232, 156, 0.72)";
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(-b.r, 0);
        ctx.quadraticCurveTo(0, b.r * 0.34, b.r, 0);
        ctx.stroke();
        ctx.restore();

        // Crisp specular crescent
        ctx.beginPath();
        ctx.arc(-b.r * 0.3, -b.r * 0.3, b.r * 0.24, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, 0.62)";
        ctx.fill();
      }

      ctx.restore();
    }

    // Twinkling warm chasing fairy bulbs
    for (let i = 0; i < bulbs.length; i++) {
      const b = bulbs[i];
      const chase = 0.5 + 0.5 * Math.sin(elapsed * 2.4 - i * 0.55);
      const twinkle = 0.62 + 0.38 * (0.5 * Math.sin(elapsed * b.speed + b.phase) + 0.5 * chase);

      // Soft outer halo
      const halo = ctx.createRadialGradient(b.x, b.y + 4, 0.5, b.x, b.y + 4, 16 * twinkle);
      halo.addColorStop(0, b.glow);
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(b.x, b.y + 4, 16 * twinkle, 0, Math.PI * 2);
      ctx.fill();

      // Socket
      ctx.fillStyle = lightTheme ? "#3b4252" : "#242936";
      ctx.fillRect(b.x - 1.5, b.y - 1, 3, 2.8);

      // Teardrop bulb
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 4.4, 2.7, 3.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.78 + 0.22 * twinkle;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  function drawSnowCap(x, y, caps, lightTheme) {
    if (!caps.length) {
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y + 1);
    for (let i = 0; i < caps.length; i++) {
      ctx.lineTo(x + i * STEP, y - caps[i]);
    }
    ctx.lineTo(x + (caps.length - 1) * STEP, y + 1);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, y - 14, 0, y + 2);
    if (lightTheme) {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(1, "#d5e4f5");
    } else {
      grad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
      grad.addColorStop(1, "rgba(216, 232, 250, 0.85)");
    }
    ctx.fillStyle = grad;
    ctx.fill();
    if (lightTheme) {
      ctx.strokeStyle = "rgba(110, 145, 188, 0.35)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGroundSnow(lightTheme) {
    if (!ground.length) {
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let i = 0; i < ground.length; i++) {
      ctx.lineTo(i * STEP, height - ground[i]);
    }
    ctx.lineTo(width, height);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, height - 72, 0, height);
    if (lightTheme) {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.55, "#e7f0fa");
      grad.addColorStop(1, "#cfe0f2");
    } else {
      grad.addColorStop(0, "rgba(252, 254, 255, 0.96)");
      grad.addColorStop(0.55, "rgba(230, 240, 252, 0.94)");
      grad.addColorStop(1, "rgba(198, 216, 238, 0.92)");
    }
    ctx.fillStyle = grad;
    ctx.fill();

    // Soft top rim highlight
    ctx.beginPath();
    for (let i = 0; i < ground.length; i++) {
      const px = i * STEP;
      const py = height - ground[i];
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.strokeStyle = lightTheme
      ? "rgba(118, 152, 194, 0.42)"
      : "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  function drawSnowballSphere(x, y, r, lightTheme) {
    const grad = ctx.createRadialGradient(
      x - r * 0.32,
      y - r * 0.32,
      r * 0.1,
      x,
      y,
      r
    );
    if (lightTheme) {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.68, "#e6effa");
      grad.addColorStop(1, "#bed3eb");
    } else {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.7, "#e8f2fc");
      grad.addColorStop(1, "#b9cfe6");
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = lightTheme
      ? "rgba(96, 130, 174, 0.35)"
      : "rgba(255, 255, 255, 0.32)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawSnowman(sm, lightTheme) {
    const base = sm.tiers[0];
    const head = sm.tiers[sm.tiers.length - 1];
    const bp = typeof sm.buildProgress === "number" ? sm.buildProgress : 1;
    const hp = typeof sm.hatProgress === "number" ? sm.hatProgress : 1;
    const bounce = typeof sm.impactBounce === "number" ? sm.impactBounce : 0;
    const stage = (a, b) => Math.max(0, Math.min(1, (bp - a) / (b - a)));
    const easeOutBack = t => {
      if (t <= 0) {
        return 0;
      }
      if (t >= 1) {
        return 1;
      }
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    };

    const wobbleAngle =
      sm.wiggle > 0 ? Math.sin(sm.wiggle * Math.PI * 4) * 0.12 * sm.wiggle : 0;

    ctx.save();
    ctx.translate(sm.x, base.y + base.r * 0.5);
    ctx.rotate(wobbleAngle);
    ctx.translate(-sm.x, -(base.y + base.r * 0.5));

    // Ground contact shadow
    ctx.beginPath();
    ctx.ellipse(sm.x, base.y + base.r * 0.78, base.r * 0.95, base.r * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(18, 32, 54, 0.22)";
    ctx.fill();

    // Stage 2: Twig arms sprout outward from torso
    const torso = sm.tiers.length === 3 ? sm.tiers[1] : base;
    const armT = easeOutBack(stage(0.18, 0.45));
    if (armT > 0.02) {
      ctx.strokeStyle = "#6b4a33";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      const ax = torso.r * 0.85;
      const reach = torso.r * 0.8 * armT;
      const lift = torso.r * 0.55 * armT;
      ctx.beginPath();
      // Left arm
      ctx.moveTo(sm.x - ax, torso.y - torso.r * 0.1);
      ctx.lineTo(sm.x - ax - reach, torso.y - torso.r * 0.1 - lift);
      if (armT > 0.6) {
        ctx.moveTo(sm.x - ax - reach * 0.65, torso.y - torso.r * 0.1 - lift * 0.65);
        ctx.lineTo(sm.x - ax - reach * 0.92, torso.y - torso.r * 0.1 - lift * 1.35);
      }
      // Right arm
      ctx.moveTo(sm.x + ax, torso.y - torso.r * 0.1);
      ctx.lineTo(sm.x + ax + reach, torso.y - torso.r * 0.1 - lift * 0.95);
      if (armT > 0.6) {
        ctx.moveTo(sm.x + ax + reach * 0.65, torso.y - torso.r * 0.1 - lift * 0.62);
        ctx.lineTo(sm.x + ax + reach * 0.94, torso.y - torso.r * 0.1 - lift * 1.3);
      }
      ctx.stroke();
    }

    // Stage 1: Draw tiers bottom-to-top with squash-and-stretch landing bounce on top tier
    for (let ti = 0; ti < sm.tiers.length; ti++) {
      const tier = sm.tiers[ti];
      if (ti === sm.tiers.length - 1 && bounce > 0.01) {
        const sq = Math.sin(bounce * Math.PI * 2.5) * 0.16 * bounce;
        ctx.save();
        ctx.translate(sm.x, tier.y + tier.r);
        ctx.scale(1 + sq, 1 - sq);
        ctx.translate(-sm.x, -(tier.y + tier.r));
        drawSnowballSphere(sm.x, tier.y, tier.r, lightTheme);
        ctx.restore();
      } else {
        drawSnowballSphere(sm.x, tier.y, tier.r, lightTheme);
      }
    }

    // Stage 3: Coal chest buttons pop in
    const btnT = easeOutBack(stage(0.3, 0.56));
    if (btnT > 0.02) {
      ctx.fillStyle = "#1f2430";
      const btnCount = sm.tiers.length === 3 ? 3 : 2;
      for (let b = 0; b < btnCount; b++) {
        const by = torso.y - torso.r * 0.35 + b * (torso.r * 0.36);
        ctx.beginPath();
        ctx.arc(sm.x, by, Math.max(0.8, torso.r * 0.1 * btnT), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Stage 5: Cozy woven scarf wraps around neck & unfurls
    const scarfT = easeOutBack(stage(0.58, 0.9));
    if (scarfT > 0.02) {
      const neckY = head.y + head.r * 0.72;
      const scarfW = head.r * 1.65 * Math.min(1.05, scarfT);
      const scarfH = Math.max(4.5, head.r * 0.32);
      ctx.fillStyle = sm.scarf.primary;
      ctx.beginPath();
      ctx.roundRect(sm.x - scarfW * 0.5, neckY - scarfH * 0.5, scarfW, scarfH, 3);
      ctx.fill();

      const tailT = stage(0.68, 0.94);
      if (tailT > 0.02) {
        const flutter = Math.sin(sm.scarfPhase) * 2.5;
        ctx.beginPath();
        ctx.moveTo(sm.x + scarfW * 0.24, neckY);
        ctx.quadraticCurveTo(
          sm.x + scarfW * 0.42 + flutter,
          neckY + head.r * 0.65 * tailT,
          sm.x + scarfW * 0.34 + flutter * 1.4,
          neckY + head.r * 1.25 * tailT
        );
        ctx.lineWidth = scarfH * 0.82;
        ctx.strokeStyle = sm.scarf.primary;
        ctx.lineCap = "round";
        ctx.stroke();
      }

      ctx.fillStyle = sm.scarf.stripe;
      ctx.fillRect(sm.x - scarfW * 0.28, neckY - scarfH * 0.5, 3, scarfH);
      ctx.fillRect(sm.x + scarfW * 0.12, neckY - scarfH * 0.5, 3, scarfH);
    }

    // Stage 3b: Coal eyes pop in
    const eyeT = easeOutBack(stage(0.35, 0.58));
    if (eyeT > 0.02) {
      const eyeR = Math.max(0.8, head.r * 0.12 * eyeT);
      ctx.fillStyle = "#1b202c";
      ctx.beginPath();
      ctx.arc(sm.x - head.r * 0.32, head.y - head.r * 0.18, eyeR, 0, Math.PI * 2);
      ctx.arc(sm.x + head.r * 0.32, head.y - head.r * 0.18, eyeR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stage 4: Carrot nose pokes out
    const noseT = easeOutBack(stage(0.46, 0.74));
    if (noseT > 0.02) {
      ctx.fillStyle = "#f27d29";
      ctx.beginPath();
      ctx.moveTo(sm.x, head.y - head.r * 0.04);
      ctx.lineTo(sm.x + head.r * 0.68 * noseT, head.y + head.r * 0.08);
      ctx.lineTo(sm.x, head.y + head.r * 0.16);
      ctx.closePath();
      ctx.fill();
    }

    // Stage 4b: Smile dots pop in
    const smileT = stage(0.42, 0.68);
    if (smileT > 0.02) {
      ctx.fillStyle = "#1b202c";
      for (let d = -2; d <= 2; d++) {
        const sx = sm.x + d * head.r * 0.14;
        const sy = head.y + head.r * 0.36 - Math.abs(d) * head.r * 0.035;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.6, head.r * 0.065 * smileT), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Stage 6: Classic top hat drops smoothly onto 3-tier Grand Snowman!
    if (sm.tiers.length >= 3) {
      const hatDrop = (1 - easeOutBack(hp)) * 28;
      const brimY = head.y - head.r * 0.85 - hatDrop;
      ctx.fillStyle = "#1c202a";
      ctx.beginPath();
      ctx.roundRect(sm.x - head.r * 0.95, brimY - 2.5, head.r * 1.9, 5, 2.5);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(
        sm.x - head.r * 0.62,
        brimY - head.r * 1.05,
        head.r * 1.24,
        head.r * 1.02,
        3
      );
      ctx.fill();
      ctx.fillStyle = sm.scarf.primary;
      ctx.fillRect(
        sm.x - head.r * 0.62,
        brimY - head.r * 0.28,
        head.r * 1.24,
        Math.max(3, head.r * 0.2)
      );
    }

    ctx.restore();
  }

  function drawReindeerFigure(x, y, dir, scale, legPhase, grazing, redNose, silhouette, lightTheme) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir * scale, scale);

    const bodyColor = silhouette
      ? lightTheme
        ? "rgba(48, 62, 86, 0.72)"
        : "rgba(226, 236, 250, 0.72)"
      : "#8c5c3c";
    const darkColor = silhouette ? bodyColor : "#5e3a22";
    const bellyColor = silhouette ? bodyColor : "#b58562";
    const antlerColor = silhouette ? bodyColor : "#d9c2a3";

    const stride = grazing ? 0 : Math.sin(legPhase) * 5.2;
    const headDip = grazing ? 7 + Math.sin(elapsed * 2.2) * 2.2 : 0;

    // Ground shadow for ground reindeer
    if (!silhouette) {
      ctx.beginPath();
      ctx.ellipse(0, 15, 16, 3.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(18, 32, 54, 0.22)";
      ctx.fill();
    }

    // Legs (4 animated legs)
    ctx.strokeStyle = darkColor;
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    // Back legs
    ctx.moveTo(-9, 3);
    ctx.lineTo(-10 - stride * 0.7, 14);
    ctx.moveTo(-6, 3);
    ctx.lineTo(-5 + stride * 0.7, 14);
    // Front legs
    ctx.moveTo(7, 3);
    ctx.lineTo(8 + stride * 0.85, 14);
    ctx.moveTo(10, 3);
    ctx.lineTo(11 - stride * 0.85, 14);
    ctx.stroke();

    // Little white tail
    ctx.fillStyle = silhouette ? bodyColor : "#f2efe9";
    ctx.beginPath();
    ctx.ellipse(-14, -2, 3.4, 2.2, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Torso
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13.5, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft belly highlight
    if (!silhouette) {
      ctx.fillStyle = bellyColor;
      ctx.beginPath();
      ctx.ellipse(1, 2.2, 8.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Neck & Head
    const hx = 14;
    const hy = -10 + headDip;
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(9, -2);
    ctx.lineTo(hx - 1, hy + 2);
    ctx.stroke();

    // Festive red scarf on ground reindeer
    if (!silhouette) {
      ctx.strokeStyle = "#d93b4b";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(8, -4.5);
      ctx.lineTo(13, -3.5 + headDip * 0.35);
      ctx.stroke();
    }

    // Head
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(hx + 2, hy, 5.8, 4.0, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Ear
    ctx.beginPath();
    ctx.ellipse(hx - 2, hy - 3.5, 2.4, 1.3, -0.7, 0, Math.PI * 2);
    ctx.fill();

    // Branching Antlers
    ctx.strokeStyle = antlerColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hx - 0.5, hy - 3.5);
    ctx.lineTo(hx - 4, hy - 13);
    ctx.moveTo(hx - 2.2, hy - 8.2);
    ctx.lineTo(hx + 1.5, hy - 11.5);
    ctx.moveTo(hx - 3.2, hy - 10.5);
    ctx.lineTo(hx - 7.5, hy - 12);
    // Second antler slightly forward
    ctx.moveTo(hx + 1.2, hy - 3.5);
    ctx.lineTo(hx + 3.5, hy - 12.5);
    ctx.moveTo(hx + 2.4, hy - 8.5);
    ctx.lineTo(hx + 6.2, hy - 10.5);
    ctx.stroke();

    // Eye
    if (!silhouette) {
      ctx.fillStyle = "#191c24";
      ctx.beginPath();
      ctx.arc(hx + 2.5, hy - 0.8, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rudolph glowing red nose!
    if (redNose) {
      const glow = ctx.createRadialGradient(hx + 7.5, hy + 0.5, 0.5, hx + 7.5, hy + 0.5, 7);
      glow.addColorStop(0, "rgba(255, 68, 88, 0.88)");
      glow.addColorStop(1, "rgba(255, 68, 88, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(hx + 7.5, hy + 0.5, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff3b52";
      ctx.beginPath();
      ctx.arc(hx + 7.5, hy + 0.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawFlyingSleigh(lightTheme) {
    if (!sleigh) {
      return;
    }
    const sy = sleigh.y + Math.sin(sleigh.phase * 0.45) * 10;
    const d = sleigh.dir;
    ctx.save();

    // Golden reins connecting sleigh to 3 galloping reindeer
    ctx.strokeStyle = lightTheme
      ? "rgba(180, 138, 48, 0.45)"
      : "rgba(255, 224, 130, 0.48)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(sleigh.x - d * 12, sy - 4);
    ctx.lineTo(sleigh.x + d * 102, sy - 10);
    ctx.stroke();

    // 3 galloping reindeer (lead is Rudolph with glowing red nose!)
    for (let r = 0; r < 3; r++) {
      const rx = sleigh.x + d * (34 + r * 34);
      const ry = sy - 2 + Math.sin(sleigh.phase + r * 0.9) * 3.5;
      drawReindeerFigure(
        rx,
        ry,
        d,
        0.66,
        sleigh.phase * 1.4 + r * 1.1,
        false,
        r === 2,
        true,
        lightTheme
      );
    }

    // Sleek curved holiday sleigh
    ctx.translate(sleigh.x - d * 24, sy + 2);
    ctx.scale(d, 1);
    const sleighColor = lightTheme
      ? "rgba(56, 68, 92, 0.78)"
      : "rgba(226, 236, 250, 0.78)";
    // Curved runner
    ctx.strokeStyle = lightTheme ? "#b88a28" : "#f7d16c";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-22, 10);
    ctx.lineTo(14, 10);
    ctx.quadraticCurveTo(22, 10, 22, 3);
    ctx.stroke();
    // Sleigh body
    ctx.fillStyle = sleighColor;
    ctx.beginPath();
    ctx.moveTo(-18, 6);
    ctx.lineTo(12, 6);
    ctx.quadraticCurveTo(16, -2, 10, -5);
    ctx.lineTo(2, -3);
    ctx.lineTo(-8, -10);
    ctx.lineTo(-18, -8);
    ctx.closePath();
    ctx.fill();
    // Gift sack silhouette
    ctx.fillStyle = "#d93b4b";
    ctx.beginPath();
    ctx.arc(-9, -9, 6.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawAurora(lightTheme) {
    if (!opts.aurora || height < 240) {
      return;
    }
    ctx.save();
    const baseAlpha = lightTheme ? 0.08 : 0.22;
    const bands = [
      {
        yFrac: 0.14,
        amp: 36,
        freq: 0.0028,
        speed: 0.42,
        h: Math.min(220, height * 0.3),
        c1: "rgba(52, 245, 181, 0)",
        c2: `rgba(52, 245, 181, ${(baseAlpha * 0.95).toFixed(3)})`,
        c3: `rgba(79, 210, 255, ${(baseAlpha * 0.55).toFixed(3)})`,
      },
      {
        yFrac: 0.21,
        amp: 44,
        freq: 0.0022,
        speed: -0.32,
        h: Math.min(240, height * 0.32),
        c1: "rgba(79, 210, 255, 0)",
        c2: `rgba(79, 210, 255, ${(baseAlpha * 0.85).toFixed(3)})`,
        c3: `rgba(163, 123, 255, ${(baseAlpha * 0.5).toFixed(3)})`,
      },
      {
        yFrac: 0.1,
        amp: 28,
        freq: 0.0036,
        speed: 0.26,
        h: Math.min(180, height * 0.24),
        c1: "rgba(163, 123, 255, 0)",
        c2: `rgba(163, 123, 255, ${(baseAlpha * 0.7).toFixed(3)})`,
        c3: `rgba(52, 245, 181, ${(baseAlpha * 0.35).toFixed(3)})`,
      },
    ];

    ctx.globalCompositeOperation = lightTheme ? "source-over" : "screen";
    for (let b = 0; b < bands.length; b++) {
      const band = bands[b];
      const yCenter = height * band.yFrac;
      const grad = ctx.createLinearGradient(0, yCenter - band.h * 0.45, 0, yCenter + band.h * 0.85);
      grad.addColorStop(0, band.c1);
      grad.addColorStop(0.38, band.c2);
      grad.addColorStop(0.74, band.c3);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.beginPath();
      const segs = 28;
      for (let i = 0; i <= segs; i++) {
        const px = (i / segs) * width;
        const wave =
          Math.sin(px * band.freq + elapsed * band.speed + b * 1.7) * band.amp +
          Math.cos(px * band.freq * 1.9 - elapsed * band.speed * 0.7) * (band.amp * 0.45);
        const py = yCenter + wave;
        if (i === 0) {
          ctx.moveTo(px, py - band.h * 0.4);
        } else {
          ctx.lineTo(px, py - band.h * 0.4);
        }
      }
      for (let i = segs; i >= 0; i--) {
        const px = (i / segs) * width;
        const wave =
          Math.sin(px * band.freq + elapsed * band.speed + b * 1.7) * band.amp +
          Math.cos(px * band.freq * 1.9 - elapsed * band.speed * 0.7) * (band.amp * 0.45);
        const py = yCenter + wave + band.h * 0.75;
        ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCursorTrail(lightTheme) {
    if (!trailParticles.length) {
      return;
    }
    ctx.save();
    for (let i = 0; i < trailParticles.length; i++) {
      const tp = trailParticles[i];
      const a = Math.max(0, Math.min(1, tp.life / tp.maxLife));
      ctx.save();
      ctx.translate(tp.x, tp.y);
      ctx.rotate(tp.rot);
      if (tp.isStar) {
        ctx.strokeStyle = tp.gold
          ? `rgba(255, 226, 138, ${(a * 0.9).toFixed(2)})`
          : lightTheme
            ? `rgba(82, 148, 212, ${(a * 0.85).toFixed(2)})`
            : `rgba(196, 236, 255, ${(a * 0.92).toFixed(2)})`;
        ctx.lineWidth = 1.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-tp.r, 0);
        ctx.lineTo(tp.r, 0);
        ctx.moveTo(0, -tp.r);
        ctx.lineTo(0, tp.r);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, tp.r, 0, Math.PI * 2);
        ctx.fillStyle = tp.gold
          ? `rgba(255, 224, 130, ${(a * 0.85).toFixed(2)})`
          : lightTheme
            ? `rgba(104, 166, 224, ${(a * 0.75).toFixed(2)})`
            : `rgba(224, 246, 255, ${(a * 0.85).toFixed(2)})`;
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function render() {
    if (!ctx || !canvas) {
      return;
    }
    const lightTheme = isLightMood();
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // -1. Live flowing Northern Lights (Aurora Borealis) in upper sky
    drawAurora(lightTheme);

    // 0. Flying Reindeer Sleigh in upper sky
    if (opts.reindeer) {
      drawFlyingSleigh(lightTheme);
    }

    // 1. UI Ledge snow caps
    if (opts.snowAccumulation !== "off") {
      for (const l of ledges) {
        drawSnowCap(l.x, l.y, l.caps, lightTheme);
      }
    }

    // 2. Ground snowdrift
    if (opts.snowAccumulation !== "off") {
      drawGroundSnow(lightTheme);
    }

    // 2b. Cozy ground winter reindeer
    if (opts.reindeer) {
      for (const rd of groundReindeer) {
        const ry = height - groundHeightAt(rd.x) * 0.65 - 14 * rd.scale - rd.hop;
        drawReindeerFigure(
          rd.x,
          ry,
          rd.dir,
          rd.scale,
          rd.walkPhase,
          rd.state === "graze",
          rd.redNose,
          false,
          lightTheme
        );
      }
    }

    // 3. Snowmen
    for (const sm of snowmen) {
      drawSnowman(sm, lightTheme);
    }

    // 4. Loose snowballs & currently rolled snowball
    for (const sb of snowballs) {
      drawSnowballSphere(sb.x, sb.y, sb.r, lightTheme);
    }
    if (rollingBall) {
      drawSnowballSphere(rollingBall.x, rollingBall.y, rollingBall.r, lightTheme);
    }

    // 5. Falling snowflakes
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = lightTheme
        ? `rgba(130, 172, 218, ${(f.alpha * 0.78).toFixed(2)})`
        : `rgba(244, 249, 255, ${f.alpha.toFixed(2)})`;
      ctx.fill();
    }

    // 6. Snow sweep & sparkle puffs
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const a = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.gold
        ? `rgba(255, 224, 130, ${a.toFixed(2)})`
        : lightTheme
          ? `rgba(148, 186, 228, ${a.toFixed(2)})`
          : `rgba(255, 255, 255, ${a.toFixed(2)})`;
      ctx.fill();
    }

    // 6b. Delicate Frost Cursor Trail
    drawCursorTrail(lightTheme);

    // 7. Top Holiday Garland, Baubles & Fairy Lights
    if (opts.ornaments) {
      drawGarland(lightTheme);
    }

    ctx.restore();
  }

  function frame(ts) {
    if (!enabled || paused || destroyed) {
      rafId = 0;
      return;
    }
    if (
      !canvas ||
      width !== window.innerWidth ||
      height !== window.innerHeight ||
      !flakes.length
    ) {
      resize();
    }
    const dt = lastTs ? Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    try {
      stepPhysics(dt);
      render();
    } catch (err) {
      console.error("[LoomNewTab:winterFrame]", err);
    }
    rafId = window.requestAnimationFrame(frame);
  }

  function startLoop() {
    if (rafId || !enabled || paused || destroyed) {
      return;
    }
    lastTs = 0;
    rafId = window.requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function showHintBriefly() {
    if (!hintEl || hintShownOnce) {
      return;
    }
    hintShownOnce = true;
    hintEl.hidden = false;
    window.requestAnimationFrame(() => {
      hintEl.classList.add("is-visible");
    });
    if (hintTimer) {
      window.clearTimeout(hintTimer);
    }
    hintTimer = window.setTimeout(() => {
      hintEl.classList.remove("is-visible");
      hintTimer = window.setTimeout(() => {
        hintEl.hidden = true;
      }, 520);
    }, 6500);
  }

  function mount() {
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "loom-nt-winter-canvas";
      canvas.setAttribute("aria-hidden", "true");
      document.body.appendChild(canvas);
    }
    if (!listenersAC) {
      listenersAC = new AbortController();
      const opts = { signal: listenersAC.signal, passive: true };
      window.addEventListener("resize", resize, opts);
      window.addEventListener("scroll", scanLedges, opts);
      window.addEventListener("mousemove", handleMouseMove, opts);
      window.addEventListener("mousedown", handleMouseDown, opts);
      window.addEventListener("mouseup", handleMouseUp, opts);
    }
    resize();
    startLoop();
    showHintBriefly();
  }

  function unmount() {
    stopLoop();
    if (listenersAC) {
      listenersAC.abort();
      listenersAC = null;
    }
    if (hintTimer) {
      window.clearTimeout(hintTimer);
      hintTimer = null;
    }
    if (hintEl) {
      hintEl.classList.remove("is-visible");
      hintEl.hidden = true;
    }
    if (canvas) {
      canvas.remove();
      canvas = null;
      ctx = null;
    }
    rollingBall = null;
    pointer.down = false;
    pointer.active = false;
  }

  return {
    triggerBlizzard() {
      blizzardTimer = 7.0;
      if (enabled && !destroyed && width > 0) {
        for (let i = 0; i < 45 && flakes.length < 300; i++) {
          flakes.push(createFlake(false));
        }
        spawnPuffs(width * 0.5, height * 0.25, 65, -20, 16, true);
      }
    },
    setOptions(nextOpts) {
      if (!nextOpts || typeof nextOpts !== "object") {
        return;
      }
      const densityChanged = nextOpts.snowDensity !== opts.snowDensity;
      const garlandChanged =
        nextOpts.ornamentStyle !== opts.ornamentStyle ||
        nextOpts.ornamentLength !== opts.ornamentLength;
      const styleChanged = nextOpts.snowmanStyle !== opts.snowmanStyle;
      opts = { ...opts, ...nextOpts };
      if (styleChanged && SNOWMAN_PALETTES[opts.snowmanStyle]) {
        for (const sm of snowmen) {
          sm.scarf = SNOWMAN_PALETTES[opts.snowmanStyle];
        }
      }
      if (enabled && !destroyed && width > 0) {
        if (densityChanged) {
          initFlakes();
        }
        if (garlandChanged) {
          buildGarland();
        }
      }
    },
    setEnabled(next) {
      const want = Boolean(next);
      if (want === enabled) {
        if (enabled && !destroyed) {
          paused = document.hidden || document.visibilityState !== "visible";
          if (!paused) {
            if (!canvas || width !== window.innerWidth || height !== window.innerHeight || !flakes.length) {
              mount();
            } else {
              scanLedges();
              startLoop();
            }
          }
        }
        return;
      }
      enabled = want;
      if (enabled && !destroyed) {
        paused = document.hidden || document.visibilityState !== "visible";
        mount();
      } else {
        unmount();
      }
    },
    pause() {
      paused = true;
      stopLoop();
    },
    resume() {
      paused = false;
      if (enabled && !destroyed) {
        if (!canvas || width !== window.innerWidth || height !== window.innerHeight || !flakes.length || !ground.length) {
          mount();
        } else {
          scanLedges();
          startLoop();
        }
      }
    },
    destroy() {
      destroyed = true;
      enabled = false;
      unmount();
    },
  };
}

export default { createSnowflakeSvg, createWinterModeController };
