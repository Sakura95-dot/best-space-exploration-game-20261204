// The world: ship physics, scanning, salvage, collisions, the mission clock
// and the survey log. No drawing here — render.js paints this state.
import {
  BODIES, WORLD_W, WORLD_H, FUEL_MAX, HULL_MAX, THRUST, DRAG,
  SCAN_RANGE, SCAN_TIME, MISSION_SECONDS, START_FUEL, SALVAGE_COUNT,
  SALVAGE_HULL_KITS, SALVAGE_POD_FUEL, SALVAGE_POD_CREDITS,
  SALVAGE_KIT_HULL, SALVAGE_KIT_CREDITS,
  creditsFor,
} from './config.js';
import { range } from './random.js';

export const EVENT_SCANNED = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_COMPLETE = 16;

export function createWorld(rnd) {
  const state = {
    ship: { x: WORLD_W / 2, y: WORLD_H / 2 + 260, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    fuel: START_FUEL,
    hull: HULL_MAX,
    credits: 0,
    cargo: {}, // resource -> amount banked
    scanned: {}, // body id -> true
    discoveries: 0,
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    log: [],
    scan: null, // { bodyId, progress } while a scan is running
    scanFlash: 0, // seconds since a scan completed (for the ring effect)
    lastScanned: null,
    targetId: null, // body the player clicked to navigate to
    over: false,
    complete: false,
    salvage: [],
    stars: [],
    nebulas: [],
    message: '',
    messageUntil: 0,
  };

  function log(text) {
    const t = Math.max(0, Math.floor(state.elapsed));
    const mm = String(Math.floor(t / 60)).padStart(2, '0');
    const ss = String(t % 60).padStart(2, '0');
    state.log.unshift(`T+${mm}:${ss}  ${text}`);
    if (state.log.length > 9) state.log.length = 9;
  }

  function scatterSky() {
    state.stars = [];
    for (let i = 0; i < 520; i++) {
      state.stars.push({
        x: rnd() * WORLD_W, y: rnd() * WORLD_H,
        r: range(rnd, 0.6, 2.1), tw: range(rnd, 0, Math.PI * 2),
        warm: rnd() < 0.25,
      });
    }
    state.nebulas = [];
    const hues = [[38, 90, 160], [120, 60, 140], [10, 110, 130], [200, 70, 90]];
    for (let i = 0; i < 9; i++) {
      const h = hues[i % hues.length];
      state.nebulas.push({
        x: rnd() * WORLD_W, y: rnd() * WORLD_H,
        r: range(rnd, 260, 520), color: `rgba(${h[0]}, ${h[1]}, ${h[2]}, 0.10)`,
      });
    }
  }

  function scatterSalvage() {
    state.salvage = [];
    for (let i = 0; i < SALVAGE_COUNT; i++) {
      let x = 0; let y = 0; let ok = false;
      while (!ok) {
        x = range(rnd, 200, WORLD_W - 200);
        y = range(rnd, 200, WORLD_H - 200);
        ok = BODIES.every((b) => Math.hypot(x - b.x, y - b.y) > b.r + 120);
      }
      const kind = i < SALVAGE_HULL_KITS ? 'hull' : 'pod';
      state.salvage.push({ x, y, kind, taken: false, bob: range(rnd, 0, Math.PI * 2) });
    }
  }

  function reset() {
    state.ship = { x: WORLD_W / 2, y: WORLD_H / 2 + 260, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false };
    state.fuel = START_FUEL;
    state.hull = HULL_MAX;
    state.credits = 0;
    state.cargo = {};
    state.scanned = {};
    state.discoveries = 0;
    state.timeLeft = MISSION_SECONDS;
    state.elapsed = 0;
    state.log = [];
    state.scan = null;
    state.scanFlash = 0;
    state.lastScanned = null;
    state.targetId = null;
    state.over = false;
    state.complete = false;
    state.message = '';
    state.messageUntil = 0;
    scatterSalvage();
    log('Launch from Meridian Station. Chart the Reach — scan all 10 sites before the window closes.');
    log('Tip: thrust with WASD or arrows. Click a planet to set a nav target. E scans when close.');
  }

  function bodyById(id) {
    return BODIES.find((b) => b.id === id);
  }

  function nearestScannable() {
    const s = state.ship;
    let best = null; let bestD = Infinity;
    for (const b of BODIES) {
      if (b.kind === 'station' || state.scanned[b.id]) continue;
      const d = Math.hypot(s.x - b.x, s.y - b.y) - b.r;
      if (d < SCAN_RANGE && d < bestD) { best = b; bestD = d; }
    }
    return best;
  }

  function finishScan(body) {
    state.scanned[body.id] = true;
    state.discoveries += 1;
    state.lastScanned = body;
    state.scanFlash = 0.0001;
    const gained = creditsFor(body.resource, body.amount);
    state.credits += gained;
    state.cargo[body.resource] = (state.cargo[body.resource] ?? 0) + body.amount;
    log(`Scanned ${body.name} — ${body.amount} ${body.resource} banked (+${gained} cr).`);
    log(body.blurb);
    if (state.discoveries >= 9) {
      state.complete = true;
      log('All 10 sites charted. The Reach is mapped — return to Meridian Station, Surveyor.');
      return EVENT_SCANNED | EVENT_COMPLETE;
    }
    return EVENT_SCANNED;
  }

  function step(dt, input, idle) {
    if (idle) {
      // Title screen: the ship drifts in a slow holding pattern for the backdrop.
      const s = state.ship;
      s.angle += dt * 0.25;
      s.x = WORLD_W / 2 + Math.cos(s.angle) * 220;
      s.y = WORLD_H / 2 + 260 + Math.sin(s.angle) * 120;
      return 0;
    }
    if (state.over || state.complete) return 0;
    let events = 0;
    const s = state.ship;

    state.elapsed += dt;
    state.timeLeft = Math.max(0, MISSION_SECONDS - state.elapsed);
    if (state.scanFlash > 0) state.scanFlash += dt;

    // Thrust: one axis at a time, fuel burns while thrusting.
    const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    s.thrusting = (ax !== 0 || ay !== 0) && state.fuel > 0;
    if (s.thrusting) {
      const len = Math.hypot(ax, ay) || 1;
      s.vx += (ax / len) * THRUST * dt;
      s.vy += (ay / len) * THRUST * dt;
      s.angle = Math.atan2(ay, ax);
      state.fuel = Math.max(0, state.fuel - dt * 2.4);
    }
    s.vx *= (1 - DRAG * dt);
    s.vy *= (1 - DRAG * dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.x = Math.max(30, Math.min(WORLD_W - 30, s.x));
    s.y = Math.max(30, Math.min(WORLD_H - 30, s.y));
    if ((s.x === 30 || s.x === WORLD_W - 30) && Math.abs(s.vx) > 4) s.vx *= -0.4;
    if ((s.y === 30 || s.y === WORLD_H - 30) && Math.abs(s.vy) > 4) s.vy *= -0.4;

    // Docking at Meridian Station refuels and repairs.
    const station = BODIES[0];
    const dStation = Math.hypot(s.x - station.x, s.y - station.y);
    if (dStation < station.r + 40 && (state.fuel < FUEL_MAX || state.hull < HULL_MAX)) {
      state.fuel = Math.min(FUEL_MAX, state.fuel + dt * 30);
      state.hull = Math.min(HULL_MAX, state.hull + dt * 12);
      if (state.fuel >= FUEL_MAX && state.hull >= HULL_MAX && !state.message) {
        log('Docked at Meridian Station — tanks full, hull patched.');
        state.message = 'Refuelled & repaired';
        state.messageUntil = state.elapsed + 2;
      }
    }

    // Collisions: a hard hit on a body bounces the ship and dents the hull.
    for (const b of BODIES) {
      if (b.kind === 'station') continue;
      const d = Math.hypot(s.x - b.x, s.y - b.y);
      if (d < b.r + 14) {
        const nx = (s.x - b.x) / (d || 1);
        const ny = (s.y - b.y) / (d || 1);
        const speed = Math.hypot(s.vx, s.vy);
        s.x = b.x + nx * (b.r + 15);
        s.y = b.y + ny * (b.r + 15);
        s.vx = nx * Math.abs(speed) * 0.55;
        s.vy = ny * Math.abs(speed) * 0.55;
        if (speed > 90) {
          state.hull = Math.max(0, state.hull - 12);
          log(`Hull scrape on ${b.name} — hull ${Math.round(state.hull)}%. Ease off the throttle.`);
          events |= EVENT_HIT;
        }
      }
    }

    // Salvage: fly through a pickup to collect it. Fuel pods top up the
    // tanks; hull patch kits bolt fresh plating over the dents.
    for (const pod of state.salvage) {
      if (pod.taken) continue;
      if (Math.hypot(s.x - pod.x, s.y - pod.y) < 26) {
        pod.taken = true;
        if (pod.kind === 'hull') {
          state.hull = Math.min(HULL_MAX, state.hull + SALVAGE_KIT_HULL);
          state.credits += SALVAGE_KIT_CREDITS;
          log(`Hull patch kit fitted: +${SALVAGE_KIT_HULL} hull, +${SALVAGE_KIT_CREDITS} cr.`);
        } else {
          state.credits += SALVAGE_POD_CREDITS;
          state.fuel = Math.min(FUEL_MAX, state.fuel + SALVAGE_POD_FUEL);
          log(`Salvage pod recovered: +${SALVAGE_POD_CREDITS} cr, +${SALVAGE_POD_FUEL} fuel.`);
        }
        events |= EVENT_PICKUP;
      }
    }

    // Scanning: hold E (or Space) near an unscanned body.
    if (input.scan) {
      const body = nearestScannable();
      if (body) {
        if (!state.scan || state.scan.bodyId !== body.id) state.scan = { bodyId: body.id, progress: 0 };
        state.scan.progress += dt / SCAN_TIME;
        if (state.scan.progress >= 1) {
          state.scan = null;
          events |= finishScan(body);
        }
      } else if (state.scan) {
        state.scan = null;
      }
    } else if (state.scan) {
      state.scan = null;
    }

    if (state.hull <= 0) {
      state.over = true;
      log('Hull failure. The Wayfarer is adrift — mission over.');
      return events | EVENT_OVER;
    }
    if (state.timeLeft <= 0) {
      state.over = true;
      log('Survey window closed. Time ran out over the Reach.');
      return events | EVENT_OVER;
    }
    if (state.fuel <= 0 && Math.hypot(s.vx, s.vy) < 8 && dStation > station.r + 200) {
      state.over = true;
      log('Out of fuel, adrift far from Meridian. Mission over.');
      return events | EVENT_OVER;
    }
    return events;
  }

  scatterSky();
  reset();
  return { state, reset, step, log, bodyById, nearestScannable };
}
