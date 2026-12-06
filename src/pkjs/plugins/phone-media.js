// Phone battery ("phone" plugin, item "phone_state") and music ("music" plugin, item "track") for the predefined
// features. Only subscribed while a feature on the watch actually uses them (setNeeds).
//
// The public guide names phone_state.battery_level but documents no music properties, and music is Android-only. So
// nothing here is hard-wired to one spelling: every field is found by a loose name match on what the plugin sends,
// and status() reports what was found so a mismatch is visible on the settings page.
var permissions = require('../settings/permissions');
var calendar = require('./calendar-source');

var POS_DRIFT_PUSH_S = 4;                   // push a position update when the watch's own estimate is this far off
var DEBOUNCE_MS = 600;

var needs = { phone: false, music: false, calendar: false };
var calTimer = null;
var phoneSub = null, musicSub = null;
var pushFn = null;
var timer = null;

var phone = { pct: 255, charging: 0 };
var phoneStatus = { state: 'off', message: '' };
var music = { state: 0, pos: 0, dur: 0, title: '', artist: '', sentAt: 0, sentPos: 0, sentState: -1, sentTitle: null };
var musicStatus = { state: 'off', message: '', props: [] };

function hasApi() {
  try { return typeof Pebble !== 'undefined' && typeof Pebble.subscribeToSource === 'function'; } catch (e) { return false; }
}
function pickKey(keys, re, notRe) {
  for (var i = 0; i < keys.length; i++) if (re.test(keys[i]) && !(notRe && notRe.test(keys[i]))) return keys[i];
  return null;
}
function num(p) { return (p && p.numericValue && typeof p.numericValue.value === 'number') ? p.numericValue.value : null; }
// Tolerant reader for the battery level: the iOS and Android phone plugins may wrap the number differently
// (numericValue, a bare number, a numeric string, another shape holding value/percent/level, a nested object).
function numAny(p, depth) {
  if (p === null || p === undefined) return null;
  if (typeof p === 'number') return isNaN(p) ? null : p;
  if (typeof p === 'string') { var f = parseFloat(p); return isNaN(f) ? null : f; }
  if (typeof p !== 'object' || (depth || 0) > 3) return null;
  var n = num(p); if (n !== null) return n;
  var pref = ['value', 'percent', 'percentage', 'level', 'fraction', 'ratio', 'current', 'text'];
  var i, r;
  for (i = 0; i < pref.length; i++) if (p[pref[i]] !== undefined) { r = numAny(p[pref[i]], (depth || 0) + 1); if (r !== null) return r; }
  for (var k in p) if (p.hasOwnProperty(k) && p[k] && typeof p[k] === 'object') { r = numAny(p[k], (depth || 0) + 1); if (r !== null) return r; }
  return null;
}
function text(p) {
  if (!p) return '';
  if (p.shortText && typeof p.shortText.text === 'string') return p.shortText.text;
  if (p.longText && typeof p.longText.text === 'string') return p.longText.text;
  return '';
}
function bool(p) { return (p && p.boolean && typeof p.boolean.value === 'boolean') ? p.boolean.value : null; }

// ---- wire blocks ------------------------------------------------------------------------------------------------

function infoBytes() {
  var pos = Math.max(0, Math.min(65535, Math.round(music.pos)));
  var dur = Math.max(0, Math.min(65535, Math.round(music.dur)));
  return [music.state & 255, pos & 255, pos >> 8, dur & 255, dur >> 8];
}

// ---- pushing ---------------------------------------------------------------------------------------------------

function pushNow() {
  timer = null;
  if (!pushFn) return;
  // Phone battery and the track title are slot text now: the callback re-sends the layout and slot table
  // together with whatever this dict holds (the playback position snapshot).
  var dict = {};
  if (needs.music) {
    dict.MEDIA_INFO = infoBytes();
    music.sentAt = Date.now(); music.sentPos = music.pos; music.sentState = music.state; music.sentTitle = music.title;
  }
  try { pushFn(dict); } catch (e) { console.log('eclipz: phone/media push failed - ' + e.message); }
}
function schedulePush() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(pushNow, DEBOUNCE_MS);
}
// ---- phone battery ---------------------------------------------------------------------------------------------

