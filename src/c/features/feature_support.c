#include "./feature_support.h"
#include "../rendering/background/sky_layer.h"
#include "../rendering/render_math.h"
#include "../rendering/background/celestial_layer.h"

// Planets count as visible from just before rising until just after setting.
#define PLANET_RISE_SET_MARGIN_S 180

uint8_t feature_count_visible_planets(const EclipseData *d, time_t now) {
  if (sky_layer_is_bright(d, now)) return 0;
  uint8_t count = 0;
  for (int p = 0; p < PLANET_COUNT; p++) {
    time_t rise = d->planet_rise[p], set = d->planet_set[p];
    if (rise == 0 || set == 0) continue;
    if (now >= rise - PLANET_RISE_SET_MARGIN_S && now <= set + PLANET_RISE_SET_MARGIN_S) count++;
  }
  return count;
}

