// settings page: Pebble plugins (HTML + client script)
var esc = require('./config-template').esc;

function catalogueOf(current) {
  var c = current && current.pluginCatalogue;
  if (!c || typeof c !== 'object') {
    return { status: 'unsupported', sources: [], message: 'Plugins are not enabled: this version of the Pebble app does not support plugins.' };
  }
  return c;
}

// The 12 plugin slots are shared by every platform (a Time 2, a Round 2 and a B&W watch each have their own
// complications, but one slot table). Which slots the OTHER platforms' saved settings still point at: the page only
// sees the current platform's fields, so without this the cleanup that frees unused slots wiped the slot keys the
// other platforms use and their plugin complications showed dashes after switching back.
var PRIM_PLUGIN_TEXT = require('./primitive-ids-generated').PRIM_PLUGIN_TEXT;
function otherPlatformSlotsInUse(suffix) {
  var used = [], i;
  for (i = 0; i < 12; i++) used.push(false);
  try {
    var n = localStorage.length;
    if (typeof n !== 'number' || typeof localStorage.key !== 'function') return used;
    for (var k = 0; k < n; k++) {
      var key = localStorage.key(k) || '';
      if (key.indexOf('CONFIG_') !== 0) continue;
      var owner = /_R$/.test(key) ? '_R' : (/_BW$/.test(key) ? '_BW' : '');
      if (owner === (suffix || '')) continue;
      var base = key.replace(/_(R|BW)$/, ''), v = localStorage.getItem(key);
      if (/_CUSTOM_PRIMS(_ANALOG|_DIGITAL)?$/.test(base)) {
        String(v || '').split(',').forEach(function (entry) {
          var parts = entry.split(':'), id = parseInt(parts[0], 10), aux = parseInt(parts[1], 10);
          if (id === PRIM_PLUGIN_TEXT && aux >= 0 && aux < 12) used[aux] = true;
        });
      } else if (/(_CONTENT|_CONTENT_ANALOG|_CONTENT_DIGITAL|_SHAKE|CORNER_(TL|TR|BL|BR))$/.test(base)) {
        var c = parseInt(v, 10);
        if (c >= 200 && c < 212) used[c - 200] = true;
      }
    }
  } catch (e) { }
  return used;
}

function weatherSourceHtml(current) {
  var cat = catalogueOf(current);
  var ok = cat.status === 'ok';
  var stored = String(current.weatherSource || 'plugin');
  if (!/^plugin(:\S+)?$/.test(stored)) stored = 'plugin';   // an old "Open-Meteo" choice now means the Pebble app's weather
  var providers = (cat.weatherProviders || []).slice();
  var opts = '<option value="plugin"' + (stored === 'plugin' ? ' selected' : '') + '>Pebble app weather (default)</option>';
  var known = false;
  providers.forEach(function (p) {
    var v = 'plugin:' + p.uuid;
    if (v === stored) known = true;
    opts += '<option value="' + esc(v) + '"' + (v === stored ? ' selected' : '') + '>' + esc(p.name) + ' (plugin)</option>';
  });
  if (stored.indexOf('plugin:') === 0 && !known) opts += '<option value="' + esc(stored) + '" selected>Selected plugin (not installed)</option>';
  var extras = cat.extras || {};
  var extrasLine = (extras.atmosphere || extras.air_quality || extras.space || extras.aircraft)
    ? '<span style="color:#3fa34d;">&#10003; Installed: ' + esc(extras.atmosphere || extras.air_quality || extras.space || extras.aircraft) + '</span>'
    : '<span style="color:#d9822b;">Not installed: the sky clouds, pressure, air quality, aurora, ISS and flights show N/A.</span>';
  return '' +
'    <div class="weather-plugin-note">' +
'      <b>Weather comes from Pebble plugins.</b> This watchface has no weather service, API key or account of its own, so there is nothing to enter here. ' +
'      Choose the weather plugin and your weather location in the Pebble app (Settings &rarr; Weather) or below; ' +
'      any access data, API key, unit or location setting of a weather service belongs to that plugin\'s own settings, and missing or wrong values are for its provider to fix.' +
'    </div>' +
'    <div class="field-label-row"><label for="weatherSource" style="margin-top:10px;">Weather plugin</label><button type="button" class="help-btn" onclick="toggleHelp(\'help-weatherSource\')">?</button></div>' +
'    <select id="weatherSource" data-stored="' + esc(stored) + '"' + (ok ? '' : ' disabled') + '>' + opts + '</select>' +
'    <div class="help" id="help-weatherSource" style="display:none;">The plugin supplies the temperature, high/low, condition, UV, rain chance, humidity, wind, sunrise/sunset and the hourly and daily forecasts (the complications, forecast icons, border ring and rain outlook). The watchface reads these values and does not fetch weather itself. If the plugin has no hourly rain chance yet, the rain outlook falls back to the day\'s chance.</div>' +
'    <div class="help" style="margin-top:8px;"><b>Optional extras plugin</b> ("Modern extras"): cloud cover (also drawn in the sky), pressure and its trend, dew point, detailed conditions such as fog and thunder, air quality, aurora Kp, ISS passes and nearby flights. ' + extrasLine + '</div>' +
(ok ? '' : '    <div class="help" id="pluginNotice" style="margin-top:6px; color:#d9822b;">' + esc(cat.message || 'Plugins are not enabled.') + ' Weather needs plugins: update the Pebble app and turn plugins on.</div>');
}

