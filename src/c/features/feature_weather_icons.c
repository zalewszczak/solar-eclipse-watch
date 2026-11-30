#include "./feature_weather_icons.h"
#include "./feature_icon_assets.h"

// One row per weather category (see feature_icons_weather_category()).
// This table -- not a switch/case per style -- is what
// feature_weather_icons_draw_with_outline() below loads from, so adding a
// category or a style never grows the code, only the data.
static const IconResourceSet WEATHER_ICON_SETS_DAY[7] = {
  [0] = ICON_ATLAS_SET(WEATHER_SUN),
  [1] = ICON_ATLAS_SET(WEATHER_PARTLY_CLOUDY),
  [2] = ICON_ATLAS_SET(WEATHER_CLOUDY_OVERCAST),
  [3] = ICON_ATLAS_SET(WEATHER_FOG),
  [4] = ICON_ATLAS_SET(WEATHER_RAIN),
  [5] = ICON_ATLAS_SET(WEATHER_SNOW),
  [6] = ICON_ATLAS_SET(WEATHER_STORM),
};

// Night variants for the 2 categories that actually look different in the
// dark (clear sky -> moon, partly cloudy -> cloud + moon). Every other
// category reuses its own day set at night too (see the `category <= 1`
// check below) rather than duplicating rows here.
static const IconResourceSet WEATHER_ICON_SETS_NIGHT[2] = {
  [0] = ICON_ATLAS_SET(WEATHER_MOON),
  [1] = ICON_ATLAS_SET(WEATHER_PARTLY_CLOUDY_NIGHT),
};

#define ICON_W 16
#define ICON_H 16

void feature_weather_icons_draw_with_outline(GContext *ctx, GPoint top_left, uint8_t category, bool is_night,
                                             uint8_t style, uint8_t outline_style, GColor outline_color, GColor color) {
  if (category >= 7) return;
  const IconResourceSet *set = (is_night && category <= 1) ? &WEATHER_ICON_SETS_NIGHT[category] : &WEATHER_ICON_SETS_DAY[category];
  feature_icon_assets_draw_styled_with_outline(ctx, top_left, set, style, outline_style, outline_color, color, ICON_W, ICON_H);
}
