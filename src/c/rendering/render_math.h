#pragma once

#include <pebble.h>

// Shared integer math for background rendering.
uint8_t render_math_lerp8(uint8_t a, uint8_t b, int32_t num, int32_t den);
uint8_t render_math_dither_channel(uint8_t continuous_255, uint8_t bayer_0_15);
GColor render_math_dither_rgb(uint8_t r, uint8_t g, uint8_t b, uint8_t bayer_0_15);
uint16_t render_math_isqrt32(int32_t v);
int16_t render_math_cloud_band_y(GRect bounds, uint8_t cloud_altitude_pct);

// 64-bit intermediates without libgcc: a 64-bit '/' is a call into __aeabi_ldivmod (~0.9 KB).
// (a * b) / c, truncating; takes the single 32-bit divide whenever a*b fits in 32 bits.
int32_t render_math_muldiv(int32_t a, int32_t b, int32_t c);
// (a * b) / 65536 (= TRIG_MAX_RATIO), truncating toward zero. Inline: one multiply and two shifts.
static inline int32_t render_math_mul_q16(int32_t a, int32_t b) {
  int64_t p = (int64_t)a * b;
  return (int32_t)((p + ((p >> 63) & 0xFFFF)) >> 16);
}
