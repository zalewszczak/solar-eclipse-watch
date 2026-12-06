// Styles that need Pebble plugins: the "plugins needed" warning with store links (example style popup and More styles),
// Client script is concatenated into the settings page.
//
// A style file may carry (all optional):
//   "plugins": [{ "uuid": "...", "name": "Modern extras", "url": "https://...", "role": "data" | "background" }]
// Which plugins a style needs is read from the preset itself (__pluginSlots and pluginBgSource carry the plugin UUID),
// "plugins" only adds the name and the store link for each UUID.

// Placeholder until every plugin has its own store page: the Pebble app store start page.
var STORE_URL = 'https://apps.repebble.com/';
// Links in downloaded files only open when they point to one of these (the file comes from the internet).
var ALLOWED_HOSTS = ['apps.repebble.com', 'apps.rebble.io', 'github.com', 'www.github.com'];

function warningBoxHtml() {
  return '<div id="exampleStylePluginBox" class="plugin-style-warning" style="display:none;"></div>';
}

function styleCss() {
  return '' +
'.plugin-style-warning { border:1px solid #d9822b; border-radius:8px; padding:8px 10px; margin:8px 0; font-size:13px; text-align:left; }\n' +
'.plugin-style-warning .ps-row { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:6px; }\n' +
'.plugin-style-warning .ps-ok { color:#4a9d5b; }\n' +
'.plugin-style-warning button { flex:0 0 auto; }\n';
}

