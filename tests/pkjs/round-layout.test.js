// Round-specific wiring: the fisheye sky setting, the settings blob length that the watch asserts, and the
// permission explanations in package.json.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '../..');

function codecOn(platformName, store, fn) {
  const code = `
    const store = ${JSON.stringify(store)};
    global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] };
    global.Pebble = { getActiveWatchInfo: () => ({ platform: ${JSON.stringify(platformName)} }) };
    const c = require(${JSON.stringify(path.join(ROOT, 'src/pkjs/settings/settings-codecs.js'))});
    console.log(JSON.stringify(${fn}));`;
  return JSON.parse(execFileSync(process.execPath, ['-e', code], { encoding: 'utf8' }).trim().split('\n').pop());
}

test('fisheye sky: on by default, stored per platform', () => {
  assert.strictEqual(codecOn('gabbro', {}, 'c.fisheyeSkyCode()'), 1);
  assert.strictEqual(codecOn('gabbro', { CONFIG_FISHEYE_SKY_R: 'false' }, 'c.fisheyeSkyCode()'), 0);
  // emery has its own (unused) copy and does not read the gabbro key
  assert.strictEqual(codecOn('emery', { CONFIG_FISHEYE_SKY_R: 'false' }, 'c.fisheyeSkyCode()'), 1);
});

test('settings blob length matches the watch-side assert', () => {
  const enc = fs.readFileSync(path.join(ROOT, 'src/pkjs/comms/message-encoder.js'), 'utf8');
  const i = enc.indexOf("dict['SETTINGS_U8_BLOB'] = [");
  const body = enc.slice(i, enc.indexOf('];', i));
  const n = (body.match(/& 255/g) || []).length;
  const dec = fs.readFileSync(path.join(ROOT, 'src/c/comms/comms_decoder.c'), 'utf8');
  const len = parseInt(/#define SETTINGS_BLOCK_LEN\s+(\d+)/.exec(dec)[1], 10);
  assert.strictEqual(n, len);
});

test('every declared permission carries an explanation', () => {
  const perms = require(path.join(ROOT, 'package.json')).pebble.usesPermissions;
  const names = perms.map(p => (typeof p === 'string' ? p : p.name));
  for (const need of ['Location', 'Calendar', 'ReadMusic', 'Internet']) assert.ok(names.includes(need), need);
  for (const p of perms) assert.ok(typeof p === 'object' && String(p.reason || '').length > 10, JSON.stringify(p));
});

test('round: left/right edge groups ignore "Side complications"; square still honours it', () => {
  const st = { CONFIG_BOTTOM_STYLE: 'digital', CONFIG_DIGITAL_SIDES: 'none' };
  assert.strictEqual(codecOn('gabbro', st, "c.dualContextVisible('left', 'left')"), true);
  assert.strictEqual(codecOn('gabbro', st, "c.dualContextVisible('right', 'right')"), true);
  assert.strictEqual(codecOn('emery', st, "c.dualContextVisible('left', 'left')"), false);
});

test('round C layout: corner slots exist on round and digital corners follow the side mode', () => {
  const slot = fs.readFileSync(path.join(ROOT, 'src/c/features/feature_slot.h'), 'utf8');
  assert.match(slot, /#define FEATURES_MAX_SLOTS 12/);
  const lay = fs.readFileSync(path.join(ROOT, 'src/c/features/feature_layout.c'), 'utf8');
  assert.match(lay, /if \(!left_on\) state->slots\[SLOT_CORNER_TL\]/);
  assert.match(lay, /if \(!right_on\) state->slots\[SLOT_CORNER_TR\]/);
  // grid: 2 lines each on top, bottom and both sides; big digital: 3 on top and bottom
  assert.match(lay, /round_corner_slot\(state, SLOT_CORNER_TL, 0, 40, RSLOT_CENTER\)/);
  assert.match(lay, /round_edge_slot\(state, SLOT_RIGHT_L2, 7, 130, RSLOT_RIGHT\)/);
});
