/**
 * Loom Texture Pack: Winter Edition 2026 — Browser Chrome Effects Module
 * Provides top-bar holiday garland, ornaments, snowfall, and urlbar snow cap.
 * Lifecycle: controller.setOptions(opts), controller.setEnabled(bool), controller.destroy()
 */

const XHTML_NS = "http://www.w3.org/1999/xhtml";

export function createChromeWinterController(runtime = {}) {
  const window = runtime.window || globalThis.window;
  const document = runtime.document || window?.document;
  const Services = runtime.Services || globalThis.Services;
  const getPref = runtime.getPref || ((name, type, fallback) => {
    try {
      if (!Services?.prefs) return fallback;
      if (type === 'bool') return Services.prefs.getBoolPref(name, fallback);
      if (type === 'int') return Services.prefs.getIntPref(name, fallback);
      return Services.prefs.getStringPref(name, fallback);
    } catch {
      return fallback;
    }
  });
  const STEP = 4;
  const BULB_COLORS = [
    { hex: "#ffd166", glow: "rgba(255, 209, 102, 0.72)" },
    { hex: "#ff5c6c", glow: "rgba(255, 92, 108, 0.68)" },
    { hex: "#4cd98b", glow: "rgba(76, 217, 139, 0.64)" },
    { hex: "#7bdff2", glow: "rgba(123, 223, 242, 0.70)" },
    { hex: "#fff2cc", glow: "rgba(255, 242, 204, 0.72)" },
  ];
  const BAUBLE_PALETTES = [
    { main: "#e03e52", dark: "#8c1d2c", hi: "#ff9aa6" },
    { main: "#d9a441", dark: "#8a6016", hi: "#ffe39c" },
    { main: "#2f9e6f", dark: "#165c3e", hi: "#8be0ba" },
    { main: "#5aa9e6", dark: "#245d8c", hi: "#bfe4ff" },
  ];

  let enabled = false;
  let destroyed = false;
  let rafId = 0;
  let lastTs = 0;
  let elapsed = 0;
  let width = 0;
  let height = 48;
  let dpr = 1;

  let canvas = null;
  let ctx = null;
  let ac = null;

  let bulbs = [];
  let baubles = [];
  let flakes = [];
  let puffs = [];
  let urlbarCap = null;
  let lastScan = 0;
  const ptr = { x: -999, y: -999, vx: 0, vy: 0, active: false };
  let wOpts = {
    ornaments: true,
    ornamentStyle: "classic",
    ornamentLength: "medium",
    snowDensity: "normal",
  };

  function getChromeBulbs() {
    if (wOpts.ornamentStyle === "frost") {
      return [
        { hex: "#8be0ff", glow: "rgba(139, 224, 255, 0.76)" },
        { hex: "#d6f2ff", glow: "rgba(214, 242, 255, 0.78)" },
        { hex: "#5cb8ff", glow: "rgba(92, 184, 255, 0.72)" },
      ];
    }
    if (wOpts.ornamentStyle === "gold") {
      return [
        { hex: "#ffe082", glow: "rgba(255, 224, 130, 0.78)" },
        { hex: "#ffca58", glow: "rgba(255, 202, 88, 0.75)" },
        { hex: "#fff5d6", glow: "rgba(255, 245, 214, 0.8)" },
      ];
    }
    return BULB_COLORS;
  }

  function getChromePalettes() {
    if (wOpts.ornamentStyle === "frost") {
      return [
        { main: "#68c2ff", dark: "#22659c", hi: "#dcf3ff" },
        { main: "#b8dcff", dark: "#567fa8", hi: "#ffffff" },
      ];
    }
    if (wOpts.ornamentStyle === "gold") {
      return [
        { main: "#e6b84c", dark: "#8c6112", hi: "#fff1b8" },
        { main: "#d49b35", dark: "#7a4f0a", hi: "#ffe49e" },
      ];
    }
    return BAUBLE_PALETTES;
  }

  function getChromeKinds() {
    if (wOpts.ornamentStyle === "frost") {
      return ["snowflake", "bauble", "snowflake", "star"];
    }
    if (wOpts.ornamentStyle === "gold") {
      return ["star", "bauble", "star"];
    }
    return ["bauble", "star", "candycane", "snowflake"];
  }

  function isLight() {
    const m = document.documentElement?.getAttribute("data-loom-mood") || "";
    return LIGHT_MOODS.has(m);
  }

  function measureHeight() {
    const tb = document.getElementById("navigator-toolbox");
    if (tb) {
      const rect = tb.getBoundingClientRect();
      if (rect.height >= 24) {
        return Math.min(112, Math.max(82, Math.round(rect.height)));
      }
    }
    return 84;
  }

  function scanUrlbar() {
    const urlbar = document.getElementById("urlbar");
    if (!urlbar) {
      urlbarCap = null;
      return;
    }
    const rect = urlbar.getBoundingClientRect();
    if (rect.width < 80 || rect.top < 0 || rect.top > height + 10) {
      urlbarCap = null;
      return;
    }
    const lx = rect.left + 10;
    const lw = Math.max(24, rect.width - 20);
    const cols = Math.max(4, Math.ceil(lw / STEP) + 1);
    if (urlbarCap && urlbarCap.caps.length === cols) {
      urlbarCap.x = lx;
      urlbarCap.y = rect.top + 1;
      urlbarCap.w = lw;
      return;
    }
    const caps = new Float32Array(cols);
    for (let i = 0; i < cols; i++) {
      const u = i / (cols - 1);
      caps[i] = Math.sin(u * Math.PI) * (2.6 + Math.sin(u * Math.PI * 3) * 0.8);
    }
    urlbarCap = { x: lx, y: rect.top + 1, w: lw, caps };
  }

  function buildGarland() {
    bulbs = [];
    baubles = [];
    const swagCount = Math.max(3, Math.min(7, Math.round(width / 260)));
    const swagW = width / swagCount;
    let cIdx = 0;
    let bIdx = 0;

    const activeBulbs = getChromeBulbs();
    const activePals = getChromePalettes();
    const ORN_KINDS = getChromeKinds();
    const lenMult =
      wOpts.ornamentLength === "short"
        ? 0.65
        : wOpts.ornamentLength === "long"
          ? 1.35
          : 1.0;

    for (let s = 0; s < swagCount; s++) {
      const x0 = s * swagW;
      const x1 = (s + 1) * swagW;
      const sag = 11;
      const count = Math.max(4, Math.round(swagW / 48));
      for (let i = 0; i <= count; i++) {
        if (s > 0 && i === 0) {
          continue;
        }
        const t = i / count;
        const bx = x0 + (x1 - x0) * t;
        const by = 1.5 + Math.sin(t * Math.PI) * sag;
        const col = activeBulbs[cIdx % activeBulbs.length];
        cIdx++;
        bulbs.push({
          x: bx,
          y: by,
          color: col.hex,
          glow: col.glow,
          phase: Math.random() * Math.PI * 2,
          speed: 1.3 + Math.random() * 1.4,
        });
      }
      const slots = [
        { t: 0.25, lenBase: 18, rBase: 4.8 },
        { t: 0.5, lenBase: 32, rBase: 6.2 },
        { t: 0.75, lenBase: 22, rBase: 5.0 },
      ];
      for (const slot of slots) {
        const pal = activePals[bIdx % activePals.length];
        const kind = ORN_KINDS[bIdx % ORN_KINDS.length];
        const ox = x0 + (x1 - x0) * slot.t;
        const oy = 1.5 + Math.sin(slot.t * Math.PI) * sag;
        const len = Math.round((slot.lenBase + ((bIdx * 7) % 14)) * lenMult);
        bIdx++;
        baubles.push({
          ax: ox,
          ay: oy,
          len,
          r: slot.rBase,
          kind,
          angle: (Math.random() - 0.5) * 0.16,
          aVel: (Math.random() - 0.5) * 0.1,
          phase: Math.random() * Math.PI * 2,
          pal,
        });
      }
    }
  }

  function makeFlake(randomY = false) {
    return {
      x: Math.random() * Math.max(1, width),
      y: randomY ? Math.random() * height : -4 - Math.random() * 14,
      r: 0.9 + Math.random() * 1.6,
      vy: 16 + Math.random() * 24,
      vx: (Math.random() - 0.5) * 10,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.48,
    };
  }

  function initFlakes() {
    const count = isMotionReduced()
      ? Math.min(18, Math.round(width / 70))
      : Math.max(24, Math.min(52, Math.round(width / 28)));
    flakes = [];
    for (let i = 0; i < count; i++) {
      flakes.push(makeFlake(true));
    }
  }

  function resize() {
    const nextW = window.innerWidth;
    const nextH = measureHeight();
    if (nextW <= 0) {
      return;
    }
    width = nextW;
    height = nextH;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas) {
      canvas.style.height = `${height}px`;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx = canvas.getContext("2d");
    }
    buildGarland();
    if (!flakes.length) {
      initFlakes();
    }
    scanUrlbar();
  }

  function spawnPuffs(x, y, vx, count = 4) {
    if (puffs.length > 70) {
      return;
    }
    for (let i = 0; i < count; i++) {
      puffs.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 3,
        vx: vx * 0.25 + (Math.random() - 0.5) * 44,
        vy: -15 - Math.random() * 34,
        r: 1.1 + Math.random() * 1.8,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
      });
    }
  }

  function onMouseMove(e) {
    if (!enabled) {
      return;
    }
    const x = e.clientX;
    const y = e.clientY;
    ptr.vx = ptr.active ? x - ptr.x : 0;
    ptr.vy = ptr.active ? y - ptr.y : 0;
    ptr.x = x;
    ptr.y = y;
    ptr.active = true;

    if (y > height + 14) {
      return;
    }

    // Gently sway nearby baubles
    for (const b of baubles) {
      const bx = b.ax + Math.sin(b.angle) * b.len;
      const by = b.ay + Math.cos(b.angle) * b.len;
      if (Math.hypot(x - bx, y - by) < 22) {
        b.aVel += Math.max(-0.2, Math.min(0.2, ptr.vx * 0.012));
      }
    }

    // Sweep urlbar snow cap
    if (
      urlbarCap &&
      x >= urlbarCap.x - 8 &&
      x <= urlbarCap.x + urlbarCap.w + 8 &&
      Math.abs(y - urlbarCap.y) < 12
    ) {
      const speed = Math.hypot(ptr.vx, ptr.vy);
      if (speed > 2) {
        const center = Math.round((x - urlbarCap.x) / STEP);
        let carved = 0;
        for (let c = center - 4; c <= center + 4; c++) {
          if (c < 0 || c >= urlbarCap.caps.length) {
            continue;
          }
          const remove = (1 - Math.abs(c - center) / 5) * Math.min(2.2, speed * 0.14);
          if (urlbarCap.caps[c] > 0.2) {
            const actual = Math.min(urlbarCap.caps[c], remove);
            urlbarCap.caps[c] -= actual;
            carved += actual;
          }
        }
        if (carved > 0.6) {
          spawnPuffs(x, urlbarCap.y - 1, ptr.vx * 3, 3);
        }
      }
    }
  }

  function frame(ts) {
    if (!enabled || destroyed || document.hidden || window.fullScreen) {
      rafId = 0;
      if (canvas) {
        canvas.hidden = Boolean(window.fullScreen);
      }
      return;
    }
    if (canvas && canvas.hidden) {
      canvas.hidden = false;
    }
    const dt = lastTs ? Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    elapsed += dt;

    if (elapsed - lastScan > 1.0) {
      lastScan = elapsed;
      const nh = measureHeight();
      if (Math.abs(nh - height) > 3) {
        resize();
      } else {
        scanUrlbar();
      }
    }

    const reduced = isMotionReduced();
    const speedScale = reduced ? 0.35 : 1;
    const wind = Math.sin(elapsed * 0.4) * 10;

    // Update baubles (lively breeze sway!)
    for (const b of baubles) {
      const lenScale = 28 / Math.max(16, b.len);
      const breeze =
        Math.sin(elapsed * (1.3 + lenScale * 0.4) + b.phase) * 0.022 +
        Math.cos(elapsed * 0.6 + b.ax * 0.01) * 0.012;
      const accel = -13 * lenScale * Math.sin(b.angle) + breeze * 8.5;
      b.aVel = (b.aVel + accel * dt) * Math.pow(0.42, dt);
      b.angle = Math.max(-0.6, Math.min(0.6, b.angle + b.aVel * dt));
    }

    // Update flakes
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.vy * dt * speedScale;
      f.x += (f.vx + wind + Math.sin(elapsed * 1.5 + f.phase) * 7) * dt * speedScale;
      if (f.x < -6) {
        f.x = width + 6;
      } else if (f.x > width + 6) {
        f.x = -6;
      }
      let landed = false;
      if (urlbarCap && f.x >= urlbarCap.x && f.x <= urlbarCap.x + urlbarCap.w) {
        const col = Math.max(
          0,
          Math.min(urlbarCap.caps.length - 1, Math.round((f.x - urlbarCap.x) / STEP))
        );
        if (f.y >= urlbarCap.y - urlbarCap.caps[col] && f.y <= urlbarCap.y + 4) {
          const u = col / Math.max(1, urlbarCap.caps.length - 1);
          const maxH = 6.5 * Math.sin(u * Math.PI);
          if (urlbarCap.caps[col] < maxH) {
            urlbarCap.caps[col] = Math.min(maxH, urlbarCap.caps[col] + f.r * 0.2);
          }
          landed = true;
        }
      }
      if (landed || f.y > height + 4) {
        flakes[i] = makeFlake(false);
      }
    }

    // Update puffs
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life -= dt;
      if (p.life <= 0) {
        puffs.splice(i, 1);
        continue;
      }
      p.vy += 180 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Render
    if (ctx) {
      const lightTheme = isLight();
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // 1. URL bar snow cap
      if (urlbarCap && urlbarCap.caps.length) {
        ctx.beginPath();
        ctx.moveTo(urlbarCap.x, urlbarCap.y + 1);
        for (let i = 0; i < urlbarCap.caps.length; i++) {
          ctx.lineTo(urlbarCap.x + i * STEP, urlbarCap.y - urlbarCap.caps[i]);
        }
        ctx.lineTo(urlbarCap.x + (urlbarCap.caps.length - 1) * STEP, urlbarCap.y + 1);
        ctx.closePath();
        ctx.fillStyle = lightTheme
          ? "rgba(218, 234, 250, 0.9)"
          : "rgba(244, 250, 255, 0.88)";
        ctx.fill();
      }

      // 2. Falling snow in top chrome
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = lightTheme
          ? `rgba(120, 162, 212, ${(f.alpha * 0.75).toFixed(2)})`
          : `rgba(242, 248, 255, ${f.alpha.toFixed(2)})`;
        ctx.fill();
      }

      // 3. Puffs
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        const a = Math.max(0, Math.min(1, p.life / p.maxLife));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = lightTheme
          ? `rgba(130, 174, 222, ${a.toFixed(2)})`
          : `rgba(255, 255, 255, ${a.toFixed(2)})`;
        ctx.fill();
      }

      if (wOpts.ornaments) {
      // 4. Top holiday garland wire + evergreen needles & holly berries
      const swagCount = Math.max(3, Math.min(7, Math.round(width / 260)));
      const swagW = width / swagCount;
      ctx.beginPath();
      ctx.moveTo(0, 1.5);
      for (let s = 0; s < swagCount; s++) {
        const x0 = s * swagW;
        const x1 = (s + 1) * swagW;
        ctx.quadraticCurveTo((x0 + x1) * 0.5, 23.5, x1, 1.5);
      }
      ctx.strokeStyle = lightTheme
        ? "rgba(28, 72, 48, 0.62)"
        : "rgba(32, 82, 54, 0.88)";
      ctx.lineWidth = 3.0;
      ctx.stroke();

      for (let i = 0; i < bulbs.length; i++) {
        const b = bulbs[i];
        ctx.strokeStyle = lightTheme
          ? "rgba(34, 96, 62, 0.5)"
          : "rgba(48, 128, 82, 0.68)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(b.x - 6, b.y);
        ctx.lineTo(b.x - 9, b.y + 4.5);
        ctx.moveTo(b.x + 6, b.y);
        ctx.lineTo(b.x + 9, b.y + 4.5);
        ctx.stroke();
        if (i % 3 === 1) {
          ctx.fillStyle = "#e03546";
          ctx.beginPath();
          ctx.arc(b.x - 1.6, b.y - 0.5, 1.4, 0, Math.PI * 2);
          ctx.arc(b.x + 1.6, b.y - 0.5, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Longer hanging Christmas ornaments
      for (const b of baubles) {
        const bx = b.ax + Math.sin(b.angle) * b.len;
        const by = b.ay + Math.cos(b.angle) * b.len;
        ctx.beginPath();
        ctx.moveTo(b.ax, b.ay);
        ctx.lineTo(bx, by - b.r * 0.85);
        ctx.strokeStyle = lightTheme
          ? "rgba(130, 110, 68, 0.48)"
          : "rgba(235, 215, 158, 0.45)";
        ctx.lineWidth = 0.95;
        ctx.stroke();

        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(-b.angle * 0.85);

        if (b.kind === "star") {
          ctx.beginPath();
          for (let p = 0; p < 10; p++) {
            const rad = p % 2 === 0 ? b.r * 1.15 : b.r * 0.48;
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
          ctx.fillStyle = "#f7c948";
          ctx.fill();
        } else if (b.kind === "candycane") {
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, b.r * 1.05);
          ctx.lineTo(0, -b.r * 0.35);
          ctx.arc(b.r * 0.42, -b.r * 0.35, b.r * 0.42, Math.PI, 0, false);
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.setLineDash([2.6, 2.6]);
          ctx.strokeStyle = "#e03546";
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (b.kind === "snowflake") {
          const sr = b.r * 1.05;
          ctx.strokeStyle = lightTheme ? "#4f8ec9" : "#dff3ff";
          ctx.lineWidth = 1.2;
          ctx.lineCap = "round";
          for (let a = 0; a < 6; a++) {
            const ang = (a * Math.PI) / 3;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(ang) * sr, Math.sin(ang) * sr);
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = "#e2bd62";
          ctx.fillRect(-2, -b.r - 2.2, 4, 2.6);
          const grad = ctx.createRadialGradient(
            -b.r * 0.3,
            -b.r * 0.3,
            b.r * 0.1,
            0,
            0,
            b.r
          );
          grad.addColorStop(0, b.pal.hi);
          grad.addColorStop(0.5, b.pal.main);
          grad.addColorStop(1, b.pal.dark);
          ctx.beginPath();
          ctx.arc(0, 0, b.r, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(-b.r * 0.28, -b.r * 0.28, b.r * 0.24, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
          ctx.fill();
        }
        ctx.restore();
      }

      // 6. Chasing warm fairy bulbs
      for (let i = 0; i < bulbs.length; i++) {
        const b = bulbs[i];
        const chase = 0.5 + 0.5 * Math.sin(elapsed * 2.4 - i * 0.55);
        const tw = 0.62 + 0.38 * (0.5 * Math.sin(elapsed * b.speed + b.phase) + 0.5 * chase);
        const halo = ctx.createRadialGradient(b.x, b.y + 2.5, 0.4, b.x, b.y + 2.5, 11 * tw);
        halo.addColorStop(0, b.glow);
        halo.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(b.x, b.y + 2.5, 11 * tw, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 2.6, 2.0, 2.9, 0, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.globalAlpha = 0.78 + 0.22 * tw;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      }

      ctx.restore();
    }

    rafId = window.requestAnimationFrame(frame);
  }

  function start() {
    if (rafId || !enabled || destroyed || document.hidden || window.fullScreen) {
      return;
    }
    lastTs = 0;
    rafId = window.requestAnimationFrame(frame);
  }

  function stop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function mount() {
    // Attach a subtle dismiss button to the empty bookmarks bar if it's ever visible
    try {
      const emptyBar = document.getElementById("personal-toolbar-empty");
      if (emptyBar && !document.getElementById("loom-bookmarks-empty-close")) {
        const closeBtn = el(
          "button",
          {
            id: "loom-bookmarks-empty-close",
            type: "button",
            className: "loom-util-btn",
            title: "×",
            "aria-label": "Close bookmarks toolbar",
            style:
              "margin-inline-start:8px;width:22px;height:22px;font-size:14px;line-height:1;opacity:0.82;cursor:pointer;pointer-events:auto;position:relative;z-index:5;",
          },
          "×"
        );
        const dismissBookmarksBar = e => {
          e.preventDefault();
          e.stopPropagation();
          try {
            Services.prefs.setStringPref(
              "browser.toolbars.bookmarks.visibility",
              "never"
            );
            const bar = document.getElementById("PersonalToolbar");
            if (bar) {
              if (typeof window.setToolbarVisibility === "function") {
                window.setToolbarVisibility(bar, "never", false, false);
              }
              bar.collapsed = true;
              bar.setAttribute("collapsed", "true");
            }
          } catch (err) {
            console.error("[Loom:dismissBookmarksBar]", err);
          }
        };
        closeBtn.addEventListener("mousedown", dismissBookmarksBar, true);
        closeBtn.addEventListener("click", dismissBookmarksBar, true);
        emptyBar.appendChild(closeBtn);
      }
    } catch {}
    if (!canvas) {
      canvas = document.createElementNS(XHTML_NS, "canvas");
      canvas.id = "loom-chrome-winter-canvas";
      canvas.setAttribute("aria-hidden", "true");
      (document.documentElement || document.body).appendChild(canvas);
    }
    if (!ac) {
      ac = new AbortController();
      const opts = { signal: ac.signal, passive: true };
      window.addEventListener("resize", resize, opts);
      window.addEventListener("mousemove", onMouseMove, opts);
      document.addEventListener(
        "visibilitychange",
        () => {
          if (document.hidden) {
            stop();
          } else {
            start();
          }
        },
        opts
      );
      window.addEventListener(
        "fullscreen",
        () => {
          if (window.fullScreen) {
            stop();
            if (canvas) {
              canvas.hidden = true;
            }
          } else {
            if (canvas) {
              canvas.hidden = false;
            }
            start();
          }
        },
        opts
      );
    }
    resize();
    start();
  }

  function unmount() {
    stop();
    if (ac) {
      ac.abort();
      ac = null;
    }
    if (canvas) {
      canvas.remove();
      canvas = null;
      ctx = null;
    }
  }

  return {
    setOptions(next) {
      if (!next || typeof next !== "object") {
        return;
      }
      const changed =
        next.ornamentStyle !== wOpts.ornamentStyle ||
        next.ornamentLength !== wOpts.ornamentLength;
      wOpts = { ...wOpts, ...next };
      if (enabled && !destroyed && width > 0 && changed) {
        buildGarland();
      }
    },
    setEnabled(next) {
      const want = Boolean(next);
      if (want === enabled) {
        return;
      }
      enabled = want;
      if (enabled && !destroyed) {
        mount();
      } else {
        unmount();
      }
    },
    destroy() {
      destroyed = true;
      enabled = false;
      unmount();
    },
  };
}

export default { createChromeWinterController };
