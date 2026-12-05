// Staged scenes for screenshots: ?shot=start|flight|scan|complete (with &seed=N)
// stages a fixed moment, paints it twice and sets window.__shotReady.
// These scenes are the game's own code running — no mock frames.
import { BODIES } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_COMPLETE } from './render.js';

function placeNear(world, bodyId, dx, dy) {
  const b = BODIES.find((x) => x.id === bodyId);
  world.state.ship.x = b.x + dx;
  world.state.ship.y = b.y + dy;
  world.state.ship.vx = 40;
  world.state.ship.vy = -20;
  world.state.ship.angle = Math.atan2(dy, dx) + Math.PI;
  world.state.ship.thrusting = true;
  world.state.targetId = bodyId;
  return b;
}

export function stageShot(name, world) {
  const st = world.state;
  if (name === 'start') {
    return { screen: SCREEN_TITLE, best: 128 };
  }
  if (name === 'flight') {
    world.reset();
    st.elapsed = 96;
    st.timeLeft = 420 - 96;
    st.credits = 214;
    st.cargo = { Titanium: 42, 'Water Ice': 55 };
    st.scanned = { aurelia: true, thalassa: true };
    st.discoveries = 2;
    st.log.unshift('T+01:36  Scanned Thalassa — 55 Water Ice banked (+110 cr).');
    st.log.unshift('T+01:12  Scanned Aurelia — 42 Titanium banked (+126 cr).');
    placeNear(world, 'pyra', -260, 120);
    st.ship.angle = Math.atan2(-120, 260);
    return { screen: SCREEN_PLAY, best: 128 };
  }
  if (name === 'scan') {
    world.reset();
    st.elapsed = 214;
    st.timeLeft = 420 - 214;
    st.credits = 486;
    st.cargo = { Titanium: 42, 'Water Ice': 55, 'Helium-3': 47 };
    st.scanned = { aurelia: true, thalassa: true, pyra: true };
    st.discoveries = 3;
    const b = placeNear(world, 'nocturne', -150, 60);
    st.ship.angle = Math.atan2(-60, 150);
    st.scan = { bodyId: 'nocturne', progress: 0.62 };
    st.log.unshift('T+03:34  Scanning Nocturne… hold steady, Surveyor.');
    st.log.unshift('T+03:02  Scanned Pyra — 47 Helium-3 banked (+235 cr).');
    st.log.unshift('T+01:36  Scanned Thalassa — 55 Water Ice banked (+110 cr).');
    void b;
    return { screen: SCREEN_PLAY, best: 486 };
  }
  if (name === 'complete') {
    world.reset();
    st.elapsed = 342;
    st.timeLeft = 78;
    st.credits = 812;
    st.cargo = { Titanium: 71, 'Water Ice': 86, 'Helium-3': 105, 'Bio Samples': 38, Xenocrystals: 64, 'Data Cores': 70 };
    for (const b of BODIES) if (b.kind !== 'station') st.scanned[b.id] = true;
    st.discoveries = 9;
    st.complete = true;
    st.lastScanned = BODIES.find((x) => x.id === 'whisper');
    st.scanFlash = 0.4;
    placeNear(world, 'whisper', -200, 80);
    st.ship.thrusting = false;
    st.log.unshift('T+05:42  Scanned The Whisper Signal — 70 Data Cores banked (+560 cr).');
    st.log.unshift('T+05:42  All 10 sites charted. The Reach is mapped.');
    return { screen: SCREEN_COMPLETE, best: 812 };
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
