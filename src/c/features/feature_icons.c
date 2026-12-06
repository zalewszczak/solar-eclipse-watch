#include "./feature_icons.h"
#include "./feature_icon_assets.h"
#include "./feature_weather_icons.h"
#include "./feature_forecast_offset_icons.h"
#include "./feature_vector_icons.h"
#include "./feature_render.h"
#include "../data/eclipse_ui.h"
#include "./feature_support.h"
#include "../rendering/background/celestial_layer.h"

// Anchor/centering math below is intentionally left at the OLD icon size
// (16x12, and 20x10 for the sunrise/sunset glyph) even though every icon now
// actually draws taller (and, for sunrise/sunset, at its real width -- see
// SUN_TIME_ICON_DRAW_W below) -- the icons got taller without moving the
// top-left point they're drawn from, per how this was asked for.
#define ICON_WIDTH 16
#define ICON_ROWS 12
// Every atlas icon sits in a 16 pixel cell whose middle is the middle of the art (scripts/generate-icon-atlas.py), so
// all of them are placed the same way: the cell centred on the complication row.
#define ICON_TOP(box_y, row_height) ((box_y) + ((row_height) - ICON_DRAW_H) / 2)

// Actual size every styled icon resource is now drawn at: a uniform 16x16
// for everything except sunrise/sunset, whose source art is naturally wider
// (20px) -- rather than squish it down to 16 and distort it, its own
// resource stays 20 wide and only grew to 16 tall, like every other icon.
#define ICON_DRAW_W 16
#define ICON_DRAW_H 16
#define SUN_TIME_ICON_DRAW_W 20
#define SUN_TIME_ICON_DRAW_H 16

static const uint8_t PEBBLE_ICON[62]     = { 0x00, 0x02, 0x04, 0x08, 0x00, 0x00, 0x02, 0x04, 0x08, 0x00, 0xFD, 0xFB,
  0xF7, 0xE9, 0xF8, 0x85, 0x0A, 0x14, 0x29, 0x08, 0x85, 0x0A, 0x14, 0x29,
  0x08, 0x85, 0xFA, 0x14, 0x29, 0xF8, 0x85, 0x02, 0x14, 0x29, 0x00, 0xFD,
  0xFB, 0xF7, 0xED, 0xF8, 0x80, 0x00, 0x00, 0x00, 0x00, 0x80, 0x00, 0x00,
  0x00, 0x00}; 

// Every fixed-shape feature icon: kind, its 3-style resource
// set. Every icon is drawn at the left edge of its layout box (icon_x); the art is centred inside the PNGs
// (scripts/center-icon-art.py), so no per-icon offsets are needed.
// This table plus feature_icon_assets_draw_styled_with_outline() is the
// entire "generic icon loading" this style overhaul was about: adding an
// icon or a style is a data row, never new drawing code.
#define ICON_SET(NAME) ICON_ATLAS_SET(NAME)
static const struct { uint8_t kind; IconResourceSet set; } STYLED_ICONS[] = {
  { 1,  ICON_SET(HEART) },
  { 2,  ICON_SET(FOOT) },
  { 5,  ICON_SET(UMBRELLA) },
  { 6,  ICON_SET(DROPLET) },
  { 7,  ICON_SET(WIND) },
  { 8,  ICON_SET(GPS_PIN) },
  { 9,  ICON_SET(EYE) },
  { 10, ICON_SET(CLOUD) },
  { 18, ICON_SET(BED_ARROW_IN) },
  { 19, ICON_SET(BED_ARROW_OUT) },
  { 20, ICON_SET(BED_CHECK) },
  { 21, ICON_SET(BED_CLOCK) },
  { 22, ICON_SET(BED_CHECK_CLOCK) },
  { 23, ICON_SET(PLANETS) },
  { 24, ICON_SET(SATURN_RING) },
  { 25, ICON_SET(ISS) },
  { 26, ICON_SET(AURORA) },
  { 28, ICON_SET(REFRESH) },
};

// Left-anchored (not right-anchored like STYLED_ICONS above) single-state
// styled icons.
static const IconResourceSet BLUETOOTH_ICON_SET = ICON_SET(BLUETOOTH);

// 2-state styled icons -- [0] is the "off"/inactive look, [1] the
// "on"/active one; icon_flag picks which.
static const IconResourceSet QUIET_TIME_ICON_SET[2] = { ICON_SET(QUIET_TIME), ICON_SET(QUIET_TIME_MUTED) };
static const IconResourceSet SUN_TIME_ICON_SET[2] = { ICON_SET(SUN_TIME_SET), ICON_SET(SUN_TIME_RISE) };
#undef ICON_SET





