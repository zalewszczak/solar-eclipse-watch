/**
 * Aircraft currently near the user's location. The list (airborne aircraft within about 150 km, from OpenSky)
 * comes from the Modern extras plugin; this module narrows it to the search radius and works out where each one
 * appears in the sky.
 *
 * The module is called on demand by the watch's shake/overhead-object flow,
 * not by the normal periodic refresh cycle.
 */

var groundLookAngle = require('./astronomy/ground-look-angle').groundLookAngle;
var extrasSource = require('./weather/extras-source');

var MAX_FLIGHTS_RETURNED = 5;

// Used for the visual elevation estimate: the watch only needs a glanceable relative position.
var ASSUMED_ALTITUDE_M = 10000;

/**
 * @param {number} lat
 * @param {number} lon
 * @param {number} radiusKm
 * @param {function(Error|null, Array|null)} cb
 */
function getNearbyFlights(lat, lon, radiusKm, cb) {
  extrasSource.fetchAircraft(function (err, rows) {
    if (err) return cb(err, null);
    var flights = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r || typeof r[1] !== 'number' || typeof r[2] !== 'number') continue;
      var look = groundLookAngle(lat, lon, 0, r[1], r[2], ASSUMED_ALTITUDE_M);
      if (look.alt <= 0 || look.distanceKm > radiusKm) continue;
      look.callsign = (typeof r[0] === 'string') ? r[0].trim() : '';
      flights.push(look);
    }
    flights.sort(function (a, b) { return a.distanceKm - b.distanceKm; });
    cb(null, flights.slice(0, MAX_FLIGHTS_RETURNED));
  });
}

module.exports = { getNearbyFlights: getNearbyFlights };
