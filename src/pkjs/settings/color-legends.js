// color-legends.js -- the legends shown under the COLOR scheme button of the complication editor.
// The ramps below are ports of the watch (feature_colors.c) and phone (weather-normalize.js, feature-display.js)
// gradients, sampled and quantised to the 64 colours a Pebble can show. Keep them in step with those files.
// A def is { ids, title, grad: [[pos, hex]...] } for a smooth ramp, or { ids, title, segs: [[hex, text]...] } for
// colours that change in steps; labels: [[pos 0..1, text]...] are written under the bar.

function q(rgb) {
  return '#' + rgb.map(function (v) {
    var x = ((Math.max(0, Math.min(255, Math.round(v))) >> 6) & 3) * 85;
    return (x < 16 ? '0' : '') + x.toString(16);
  }).join('');
}
var SEVEN = [[64, 224, 208], [173, 216, 230], [0, 200, 0], [255, 220, 0], [255, 140, 0], [220, 20, 20], [148, 0, 211]];
function seven(f) {
  if (f <= 0) return SEVEN[0];
  if (f >= 1) return SEVEN[6];
  var x = Math.trunc(f * 6000), seg = Math.min(5, Math.trunc(x / 1000)), fr = x - seg * 1000;
  return [0, 1, 2].map(function (i) { return SEVEN[seg][i] + Math.trunc(((SEVEN[seg + 1][i] - SEVEN[seg][i]) * fr) / 1000); });
}
function whiteTurq(f) {
  f = Math.max(0, Math.min(1, f));
  return [255 - (255 - 64) * f, 255 - (255 - 224) * f, 255 - (255 - 208) * f];
}
function redGreen(f) { f = Math.max(0, Math.min(1, f)); return [220 - 220 * f, 200 * f, 0]; }
function heart(f) {
  // 60 bpm .. 180 bpm: pink -> red (at 120) -> violet
  var pink = [255, 105, 180], red = [220, 20, 20], violet = [148, 0, 211];
  var a = f <= 0.5 ? pink : red, b = f <= 0.5 ? red : violet, k = f <= 0.5 ? f * 2 : (f - 0.5) * 2;
  return [0, 1, 2].map(function (i) { return a[i] + (b[i] - a[i]) * k; });
}
function grad(fn, n) {
  var out = [];
  for (var i = 0; i <= n; i++) out.push([i / n, q(fn(i / n))]);
  return out;
}
function gray(v) { return [v, v, v]; }

var DAYNIGHT = [[0, '#000000'], [0.2, '#000000'], [0.3, '#ffffff'], [0.7, '#ffffff'], [0.8, '#000000'], [1, '#000000']];
var DAYNIGHT_LABELS = [[0, 'Night'], [0.25, 'Sunrise'], [0.5, 'Day'], [0.75, 'Sunset'], [1, 'Night']];

var BT_IDS = [20, 78, 231, 102, 233, 103, 236, 112, 234, 244, 246, 245, 247, 113, 235, 118];
var QT_IDS = [108, 232, 109, 112, 234, 244, 246, 245, 247, 113, 235, 118];
var BELL_IDS = [240, 241, 244, 246, 245, 247];
var BATT_IDS = [10, 228, 230, 17, 102, 233, 103, 236, 112, 234, 244, 246, 113, 235, 118];
var FORECAST_IDS = [87, 88, 89, 90, 91, 92, 93, 94, 95];

