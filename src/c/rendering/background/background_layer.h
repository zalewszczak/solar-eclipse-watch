#pragma once

#include <pebble.h>
#include "../../data/eclipse_data.h"
#include "../../data/eclipse_status.h"

// Digital clock panel height. Square 200x228 display: 76. Round 260x260 display: a taller panel, because the
// clock needs a margin against the circular cut-off and the main complication sits on the sky side of it.
#ifdef PBL_ROUND
#define DIGITAL_PANEL_H 108
// Digital bar on round: its top edge is an arc (the limb of a planet in front of the sky). The panel layer
// reaches DIGITAL_BAR_CURVE px above the bar; DIGITAL_BAR_R is the circle radius for chord 260 and sagitta 14; the arc's apex is the layer's top edge.
#define DIGITAL_BAR_CURVE 14
#define DIGITAL_BAR_R 611
// The whole bar (arc included) sits DIGITAL_BAR_DROP px lower than the nominal bar top, so the arc rises less into the sky.
#define DIGITAL_BAR_DROP 20
#else
#define DIGITAL_PANEL_H 76
#define DIGITAL_BAR_CURVE 0
#define DIGITAL_BAR_DROP 0
#endif

// Main cached sky/composition canvas.
Layer *background_layer_create(GRect frame);
void background_layer_destroy(Layer *layer);
void background_layer_set_data(Layer *layer, EclipseData *data);

// Toggles the "Sun" / "Moon" / "Saturn" name labels shown briefly
// next to visible bodies after a shake gesture.
void background_layer_set_labels_visible(Layer *layer, bool show);

// Updates the startup background-animation state used by the canvas renderer.
void background_layer_set_background_animation(Layer *layer, bool active, uint16_t elapsed_ms);

// Drives "Planet seek" (shake_anim_mode 2 or 3) -- see its own comment in
void background_layer_set_planet_seek(Layer *layer, bool active, uint16_t elapsed_ms, int32_t heading_deg);

// Call every second from the tick handler; the canvas's own internal
void background_layer_tick(Layer *layer);