function script() {
  return '' +
'var s_exampleStyleModalEntry = null;\n' +
'var PS_STORE_URL = ' + JSON.stringify(STORE_URL) + ';\n' +
'var PS_HOSTS = ' + JSON.stringify(ALLOWED_HOSTS) + ';\n' +
// UUIDs of the plugins a preset needs: its plugin complications and its plugin background
'function psRequiredUuids(preset) {\n' +
'  var out = [];\n' +
'  function add(key) {\n' +
'    var k = String(key || "");\n' +
'    if (!k || k.indexOf("text|") === 0) return;\n' +
'    var u = k.split("|")[0];\n' +
'    if (u && out.indexOf(u) < 0) out.push(u);\n' +
'  }\n' +
'  if (!preset) return out;\n' +
'  if (Array.isArray(preset.__pluginSlots)) preset.__pluginSlots.forEach(add);\n' +
'  if (preset.usePluginBg === true || preset.usePluginBg === "true") add(preset.pluginBgSource);\n' +
'  return out;\n' +
'}\n' +
'function psIsInstalled(uuid) {\n' +
'  var inst = (PLUGIN_INFO && PLUGIN_INFO.installed) || [], i;\n' +
'  for (i = 0; i < inst.length; i++) if (inst[i].uuid === uuid) return true;\n' +
'  var src = (PLUGIN_INFO && PLUGIN_INFO.sources) || [];\n' +
'  for (i = 0; i < src.length; i++) if (src[i].plugin === uuid) return true;\n' +
'  var img = (PLUGIN_INFO && PLUGIN_INFO.imageSources) || [];\n' +
'  for (i = 0; i < img.length; i++) if (img[i].plugin === uuid) return true;\n' +
'  return false;\n' +
'}\n' +
// the plugins of an entry with a name and a link: declared ones first, then any UUID only found in the preset
'function psPluginsOf(entry) {\n' +
'  var list = [], seen = {};\n' +
'  ((entry && entry.plugins) || []).forEach(function (p) { if (p && p.uuid && !seen[p.uuid]) { seen[p.uuid] = 1; list.push(p); } });\n' +
'  psRequiredUuids(entry && entry.preset).forEach(function (u) { if (!seen[u]) { seen[u] = 1; list.push({ uuid: u, name: "a plugin", url: "" }); } });\n' +
'  return list;\n' +
'}\n' +
'function psMissingPlugins(entry) {\n' +
'  var need = psRequiredUuids(entry && entry.preset);\n' +
'  return psPluginsOf(entry).filter(function (p) { return need.indexOf(p.uuid) >= 0 && !psIsInstalled(p.uuid); });\n' +
'}\n' +
'function psSafeUrl(url) {\n' +
'  var m = /^https:\\/\\/([^\\/?#:]+)/i.exec(String(url || ""));\n' +
'  return (m && PS_HOSTS.indexOf(m[1].toLowerCase()) >= 0) ? String(url) : PS_STORE_URL;\n' +
'}\n' +
'function psOpenUrl(url) {\n' +
'  var u = psSafeUrl(url);\n' +
'  try {\n' +
'    if (typeof Pebble !== "undefined" && typeof Pebble.openUrl === "function") { Pebble.openUrl(u); return; }\n' +
'  } catch (e) { }\n' +
'  try { window.open(u, "_blank"); } catch (e2) { }\n' +
'}\n' +
'function psEl(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }\n' +
// the warning in the style popup; also sets the Apply button label
'function psRenderWarning(entry) {\n' +
'  var box = document.getElementById("exampleStylePluginBox"), btn = document.getElementById("exampleStyleModalApplyBtn");\n' +
'  if (!box) return;\n' +
'  box.innerHTML = "";\n' +
'  var need = psRequiredUuids(entry && entry.preset), plugins = psPluginsOf(entry).filter(function (p) { return need.indexOf(p.uuid) >= 0; });\n' +
'  var missing = psMissingPlugins(entry);\n' +
'  if (btn) btn.textContent = missing.length ? "Apply anyway" : "Apply this style";\n' +
'  if (!plugins.length) { box.style.display = "none"; return; }\n' +
'  box.style.display = "";\n' +
'  box.appendChild(psEl("div", missing.length ? "This style uses plugins that are not installed on this phone:" : "This style uses plugins (all installed):"));\n' +
'  plugins.forEach(function (p) {\n' +
'    var row = psEl("div", "", "ps-row"), ok = psIsInstalled(p.uuid);\n' +
'    row.appendChild(psEl("span", (p.name || "A plugin") + (p.role === "background" ? " (background)" : (p.role === "data" ? " (data)" : "")) + (ok ? " \\u2713" : ""), ok ? "ps-ok" : ""));\n' +
'    if (!ok) { var b = psEl("button", "Get plugin", "secondary-btn"); b.type = "button"; b.onclick = function () { psOpenUrl(p.url); }; row.appendChild(b); }\n' +
'    box.appendChild(row);\n' +
'  });\n' +
'  if (missing.length) {\n' +
'    var chk = psEl("button", "Check again", "secondary-btn"); chk.type = "button"; chk.style.marginTop = "8px";\n' +
'    chk.onclick = function () { psRefreshPlugins().then(function () { psRenderWarning(s_exampleStyleModalEntry || (s_exampleStyleModalSlot != null ? EXAMPLE_STYLE_PRESETS[String(s_exampleStyleModalSlot)] : entry)); }); };\n' +
'    box.appendChild(chk);\n' +
'    box.appendChild(psEl("div", "You can apply it anyway: the plugin items show dashes until the plugin is installed.", "help"));\n' +
'  }\n' +
'}\n' +
// ask the phone app for the current plugin list (after the user installed one)
'function psRefreshPlugins() {\n' +
'  if (typeof Pebble === "undefined" || !Pebble.sendMessage) return Promise.resolve();\n' +
'  return Pebble.sendMessage("pkjs", { type: "plugins" }).then(function (r) {\n' +
'    var c = r && r.catalogue;\n' +
'    if (!c) return;\n' +
'    PLUGIN_INFO.status = c.status; PLUGIN_INFO.sources = c.sources || []; PLUGIN_INFO.extras = c.extras || {};\n' +
'    PLUGIN_INFO.installed = c.installed || []; PLUGIN_INFO.imageSources = c.imageSources || [];\n' +
'  }, function () { });\n' +
'}\n' +
'';
}

module.exports = { warningBoxHtml: warningBoxHtml, styleCss: styleCss, script: script, STORE_URL: STORE_URL, ALLOWED_HOSTS: ALLOWED_HOSTS };
