// Helpers for reading Pebble plugin sources (docs: developer.repebble.com/guides/plugins/preview): shapes, series
// and a "ask once, wait for the first answer" subscription.
var permissions = require('../settings/permissions');

function hasApi() {
  try { return typeof Pebble !== 'undefined' && typeof Pebble.subscribeToSource === 'function'; } catch (e) { return false; }
}

// numericValue / shortText -> number (Fahrenheit becomes Celsius when asked for)
function numberOf(payloads, asCelsius) {
  if (!payloads) return null;
  var nv = payloads.numericValue;
  if (nv && typeof nv.value === 'number') {
    var v = nv.value;
    if (asCelsius && nv.unit && /F/i.test(nv.unit)) v = (v - 32) * 5 / 9;
    return v;
  }
  var txt = payloads.shortText && payloads.shortText.text;
  if (typeof txt === 'string') {
    var m = /-?[0-9]+(\.[0-9]+)?/.exec(txt);
    if (m) {
      var n = parseFloat(m[0]);
      return (asCelsius && /F\s*$/i.test(txt)) ? (n - 32) * 5 / 9 : n;
    }
  }
  return null;
}

function unitOf(payloads) { return (payloads && payloads.numericValue && payloads.numericValue.unit) || ''; }

function textOf(payloads) {
  if (!payloads) return '';
  var k = payloads.longText || payloads.shortText;
  return (k && typeof k.text === 'string') ? k.text : '';
}

// timestamp shape -> milliseconds (the docs say epoch seconds; a value that is already in ms is kept)
function msOf(v) { return typeof v === 'number' ? (v < 100000000000 ? v * 1000 : v) : null; }
function timestampMs(payloads) { return payloads && payloads.timestamp ? msOf(payloads.timestamp.value) : null; }

// A series property: { start, stepSec, <shape>: { values, unit } } wrapped as "series" (or "series.<shape>").
// -> { startMs, stepMs, unit, values[] } or null. Text values may be strings or { text }.
function seriesOf(payloads, shape) {
  if (!payloads) return null;
  var holder = payloads.series || payloads['series.' + shape] || null;
  var body = holder && (holder[shape] || holder['series.' + shape]) || payloads['series.' + shape] || null;
  if (!holder) holder = payloads;
  if (!body) return null;
  var values = Array.isArray(body) ? body : body.values;
  var start = holder.start !== undefined ? holder.start : (body.start !== undefined ? body.start : payloads.start);
  var step = holder.stepSec !== undefined ? holder.stepSec : (body.stepSec !== undefined ? body.stepSec : payloads.stepSec);
  if (!Array.isArray(values) || typeof start !== 'number' || typeof step !== 'number' || step <= 0) return null;
  return { startMs: msOf(start), stepMs: step * 1000, unit: body.unit || holder.unit || '', values: values };
}

function cell(v, kind) {
  if (v === null || v === undefined) return null;
  if (kind === 'text') { var t = typeof v === 'string' ? v : (v && v.text); return typeof t === 'string' ? t.trim().toLowerCase() : null; }
  var n = typeof v === 'number' ? v : (v && typeof v.value === 'number' ? v.value : null);
  return typeof n === 'number' && !isNaN(n) ? n : null;
}

// value of a series at a time (null outside it or for a missing point). kind: 'num' | 'text'. celsius converts °F.
function valueAt(series, tMs, kind, celsius) {
  if (!series || tMs === null) return null;
  var i = Math.floor((tMs - series.startMs) / series.stepMs + 1e-9);
  if (i < 0 || i >= series.values.length) return null;
  var v = cell(series.values[i], kind || 'num');
  if (v !== null && kind !== 'text' && celsius && /F/i.test(series.unit)) v = (v - 32) * 5 / 9;
  return v;
}

// Asks a source once and hands back the first instance's properties: cb(err, { properties, instances, pluginUuid }).
function readOnce(spec, timeoutMs, permissionKind, cb) {
  if (!hasApi()) return cb(new Error('plugins not available'));
  var done = false, handle = null, timer = null;
  function finish(err, value) {
    if (done) return;
    done = true;
    if (timer) clearTimeout(timer);
    if (handle && typeof handle.unsubscribe === 'function') { try { handle.unsubscribe(); } catch (e) { } }
    cb(err, value);
  }
  timer = setTimeout(function () { finish(new Error('plugin ' + spec.item + ' timed out after ' + Math.round(timeoutMs / 1000) + ' s')); }, timeoutMs);
  try {
    var req = { category: spec.category, item: spec.item, properties: spec.properties,
      onData: function (env) {
        if (permissionKind) permissions.mark(permissionKind, false);
        var inst = env && env.instances && env.instances[0];
        if (!inst || !inst.properties) return finish(new Error('the plugin answered without data'));
        finish(null, { properties: inst.properties, instances: env.instances, pluginUuid: env.pluginUuid });
      },
      onError: function (err) {
        if (permissionKind) permissions.mark(permissionKind, !!err && err.code === 'PERMISSION_DENIED');
        var code = (err && err.code) || 'error', msg = err && err.message ? ' - ' + err.message : '';
        console.log('plugin ' + spec.category + '/' + spec.item + ' error: ' + code + msg);
        finish(new Error('plugin ' + spec.item + ': ' + code + msg));
      } };
    req.limit = 1; // the Android Pebble app answers UNKNOWN to a request without a limit
    if (spec.plugin) req.plugin = spec.plugin;
    handle = Pebble.subscribeToSource(req);
    if (done && handle && typeof handle.unsubscribe === 'function') { try { handle.unsubscribe(); } catch (e) { } }
  } catch (e) {
    finish(e);
  }
}

module.exports = { hasApi: hasApi, numberOf: numberOf, unitOf: unitOf, textOf: textOf, timestampMs: timestampMs, msOf: msOf,
  seriesOf: seriesOf, valueAt: valueAt, readOnce: readOnce };
