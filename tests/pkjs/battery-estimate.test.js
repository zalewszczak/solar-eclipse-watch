const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { estimateBatteryUsage: est, primitiveKinds } = require(path.join(__dirname, '../../src/pkjs/settings/battery-estimate.js'));

// The calibration below is the gabbro (round) one; the square watches scale it down (last test).
const ENV = { round: true, bw: false, avail: {}, primSeq: {}, primKind: {}, aqiPrims: [], issPrims: [], auroraPrims: [] };
const run = (s) => est(s || {}, ENV);
const row = (r, id) => r.rows.find((x) => x.id === id);

test('defaults: a sky with weather, sensors and a minute redraw already cost something ("low", 4 segments)', () => {
  const r = run();
  assert.strictEqual(r.segments, 4);
  assert.strictEqual(r.label, 'low');
  assert.ok(row(r, 'base') && row(r, 'sky') && row(r, 'astronomy_sync'));
  assert.ok(r.total > 25 && r.total < 60);
});

test('sky cost follows the sky mode and the layout', () => {
  const w = row(run({ CONFIG_SKY_MODE: '0' }), 'sky').raw;
  const c = row(run({ CONFIG_SKY_MODE: '1' }), 'sky').raw;
  const sp = row(run({ CONFIG_SKY_MODE: '2' }), 'sky').raw;
  assert.ok(w > c && c > sp);
  assert.ok(row(run({ CONFIG_BOTTOM_STYLE: 'digital' }), 'sky').raw < w);
});

test('smooth hand on shake is free on digital layouts, Planet seek is not', () => {
  const dig = run({ CONFIG_BOTTOM_STYLE: 'grid', CONFIG_SHAKE_ANIM_MODE: '3' });
  assert.ok(!row(dig, 'shake_smooth'));
  assert.ok(row(dig, 'shake_seek'));
});

test('second hand dominates and pushes the estimate to 1 segment', () => {
  const r = run({ CONFIG_SHOW_SECONDS: 'true' });
  assert.strictEqual(r.segments, 1);
  assert.strictEqual(r.rows[0].id, 'seconds');
  assert.ok(r.raw > 100);
  assert.ok(Math.abs(r.rows.reduce((a, x) => a + x.pct, 0) - 100) < 1e-6, 'scaled to 100%');
});

test('rows are sorted from the most taxing', () => {
  const r = run({ CONFIG_SHOW_SECONDS: 'true', CONFIG_HAND_HOUR_OUTLINE_ENABLED: 'true' });
  for (let i = 1; i < r.rows.length; i++) assert.ok(r.rows[i - 1].raw >= r.rows[i].raw);
});

test('battery saver reduces the seconds cost', () => {
  const a = run({ CONFIG_SHOW_SECONDS: 'true' });
  const b = run({ CONFIG_SHOW_SECONDS: 'true', CONFIG_BATTERY_SAVER_ENABLED: 'true' });
  assert.ok(b.raw < a.raw);
});

test('thick outline costs more than thin', () => {
  const thin = run({ CONFIG_HAND_HOUR_OUTLINE_ENABLED: 'true', CONFIG_OUTLINE_ENABLED: '1' });
  const thick = run({ CONFIG_HAND_HOUR_OUTLINE_ENABLED: 'true', CONFIG_OUTLINE_ENABLED: '2' });
  assert.ok(row(thick, 'hand_outline').raw > row(thin, 'hand_outline').raw);
});

test('shorter refresh interval costs more', () => {
  const slow = run({ CONFIG_UPDATE_MINS: '180' });
  const fast = run({ CONFIG_UPDATE_MINS: '15' });
  assert.ok(fast.raw > slow.raw);
});

test('hourly vibration adds a row', () => {
  const r = run({ CONFIG_HOURLY_VIBE_MODE: '1', CONFIG_HOURLY_VIBE_START_TIME: '08:00', CONFIG_HOURLY_VIBE_END_TIME: '20:00' });
  assert.ok(r.rows.some((x) => /vib/i.test(x.id)));
});

test('segment thresholds', () => {
  const f = (t) => (t < 20 ? 5 : t < 40 ? 4 : t < 60 ? 3 : t < 80 ? 2 : 1);
  assert.strictEqual(f(19.9), 5);
  assert.strictEqual(f(20), 4);
  assert.strictEqual(f(79.9), 2);
  assert.strictEqual(f(80), 1);
  const r = run({ CONFIG_SHOW_SECONDS: 'true' });
  assert.strictEqual(r.segments, f(r.total));
});