void feature_icons_draw_render_icon(GContext *ctx, uint8_t icon_kind, int16_t icon_extra,
                                    bool icon_flag, GColor color, GColor color2,
                                    int16_t icon_x, int16_t box_y, int16_t row_height,
                                    uint8_t outline_style, uint8_t icon_style) {
  feature_icons_draw_render_icon_phase(ctx, icon_kind, icon_extra, icon_flag, color, color2, icon_x, box_y,
                                       row_height, outline_style, icon_style, 0);
}

// phase: 0 outline + art, 1 outline only, 2 art only (see feature_icon_assets_set_phase).
void feature_icons_draw_render_icon_phase(GContext *ctx, uint8_t icon_kind, int16_t icon_extra,
                                          bool icon_flag, GColor color, GColor color2,
                                          int16_t icon_x, int16_t box_y, int16_t row_height,
                                          uint8_t outline_style, uint8_t icon_style, uint8_t phase) {
  GColor outline_color = feature_render_contrasting_outline_color(color);
  bool do_outline = outline_style != 0 && phase != 2;
  bool do_fill = phase != 1;
  feature_icon_assets_set_phase(phase);
  const GPoint *offs = NULL; int offs_n = 0;
  if (do_outline) feature_icon_assets_get_outline_offsets(outline_style, &offs, &offs_n);
  for (size_t i = 0; i < sizeof(STYLED_ICONS) / sizeof(STYLED_ICONS[0]); i++) {
    if (STYLED_ICONS[i].kind != icon_kind) continue;
    GPoint pos = GPoint(icon_x, ICON_TOP(box_y, row_height));
    feature_icon_assets_draw_styled_with_outline(ctx, pos, &STYLED_ICONS[i].set, icon_style,
                                                 outline_style, outline_color, color, ICON_DRAW_W, ICON_DRAW_H);
    return;
  }

  switch (icon_kind) {
    case 3: { // battery
      GPoint pos = GPoint(icon_x, box_y + (row_height - 14) / 2);
      GColor c = icon_flag ? GColorGreen : color; // charging state uses green
      GColor oc = icon_flag ? GColorBlack : outline_color;
      if (do_outline) {
        for (int i = 0; i < offs_n; i++) {
          feature_vector_icons_battery(ctx, GPoint(pos.x + offs[i].x, pos.y + offs[i].y), oc, 0);
        }
      }
      if (do_fill) feature_vector_icons_battery(ctx, pos, c, icon_extra);
      return;
    }
    case 4: { // moon phase
      int16_t moon_r = 9;
      GPoint center = GPoint(icon_x + moon_r, box_y + row_height / 2);
      GRect clip = GRect(icon_x, box_y, moon_r * 2 + 2, row_height);
      if (do_outline) {
        graphics_context_set_fill_color(ctx, outline_color);
        for (int i = 0; i < offs_n; i++) {
          graphics_fill_circle(ctx, GPoint(center.x + offs[i].x, center.y + offs[i].y), moon_r);
        }
      }
      if (do_fill) celestial_draw_moon_phase(ctx, clip, center, moon_r, (uint8_t)icon_extra, icon_flag, color);
      return;
    }
    case 11: { // sunrise/sunset glyph -- a plain styled image (see resources/images/<style>/
               // sun_time_rise.png / sun_time_set.png), drawn the exact
      GPoint pos = GPoint(icon_x, ICON_TOP(box_y, row_height));
      const IconResourceSet *set = &SUN_TIME_ICON_SET[icon_flag ? 1 : 0];
      feature_icon_assets_draw_styled_with_outline(ctx, pos, set, icon_style,
                                                   outline_style, outline_color, color, SUN_TIME_ICON_DRAW_W, SUN_TIME_ICON_DRAW_H);
      return;
    }
    case 12: { // Pebble battery logo
      GPoint pos = GPoint(icon_x - 15, box_y + (row_height - 10) / 2);
      GColor c = icon_flag ? GColorGreen : color;
      GColor oc = icon_flag ? GColorBlack : outline_color;
      GPoint p1 = GPoint(pos.x + 3, pos.y + 9);
      GPoint p2 = GPoint(pos.x + 3 + (35 * icon_extra / 100), pos.y + 9);
      if (do_outline) {
        for (int i = 0; i < offs_n; i++) {
          feature_icon_assets_draw_tiny(ctx, GPoint(pos.x + offs[i].x, pos.y + offs[i].y), PEBBLE_ICON, 10, 40, oc);
        }
        graphics_context_set_stroke_color(ctx, oc);
        graphics_draw_line(ctx, GPoint(p1.x, p1.y + 1), GPoint(p2.x, p2.y + 1));
        graphics_draw_line(ctx, GPoint(p1.x - 1, p1.y), GPoint(p2.x + 1, p2.y));
        graphics_draw_line(ctx, GPoint(p1.x, p1.y - 1), GPoint(p2.x, p2.y - 1));
      }
      if (do_fill) {
        feature_icon_assets_draw_tiny(ctx, pos, PEBBLE_ICON, 10, 40, c);
        graphics_context_set_stroke_color(ctx, c);
        graphics_draw_line(ctx, p1, p2);
      }
      return;
    }
    case 14: { // weather condition icon -- style picked in settings (simple/hollow/full color),
               // plus day/night art for the 2 categories that have both
               // (icon_flag carries "is it night right now", set by
               // legacy weather feature code when it resolves the category).
      GPoint pos = GPoint(icon_x, ICON_TOP(box_y, row_height));
      uint8_t category = (uint8_t)icon_extra;
      feature_weather_icons_draw_with_outline(ctx, pos, category, icon_flag, icon_style,
                                              outline_style, outline_color, color);
      return;
    }
    case 15: case 16: case 17: case 31: case 32: case 38: case 39: { // vector glyphs: pressure trend, wind direction,
                      // altitude mountain, phone (extra = charge, flag = unknown), music state, calories, calendar
      GPoint pos = GPoint(icon_x, box_y + (row_height - 12) / 2);
      for (int i = (do_fill ? -1 : 0); i < (do_outline ? offs_n : 0); i++) {
        GPoint p = i < 0 ? pos : GPoint(pos.x + offs[i].x, pos.y + offs[i].y);
        GColor c = i < 0 ? color : outline_color;
        switch (icon_kind) {
          case 15: feature_vector_icons_pressure_trend(ctx, p, (uint8_t)icon_extra, c); break;
          case 16: feature_vector_icons_wind_direction(ctx, p, icon_extra, c); break;
          case 17: feature_vector_icons_mountain(ctx, p, c); break;
          case 31: feature_vector_icons_phone(ctx, GPoint(p.x, p.y - 2), c, i < 0 ? icon_extra : 0, i < 0 ? icon_flag : true); break;
          case 32: feature_vector_icons_media_state(ctx, GPoint(p.x, p.y - 2), c, (uint8_t)icon_extra); break;
          case 38: feature_vector_icons_flame(ctx, p, c); break;
          default: feature_vector_icons_calendar(ctx, p, c); break;
        }
      }
      return;
    }
    case 34: { // media progress bar (extra = percent, flag = length unknown)
      if (do_fill) feature_vector_icons_progress_bar(ctx, GPoint(icon_x, box_y + (row_height - 5) / 2), 28, icon_extra, icon_flag, color);
      return;
    }
    case 13: { // bluetooth -- own case rather than the generic STYLED_ICONS
               // bucket above: that bucket draws each bitmap right-anchored
      GPoint pos = GPoint(icon_x, ICON_TOP(box_y, row_height));
      feature_icon_assets_draw_styled_with_outline(ctx, pos, &BLUETOOTH_ICON_SET, icon_style,
                                                   outline_style, outline_color, color, ICON_DRAW_W, ICON_DRAW_H);
      // Disconnected: Simple/Hollow already turn red through `color`; the Full color
      // art keeps its own colors, so it gets a red X across it.
      if (icon_flag && icon_style == 2 && (do_outline || do_fill)) {
        GPoint a = GPoint(pos.x + 3, pos.y + 3), b = GPoint(pos.x + 12, pos.y + 12);
        GPoint c = GPoint(pos.x + 12, pos.y + 3), d = GPoint(pos.x + 3, pos.y + 12);
        if (do_outline) {
          graphics_context_set_stroke_color(ctx, outline_color);
          graphics_context_set_stroke_width(ctx, 4);
          graphics_draw_line(ctx, a, b);
          graphics_draw_line(ctx, c, d);
        }
        if (do_fill) {
          graphics_context_set_stroke_color(ctx, GColorRed);
          graphics_context_set_stroke_width(ctx, 2);
          graphics_draw_line(ctx, a, b);
          graphics_draw_line(ctx, c, d);
        }
        graphics_context_set_stroke_width(ctx, 1);
      }
      return;
    }
    case 27: { // compass -- asleep (Zz glyph) or a live heading rose with a distinct north arrow
      GPoint pos = GPoint(icon_x, box_y + (row_height - 12) / 2);
      if (do_outline) {
        for (int i = 0; i < offs_n; i++) {
          GPoint shifted = GPoint(pos.x + offs[i].x, pos.y + offs[i].y);
          if (icon_flag) feature_vector_icons_compass_sleep(ctx, shifted, outline_color);
          else feature_vector_icons_compass(ctx, shifted, icon_extra, outline_color, outline_color);
        }
      }
      if (do_fill) {
        if (icon_flag) feature_vector_icons_compass_sleep(ctx, pos, color);
        else feature_vector_icons_compass(ctx, pos, icon_extra, color, color2);
      }
      return;
    }
    case 29: { // Quiet Time -- speaker / crossed-out speaker (icon_flag: true = active/muted).
               // Styled image (see resources/images/<style>/quiet_time.png /
               // quiet_time_muted.png).
      GPoint pos = GPoint(icon_x, ICON_TOP(box_y, row_height));
      const IconResourceSet *set = &QUIET_TIME_ICON_SET[icon_flag ? 1 : 0];
      feature_icon_assets_draw_styled_with_outline(ctx, pos, set, icon_style,
                                                   outline_style, outline_color, color, ICON_DRAW_W, ICON_DRAW_H);
      return;
    }
    case 30: { // "+Xh"/"+X day" forecast-offset half-icon (see
               // feature_forecast_offset_icons.c) -- icon_extra carries the
               // 0-8 offset index (content-87, computed by
               // legacy weather feature code), drawn just like any other
               // fixed-shape icon; feature_icons_plus_gap_width()'s own
               // table is what makes this one only take up half the width.
      GPoint pos = GPoint(icon_x, box_y + (row_height - ICON_ROWS) / 2);   // the weather icon is 2 px lower than it was: stays level with it
      feature_forecast_offset_icons_draw_with_outline(ctx, pos, (uint8_t)icon_extra, icon_style,
                                                       outline_style, outline_color, color);
      return;
    }
    default:
      return;
  }
}



