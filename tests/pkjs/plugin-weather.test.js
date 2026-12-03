// The watchface reads weather, cloud series, aurora, ISS and aircraft from Pebble plugins only.
// A fake Pebble.subscribeToSource answers like the weather plugin and the Modern extras plugin.
const test = require('node:test');
const assert = require('node:assert');

const HOUR = 3600;
const t0 = Math.floor(Date.now() / 1000 / HOUR) * HOUR - 24 * HOUR; // series start: a day ago
const cloud = []; for (let i = 0; i < 96; i++) cloud.push(i % 100);

function answer(spec) {
  const k = spec.category + '/' + spec.item;
  const num = (v, unit) => ({ numericValue: { value: v, unit } });
  if (k === 'weather/location') return { temperature: num(12, 'C'), high: num(15, 'C'), low: num(5, 'C'), condition_code: { shortText: { text: 'cloudy' } }, name: { shortText: { text: 'Vienna' } } };
  if (k === 'weather/atmosphere') return {
    cloud_cover: num(40, '%'), cloud_low: num(10, '%'), cloud_mid: num(20, '%'), cloud_high: num(30, '%'),
    pressure: num(1012, 'hPa'), pressure_trend: num(-2.5, 'hPa/3h'), wmo_code: num(3),
    hourly_cloud_cover: { series: { start: t0, stepSec: HOUR, numericValue: { values: cloud, unit: '%' } } } };
  if (k === 'weather/air_quality') return { aqi_us: num(42), aqi_eu: num(30) };
  if (k === 'weather/space') return { aurora_kp: num(4.33), iss_elements: { longText: { text: JSON.stringify({ MEAN_MOTION: 15.5, EPOCH: '2026-12-01T00:00:00', ECCENTRICITY: 0.0001, INCLINATION: 51.6, RA_OF_ASC_NODE: 10, ARG_OF_PERICENTER: 20, MEAN_ANOMALY: 30 }) } } };
  if (k === 'weather/aircraft') return { aircraft: { longText: { text: JSON.stringify([['DLH123', 48.3, 16.4], ['FAR', 51, 20]]) } } };
  return null;
}
global.Pebble = {
  subscribeToSource(req) {
    setTimeout(() => {
      const p = answer(req);
      if (!p) return req.onError({ code: 'PLUGIN_UNAVAILABLE' });
      req.onData({ instances: [{ properties: p }] });
    }, 0);
    return { unsubscribe() {} };
  }
};
global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const root = '../../src/pkjs/';
const ws = require(root + 'weather/weather-source');
const ex = require(root + 'weather/extras-source');

test('cloud grid is read from the extras plugin hourly series and pressure trend becomes an enum', () => new Promise((done) => {
  const now = new Date();
  const times = [now, new Date(now.getTime() + 6 * 3600000)];
  ws.getDailyCloudGrid(48.2, 16.4, times, now, (err, grid, snap) => {
    assert.ifError(err);
    assert.strictEqual(grid.length, 2);
    assert.ok(grid.every((v) => v >= 0 && v <= 99));
    assert.strictEqual(snap.pressureTrend, 2, 'falling by more than 1 hPa');
    assert.strictEqual(snap.cloudAltitudePct, Math.round((20 * 50 + 30 * 100) / 60));
    assert.strictEqual(snap.locationName, 'Vienna');
    ws.getEclipseWeather(now, new Date(now.getTime() + 3 * 3600000), (w) => {
      assert.strictEqual(w.sourceCount, 1);
      assert.strictEqual(w.visScorePct, 100 - w.cloudCoverPct);
      done();
    });
  });
}));

test('air quality, aurora, ISS elements and aircraft come from the extras plugin', () => new Promise((done) => {
  ex.fetchAirQuality((e1, aqi) => {
    assert.deepStrictEqual(aqi, { aqiUs: 42, aqiEu: 30 });
    ex.fetchSpace((e2, sp) => {
      assert.strictEqual(sp.kp, 4.33);
      assert.strictEqual(sp.issElements.MEAN_MOTION, 15.5);
      ex.fetchAircraft((e3, rows) => {
        assert.strictEqual(rows.length, 2);
        const flights = require(root + 'flights');
        flights.getNearbyFlights(48.2, 16.4, 50, (e4, list) => {
          assert.ifError(e4);
          assert.ok(list.length <= 1, 'the far one is outside the radius');
          done();
        });
      });
    });
  });
}));
