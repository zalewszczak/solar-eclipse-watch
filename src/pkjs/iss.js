// iss.js -- the ISS's current position and next pass from its orbital elements.
var astro = require('./astro.js');


// The orbital elements come from the Modern extras plugin (a CelesTrak GP record, same field names); the look
// angle and next pass are calculated here with astro.js.
function getIssPosition(rec, lat, lon, cb) {
  try {
    if (!rec || typeof rec.MEAN_MOTION !== 'number') return cb(new Error('no ISS orbit from the plugin'), null);
    var omm = {
      epoch: new Date(rec.EPOCH + 'Z'),
      meanMotionRevPerDay: rec.MEAN_MOTION,
      eccentricity: rec.ECCENTRICITY,
      inclinationDeg: rec.INCLINATION,
      raanDeg: rec.RA_OF_ASC_NODE,
      argPerigeeDeg: rec.ARG_OF_PERICENTER,
      meanAnomalyDeg: rec.MEAN_ANOMALY
    };
    var now = new Date();
    var look = astro.issLookAngle(omm, now, lat, lon);
    var nextPass = astro.findNextIssPass(omm, now, lat, lon);
    cb(null, { alt: look.alt, az: look.az, distanceKm: look.distanceKm, epoch: omm.epoch, nextPass: nextPass });
  } catch (e) {
    cb(e, null);
  }
}

module.exports = { getIssPosition: getIssPosition };