uint8_t feature_icons_weather_category(uint8_t weather_condition, uint8_t cloud_pct) {
  switch (weather_condition) {
    case 1: return 3; // fog
    case 2: return 4; // rain
    case 3: return 5; // snow
    case 4: return 6; // storm
    default:
      if (cloud_pct < 20) return 0; // sunny
      if (cloud_pct < 60) return 1; // partly cloudy
      return 2; // cloudy/overcast
  }
}



// Widths include the fixed 5px gap after the icon. Keeping this as a compact
static const uint8_t s_icon_plus_gap_width[40] = {
  [1] = 20, [2] = 20, [3] = 13, [4] = 21,
  [5] = 20, [6] = 20, [7] = 20, [8] = 20, [9] = 20, [10] = 20,
  [11] = 22, [13] = 20, [14] = 20, [15] = 12, [16] = 14, [17] = 20,
  [18] = 20, [19] = 20, [20] = 20, [21] = 20, [22] = 20, [23] = 20,
  [24] = 20, [25] = 20, [26] = 20, [27] = 21, [28] = 20, [29] = 20,
  // Half-icon (see case 30 above): only its left 8px has content, so it
  // gets roughly half of kind 14's (the weather icon it always precedes)
  // own 20 here, not a full icon's worth -- that's the actual point of
  // drawing it "oversized" at 16x16: the layout only pays for the half
  // that's populated.
  [30] = 10,
  // Phone, music state, progress bar; 35-37 are blank stand-ins reserving the width of battery 3, Bluetooth 13
  // and Quiet Time 29 while those are in their normal state (they draw nothing); calories flame, calendar.
  [31] = 15, [32] = 14, [34] = 32, [35] = 13, [36] = 15, [37] = 20, [38] = 17, [39] = 17,
};

int16_t feature_icons_plus_gap_width(int icon_kind) {
  if ((unsigned)icon_kind >= 40u) return 0;
  return s_icon_plus_gap_width[icon_kind];
}
