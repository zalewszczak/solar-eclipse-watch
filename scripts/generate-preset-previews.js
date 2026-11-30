#!/usr/bin/env node

var fs = require('fs');
var path = require('path');
var sharp = require('sharp');

var SOURCE_DIR = path.join(__dirname, '..', 'resources', 'infographics');
var OUTPUT_FILE = path.join(__dirname, '..', 'src', 'pkjs', 'data', 'generated', 'marker-preset-images.js');
var PREFIX = 'marker_preset_';
var KNOWN_NAMES = ['braun', 'minimal', 'classy', 'swiss'];

var entries = {};
var found = [];
var totalBytes = 0;

var files = [];
if (fs.existsSync(SOURCE_DIR)) {
  files = fs.readdirSync(SOURCE_DIR).filter(function (f) { return f.slice(-4) === '.png'; });
}

// ---- marker preset pictures: marker_preset_<name>.png -> "<name>" -------
// Covers only the 4 procedural presets (none/minimal/small/big) --
// the 5 bitmap marker styles keep using generate-marker-previews.js's
// own output (marker-preview-images.js), unchanged.
// Pure black becomes transparent, then the picture is returned as a PNG data URI.
async function toDataUri(sourcePath) {
  var sourceBuffer = fs.readFileSync(sourcePath);
  totalBytes += sourceBuffer.length;
  var rawImage = await sharp(sourceBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  var pixels = rawImage.data, channels = rawImage.info.channels;
  for (var i = 0; i < pixels.length; i += channels) {
    if (pixels[i] === 0 && pixels[i + 1] === 0 && pixels[i + 2] === 0) pixels[i + 3] = 0;
  }
  var out = await sharp(pixels, { raw: { width: rawImage.info.width, height: rawImage.info.height, channels: channels } }).png().toBuffer();
  totalBytes += out.length;
  return 'data:image/png;base64,' + out.toString('base64');
}

// Round (gabbro) pictures live in resources/infographics/round/marker_preset_<name>.png and win over the square ones there.
var ROUND_DIR = path.join(SOURCE_DIR, 'round');
var entriesRound = {};

async function buildPresetPreviews() {
  for (const name of KNOWN_NAMES) {
    var sq = path.join(SOURCE_DIR, PREFIX + name + '.png');
    if (!fs.existsSync(sq)) continue;
    entries[name] = await toDataUri(sq);
    found.push(PREFIX + name + '.png');
    var rd = path.join(ROUND_DIR, PREFIX + name + '.png');
    if (fs.existsSync(rd)) entriesRound[name] = await toDataUri(rd);
  }

  var missing = KNOWN_NAMES.filter(function (n) { return found.indexOf(n) === -1; });

  var lines = [];
  lines.push('// GENERATED FILE -- do not edit by hand.');
  lines.push('// Produced by scripts/generate-infographics.js from');
  lines.push('// resources/infographics/marker_preset_<name>.png. Re-run that script after');
  lines.push('// adding or changing any marker-preset picture, before `pebble build`.');
  lines.push('// resources/infographics/round/marker_preset_<name>.png fills module.exports.round (Pebble Round 2).');
  lines.push('module.exports = ' + JSON.stringify(entries, null, 2) + ';');
  lines.push('module.exports.round = ' + JSON.stringify(entriesRound, null, 2) + ';');
  lines.push('');
  if (!fs.existsSync(path.dirname(OUTPUT_FILE))) fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, lines.join('\n'));

  console.log('generate-infographics: wrote ' + OUTPUT_FILE);
  console.log('generate-infographics: embedded ' + found.length + ' marker-preset picture(s) from ' + SOURCE_DIR +
    ' (' + totalBytes + ' raw bytes before base64): ' + (found.join(', ') || '(none)'));
  if (missing.length) {
    console.log('generate-infographics: no ' + missing.map(function (n) { return PREFIX + n + '.png'; }).join(', ') +
      ' found. Those marker preset buttons will simply show no picture in settings until that resource PNG exists.');
  }
};

// Execute the async function
buildPresetPreviews().catch(console.error);
