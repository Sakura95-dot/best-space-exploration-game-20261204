// The renderer: starfield, planets, the Wayfarer, the HUD, the survey log
// and the title / pause / end screens. Everything is drawn, nothing is an image.
import { BODIES, WORLD_W, WORLD_H, FUEL_MAX, HULL_MAX } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_COMPLETE = 4;

const PANEL = 'rgba(8, 14, 26, 0.82)';
const PANEL_EDGE = 'rgba(140, 190, 255, 0.28)';
const INK = '#dfe9f5';
const DIM = '#8fa3bd';
const ACCENT = '#ffd166';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let view = { w: 1280, h: 720, dpr: 1 };
  let camera = { x: WORLD_W / 2, y: WORLD_H / 2 };
  let snapped = false; // first paint snaps the camera onto the ship (matters for staged shots)

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    view = { w: window.innerWidth, h: window.innerHeight, dpr };
    canvas.width = Math.round(view.w * dpr);
    canvas.height = Math.round(view.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function screenToWorld(sx, sy) {
    return { x: camera.x - view.w / 2 + sx, y: camera.y - view.h / 2 + sy };
  }

  function worldToScreen(x, y) {
    return { x: x - camera.x + view.w / 2, y: y - camera.y + view.h / 2 };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBackground(state, now) {
    const g = ctx.createLinearGradient(0, 0, 0, view.h);
    g.addColorStop(0, '#050914');
    g.addColorStop(0.55, '#0a1024');
    g.addColorStop(1, '#0d0a1e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);

    // Nebulas drift slowly against the camera (parallax 0.25).
    for (const n of state.nebulas) {
      const p = worldToScreen(n.x * 0.25 + camera.x * 0.75, n.y * 0.25 + camera.y * 0.75);
      const rg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, n.r);
      rg.addColorStop(0, n.color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(p.x - n.r, p.y - n.r, n.r * 2, n.r * 2);
    }

    // Stars twinkle.
    for (const s of state.stars) {
      const p = worldToScreen(s.x, s.y);
      if (p.x < -4 || p.x > view.w + 4 || p.y < -4 || p.y > view.h + 4) continue;
      const a = 0.45 + 0.4 * Math.sin(now / 700 + s.tw);
      ctx.fillStyle = s.warm ? `rgba(255, 226, 180, ${a})` : `rgba(210, 230, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBody(state, b, now) {
    const p = worldToScreen(b.x, b.y);
    if (p.x < -b.r - 220 || p.x > view.w + b.r + 220 || p.y < -b.r - 220 || p.y > view.h + b.r + 220) return;
    const scanned = state.scanned[b.id];
    const targeted = state.targetId === b.id;

    // Atmosphere glow.
    const glow = ctx.createRadialGradient(p.x, p.y, b.r * 0.8, p.x, p.y, b.r * 1.7);
    glow.addColorStop(0, b.color + '44');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, b.r * 1.7, 0, Math.PI * 2);
    ctx.fill();

    if (b.kind === 'belt') {
      // The Shattered Belt: a ring of rocks around an empty centre.
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * Math.PI * 2 + (i * 0.37);
        const rr = b.r * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.7)));
        const rx = p.x + Math.cos(a) * rr;
        const ry = p.y + Math.sin(a) * rr * 0.9;
        ctx.fillStyle = i % 3 ? '#8a8378' : '#6e675e';
        ctx.beginPath();
        ctx.arc(rx, ry, 3 + (i % 4), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.kind === 'anomaly') {
      // The Whisper Signal: pulsing concentric rings.
      const pulse = (now / 900) % 1;
      for (let k = 0; k < 3; k++) {
        const rr = b.r * (0.4 + ((pulse + k / 3) % 1) * 1.4);
        ctx.strokeStyle = `rgba(232, 230, 255, ${0.5 * (1 - ((pulse + k / 3) % 1))})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#f4f2ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Planet or station: shaded sphere with surface marks.
      const body = ctx.createRadialGradient(p.x - b.r * 0.35, p.y - b.r * 0.4, b.r * 0.1, p.x, p.y, b.r);
      body.addColorStop(0, lighten(b.color, 70));
      body.addColorStop(0.55, b.color);
      body.addColorStop(1, darken(b.color, 55));
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(p.x, p.y, b.r, 0, Math.PI * 2);
      ctx.fill();

      if (b.kind === 'planet') {
        // Surface bands / craters, seeded by position so they never move.
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, b.r, 0, Math.PI * 2);
        ctx.clip();
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 5;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.arc(p.x + ((k - 1) * b.r * 0.5), p.y + ((k % 2) - 0.5) * b.r * 0.7, b.r * 0.75, Math.PI * 0.15, Math.PI * 0.85);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        for (let k = 0; k < 5; k++) {
          const cx = p.x + Math.sin(k * 12.9898 + b.x) * b.r * 0.6;
          const cy = p.y + Math.cos(k * 7.233 + b.y) * b.r * 0.55;
          ctx.beginPath();
          ctx.arc(cx, cy, b.r * (0.07 + (k % 3) * 0.03), 0, Math.PI * 2);
          ctx.fill();
        }
        if (b.id === 'halcyon') {
          // Halcyon's ring.
          ctx.strokeStyle = 'rgba(232, 205, 140, 0.75)';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, b.r * 1.55, b.r * 0.38, -0.35, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        // Meridian Station: docking ring and spokes.
        ctx.strokeStyle = '#cfe8ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, b.r * 0.62, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.x - b.r, p.y);
        ctx.lineTo(p.x + b.r, p.y);
        ctx.moveTo(p.x, p.y - b.r);
        ctx.lineTo(p.x, p.y + b.r);
        ctx.stroke();
        ctx.fillStyle = '#eaf6ff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Nav-target ring and scan-range ring.
    if (targeted) {
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, b.r + 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (state.scan && state.scan.bodyId === b.id) {
      const prog = state.scan.progress;
      ctx.strokeStyle = '#7dffb0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, b.r + 26, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      ctx.stroke();
    }

    // Label: name, resource, and a check once scanned.
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const labelY = p.y + b.r + 22;
    ctx.fillStyle = scanned ? '#7dffb0' : INK;
    ctx.fillText(`${scanned ? '✓ ' : ''}${b.name}`, p.x, labelY);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = DIM;
    const dist = Math.round(Math.hypot(state.ship.x - b.x, state.ship.y - b.y));
    ctx.fillText(scanned ? `${b.resource} charted` : `${b.resource} · ${dist} km`, p.x, labelY + 16);
  }

  function drawSalvage(state, now) {
    for (const pod of state.salvage) {
      if (pod.taken) continue;
      const p = worldToScreen(pod.x, pod.y + Math.sin(now / 500 + pod.bob) * 4);
      // Fuel pods are gold rings; hull patch kits are green squares, so a
      // damaged ship can tell at a glance which pickup it is steering for.
      const kit = pod.kind === 'hull';
      ctx.strokeStyle = kit ? '#7dffb0' : '#ffd166';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      if (kit) ctx.rect(p.x - 8, p.y - 8, 16, 16);
      else ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = kit ? '#7dffb0' : '#ffd166';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+', p.x, p.y + 4);
    }
  }

  function drawShip(state, now) {
    const s = state.ship;
    const p = worldToScreen(s.x, s.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(s.angle + Math.PI / 2);
    // Engine flame while thrusting.
    if (s.thrusting) {
      const fl = 14 + Math.sin(now / 40) * 6;
      const fg = ctx.createLinearGradient(0, 10, 0, 10 + fl);
      fg.addColorStop(0, '#ffd166');
      fg.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-5, 10);
      ctx.lineTo(0, 10 + fl);
      ctx.lineTo(5, 10);
      ctx.closePath();
      ctx.fill();
    }
    // The Wayfarer: a swept survey hull with a teal stripe.
    ctx.fillStyle = '#e8eef7';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(10, 10);
    ctx.lineTo(4, 6);
    ctx.lineTo(-4, 6);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2ec4b6';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(4, 4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, -4, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Scan flash ring when a scan lands.
    if (state.scanFlash > 0 && state.scanFlash < 1.2 && state.lastScanned) {
      const lp = worldToScreen(state.lastScanned.x, state.lastScanned.y);
      ctx.strokeStyle = `rgba(125, 255, 176, ${1 - state.scanFlash / 1.2})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, state.lastScanned.r + state.scanFlash * 160, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Nav line to the target body.
    if (state.targetId) {
      const b = BODIES.find((x) => x.id === state.targetId);
      if (b) {
        const tp = worldToScreen(b.x, b.y);
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(tp.x, tp.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  function bar(x, y, w, h, frac, color, bg) {
    ctx.fillStyle = bg;
    roundRect(x, y, w, h, h / 2);
    ctx.fill();
    if (frac > 0) {
      ctx.fillStyle = color;
      roundRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
      ctx.fill();
    }
  }

  function drawHud(state, screen) {
    // Top bar.
    ctx.fillStyle = PANEL;
    ctx.fillRect(0, 0, view.w, 54);
    ctx.strokeStyle = PANEL_EDGE;
    ctx.beginPath();
    ctx.moveTo(0, 54.5);
    ctx.lineTo(view.w, 54.5);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText('ASTRA SURVEY', 16, 23);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = DIM;
    ctx.fillText('SS Wayfarer · the Veridian Reach', 16, 41);

    const fuelX = view.w - 700;
    ctx.fillStyle = DIM;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText('FUEL', fuelX, 22);
    bar(fuelX + 44, 12, 140, 12, state.fuel / FUEL_MAX, state.fuel < 25 ? '#ff6b5e' : '#2ec4b6', 'rgba(255,255,255,0.12)');
    ctx.fillStyle = INK;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`${Math.round(state.fuel)}%`, fuelX + 192, 22);

    ctx.fillStyle = DIM;
    ctx.fillText('HULL', fuelX, 44);
    bar(fuelX + 44, 34, 140, 12, state.hull / HULL_MAX, state.hull < 30 ? '#ff6b5e' : '#8fd3ff', 'rgba(255,255,255,0.12)');
    ctx.fillStyle = INK;
    ctx.fillText(`${Math.round(state.hull)}%`, fuelX + 192, 44);

    ctx.textAlign = 'right';
    ctx.fillStyle = ACCENT;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(`${state.credits} cr`, view.w - 250, 23);
    ctx.fillStyle = INK;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`Discoveries  ${state.discoveries} / 9`, view.w - 250, 41);
    const t = Math.max(0, Math.ceil(state.timeLeft));
    const mm = String(Math.floor(t / 60));
    const ss = String(t % 60).padStart(2, '0');
    ctx.fillStyle = state.timeLeft < 60 ? '#ff6b5e' : INK;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(`T-${mm}:${ss}`, view.w - 16, 23);
    ctx.fillStyle = DIM;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('survey window', view.w - 16, 41);
    ctx.textAlign = 'left';

    // Survey log, bottom-left.
    const logW = 430;
    const logH = 24 + state.log.length * 18 + 10;
    const logY = view.h - logH - 14;
    ctx.fillStyle = PANEL;
    roundRect(14, logY, logW, logH, 10);
    ctx.fill();
    ctx.strokeStyle = PANEL_EDGE;
    roundRect(14, logY, logW, logH, 10);
    ctx.stroke();
    ctx.fillStyle = ACCENT;
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('SURVEY LOG', 28, logY + 20);
    ctx.font = '12.5px system-ui, sans-serif';
    state.log.forEach((line, i) => {
      ctx.fillStyle = i === 0 ? INK : DIM;
      ctx.fillText(line, 28, logY + 42 + i * 18, logW - 28);
    });

    // Controls hint, bottom-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = DIM;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — thrust    E — scan    Click — set nav target', view.w - 16, view.h - 34);
    ctx.fillText('P — pause    M — mute    Dock at Meridian Station to refuel', view.w - 16, view.h - 16);
    ctx.textAlign = 'left';

    // Scan progress banner.
    if (state.scan) {
      const b = BODIES.find((x) => x.id === state.scan.bodyId);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dffb0';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(`Scanning ${b.name}… ${Math.round(state.scan.progress * 100)}%`, view.w / 2, 84);
      ctx.textAlign = 'left';
    }
    if (state.message && state.elapsed < state.messageUntil) {
      ctx.textAlign = 'center';
      ctx.fillStyle = ACCENT;
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(state.message, view.w / 2, 84);
      ctx.textAlign = 'left';
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(4, 8, 16, 0.55)';
      ctx.fillRect(0, 0, view.w, view.h);
      overlay('PAUSED', 'Press P or click to keep flying.');
    }
  }

  function overlay(title, sub) {
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText(title, view.w / 2, view.h / 2 - 8);
    ctx.fillStyle = DIM;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(sub, view.w / 2, view.h / 2 + 26);
    ctx.textAlign = 'left';
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(4, 8, 16, 0.45)';
    ctx.fillRect(0, 0, view.w, view.h);
    // A panel behind the title block so planet labels never cross the text.
    ctx.fillStyle = 'rgba(5, 9, 20, 0.55)';
    roundRect(view.w / 2 - 470, view.h / 2 - 185, 940, 300, 16);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = ACCENT;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('A SURVEY GAME IN THE VERIDIAN REACH', view.w / 2, view.h / 2 - 148);
    ctx.fillStyle = INK;
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.fillText('ASTRA SURVEY', view.w / 2, view.h / 2 - 84);
    ctx.fillStyle = DIM;
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Pilot the SS Wayfarer. Chart all 10 sites before the survey window closes.', view.w / 2, view.h / 2 - 48);
    ctx.fillText('Scan planets, bank resources, mind your fuel — and dock at Meridian Station to refuel.', view.w / 2, view.h / 2 - 22);
    ctx.fillStyle = INK;
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — thrust      E — scan      Click a planet — set nav target      P — pause', view.w / 2, view.h / 2 + 22);
    const blink = Math.sin(Date.now() / 350) > -0.2;
    if (blink) {
      ctx.fillStyle = '#7dffb0';
      ctx.font = '700 19px system-ui, sans-serif';
      ctx.fillText('Press SPACE or click to launch', view.w / 2, view.h / 2 + 66);
    }
    if (best > 0) {
      ctx.fillStyle = DIM;
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(`Best survey so far: ${best} credits`, view.w / 2, view.h / 2 + 100);
    }
    ctx.textAlign = 'left';
  }

  function drawEnd(state, complete, best) {
    ctx.fillStyle = 'rgba(4, 8, 16, 0.6)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = 'rgba(5, 9, 20, 0.95)';
    roundRect(view.w / 2 - 470, view.h / 2 - 165, 940, 250, 16);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = complete ? '#7dffb0' : '#ff8a7a';
    ctx.font = '800 46px system-ui, sans-serif';
    ctx.fillText(complete ? 'THE REACH IS MAPPED' : 'MISSION OVER', view.w / 2, view.h / 2 - 96);
    ctx.fillStyle = INK;
    ctx.font = '18px system-ui, sans-serif';
    const cargoLines = Object.entries(state.cargo).map(([k, v]) => `${v} ${k}`).join('  ·  ') || 'No cargo banked.';
    ctx.fillText(`Discoveries: ${state.discoveries} / 9      Credits: ${state.credits}      Best: ${best}`, view.w / 2, view.h / 2 - 56);
    ctx.fillStyle = DIM;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(cargoLines, view.w / 2, view.h / 2 - 28);
    if (complete) ctx.fillText('Every site in the Veridian Reach now bears your name, Surveyor.', view.w / 2, view.h / 2 + 2);
    else ctx.fillText('The Reach keeps its secrets — for now. Fly again and finish the chart.', view.w / 2, view.h / 2 + 2);
    const blink = Math.sin(Date.now() / 350) > -0.2;
    if (blink) {
      ctx.fillStyle = '#7dffb0';
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText('Press SPACE or click to fly again', view.w / 2, view.h / 2 + 48);
    }
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best) {
    const now = performance.now();
    const s = state.ship;
    const tx = Math.max(view.w / 2, Math.min(WORLD_W - view.w / 2, s.x));
    const ty = Math.max(view.h / 2, Math.min(WORLD_H - view.h / 2, s.y));
    if (!snapped) {
      camera.x = tx;
      camera.y = ty;
      snapped = true;
    } else {
      camera.x += (tx - camera.x) * 0.12;
      camera.y += (ty - camera.y) * 0.12;
    }

    drawBackground(state, now);
    for (const b of BODIES) drawBody(state, b, now);
    drawSalvage(state, now);
    drawShip(state, now);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else drawHud(state, screen);
    if (screen === SCREEN_OVER) drawEnd(state, false, best);
    if (screen === SCREEN_COMPLETE) drawEnd(state, true, best);
  }

  return { draw, resize, screenToWorld, worldToScreen, view: () => view };
}

function lighten(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + amt);
  const g = Math.min(255, ((n >> 8) & 255) + amt);
  const b = Math.min(255, (n & 255) + amt);
  return `rgb(${r},${g},${b})`;
}

function darken(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - amt);
  const g = Math.max(0, ((n >> 8) & 255) - amt);
  const b = Math.max(0, (n & 255) - amt);
  return `rgb(${r},${g},${b})`;
}