var DEFS = [
  // ---- date / time ----
  { ids: [12, 22, 23, 24, 21, 25, 26, 27, 28, 29, 30, 98, 99, 19, 105, 106], title: 'Progress of the year', grad: grad(function (f) { return seven(f); }, 12), labels: [[0, '1 Jan'], [0.5, 'July'], [1, '31 Dec']] },
  { ids: [18, 63, 42, 43, 101, 104], title: 'Sun: night and day', grad: DAYNIGHT, labels: DAYNIGHT_LABELS },
  { ids: [86], title: 'AM / PM', segs: [['#000000', 'AM'], ['#ffffff', 'PM']] },
  { ids: [64, 65], title: 'Hour (0-23)', grad: grad(gray0, 8), labels: [[0, '0'], [1, '23']] },
  { ids: [66], title: 'Hour (1-12)', grad: grad(gray0, 8), labels: [[0, '1'], [1, '12']] },
  { ids: [67, 68, 69, 70], title: 'Minute / second', grad: grad(gray0, 8), labels: [[0, '0'], [1, '59']] },
  { ids: [71], title: 'Tens of seconds', grad: grad(gray0, 8), labels: [[0, '0'], [1, '5']] },
  { ids: [72], title: 'Ones of seconds', grad: grad(gray0, 8), labels: [[0, '0'], [1, '9']] },
  // ---- health ----
  { ids: [1, 100], title: 'Heart rate', grad: grad(heart, 12), labels: [[0, '60 bpm'], [0.5, '120'], [1, '180+']] },
  { ids: [2, 3, 100], title: 'Steps vs. your goal', grad: grad(redGreen, 10), labels: [[0, '0%'], [1, '100%+']] },
  { ids: [41], title: 'Sleep quality', grad: grad(redGreen, 10), labels: [[0, '0%'], [1, '100%']] },
  { ids: [39], title: 'Sleep duration', grad: grad(function (f) { return seven(1 - f); }, 12), labels: [[0, '0 h'], [1, '9 h+']] },
  { ids: [40], title: 'Restful sleep', grad: grad(function (f) { return seven(1 - f); }, 12), labels: [[0, '0 h'], [1, '3 h+']] },
  { ids: [110, 111], title: 'Calories', segs: [['#ff8000', 'Burned today'], ['#aaaaaa', 'No data']] },
  // ---- utilities ----
  { ids: BATT_IDS, title: 'Battery', grad: grad(redGreen, 10), labels: [[0, '0%'], [1, '100%']] },
  { ids: BATT_IDS, title: 'Battery charging', segs: [['#00aa00', 'Charging']] },
  { ids: BT_IDS, title: 'Bluetooth', segs: [['#55ffff', 'Connected'], ['#ff0000', 'Disconnected']] },
  { ids: QT_IDS, title: 'Quiet Time', segs: [['#ffffff', 'Off'], ['#ff0000', 'On']] },
  { ids: BELL_IDS, title: 'Hourly chimes', segs: [['#ffffff', 'On'], ['#ff0000', 'Muted']] },
  { ids: [38], title: 'Altitude', grad: grad(whiteTurq, 8), labels: [[0, '0 m'], [1, '4000 m+']] },
  // ---- weather ----
  { ids: [73, 77, 74, 75, 4, 32, 76].concat(FORECAST_IDS), title: 'Temperature', grad: grad(seven, 12), labels: [[0, '-10 °C'], [0.5, '15 °C'], [1, '40 °C+']] },
  { ids: [5, 31, 32, 76].concat(FORECAST_IDS), title: 'Weather type', segs: [['#ffffaa', 'Sunny'], ['#aaaaaa', 'Cloud, fog'], ['#55ffff', 'Rain'], ['#aaaaff', 'Snow'], ['#ff0000', 'Storm']] },
  { ids: [7, 8, 242, 243, 248, 249], title: 'Chance / humidity', grad: grad(whiteTurq, 8), labels: [[0, '0%'], [1, '100%']] },
  { ids: [6, 107], title: 'UV index', grad: grad(seven, 12), labels: [[0, '1'], [0.5, '7'], [1, '13+']] },
  { ids: [34], title: 'Pressure', grad: grad(seven, 12), labels: [[0, '970 hPa'], [0.5, '1010'], [1, '1050+']] },
  { ids: [9], title: 'Wind speed', grad: grad(whiteTurq, 8), labels: [[0, '0'], [1, '60 km/h+']] },
  { ids: [14], title: 'Visibility', grad: grad(function (f) { return gray(85 + 115 * f); }, 8), labels: [[0, 'Poor'], [1, 'Clear']] },
  { ids: [15], title: 'Cloud cover', grad: grad(function (f) { return gray(200 - 115 * f); }, 8), labels: [[0, '40%'], [1, '100%']] },
  { ids: [36], title: 'Air quality', grad: grad(seven, 12), labels: [[0, 'Good'], [1, 'Hazardous']] },
  { ids: [96, 97], title: 'Age of weather data', grad: grad(function (f) { return [255, 255 - 255 * f, 255 - 255 * f]; }, 8), labels: [[0, 'Just now'], [1, '2 h+ old']] },
  // ---- astronomy ----
  { ids: [84], title: 'Aurora (Kp)', grad: grad(function (f) { return f >= 1 ? [220, 0, 0] : [255, 170 - 170 * f, 170 - 170 * f]; }, 9), labels: [[0, 'Kp 0'], [1, 'Kp 9']] },
  { ids: [80], title: 'Meteor intensity', grad: grad(function (f) { return gray(90 + 165 * f); }, 8), labels: [[0, 'Weak'], [1, 'Strong']] },
  // ---- phone ----
  { ids: [226, 227], title: 'Phone battery', grad: grad(redGreen, 10), labels: [[0, '0%'], [1, '100%']] },
  { ids: [212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 224, 225], title: 'Music', segs: [['#00aa00', 'Playing'], ['#aaaaaa', 'Paused']] }
];
function gray0(f) { return gray(255 * f); }

// Legends are built once; every color is already a #rrggbb string, so the page just paints them.
DEFS.forEach(function (d) { if (d.segs) d.segs = d.segs.map(function (s) { return [q(parseInt(s[0].slice(1), 16) === 0 ? [0, 0, 0] : [parseInt(s[0].slice(1, 3), 16), parseInt(s[0].slice(3, 5), 16), parseInt(s[0].slice(5, 7), 16)]), s[1]]; }); });

module.exports = { defs: DEFS };
