#include "./weather_effects.h"
#include "../../graphics/subpixel.h"
#include "./weather_layout.h"
#include "../render_math.h"

typedef struct { uint8_t r, g, b; } RGB8;
#define GROUND_H 18
#define SKY_TOP_MARGIN 20
const int8_t WEATHER_CLOUD_CLUSTER_X_PCT[WEATHER_CLOUD_CLUSTER_SLOTS] = { 18, 45, 68, 88 };
const int8_t WEATHER_CLOUD_CLUSTER_Y_OFFSET[WEATHER_CLOUD_CLUSTER_SLOTS] = { 0, -6, 4, -3 };

typedef struct { int8_t x, y; } CompactPoint;
static const CompactPoint RAIN_OFFSETS[5] = {
  { -16, 8 }, { -5, 15 }, { 6, 10 }, { 17, 17 }, { 0, 24 },
};
#define RAIN_OFFSET_COUNT 5

static const CompactPoint SNOW_OFFSETS[6] = {
  { -18, 10 }, { -7, 19 }, { 4, 13 }, { 15, 23 }, { -2, 29 }, { 20, 16 },
};
#define SNOW_OFFSET_COUNT 6
static int cloud_cluster_count(uint8_t cloud_pct,bool stormy) {
  if (stormy) {
    return WEATHER_CLOUD_CLUSTER_SLOTS;
  }
  int count = 1;
  if (cloud_pct > 15) count = 2;
  if (cloud_pct > 45) count = 3;
  if (cloud_pct > 75) count = 4;
  return count;
}