function onPhone(env) {
  var inst = env && env.instances && env.instances[0];
  var props = (inst && inst.properties) || {};
  var keys = Object.keys(props);
  var kLevel = pickKey(keys, /batt.*(level|pct|percent|charge)|^battery$|level/i, /charging/i) || pickKey(keys, /batt/i, /charg(ing|e_?state)/i);
  var kChg = pickKey(keys, /charging|plugged|power.?connected|is.?charg/i);
  var v = kLevel ? num(props[kLevel]) : null;
  if (v === null && kLevel) { var t = parseFloat(text(props[kLevel])); if (!isNaN(t)) v = t; }
  if (v === null && kLevel) v = numAny(props[kLevel]);
  if (v === null && !kLevel) {   // no recognisable name: take the first property that reads as a 0..100 (or 0..1) number
    for (var ki = 0; ki < keys.length && v === null; ki++) {
      if (/charg|plug|power|state|status/i.test(keys[ki])) continue;
      var cand = numAny(props[keys[ki]]);
      if (cand !== null && cand >= 0 && cand <= 100) { v = cand; kLevel = keys[ki]; }
    }
  }
  var pct = 255;
  if (v !== null && !isNaN(v)) {
    if (v > 0 && v <= 1 && Math.floor(v) !== v) v = v * 100;
    pct = Math.max(0, Math.min(100, Math.round(v)));
  }
  var chg = 0;
  if (kChg) { var b = bool(props[kChg]); chg = (b !== null ? b : (num(props[kChg]) > 0)) ? 1 : 0; }
  phoneStatus = pct === 255
    ? { state: 'nodata', message: 'The phone plugin did not report a battery level (properties: ' + keys.join(', ') + ').' }
    : { state: 'ok', message: '' };
  if (pct !== phone.pct || chg !== phone.charging) { phone.pct = pct; phone.charging = chg; schedulePush(); }
}

// ---- music -----------------------------------------------------------------------------------------------------

function stateOf(props, keys) {
  var kPlaying = pickKey(keys, /is.?playing|^playing$/i);
  if (kPlaying) { var b = bool(props[kPlaying]); if (b !== null) return b ? 1 : 2; }
  var kState = pickKey(keys, /play.*(state|status)|^(state|status)$|playback|transport/i);
  if (kState) {
    var s = text(props[kState]).toLowerCase();
    if (s) return /play/.test(s) ? 1 : 2;
    var n = num(props[kState]);
    if (n !== null) return n === 1 || n === 3 ? 1 : 2; // Android PlaybackState: 3 = playing; tolerate 1
    var bb = bool(props[kState]);
    if (bb !== null) return bb ? 1 : 2;
  }
  return 1;   // a track is reported but no recognisable state: assume it is playing
}

function onMusic(env) {
  var inst = env && env.instances && env.instances[0];
  if (!inst) {
    music.state = 0; music.pos = 0; music.dur = 0; music.title = ''; music.artist = '';
    musicStatus = { state: 'ok', message: 'Nothing is playing right now.', props: [] };
    schedulePush();
    return;
  }
  var props = inst.properties || {};
  var keys = Object.keys(props);
  var kTitle = pickKey(keys, /title|track|song/i, /artist|album|number|count|id$/i) || pickKey(keys, /name/i, /artist|album|player|app/i);
  var kArtist = pickKey(keys, /artist|author/i);
  var kPos = pickKey(keys, /position|elapsed|progress|current/i, /duration|total|length/i);
  var kDur = pickKey(keys, /duration|length|total/i);
  var title = kTitle ? text(props[kTitle]) : '', artist = kArtist ? text(props[kArtist]) : '';
  var pos = kPos ? num(props[kPos]) : null, dur = kDur ? num(props[kDur]) : null;
  var ms = (dur !== null && dur > 36000) || (dur === null && pos !== null && pos > 36000);
  if (ms) { if (pos !== null) pos /= 1000; if (dur !== null) dur /= 1000; }
  music.state = stateOf(props, keys);
  music.title = title; music.artist = artist;
  music.pos = pos !== null && pos >= 0 ? pos : 0;
  music.dur = dur !== null && dur > 0 ? dur : 0;

  musicStatus = { state: 'ok', props: keys, message: (title || artist) ? '' : 'The music plugin sent a track but no title was found (properties: ' + keys.join(', ') + ').' };

  // Only push when something visible changed; a moving position alone is extrapolated on the watch.
  var expected = music.sentPos + (music.sentState === 1 ? (Date.now() - music.sentAt) / 1000 : 0);
  var drift = Math.abs(music.pos - expected);
  if (music.state !== music.sentState || title !== music.sentTitle || drift >= POS_DRIFT_PUSH_S) schedulePush();
}

// ---- subscriptions ---------------------------------------------------------------------------------------------

