#include "./render_math.h"

#define RENDER_GROUND_H 48 // Need space for weather effects to be visible

uint8_t render_math_lerp8(uint8_t a, uint8_t b, int32_t num, int32_t den) {
  if (den == 0) return a;
  return (uint8_t)(a + ((int32_t)(b - a) * num) / den);
}

uint8_t render_math_dither_channel(uint8_t continuous_255, uint8_t bayer_0_15) {
  int32_t scaled = (int32_t)continuous_255 * 3;
  int32_t level = scaled / 255;
  int32_t rem = scaled - level * 255;
  int32_t threshold = (bayer_0_15 * 255) / 16;
  if (rem > threshold && level < 3) level++;
  return (uint8_t)level;
}

GColor render_math_dither_rgb(uint8_t r, uint8_t g, uint8_t b, uint8_t bayer_0_15) {
  return GColorFromRGB(render_math_dither_channel(r, bayer_0_15) * 85,
                       render_math_dither_channel(g, bayer_0_15) * 85,
                       render_math_dither_channel(b, bayer_0_15) * 85);
}

uint16_t render_math_isqrt32(int32_t v) {
  if (v <= 0) return 0;
  uint32_t x = (uint32_t)v;
  uint32_t res = 0;
  uint32_t bit = 1u << 30;
  while (bit > x) bit >>= 2;
  while (bit != 0) {
    if (x >= res + bit) {
      x -= res + bit;
      res = (res >> 1) + bit;
    } else {
      res >>= 1;
    }
    bit >>= 2;
  }
  return (uint16_t)res;
}

int16_t render_math_cloud_band_y(GRect bounds, uint8_t cloud_altitude_pct) {
  int16_t third_h = bounds.size.h / 3;
  int16_t lower_top = bounds.origin.y + third_h;
  int16_t lower_bottom = bounds.origin.y + bounds.size.h - RENDER_GROUND_H;
  return lower_bottom - (((int32_t)(lower_bottom - lower_top) * cloud_altitude_pct) / 100);
}

// Rare path: product overflows 32 bits. Shift-subtract division on the magnitude.
static int32_t muldiv_slow(int32_t a, int32_t b, int32_t d) {
  const bool neg = ((a < 0) != (b < 0)) != (d < 0);
  const uint64_t un = (uint64_t)(a < 0 ? -(int64_t)a : a) * (uint64_t)(b < 0 ? -(int64_t)b : b);
  const uint64_t ud = (uint64_t)(d < 0 ? -(int64_t)d : d);
  uint64_t q = 0, r = 0;
  for (int i = 63; i >= 0; i--) {
    r = (r << 1) | ((un >> i) & 1u);
    if (r >= ud) { r -= ud; q |= (uint64_t)1 << i; }
  }
  return neg ? -(int32_t)q : (int32_t)q;
}

int32_t render_math_muldiv(int32_t a, int32_t b, int32_t c) {
  if (c == 0) return 0;
  int32_t p;
  if (!__builtin_mul_overflow(a, b, &p)) return p / c;
  return muldiv_slow(a, b, c);
}
