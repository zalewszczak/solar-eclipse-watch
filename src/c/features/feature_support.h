#pragma once

#include <pebble.h>
#include "../data/eclipse_data.h"

// Small helpers shared by the icons and primitive resolution.

// Draws the Moon with its lit portion for `phase_pct` (0-100, illuminated
// fraction) and whether it is waxing. Pixels outside `bounds` are skipped.

// Number of planets currently above the horizon while the sky is dark.
uint8_t feature_count_visible_planets(const EclipseData *data, time_t now);

