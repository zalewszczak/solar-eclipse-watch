// Air quality, aurora (Kp) and ISS orbit come from the optional "Modern extras" plugin (weather/air_quality and
// weather/space); the watchface itself no longer contacts those services. cb(null, value) or cb(err).
var pd = require('./plugin-data');
// A plugin may need to start up and call a web service first, so give it time (a slow reply beats a gap).
var TIMEOUT_MS = 25000;

function fetchAirQuality(cb) {
  pd.readOnce({ category: 'weather', item: 'air_quality', properties: ['aqi_us', 'aqi_eu'] }, TIMEOUT_MS, null, function (err, res) {
    if (err) return cb(err, { aqiUs: null, aqiEu: null });
    var us = pd.numberOf(res.properties.aqi_us, false), eu = pd.numberOf(res.properties.aqi_eu, false);
    cb(null, { aqiUs: us === null ? null : Math.round(us), aqiEu: eu === null ? null : Math.round(eu) });
  });
}

function fetchSpace(cb) {
  pd.readOnce({ category: 'weather', item: 'space', properties: ['aurora_kp', 'iss_elements'] }, TIMEOUT_MS, null, function (err, res) {
    if (err) return cb(err, null);
    var kp = pd.numberOf(res.properties.aurora_kp, false), omm = null;
    try { omm = JSON.parse(pd.textOf(res.properties.iss_elements)); } catch (e) { }
    cb(null, { kp: kp, issElements: omm });
  });
}

// Airborne aircraft within about 150 km: cb(null, [[callsign, lat, lon], ...]) nearest first, or cb(err, [])
function fetchAircraft(cb) {
  pd.readOnce({ category: 'weather', item: 'aircraft', properties: ['aircraft'] }, TIMEOUT_MS, null, function (err, res) {
    if (err) return cb(err, []);
    var rows = [];
    try { rows = JSON.parse(pd.textOf(res.properties.aircraft)); } catch (e) { return cb(e, []); }
    cb(null, Array.isArray(rows) ? rows : []);
  });
}

module.exports = { fetchAirQuality: fetchAirQuality, fetchSpace: fetchSpace, fetchAircraft: fetchAircraft };