function subscribePhone() {
  if (phoneSub) return;
  if (!hasApi()) { phoneStatus = { state: 'unsupported', message: 'This Pebble app version has no plugin support.' }; return; }
  phoneStatus = { state: 'waiting', message: 'Waiting for the phone plugin...' };
  try {
    phoneSub = Pebble.subscribeToSource({
      category: 'phone', item: 'phone_state', limit: 1,
      onData: function (env) { permissions.mark('phone', false); try { onPhone(env); } catch (e) { console.log('eclipz: phone battery parse failed - ' + e.message); } },
      onError: function (err) {
        permissions.mark('phone', !!err && err.code === 'PERMISSION_DENIED');
        phoneStatus = { state: 'error', message: 'Phone plugin error' + (err && err.code ? ' (' + err.code + ')' : '') + '.' };
        if (phone.pct !== 255) { phone.pct = 255; schedulePush(); }
      }
    });
  } catch (e) { phoneSub = null; phoneStatus = { state: 'error', message: 'Could not subscribe to the phone plugin: ' + e.message }; }
}
function subscribeMusic() {
  if (musicSub) return;
  if (!hasApi()) { musicStatus = { state: 'unsupported', message: 'This Pebble app version has no plugin support.', props: [] }; return; }
  musicStatus = { state: 'waiting', message: 'Waiting for the music plugin (Android only)...', props: [] };
  try {
    musicSub = Pebble.subscribeToSource({
      category: 'music', item: 'track', limit: 1,
      onData: function (env) { permissions.mark('music', false); try { onMusic(env); } catch (e) { console.log('eclipz: music parse failed - ' + e.message); } },
      onError: function (err) {
        var code = err && err.code;
        permissions.mark('music', code === 'PERMISSION_DENIED');
        musicStatus = { state: 'error', props: [], message: code === 'PERMISSION_DENIED'
          ? 'Music access was denied. Allow it for the plugin in the Pebble app (music works on Android only).'
          : 'Music plugin error' + (code ? ' (' + code + ')' : '') + '. Music works on Android only.' };
        music.state = 0; schedulePush();
      }
    });
  } catch (e) { musicSub = null; musicStatus = { state: 'error', props: [], message: 'Could not subscribe to the music plugin: ' + e.message }; }
}
function drop(sub) { if (sub && typeof sub.unsubscribe === 'function') { try { sub.unsubscribe(); } catch (e) { } } }

// Called whenever the set of features changes: which of the two sources the watch's features use.
function setNeeds(n) {
  var wantPhone = !!(n && n.phone), wantMusic = !!(n && n.music);
  if (wantPhone && !phoneSub) subscribePhone();
  if (!wantPhone && phoneSub) { drop(phoneSub); phoneSub = null; phone = { pct: 255, charging: 0 }; phoneStatus = { state: 'off', message: '' }; }
  if (wantMusic && !musicSub) subscribeMusic();
  if (!wantMusic && musicSub) { drop(musicSub); musicSub = null; musicStatus = { state: 'off', message: '', props: [] }; }
  var wantCal = !!(n && n.calendar);
  if (wantCal !== needs.calendar) {
    calendar.addListener('slots', function () { schedulePush(); scheduleCalendarTick(); });
    calendar.need('slots', wantCal);
    if (!wantCal && calTimer) { clearTimeout(calTimer); calTimer = null; }
  }
  needs = { phone: wantPhone, music: wantMusic, calendar: wantCal };
  if (wantCal) scheduleCalendarTick();
}

// The shown event changes when it ends (or one comes within 24 h), so re-send at the latest every hour.
function scheduleCalendarTick() {
  if (calTimer) clearTimeout(calTimer);
  var now = Date.now(), ev = calendar.nextEvent(now);
  var delay = ev && ev.end - now < 3600000 ? ev.end - now + 1000 : 3600000;
  calTimer = setTimeout(function () { calTimer = null; if (needs.calendar) { schedulePush(); scheduleCalendarTick(); } }, Math.max(5000, delay));
}

// The primitive ids (corner + edge bytes as sent to the watch) decide what is needed.
function needsFromPrimitiveIds(ids, PRIM, aux) {
  var phoneIds = [PRIM.PRIM_PHONE_ICON, PRIM.PRIM_PHONE_BATTERY_TEXT];
  var musicIds = [PRIM.PRIM_MEDIA_STATE_ICON, PRIM.PRIM_MEDIA_PROGRESS_BAR,
    PRIM.PRIM_MEDIA_TITLE_TEXT, PRIM.PRIM_MEDIA_ELAPSED_TEXT];
  var n = { phone: false, music: false, calendar: false };
  for (var i = 0; i < ids.length; i++) {
    if (phoneIds.indexOf(ids[i]) >= 0) n.phone = true;
    if (musicIds.indexOf(ids[i]) >= 0) n.music = true;
    // Calendar events travel as plugin-text slots 12-14.
    if (ids[i] === PRIM.PRIM_PLUGIN_TEXT && aux && aux[i] >= 12 && aux[i] <= 15) n.calendar = true;
  }
  return n;
}

function init(pushCb) { pushFn = pushCb; }

function fill(dict) {
  if (needs.music) {
    dict['MEDIA_INFO'] = infoBytes();
  }
}

// What the phone slots need: battery state and the track text, as the phone last reported them.
function phoneState() { return { pct: needs.phone ? phone.pct : 255, charging: needs.phone ? phone.charging : 0 }; }
// The event the calendar complications show: { state: calendar plugin state, event: {start, end, title} or null }.
function calendarInfo() {
  if (!needs.calendar) return { state: 'off', event: null };
  return { state: calendar.status().state, event: calendar.nextEvent(Date.now()) };
}
function musicText() { return { state: needs.music ? music.state : 0, title: needs.music ? music.title : '', artist: needs.music ? music.artist : '' }; }

module.exports = {
  init: init, setNeeds: setNeeds, needsFromPrimitiveIds: needsFromPrimitiveIds, fill: fill,
  phoneState: phoneState, musicText: musicText, calendarInfo: calendarInfo,
  status: function () { return { phone: phoneStatus, music: musicStatus }; },
  // exposed for tests
  _onMusic: onMusic, _onPhone: onPhone
};
