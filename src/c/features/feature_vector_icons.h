#pragma once

#include <pebble.h>

// Procedural feature icons that are small vector drawings rather than
void feature_vector_icons_battery(GContext *ctx, GPoint top_left, GColor color, int charge);
void feature_vector_icons_compass(GContext *ctx, GPoint top_left, int16_t heading_deg,
                                  GColor north_color, GColor other_color);
void feature_vector_icons_compass_sleep(GContext *ctx, GPoint top_left, GColor color);
void feature_vector_icons_mountain(GContext *ctx, GPoint top_left, GColor color);
void feature_vector_icons_pressure_trend(GContext *ctx, GPoint top_left, uint8_t trend, GColor color);
void feature_vector_icons_wind_direction(GContext *ctx, GPoint top_left, int16_t from_deg, GColor color);
void feature_vector_icons_flame(GContext *ctx, GPoint top_left, GColor color);
void feature_vector_icons_calendar(GContext *ctx, GPoint top_left, GColor color);
void feature_vector_icons_phone(GContext *ctx, GPoint top_left, GColor color, int level, bool unknown);
void feature_vector_icons_media_state(GContext *ctx, GPoint top_left, GColor color, uint8_t state);
void feature_vector_icons_progress_bar(GContext *ctx, GPoint top_left, int width, int pct, bool unknown, GColor color);