void weather_effects_draw_effect(GContext *ctx, GRect bounds, uint8_t condition,
                                 uint8_t cloud_pct, uint8_t cloud_altitude_pct) {
  int16_t sky_h = bounds.size.h - GROUND_H; // don't draw effects over the ground strip

  if (condition == 2 || condition == 4) { // rain, or a storm's heavier rain
    int16_t band_y = render_math_cloud_band_y(bounds, cloud_altitude_pct);
    int cluster_count = cloud_cluster_count(cloud_pct < 60 ? 60 : cloud_pct, condition == 4);
// Turquoise rather than the previous dark navy blue -- a washed-out
// transflective Pebble screen in daylight crushes dark, low-contrast
// colors toward black, so the rain streaks all but disappeared; this
// reads clearly against both the daytime sky gradient and a dark one.
    graphics_context_set_stroke_color(ctx, GColorFromRGB(64, 224, 208));
    graphics_context_set_stroke_width(ctx, condition == 4 ? 2 : 1);
    for (int c = 0; c < cluster_count; c++) {
      int16_t cx = bounds.origin.x + (bounds.size.w * WEATHER_CLOUD_CLUSTER_X_PCT[c]) / 100;
      int16_t base_y = band_y + WEATHER_CLOUD_CLUSTER_Y_OFFSET[c] + 15; // just below the puff cluster's underside
      for (int i = 0; i < RAIN_OFFSET_COUNT; i++) {
        int16_t x = cx + RAIN_OFFSETS[i].x;
        int16_t y = base_y + RAIN_OFFSETS[i].y;
        if (y + 8 >= sky_h) continue;
        graphics_draw_line(ctx, GPoint(x, y), GPoint(x - 3, y + 8));
      }
    }
// Lightning itself (the cloud-lit-white glow and the actual falling
// bolt) is drawn by weather_layer_draw_clouds()'s own flash_active
// branch, right where the clouds themselves are painted -- a real
// strike lights the cloud it comes from, not some unrelated fixed spot
// mid-sky, so that's where the effect belongs. Nothing more to add here.
  } else if (condition == 3) { // snow
    int16_t band_y = render_math_cloud_band_y(bounds, cloud_altitude_pct);
    int cluster_count = cloud_cluster_count(cloud_pct < 60 ? 60 : cloud_pct, false);
    graphics_context_set_fill_color(ctx, GColorWhite);
    for (int c = 0; c < cluster_count; c++) {
      int16_t cx = bounds.origin.x + (bounds.size.w * WEATHER_CLOUD_CLUSTER_X_PCT[c]) / 100;
      int16_t base_y = band_y + WEATHER_CLOUD_CLUSTER_Y_OFFSET[c] + 15;
      for (int i = 0; i < SNOW_OFFSET_COUNT; i++) {
        int16_t x = cx + SNOW_OFFSETS[i].x;
        int16_t y = base_y + SNOW_OFFSETS[i].y;
        if (y >= sky_h) continue;
        graphics_fill_rect(ctx, GRect(x, y, 2, 2), 0, GCornerNone);
      }
    }
// Procedural flurry filling the rest of the open sky, from just below
// the near-cloud flakes above down to the ground -- deliberately NOT a
// lookup table: one cheap integer hash per screen ROW (Knuth's
// multiplicative-hash constant, same trick background_layer.c's own
// storm-flash trigger already uses for "deterministic pseudo-random
// hash of the current second") decides whether that row gets a flake
// and, if so, exactly where -- O(sky height) total work, not O(height
// * width) like a per-pixel dither test would be, so it stays cheap
// enough for a Pebble to redraw every minute tick even at max snow
// coverage.
    int16_t flurry_top = band_y + 26; // just clear of the near-cloud flakes above
    for (int16_t y = flurry_top; y < sky_h; y++) {
      uint32_t h = (uint32_t)(y + 1) * 2654435761u;
      if (((h >> 24) & 0x07) != 0) continue; // ~1-in-8 rows get a flake -- a scatter, not a solid wall
      int16_t x = bounds.origin.x + (int16_t)((h >> 12) % (uint32_t)bounds.size.w);
      int16_t flake_size = ((h >> 4) & 0x01) ? 2 : 1; // occasional slightly-larger flake for a touch of depth
      graphics_fill_rect(ctx, GRect(x, y, flake_size, flake_size), 0, GCornerNone);
    }
  } else if (condition == 1) { // fog
// Ground-hugging haze: density ramps up toward the horizon and
    graphics_context_set_fill_color(ctx, GColorWhite);
    for (int16_t y = 0; y < sky_h; y++) {
      int32_t density_pct = ((int32_t)y * 55) / (sky_h > 0 ? sky_h : 1) + 10; // 10%..65%
      uint8_t threshold = (uint8_t)((density_pct * 16) / 100);
      for (int16_t x = 0; x < bounds.size.w; x++) {
        if (BAYER4[y & 3][x & 3] < threshold) {
          graphics_fill_rect(ctx, GRect(bounds.origin.x + x, bounds.origin.y + y, 1, 1), 0, GCornerNone);
        }
      }
    }
  }
}

// Fixed streak positions/angles for meteor showers -- how many are
// Streak coordinates are laid out for the 200x228 screen; centre them on any larger screen.
#define METEOR_DX ((PBL_DISPLAY_WIDTH - 200) / 2)
#define METEOR_DY ((PBL_DISPLAY_HEIGHT - 228) / 2)
static const CompactPoint METEOR_STARTS[6] = {
  { 30, 15 }, { 80, 10 }, { 130, 20 }, { 165, 40 }, { 50, 45 }, { 110, 55 },
};
static const CompactPoint METEOR_ENDS[6] = {
  { 45, 35 }, { 100, 28 }, { 148, 40 }, { 180, 58 }, { 68, 65 }, { 128, 75 },
};


void weather_effects_draw_meteors(GContext *ctx, GRect bounds, uint8_t intensity) {
  int count = (intensity * 6) / 100;
  if (count > 6) count = 6;
  if (count <= 0) return;
  graphics_context_set_stroke_color(ctx, GColorWhite);
  graphics_context_set_stroke_width(ctx, 1);
  for (int i = 0; i < count; i++) {
    graphics_draw_line(ctx,
      GPoint(bounds.origin.x + METEOR_DX + METEOR_STARTS[i].x, bounds.origin.y + METEOR_DY + METEOR_STARTS[i].y),
      GPoint(bounds.origin.x + METEOR_DX + METEOR_ENDS[i].x, bounds.origin.y + METEOR_DY + METEOR_ENDS[i].y));
  }
}