test('primitiveKinds classifies primitives', () => {
  const k = primitiveKinds({});
  assert.ok(k && typeof k === "object");
});

test('seconds always carry at least 60% of the total', () => {
  const heavy = { CONFIG_SHOW_SECONDS: 'true', CONFIG_HAND_HOUR_OUTLINE_ENABLED: 'true', CONFIG_HAND_MIN_OUTLINE_ENABLED: 'true',
    CONFIG_HAND_HOUR_TRANSLUCENT: 'true', CONFIG_UPDATE_MINS: '15', CONFIG_OUTLINE_ENABLED: '2', CONFIG_USE_CUSTOM_BG: 'true', CONFIG_BG_TRANSLUCENT: 'true' };
  const r = run(heavy);
  assert.ok(row(r, 'seconds').pct >= 59.99, String(row(r, 'seconds').pct));
  const c = run({ CONFIG_SHOW_SECONDS: 'true' });
  assert.ok(row(c, 'seconds').pct >= 59.99);
});

test('smooth second hand on shake with the second hand off only costs the animation time, not a live second hand', () => {
  const off = run({ CONFIG_SHAKE_ANIM_MODE: '1' });
  assert.ok(row(off, 'shake_smooth'));
  assert.ok(!row(off, 'seconds'));
  assert.ok(!off.secondsLive);
});

test('startup hand animation is listed on its own (Eclipz has no complication flip)', () => {
  assert.ok(row(run({ CONFIG_STARTUP_CLOCK_ANIM_MODE: '1' }), 'startup_hands'));
  assert.ok(!row(run({ CONFIG_STARTUP_CLOCK_ANIM_MODE: '0' }), 'startup_hands'));
});

test('digital layouts have no hands but still pay for live seconds', () => {
  const r = run({ CONFIG_BOTTOM_STYLE: 'digital', CONFIG_SHOW_SECONDS: 'true' });
  assert.ok(row(r, 'seconds'));
  assert.ok(!row(r, 'hand_outline'));
});

test('Eclipz sky features add their own rows', () => {
  const r = run({ CONFIG_SHOW_FLIGHTS: 'true', CONFIG_SHOW_ISS: 'true', CONFIG_SHOW_MAJOR_STARS: 'true', CONFIG_SKY_MODE: '0' });
  ['flights', 'iss', 'stars', 'sky'].forEach((id) => assert.ok(row(r, id), id));
  assert.ok(!row(run({ CONFIG_SHOW_FLIGHTS: 'false' }), 'flights'));
});

test('battery saver off adds a penalty of a noticeable share of battery life', () => {
  const on = run({ CONFIG_BATTERY_SAVER_ENABLED: 'true' });
  const off = run({ CONFIG_BATTERY_SAVER_ENABLED: 'false' });
  assert.ok(!row(on, 'no_saver'));
  assert.ok(row(off, 'no_saver'));
  const d = off.reduction - on.reduction;
  assert.ok(d > 6 && d < 15, String(d));
});

test('battery life reduction: seconds 50-65%, never reaches 100%, row cuts add up', () => {
  const sec = run({ CONFIG_SHOW_SECONDS: 'true' });
  assert.ok(sec.reduction > 50 && sec.reduction < 65, String(sec.reduction));
  assert.ok(run().reduction < 35);
  const sum = sec.rows.reduce((a, x) => a + x.cut, 0);
  assert.ok(Math.abs(sum - sec.reduction) < 1e-6);
  const huge = est({ CONFIG_SHOW_SECONDS: 'true', CONFIG_UPDATE_MINS: '5', CONFIG_OUTLINE_ENABLED: '2' }, ENV);
  assert.ok(huge.reduction < 100);
});

test('emery, flint and diorite show about 50% where gabbro shows about 70% for the same load', () => {
  const heavy = { CONFIG_SHOW_SECONDS: 'true', CONFIG_BATTERY_SAVER_ENABLED: 'false', CONFIG_SHAKE_ANIM_MODE: '1' };
  const round = est(heavy, ENV);
  const square = est(heavy, Object.assign({}, ENV, { round: false }));
  assert.ok(Math.abs(square.reduction / round.reduction - 5 / 7) < 1e-9);
  assert.ok(square.reduction < round.reduction);
  assert.ok(square.reduction > 35 && square.reduction < 60, String(square.reduction));
  const sumCuts = square.rows.reduce((a, r) => a + r.cut, 0);
  assert.ok(Math.abs(sumCuts - square.reduction) < 1e-6);
});