function pluginScript(current, platformSuffix) {
  var cat = catalogueOf(current);
  var slots = [];
  for (var i = 0; i < 12; i++) slots.push(typeof (current.pluginSlots || [])[i] === 'string' ? current.pluginSlots[i] : '');
  return '' +
'var PLUGIN_INFO = ' + JSON.stringify({ status: cat.status, message: cat.message || '', sources: cat.sources || [], extras: cat.extras || {}, installed: cat.installed || [] }) + ';\n' +
'var PLUGIN_SLOTS = ' + JSON.stringify(slots) + ';\n' +
'var PLUGIN_CONTENT_FIRST = 200, PLUGIN_SLOT_COUNT = 12;\n' +
'var PLUGIN_CAN_SCROLL = ' + (platformSuffix === '_BW' ? 'false' : 'true') + ';\n' +
'var PLUGIN_OTHER_USED = ' + JSON.stringify(otherPlatformSlotsInUse(platformSuffix)) + ';\n' +
'var MEDIA_STATUS = ' + JSON.stringify(current.mediaStatus || {}).replace(/</g, '\\u003c') + ';\n' +
'var LIVE_MODE = ' + (current.liveMode ? 'true' : 'false') + ';\n' +
'var PREFERENCES = ' + JSON.stringify(current.preferences || { available: false, units: null, complications: null }).replace(/</g, '\\u003c') + ';\n' +
'function pluginsAvailable() { return PLUGIN_INFO.status === "ok" && PLUGIN_INFO.sources.length > 0; }\n' +
'function pluginUnavailableText() {\n' +
'  if (PLUGIN_INFO.status !== "ok") return PLUGIN_INFO.message || "Plugins are not enabled.";\n' +
'  return PLUGIN_INFO.sources.length ? "No free plugin slot (12 at most): remove a plugin complication first." : "No plugin provides data right now.";\n' +
'}\n' +
'function pluginKeyParts(key) {\n' +
'  var p = String(key || "").split("|");\n' +
'  if (p.length < 4) return null;\n' +
'  var prop = p.slice(3).join("|"), idx = 0, part = 1, pm = /^(.*)~([0-9])$/.exec(prop);\n' +
'  if (pm) { prop = pm[1]; part = parseInt(pm[2], 10); }\n' +
'  var m = /^(.*)#([0-9]+)$/.exec(prop);\n' +
'  if (m) { prop = m[1]; idx = parseInt(m[2], 10); }\n' +
'  return { plugin: p[0], category: p[1], item: p[2], property: prop, index: idx, part: part };\n' +
'}\n' +
'function pluginSourceByKey(key) {\n' +
'  var kp = pluginKeyParts(key);\n' +
'  if (!kp) return null;\n' +
'  for (var i = 0; i < PLUGIN_INFO.sources.length; i++) {\n' +
'    var s = PLUGIN_INFO.sources[i];\n' +
'    if (s.category === kp.category && s.item === kp.item && s.property === kp.property && (!kp.plugin || s.plugin === kp.plugin)) return s;\n' +
'  }\n' +
'  return null;\n' +
'}\n' +
'function pluginSourceSplits(src) { return src.shapes.indexOf("longText") !== -1; }\n' +
'var PLUGIN_SCROLL_PART = 9;\n' +
'function pluginIndexSuffix(key) {\n' +
'  var kp = pluginKeyParts(key);\n' +
'  return kp ? ((kp.index > 0 ? " #" + (kp.index + 1) : "") + (kp.part > 1 ? " (line " + kp.part + ")" : "")) : "";\n' +
'}\n' +
'function pluginHumanize(s) { return String(s || "").replace(/[_-]+/g, " ").replace(/^\\s*[a-z]/, function (c) { return c.toUpperCase(); }); }\n' +
'function pluginSlotOf(key) { return PLUGIN_SLOTS.indexOf(key); }\n' +
'function pluginSourceLabel(src) { return src.pluginName + " \\u2013 " + src.category + "/" + src.item + ": " + src.label; }\n' +
'function pluginIsTextSlot(slot) { return typeof PLUGIN_SLOTS[slot] === "string" && PLUGIN_SLOTS[slot].indexOf("text|") === 0; }\n' +
'function pluginTextOfSlot(slot) { return pluginIsTextSlot(slot) ? PLUGIN_SLOTS[slot].slice(5) : ""; }\n' +
'function pluginAllocTextSlot(text) {\n' +
'  var used = pluginSlotsInUse();\n' +
'  for (var i = 0; i < PLUGIN_SLOT_COUNT; i++) if (!PLUGIN_SLOTS[i]) { PLUGIN_SLOTS[i] = "text|" + text; return i; }\n' +
'  for (i = 0; i < PLUGIN_SLOT_COUNT; i++) if (!used[i]) { PLUGIN_SLOTS[i] = "text|" + text; return i; }\n' +
'  return -1;\n' +
'}\n' +
'function pluginSlotLabel(slot) {\n' +
'  if (pluginIsTextSlot(slot)) return pluginTextOfSlot(slot);\n' +
'  var key = PLUGIN_SLOTS[slot];\n' +
'  if (!key) return "Plugin " + (slot + 1);\n' +
'  var src = pluginSourceByKey(key);\n' +
'  if (src) return src.label + pluginIndexSuffix(key);\n' +
'  var kp = pluginKeyParts(key);\n' +
'  return (kp && !kp.plugin) ? pluginHumanize(kp.property) + pluginIndexSuffix(key) : "(unavailable)";\n' +
'}\n' +
'function pluginSlotsInUse() {\n' +
'  var used = {};\n' +
'  for (var oi = 0; oi < PLUGIN_SLOT_COUNT; oi++) if (PLUGIN_OTHER_USED[oi]) used[oi] = true;\n' +
'  var els = document.querySelectorAll("input, select");\n' +
'  for (var i = 0; i < els.length; i++) {\n' +
'    var id = els[i].id || "";\n' +
'    if (id.indexOf("CustomPrims") !== -1) {\n' +
'      var items = composerParse(els[i].value);\n' +
'      for (var j = 0; j < items.length; j++) if (items[j].id === PRIM_PLUGIN_TEXT_ID) used[items[j].aux] = true;\n' +
'    } else if (/(Content|Shake|^corner(TL|TR|BL|BR))$/.test(id)) {\n' +
'      var n = parseInt(els[i].value, 10);\n' +
'      if (n >= PLUGIN_CONTENT_FIRST && n < PLUGIN_CONTENT_FIRST + PLUGIN_SLOT_COUNT) used[n - PLUGIN_CONTENT_FIRST] = true;\n' +
'    }\n' +
'  }\n' +
'  if (typeof COMPOSER !== "undefined" && COMPOSER.items) {\n' +
'    for (var k = 0; k < COMPOSER.items.length; k++) if (COMPOSER.items[k].id === PRIM_PLUGIN_TEXT_ID) used[COMPOSER.items[k].aux] = true;\n' +
'  }\n' +
// The other layout's complications are parked in DUAL_CONTEXT_SHADOW (see config-page.js): their plugin slots must not be freed.\n' +
'  if (typeof DUAL_CONTEXT_SHADOW !== "undefined") {\n' +
'    ["analog", "digital"].forEach(function (ctx) {\n' +
'      var bag = DUAL_CONTEXT_SHADOW[ctx] || {};\n' +
'      Object.keys(bag).forEach(function (sid) {\n' +
'        var sval = bag[sid];\n' +
'        if (typeof sval !== "string" || sval === "") return;\n' +
'        if (sid.indexOf("CustomPrims") !== -1) {\n' +
'          var sitems = composerParse(sval);\n' +
'          for (var sj = 0; sj < sitems.length; sj++) if (sitems[sj].id === PRIM_PLUGIN_TEXT_ID) used[sitems[sj].aux] = true;\n' +
'        } else if (/Content$/.test(sid)) {\n' +
'          var sn = parseInt(sval, 10);\n' +
'          if (sn >= PLUGIN_CONTENT_FIRST && sn < PLUGIN_CONTENT_FIRST + PLUGIN_SLOT_COUNT) used[sn - PLUGIN_CONTENT_FIRST] = true;\n' +
'        }\n' +
'      });\n' +
'    });\n' +
'  }\n' +
'  var sel = document.getElementById("slotEditContent");\n' +
'  if (sel && CURRENT_SLOT_KEY) { var sv = parseInt(sel.value, 10); if (sv >= PLUGIN_CONTENT_FIRST && sv < PLUGIN_CONTENT_FIRST + PLUGIN_SLOT_COUNT) used[sv - PLUGIN_CONTENT_FIRST] = true; }\n' +
'  return used;\n' +
'}\n' +
'function pluginAllocSlot(key) {\n' +
'  var existing = pluginSlotOf(key);\n' +
'  if (existing >= 0) return existing;\n' +
'  var used = pluginSlotsInUse(), i;\n' +
'  for (i = 0; i < PLUGIN_SLOT_COUNT; i++) if (!PLUGIN_SLOTS[i]) { PLUGIN_SLOTS[i] = key; return i; }\n' +
'  for (i = 0; i < PLUGIN_SLOT_COUNT; i++) if (!used[i]) { PLUGIN_SLOTS[i] = key; return i; }\n' +
'  return -1;\n' +
'}\n' +
'function pluginGcSlots() {\n' +
'  var used = pluginSlotsInUse();\n' +
'  for (var i = 0; i < PLUGIN_SLOT_COUNT; i++) if (!used[i]) PLUGIN_SLOTS[i] = "";\n' +
'}\n' +
'var PLUGIN_PROV = {};\n' +
'function pluginProvKey(src) { return src.plugin; }\n' +
'function pluginProvLabel(src) { return src.pluginName; }\n' +
'function pluginProviders() {\n' +
'  var out = [], seen = {};\n' +
'  PLUGIN_INFO.sources.forEach(function (src) {\n' +
'    var k = pluginProvKey(src);\n' +
'    if (!seen[k]) { seen[k] = true; out.push({ key: k, label: pluginProvLabel(src) }); }\n' +
'  });\n' +
'  return out;\n' +
'}\n' +
'function pluginProviderOfSlot(slot) {\n' +
'  var key = PLUGIN_SLOTS[slot];\n' +
'  var src = key ? pluginSourceByKey(key) : null;\n' +
'  return src ? pluginProvKey(src) : "";\n' +
'}\n' +
'function pluginDataLabel(src) { return src.item + ": " + src.label; }\n' +

'function pluginProvSelect(dataSel) {\n' +
'  var id = dataSel.id + "Prov";\n' +
'  var prov = document.getElementById(id);\n' +
'  if (!prov) {\n' +
'    prov = document.createElement("select");\n' +
'    prov.id = id;\n' +
'    prov.style.cssText = dataSel.style.cssText || "";\n' +
'    if (dataSel.parentNode && dataSel.parentNode.className.indexOf("composer-row") >= 0) { prov.style.flex = "1 1 100%"; dataSel.style.flex = "1 1 100%"; }\n' +
'    else prov.style.marginBottom = "6px";\n' +
'    dataSel.parentNode.insertBefore(prov, dataSel);\n' +
'    prov.onchange = function () {\n' +
'      PLUGIN_PROV[dataSel.id] = prov.value;\n' +
'      if (dataSel.id === "slotEditContent") { pluginSlotEditProviderChanged(); return; }\n' +
'      pluginRefillData(dataSel);\n' +
'      if (dataSel.onchange) dataSel.onchange();\n' +
'    };\n' +
'  }\n' +
'  return prov;\n' +
'}\n' +
'function pluginFillProvider(dataSel, wantedKey) {\n' +
'  var prov = pluginProvSelect(dataSel), provs = pluginProviders();\n' +
'  var cur = wantedKey || PLUGIN_PROV[dataSel.id] || "";\n' +
'  var ok = provs.some(function (p) { return p.key === cur; });\n' +
'  if (!ok) cur = provs.length ? provs[0].key : "";\n' +
'  PLUGIN_PROV[dataSel.id] = cur;\n' +
'  prov.innerHTML = provs.map(function (p) {\n' +
'    return "<option value=\\"" + esc(p.key) + "\\"" + (p.key === cur ? " selected" : "") + ">" + esc(p.label) + "</option>";\n' +
'  }).join("");\n' +
'  prov.style.display = provs.length ? "" : "none";\n' +
'  prov.disabled = !provs.length;\n' +
'  return cur;\n' +
'}\n' +
'function pluginHideProvider(dataSel) {\n' +
'  var prov = document.getElementById(dataSel.id + "Prov");\n' +
'  if (prov) prov.style.display = "none";\n' +'  var ln = document.getElementById(dataSel.id + "Line");\n' +
'  if (ln) ln.style.display = "none";\n' +
'  var lb = document.getElementById(dataSel.id + "LineScrollBox");\n' +
'  if (lb) lb.style.display = "none";\n' +

'}\n' +
'var PLUGIN_LINE = {};\n' +
'function pluginBaseKey(key) { return String(key || "").replace(/~[0-9]$/, ""); }\n' +
'function pluginPartOfKey(key) { var m = /~([0-9])$/.exec(String(key || "")); return m ? parseInt(m[1], 10) : 1; }\n' +
'function pluginLineOf(dataSelId, baseKey) { return PLUGIN_LINE[dataSelId + "|" + baseKey] || 1; }\n' +
'function pluginNoteWanted(dataSelId, wanted, content) {\n' +
'  if (wanted == null || !/^[0-9]+$/.test(String(wanted))) return;\n' +
'  var slot = parseInt(wanted, 10) - (content ? PLUGIN_CONTENT_FIRST : 0);\n' +
'  var key = PLUGIN_SLOTS[slot];\n' +
'  if (key && key.indexOf("text|") !== 0) PLUGIN_LINE[dataSelId + "|" + pluginBaseKey(key)] = pluginPartOfKey(key);\n' +
'}\n' +
'function pluginOptValue(dataSelId, baseKey, i, content) {\n' +
'  var part = pluginLineOf(dataSelId, baseKey);\n' +
'  var slot = pluginSlotOf(part > 1 ? baseKey + "~" + part : baseKey);\n' +
'  if (slot >= 0) return String(content ? PLUGIN_CONTENT_FIRST + slot : slot);\n' +
'  if (i >= 0) return (content ? "plug:" : "c") + i + (part > 1 ? "~" + part : "");\n' +
'  var bslot = pluginSlotOf(baseKey);\n' +
'  return bslot >= 0 ? String(content ? PLUGIN_CONTENT_FIRST + bslot : bslot) : null;\n' +
'}\n' +
'function pluginMarkPartSlots(seen, baseKey) {\n' +
'  [1, 2, 3, PLUGIN_SCROLL_PART].forEach(function (part) { var ps = pluginSlotOf(part > 1 ? baseKey + "~" + part : baseKey); if (ps >= 0) seen[ps] = true; });\n' +
'}\n' +
'function pluginLineSelect(dataSel) {\n' +
'  var id = dataSel.id + "Line";\n' +
'  var line = document.getElementById(id);\n' +
'  if (!line) {\n' +
'    line = document.createElement("select");\n' +
'    line.id = id;\n' +
'    line.style.cssText = dataSel.style.cssText || "";\n' +
'    if (dataSel.parentNode && dataSel.parentNode.className.indexOf("composer-row") >= 0) line.style.flex = "1 1 100%";\n' +
'    else line.style.marginTop = "6px";\n' +
'    line.innerHTML = "<option value=\\"1\\">Show line 1 of the text</option><option value=\\"2\\">Show line 2 of the text</option><option value=\\"3\\">Show line 3 of the text</option>";\n' +
'    line.style.display = "none";\n' +
'    line.onchange = function () { pluginLineChanged(dataSel); };\n' +
'    dataSel.parentNode.insertBefore(line, dataSel.nextSibling);\n' +
'    if (PLUGIN_CAN_SCROLL) {\n' +
'      var box = document.createElement("div");\n' +
'      box.id = id + "ScrollBox";\n' +
'      box.className = "plugin-scroll-box";\n' +
'      if (dataSel.parentNode && dataSel.parentNode.className.indexOf("composer-row") >= 0) box.style.flex = "1 1 100%";\n' +
'      box.style.display = "none";\n' +
'      box.innerHTML = "<label><input type=\\"checkbox\\" id=\\"" + id + "Scroll\\"> Scroll the whole text on shake</label>" +\n' +
'        "<div class=\\"plugin-scroll-warn\\">&#9888; Works best with a monospaced complication font. The text starts moving 0.7 s after the shake, one character every 0.25 s: set the shake animation duration to 6 s or more for two lines of text, 9 s or more for three.</div>";\n' +
'      line.parentNode.insertBefore(box, line.nextSibling);\n' +
'      box.getElementsByTagName("input")[0].onchange = function () { pluginScrollChanged(dataSel); };\n' +
'    }\n' +
'  }\n' +
'  return line;\n' +
'}\n' +
'function pluginBaseKeyOfValue(dataSel) {\n' +
'  var v = String(dataSel.value || ""), content = dataSel.id === "slotEditContent", m;\n' +
'  if (/^[0-9]+$/.test(v)) {\n' +
'    var key = PLUGIN_SLOTS[parseInt(v, 10) - (content ? PLUGIN_CONTENT_FIRST : 0)];\n' +
'    return (key && key.indexOf("text|") !== 0) ? pluginBaseKey(key) : "";\n' +
'  }\n' +
'  m = /^(?:plug:|c)([0-9]+)/.exec(v);\n' +
'  var src = m ? PLUGIN_INFO.sources[parseInt(m[1], 10)] : null;\n' +
'  return src ? src.key : "";\n' +
'}\n' +
'function pluginSyncLine(dataSel) {\n' +
'  var line = pluginLineSelect(dataSel);\n' +
'  var box = document.getElementById(line.id + "ScrollBox");\n' +
'  var base = dataSel.style.display === "none" || dataSel.disabled ? "" : pluginBaseKeyOfValue(dataSel);\n' +
'  var src = base ? pluginSourceByKey(base) : null;\n' +
'  if (!src || !pluginSourceSplits(src)) { line.style.display = "none"; if (box) box.style.display = "none"; return; }\n' +
'  line.style.display = "";\n' +
'  var part = pluginLineOf(dataSel.id, base), scrolling = part === PLUGIN_SCROLL_PART;\n' +
'  line.value = scrolling ? "1" : String(part);\n' +
'  line.disabled = scrolling;\n' +
'  if (box) { box.style.display = ""; document.getElementById(line.id + "Scroll").checked = scrolling; }\n' +
'}\n' +
'function pluginApplyPart(dataSel, part) {\n' +
'  var line = pluginLineSelect(dataSel), content = dataSel.id === "slotEditContent";\n' +
'  var base = pluginBaseKeyOfValue(dataSel);\n' +
'  if (!base) return;\n' +
'  var slot = pluginAllocSlot(part > 1 ? base + "~" + part : base);\n' +
'  if (slot < 0) { alert(pluginUnavailableText()); pluginSyncLine(dataSel); return; }\n' +
'  PLUGIN_LINE[dataSel.id + "|" + base] = part;\n' +
'  if (dataSel.selectedIndex >= 0) dataSel.options[dataSel.selectedIndex].value = String(content ? PLUGIN_CONTENT_FIRST + slot : slot);\n' +
'  pluginSyncLine(dataSel);\n' +
'  if (dataSel.onchange) dataSel.onchange();\n' +
'}\n' +
'function pluginLineChanged(dataSel) {\n' +
'  pluginApplyPart(dataSel, parseInt(pluginLineSelect(dataSel).value, 10) || 1);\n' +
'}\n' +
// ticking the box resets the line choice to 1 and greys the dropdown out; unticking goes back to line 1
'function pluginScrollChanged(dataSel) {\n' +
'  var line = pluginLineSelect(dataSel);\n' +
'  var on = document.getElementById(line.id + "Scroll").checked;\n' +
'  pluginApplyPart(dataSel, on ? PLUGIN_SCROLL_PART : 1);\n' +
'}\n' +
'function pluginParamOptions(providerKey, dataSelId) {\n' +
'  var out = [], seen = {};\n' +
'  PLUGIN_INFO.sources.forEach(function (src, i) {\n' +
'    pluginMarkPartSlots(seen, src.key);\n' +
'    if (providerKey && pluginProvKey(src) !== providerKey) return;\n' +
'    out.push({ value: pluginOptValue(dataSelId, src.key, i, false), label: pluginDataLabel(src) });\n' +
'  });\n' +
'  for (var s = 0; s < PLUGIN_SLOT_COUNT; s++) {\n' +
'    var skey = PLUGIN_SLOTS[s];\n' +
'    if (!skey || seen[s] || skey.indexOf("text|") === 0 || pluginPartOfKey(skey) > 1) continue;\n' +
'    var ssrc = pluginSourceByKey(skey);\n' +
'    if (ssrc) { if (!providerKey || pluginProvKey(ssrc) === providerKey) out.push({ value: pluginOptValue(dataSelId, skey, -1, false) || String(s), label: pluginDataLabel(ssrc) + pluginIndexSuffix(skey) }); }\n' +
'    else if (!providerKey) out.push({ value: String(s), label: "(unavailable) " + skey.split("|").slice(1).join("/") });\n' +
'  }\n' +
'  return out;\n' +
'}\n' +
'function pluginRefillData(dataSel, wantedValue) {\n' +
'  var cur = PLUGIN_PROV[dataSel.id] || "";\n' +
'  pluginNoteWanted(dataSel.id, wantedValue, false);\n' +
'  var popts = pluginParamOptions(cur, dataSel.id);\n' +
'  dataSel.innerHTML = popts.length ? popts.map(function (o) {\n' +
'    return "<option value=\\"" + o.value + "\\">" + esc(o.label) + "</option>";\n' +
'  }).join("") : "<option value=\\"\\">" + esc(pluginUnavailableText()) + "</option>";\n' +
'  if (wantedValue != null) dataSel.value = wantedValue;\n' +
'  pluginSyncLine(dataSel);\n' +
'}\n' +
'function pluginFillComposerSelect(dataSel, wantedValue) {\n' +
'  var wantedKey = "";\n' +
'  if (wantedValue != null && /^[0-9]+$/.test(wantedValue)) wantedKey = pluginProviderOfSlot(parseInt(wantedValue, 10));\n' +
'  pluginFillProvider(dataSel, wantedKey);\n' +
'  pluginRefillData(dataSel, wantedValue);\n' +
'}\n' +
'function pluginAuxFromValue(value) {\n' +
'  if (value && value.charAt(0) === "c") {\n' +
'    var cparts = value.slice(1).split("~");\n' +
'    var src = PLUGIN_INFO.sources[parseInt(cparts[0], 10)];\n' +
'    return src ? pluginAllocSlot(src.key + (cparts[1] ? "~" + cparts[1] : "")) : -1;\n' +
'  }\n' +
'  var n = parseInt(value, 10);\n' +
'  return isNaN(n) ? -1 : n;\n' +
'}\n' +
'function pluginItemOptionsHtml(selectedContentId) {\n' +
'  var dataSel = document.getElementById("slotEditContent");\n' +
'  if (!pluginsAvailable()) {\n' +
'    if (dataSel) pluginHideProvider(dataSel);\n' +
'    return "<option value=\\"0\\">" + esc(PLUGIN_INFO.status !== "ok" ? "Plugins are not enabled" : "No plugin data available") + "</option>";\n' +
'  }\n' +
'  pluginNoteWanted("slotEditContent", selectedContentId, true);\n' +
'  var sel = parseInt(selectedContentId, 10) - PLUGIN_CONTENT_FIRST;\n' +
'  var wantKey = (sel >= 0 && sel < PLUGIN_SLOT_COUNT) ? pluginProviderOfSlot(sel) : "";\n' +
'  var provKey = dataSel ? pluginFillProvider(dataSel, wantKey) : wantKey;\n' +
'  var html = "", seen = {};\n' +
'  PLUGIN_INFO.sources.forEach(function (src, i) {\n' +
'    pluginMarkPartSlots(seen, src.key);\n' +
'    if (pluginProvKey(src) !== provKey) return;\n' +
'    var value = pluginOptValue("slotEditContent", src.key, i, true);\n' +
'    html += "<option value=\\"" + value + "\\"" + (String(selectedContentId) === value ? " selected" : "") + ">" + esc(pluginDataLabel(src)) + "</option>";\n' +
'  });\n' +
'  for (var xs = 0; xs < PLUGIN_SLOT_COUNT; xs++) {\n' +
'    var xkey = PLUGIN_SLOTS[xs];\n' +
'    if (!xkey || seen[xs] || xkey.indexOf("text|") === 0 || pluginPartOfKey(xkey) > 1) continue;\n' +
'    var xsrc = pluginSourceByKey(xkey);\n' +
'    if (!xsrc || pluginProvKey(xsrc) !== provKey) continue;\n' +
'    var xval = pluginOptValue("slotEditContent", xkey, -1, true) || String(PLUGIN_CONTENT_FIRST + xs);\n' +
'    html += "<option value=\\"" + xval + "\\"" + (String(selectedContentId) === xval ? " selected" : "") + ">" + esc(pluginDataLabel(xsrc) + pluginIndexSuffix(xkey)) + "</option>";\n' +
'  }\n' +
'  if (sel >= 0 && sel < PLUGIN_SLOT_COUNT && !pluginProviderOfSlot(sel)) html = "<option value=\\"" + selectedContentId + "\\" selected>(unavailable) " + esc(PLUGIN_SLOTS[sel] || "") + "</option>" + html;\n' +
'  return html;\n' +
'}\n' +
'function pluginSlotEditProviderChanged() {\n' +
'  var dataSel = document.getElementById("slotEditContent");\n' +
'  dataSel.innerHTML = pluginItemOptionsHtml("");\n' +
'  onSlotEditContentChange();\n' +
'}\n' +
'function pluginResolveContentSelect(sel) {\n' +
'  var v = sel.value;\n' +
'  if (v.indexOf("plug:") !== 0) return;\n' +
'  var vparts = v.slice(5).split("~");\n' +
'  var src = PLUGIN_INFO.sources[parseInt(vparts[0], 10)];\n' +
'  var slot = src ? pluginAllocSlot(src.key + (vparts[1] ? "~" + vparts[1] : "")) : -1;\n' +
'  if (slot < 0) { alert(pluginUnavailableText()); sel.innerHTML = "<option value=\\"0\\">None</option>"; return; }\n' +
'  sel.options[sel.selectedIndex].value = String(PLUGIN_CONTENT_FIRST + slot);\n' +
'}\n' +
'function pluginButtonText(contentId) {\n' +
'  var slot = parseInt(contentId, 10) - PLUGIN_CONTENT_FIRST;\n' +
'  return pluginSlotLabel(slot);\n' +
'}\n' +
'function slotEditContentDisabled(categoryId) {\n' +
'  return categoryId === "none" || (categoryId === "plugins" && !pluginsAvailable());\n' +
'}\n' +
'var PERMS_DENIED = ' + JSON.stringify(current.permissionsDenied || {}).replace(/</g, '\\u003c') + ';\n' +
'var LOCATION_IDS = { "13": 1, "38": 1 }, MUSIC_IDS = { "220": 1, "221": 1, "222": 1, "223": 1, "224": 1, "225": 1 }, PHONE_IDS = { "226": 1, "227": 1 }, CALENDAR_IDS = { "237": 1, "238": 1, "239": 1 };\n' +
'function permissionWarningFor(categoryId, contentId) {\n' +
'  var id = String(contentId), p = PERMS_DENIED || {}, msgs = [], k;\n' +
'  if (p.location && (categoryId === "weather" || categoryId === "astro" || LOCATION_IDS[id])) msgs.push("Location access was denied for the Pebble app on your phone, so this cannot get your position and will show no data. Allow Location for the Pebble app in your phone settings, or set a manual location in the Location section.");\n' +
'  if (p.weather && categoryId === "weather") msgs.push("The Pebble weather plugin was denied access. Allow it in the Pebble app (Settings > Plugins), otherwise the built-in weather source is used.");\n' +
'  if (p.music && MUSIC_IDS[id]) msgs.push("Music access was denied for the Pebble music plugin, so this stays empty. Allow it in the Pebble app (Settings > Plugins). Music works on Android only.");\n' +
'  if (p.calendar && CALENDAR_IDS[id]) msgs.push("Calendar access was denied for the Pebble calendar plugin, so this stays empty. Allow it in the Pebble app (Settings > Plugins).");\n' +
'  if (id === "242" || id === "243") msgs.push("Rain outlook only looks at RAIN: snow is ignored (a rain and snow mix is named sleet). Use Precipitation outlook for every kind.");\n' +
'  if (id === "248" || id === "249") msgs.push("Precipitation outlook looks at ANY precipitation (rain, snow, sleet) and names the kind when it is not plain rain. Use Rain outlook for rain only.");\n' +
'  if (id === "242" || id === "243" || id === "248" || id === "249") msgs.push("The outlook relies heavily on fresh forecast data: it is only recalculated when the phone sends a weather update. For accurate \\"in N hours\\" values set the weather update interval to at most 1 hour.");\n' +
'  if (p.phone && PHONE_IDS[id]) msgs.push("The Pebble phone plugin was denied access, so the phone battery is unavailable. Allow it in the Pebble app (Settings > Plugins).");\n' +
'  if (categoryId === "plugins") { var bad = []; for (k in p) if (k.indexOf("plugin:") === 0) bad.push(k.slice(7)); if (bad.length) msgs.push("Access was denied for: " + bad.join(", ") + ". Those slots show \\"No access\\" until you allow them in the Pebble app (Settings > Plugins)."); }\n' +
'  return msgs;\n' +
'}\n' +
'function permissionWarningUpdate() {\n' +
'  var el = document.getElementById("slotEditPermWarn");\n' +
'  if (!el) return;\n' +
'  var msgs = permissionWarningFor(document.getElementById("slotEditCategory").value, document.getElementById("slotEditContent").value);\n' +
'  el.textContent = msgs.join(" ");\n' +
'  el.style.display = msgs.length ? "" : "none";\n' +
'}\n' +
'function slotEditCategoryHelpUpdate(categoryId) {\n' +
'  if (categoryId !== "plugins") pluginHideProvider(document.getElementById("slotEditContent"));\n' +
'  var help = document.getElementById("slotEditCategoryHelp");\n' +
'  if (categoryId === "plugins") {\n' +
'    help.textContent = pluginsAvailable() ? "Shows the latest value of a data source provided by a Pebble plugin, as plain text." : pluginUnavailableText();\n' +
'    help.style.display = "";\n' +
'  } else if (categoryId === "phone") {\n' +
'    var ms = MEDIA_STATUS || {}, extra = "";\n' +
'    if (ms.music && ms.music.message && ms.music.state !== "off") extra += " Music plugin: " + ms.music.message;\n' +
'    if (ms.phone && ms.phone.message && ms.phone.state !== "off") extra += " Phone plugin: " + ms.phone.message;\n' +
'    help.textContent = (findCategory("phone").note || "") + extra;\n' +
'    help.style.display = "";\n' +
'  } else if (categoryId === "timezone") {\n' +
'    help.textContent = "Shows the time-zone option used for the selected location. Daylight saving rules may vary by location.";\n' +
'    help.style.display = "";\n' +
'  } else {\n' +
'    help.style.display = "none";\n' +
'  }\n' +
'}\n' +
'var PREF_FEATURE_SLOTS = ["upperMiddleLine2", "bottomMiddleLine1", "middleLeftLine1", "middleRightLine1"];\n' +
'function prefStatus(id, text, isError) {\n' +
'  var el = document.getElementById(id);\n' +
'  if (!el) return;\n' +
'  el.textContent = text;\n' +
'  el.style.color = isError ? "#d9822b" : "";\n' +
'  el.style.display = text ? "" : "none";\n' +
'}\n' +
'function prefFetch(done) {\n' +
'  if (typeof LIVE !== "undefined" && LIVE.active && typeof Pebble !== "undefined") {\n' +
'    Pebble.sendMessage("pkjs", { type: "preferences" }).then(function (r) {\n' +
'      if (r && r.preferences) PREFERENCES = r.preferences;\n' +
'      done(PREFERENCES);\n' +
'    }, function () { done(PREFERENCES); });\n' +
'  } else {\n' +
'    done(PREFERENCES);\n' +
'  }\n' +
'}\n' +
'function loadPreferredFeatures() {\n' +
'  prefStatus("prefFeaturesStatus", "Reading your preferences…");\n' +
'  prefFetch(function (prefs) {\n' +
'    if (!prefs || !prefs.available) { prefStatus("prefFeaturesStatus", "Plugins are not enabled in the Pebble app, so its preferences cannot be read.", true); return; }\n' +
'    var comps = prefs.complications || [];\n' +
'    if (!comps.length) { prefStatus("prefFeaturesStatus", "No complications are set in the Pebble app (Settings → Plugins → Complications).", true); return; }\n' +
'    var n = Math.min(comps.length, PREF_FEATURE_SLOTS.length), i, def;\n' +
'    for (i = 0; i < PREF_FEATURE_SLOTS.length; i++) {\n' +
'      def = SLOT_DEFS[PREF_FEATURE_SLOTS[i]];\n' +
'      if (i < n) {\n' +
'        document.getElementById(def.contentId).value = "0";\n' +
'        if (def.customPrimsId) document.getElementById(def.customPrimsId).value = "";\n' +
'      }\n' +
'    }\n' +
'    pluginGcSlots();\n' +
'    var filled = 0, hidden = 0, avail = computeSlotAvailability();\n' +
'    for (i = 0; i < n; i++) {\n' +
'      var c = comps[i];\n' +
'      var slot = pluginAllocSlot("|" + c.category + "|" + c.item + "|" + c.property + "#" + (c.index || 0));\n' +
'      if (slot < 0) break;\n' +
'      def = SLOT_DEFS[PREF_FEATURE_SLOTS[i]];\n' +
'      document.getElementById(def.contentId).value = String(PLUGIN_CONTENT_FIRST + slot);\n' +
'      if (!def.avail(avail)) hidden++;\n' +
'      filled++;\n' +
'    }\n' +
'    renderSlotPicker();\n' +
'    updatePreview();\n' +
'    var msg = "Loaded " + filled + " preferred " + (filled === 1 ? "complication" : "complications") + " from the Pebble app.";\n' +
'    if (hidden) msg += " " + hidden + " of them " + (hidden === 1 ? "is" : "are") + " in slots your current dial style does not use (see “Incompatible complications”).";\n' +
'    prefStatus("prefFeaturesStatus", msg, false);\n' +
'  });\n' +
'}\n' +
'function loadPreferredUnits() {\n' +
'  prefStatus("prefUnitsStatus", "Reading your preferences…");\n' +
'  prefFetch(function (prefs) {\n' +
'    if (!prefs || !prefs.available) { prefStatus("prefUnitsStatus", "Plugins are not enabled in the Pebble app, so its preferences cannot be read.", true); return; }\n' +
'    var u = prefs.units;\n' +
'    if (!u) { prefStatus("prefUnitsStatus", "The Pebble app did not report any unit preferences.", true); return; }\n' +
'    var done = [];\n' +
'    var temp = { "°C": "C", "°F": "F" }[u.temperature];\n' +
'    if (temp) { onTempUnitChange(temp); done.push(u.temperature); }\n' +
'    var wind = { "km/h": "kmh", "mph": "mph", "m/s": "ms", "knots": "kn" }[u.wind_speed];\n' +
'    if (wind) { selectModeButton("windSpeedUnitGroup", "windSpeedUnit", wind); done.push(u.wind_speed); }\n' +
'    var alt = { "km": "0", "mi": "1" }[u.distance];\n' +
'    if (alt) { selectModeButton("altitudeUnitGroup", "altitudeUnit", alt); done.push(alt === "0" ? "metres" : "feet"); }\n' +
'    updatePreview();\n' +
'    try { refreshAllSectionSubheaders(); } catch (e) {}\n' +
'    prefStatus("prefUnitsStatus", done.length ? "Loaded from the Pebble app: " + done.join(", ") + "." : "Nothing to load: the Pebble app’s units have no match here.", !done.length);\n' +
'  });\n' +
'}\n' +
'';
}

module.exports = { weatherSourceHtml: weatherSourceHtml, pluginScript: pluginScript, otherPlatformSlotsInUse: otherPlatformSlotsInUse };