// ---- aurora -------------------------------------------------------------
#define AURORA_STREAK_COUNT 7
static const uint8_t AURORA_STREAK_X_PCT[AURORA_STREAK_COUNT] = { 8, 22, 38, 50, 64, 80, 94 };
// Uneven heights (percent of the band's own max) so the streaks read
// as a rippling curtain skyline rather than a uniform wall.
static const uint8_t AURORA_STREAK_HEIGHT_PCT[AURORA_STREAK_COUNT] = { 70, 100, 55, 85, 65, 95, 60 };
// Native-angle (0-65535) ripple phase offsets, so neighboring streaks
// don't wave in lockstep.
/* Evenly spaced native-angle phases, rounded to match the previous table exactly. */

// Several vertical "curtain" streaks, each with a genuine sine-wave

void weather_effects_draw_aurora(GContext *ctx, GRect bounds, uint8_t visibility_pct, uint8_t kp_x10) {
  int16_t top_y = bounds.origin.y + SKY_TOP_MARGIN;
  int16_t horizon_y = bounds.origin.y + bounds.size.h - GROUND_H;
  int16_t max_band_h = 60 + (kp_x10 * 3) / 9;
  int16_t streak_w = (bounds.size.w / AURORA_STREAK_COUNT) + 4; // slight overlap merges streaks into one curtain

  uint8_t base_density = 35 + (uint8_t)(((int32_t)visibility_pct * 35) / 100);
  RGB8 base_color = { 20, 210, 110 };   // low arc: green
  RGB8 top_color = (kp_x10 > 60) ? (RGB8){ 170, 40, 200 } : (RGB8){ 90, 40, 180 }; // upper structure: violet, more magenta once storming

  for (int s = 0; s < AURORA_STREAK_COUNT; s++) {
    int16_t cx = bounds.origin.x + (bounds.size.w * AURORA_STREAK_X_PCT[s]) / 100;
    int16_t streak_h = (max_band_h * AURORA_STREAK_HEIGHT_PCT[s]) / 100;
    int16_t bottom_y = top_y + streak_h;
    if (bottom_y > horizon_y) bottom_y = horizon_y;
    if (bottom_y <= top_y) continue;

    for (int16_t y = top_y; y < bottom_y; y++) {
      int16_t rel = y - top_y;
      int32_t wave_angle = (((s * 65536 + 3) / 7) + (int32_t)rel * 900) & 0xFFFF;
      int16_t wobble = (int16_t)((6 * sin_lookup(wave_angle)) / TRIG_MAX_RATIO);
      int16_t row_cx = cx + wobble;

      int32_t height_frac1000 = ((int32_t)rel * 1000) / streak_h;
      RGB8 blend;
      blend.r = render_math_lerp8(top_color.r, base_color.r, height_frac1000, 1000);
      blend.g = render_math_lerp8(top_color.g, base_color.g, height_frac1000, 1000);
      blend.b = render_math_lerp8(top_color.b, base_color.b, height_frac1000, 1000);

      // Fades toward both edges (faint upper reach, dissolving into
      // the sky at the bottom) -- richest through the middle third.
      int32_t edge_fade = height_frac1000 < 500 ? height_frac1000 : (1000 - height_frac1000);
      uint8_t density = (uint8_t)((base_density * edge_fade) / 500);
      uint8_t threshold = (uint8_t)((density * 16) / 100);

      int16_t x0 = row_cx - streak_w / 2, x1 = row_cx + streak_w / 2;
      if (x0 < bounds.origin.x) x0 = bounds.origin.x;
      if (x1 >= bounds.origin.x + bounds.size.w) x1 = bounds.origin.x + bounds.size.w - 1;
      for (int16_t x = x0; x <= x1; x++) {
        uint8_t bayer = BAYER4[y & 3][x & 3];
        if (bayer >= threshold) continue;
        graphics_context_set_fill_color(ctx, render_math_dither_rgb(blend.r, blend.g, blend.b, bayer));
        graphics_fill_rect(ctx, GRect(x, y, 1, 1), 0, GCornerNone);
      }
    }
  }
}


