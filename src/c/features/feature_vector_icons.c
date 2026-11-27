#include "./feature_vector_icons.h"

void feature_vector_icons_battery(GContext *ctx, GPoint top_left, GColor color, int charge) {
  graphics_context_set_fill_color(ctx, color);
  graphics_fill_rect(ctx, GRect(top_left.x + 2, top_left.y, 4, 2), 0, GCornerNone); // nub
  graphics_context_set_stroke_color(ctx, color);
  graphics_context_set_stroke_width(ctx, 1);
  graphics_draw_rect(ctx, GRect(top_left.x, top_left.y + 2, 8, 12));
  int16_t charge_pixels = (charge == 0) ? 0 : (8 * charge / 100);
  graphics_fill_rect(ctx, GRect(top_left.x + 2, top_left.y + 4 + (8 - charge_pixels), 4, charge_pixels), 0, GCornerNone); // fill
}







void feature_vector_icons_compass(GContext *ctx, GPoint top_left, int16_t heading_deg,
                               GColor north_color, GColor other_color) {
  GPoint center = GPoint(top_left.x + 6, top_left.y + 6);
  int32_t north_angle = (int32_t)((((360 - (heading_deg % 360)) % 360) * TRIG_MAX_ANGLE)) / 360;

  for (int k = 0; k < 4; k++) {
    int32_t angle = north_angle + (int32_t)k * (TRIG_MAX_ANGLE / 4);
    bool is_north = (k == 0);
    int16_t len = is_north ? 6 : 4;
    GColor color = is_north ? north_color : other_color;
    GPoint tip = GPoint(center.x + (len * sin_lookup(angle)) / TRIG_MAX_RATIO,
                         center.y - (len * cos_lookup(angle)) / TRIG_MAX_RATIO);
    graphics_context_set_stroke_color(ctx, color);
    graphics_context_set_stroke_width(ctx, 1);
    graphics_draw_line(ctx, center, tip);
    int32_t head_len = is_north ? 3 : 2;
    int32_t back_angle1 = angle + (TRIG_MAX_ANGLE * 150) / 360;
    int32_t back_angle2 = angle - (TRIG_MAX_ANGLE * 150) / 360;
    GPoint h1 = GPoint(tip.x + (head_len * sin_lookup(back_angle1)) / TRIG_MAX_RATIO, tip.y - (head_len * cos_lookup(back_angle1)) / TRIG_MAX_RATIO);
    GPoint h2 = GPoint(tip.x + (head_len * sin_lookup(back_angle2)) / TRIG_MAX_RATIO, tip.y - (head_len * cos_lookup(back_angle2)) / TRIG_MAX_RATIO);
    graphics_draw_line(ctx, tip, h1);
    graphics_draw_line(ctx, tip, h2);
  }
}



void feature_vector_icons_compass_sleep(GContext *ctx, GPoint top_left, GColor color) {
  graphics_context_set_stroke_color(ctx, color);
  graphics_context_set_stroke_width(ctx, 1);
  // Big Z, roughly 7x7, upper-left of the icon box.
  GPoint bz[4] = { GPoint(top_left.x, top_left.y), GPoint(top_left.x + 6, top_left.y),
                    GPoint(top_left.x, top_left.y + 6), GPoint(top_left.x + 6, top_left.y + 6) };
  graphics_draw_line(ctx, bz[0], bz[1]);
  graphics_draw_line(ctx, bz[1], bz[2]);
  graphics_draw_line(ctx, bz[2], bz[3]);
  // Small z, roughly 4x4, lower-right, overlapping the big one's tail like a real "Zz" sleep glyph.
  GPoint sz_origin = GPoint(top_left.x + 5, top_left.y + 6);
  GPoint sz[4] = { sz_origin, GPoint(sz_origin.x + 4, sz_origin.y), GPoint(sz_origin.x, sz_origin.y + 4), GPoint(sz_origin.x + 4, sz_origin.y + 4) };
  graphics_draw_line(ctx, sz[0], sz[1]);
  graphics_draw_line(ctx, sz[1], sz[2]);
  graphics_draw_line(ctx, sz[2], sz[3]);
}



void feature_vector_icons_mountain(GContext *ctx, GPoint top_left, GColor color) {
  graphics_context_set_fill_color(ctx, color);
  GPoint peak1[3] = {
    GPoint(top_left.x + 4, top_left.y + 1),
    GPoint(top_left.x, top_left.y + 11),
    GPoint(top_left.x + 9, top_left.y + 11),
  };
  GPathInfo info1 = { .num_points = 3, .points = peak1 };
  GPath *path1 = gpath_create(&info1);
  gpath_draw_filled(ctx, path1);
  gpath_destroy(path1);

  GPoint peak2[3] = {
    GPoint(top_left.x + 11, top_left.y + 4),
    GPoint(top_left.x + 6, top_left.y + 11),
    GPoint(top_left.x + 15, top_left.y + 11),
  };
  GPathInfo info2 = { .num_points = 3, .points = peak2 };
  GPath *path2 = gpath_create(&info2);
  gpath_draw_filled(ctx, path2);
  gpath_destroy(path2);
}


void feature_vector_icons_pressure_trend(GContext *ctx, GPoint top_left, uint8_t trend, GColor color) {
  GPoint center = GPoint(top_left.x + 5, top_left.y + 6);
  graphics_context_set_stroke_color(ctx, color);
  graphics_context_set_stroke_width(ctx, 2);
  if (trend == 1) { // rising
    graphics_draw_line(ctx, GPoint(center.x, center.y + 5), GPoint(center.x, center.y - 5));
    graphics_draw_line(ctx, GPoint(center.x, center.y - 5), GPoint(center.x - 3, center.y - 2));
    graphics_draw_line(ctx, GPoint(center.x, center.y - 5), GPoint(center.x + 3, center.y - 2));
  } else if (trend == 2) { // falling
    graphics_draw_line(ctx, GPoint(center.x, center.y - 5), GPoint(center.x, center.y + 5));
    graphics_draw_line(ctx, GPoint(center.x, center.y + 5), GPoint(center.x - 3, center.y + 2));
    graphics_draw_line(ctx, GPoint(center.x, center.y + 5), GPoint(center.x + 3, center.y + 2));
  } else { // flat
    graphics_draw_line(ctx, GPoint(center.x - 5, center.y), GPoint(center.x + 5, center.y));
  }
}



void feature_vector_icons_wind_direction(GContext *ctx, GPoint top_left, int16_t from_deg, GColor color) {
  GPoint center = GPoint(top_left.x + 6, top_left.y + 6);
  int32_t angle = (int32_t)(((from_deg + 180) % 360) * TRIG_MAX_ANGLE) / 360;
  int16_t len = 6;
  GPoint tip = GPoint(center.x + (len * sin_lookup(angle)) / TRIG_MAX_RATIO,
                       center.y - (len * cos_lookup(angle)) / TRIG_MAX_RATIO);
  GPoint tail = GPoint(center.x - (len * sin_lookup(angle)) / TRIG_MAX_RATIO,
                        center.y + (len * cos_lookup(angle)) / TRIG_MAX_RATIO);
  graphics_context_set_stroke_color(ctx, color);
  graphics_context_set_stroke_width(ctx, 1);
  graphics_draw_line(ctx, tail, tip);
  int32_t back_angle1 = angle + (TRIG_MAX_ANGLE * 150) / 360;
  int32_t back_angle2 = angle - (TRIG_MAX_ANGLE * 150) / 360;
  GPoint h1 = GPoint(tip.x + (4 * sin_lookup(back_angle1)) / TRIG_MAX_RATIO, tip.y - (4 * cos_lookup(back_angle1)) / TRIG_MAX_RATIO);
  GPoint h2 = GPoint(tip.x + (4 * sin_lookup(back_angle2)) / TRIG_MAX_RATIO, tip.y - (4 * cos_lookup(back_angle2)) / TRIG_MAX_RATIO);
  graphics_draw_line(ctx, tip, h1);
  graphics_draw_line(ctx, tip, h2);
}


void feature_vector_icons_flame(GContext *ctx, GPoint top_left, GColor color) {
  graphics_context_set_fill_color(ctx, color);
  GPoint pts[12] = {
    GPoint(top_left.x + 6, top_left.y + 0),
    GPoint(top_left.x + 8, top_left.y + 3),
    GPoint(top_left.x + 11, top_left.y + 7),
    GPoint(top_left.x + 11, top_left.y + 10),
    GPoint(top_left.x + 9, top_left.y + 13),
    GPoint(top_left.x + 6, top_left.y + 14),
    GPoint(top_left.x + 3, top_left.y + 13),
    GPoint(top_left.x + 1, top_left.y + 10),
    GPoint(top_left.x + 1, top_left.y + 7),
    GPoint(top_left.x + 3, top_left.y + 5),
    GPoint(top_left.x + 4, top_left.y + 8),
    GPoint(top_left.x + 5, top_left.y + 4),
  };
  GPathInfo info = { .num_points = 12, .points = pts };
  GPath *path = gpath_create(&info);
  if (!path) return;
  gpath_draw_filled(ctx, path);
  gpath_destroy(path);
}

void feature_vector_icons_calendar(GContext *ctx, GPoint top_left, GColor color) {
  graphics_context_set_fill_color(ctx, color);
  graphics_context_set_stroke_color(ctx, color);
  graphics_context_set_stroke_width(ctx, 1);
  graphics_draw_rect(ctx, GRect(top_left.x, top_left.y + 2, 12, 11));                 // page
  graphics_fill_rect(ctx, GRect(top_left.x, top_left.y + 2, 12, 4), 0, GCornerNone);  // header band
  graphics_fill_rect(ctx, GRect(top_left.x + 3, top_left.y, 2, 4), 0, GCornerNone);   // binder rings
  graphics_fill_rect(ctx, GRect(top_left.x + 7, top_left.y, 2, 4), 0, GCornerNone);
  graphics_fill_rect(ctx, GRect(top_left.x + 3, top_left.y + 8, 2, 2), 0, GCornerNone); // two day squares
  graphics_fill_rect(ctx, GRect(top_left.x + 7, top_left.y + 8, 2, 2), 0, GCornerNone);
}

// Phone, 16 px icon: body outline with a speaker slot, charge as a bar rising from the bottom (`unknown`: no bar).
void feature_vector_icons_phone(GContext *ctx, GPoint top_left, GColor color, int level, bool unknown) {
  const int w = 10, h = 15;
  int x = top_left.x + 2, y = top_left.y;
  graphics_context_set_stroke_color(ctx, color);
  graphics_context_set_fill_color(ctx, color);
  graphics_draw_round_rect(ctx, GRect(x, y, w, h), 2);
  graphics_draw_line(ctx, GPoint(x + w / 2 - 1, y + 2), GPoint(x + w / 2 + 1, y + 2));
  if (unknown) return;
  int fill = ((h - 6) * level) / 100;
  if (level > 0 && fill < 1) fill = 1;
  graphics_fill_rect(ctx, GRect(x + 2, y + h - 2 - fill, w - 4, fill), 0, GCornerNone);
}

// Music state, 16 px icon: 1 = play triangle, 2 = pause bars, anything else = note.
void feature_vector_icons_media_state(GContext *ctx, GPoint top_left, GColor color, uint8_t state) {
  const int s = 10, head = 3;
  int x = top_left.x + 1, y = top_left.y + 3;
  graphics_context_set_fill_color(ctx, color);
  graphics_context_set_stroke_color(ctx, color);
  if (state == 1) {
    GPoint pts[3] = { GPoint(x, y), GPoint(x, y + s), GPoint(x + s - 1, y + s / 2) };
    GPathInfo info = { .num_points = 3, .points = pts };
    GPath *path = gpath_create(&info);
    if (!path) return;
    gpath_draw_filled(ctx, path);
    gpath_destroy(path);
  } else if (state == 2) {
    graphics_fill_rect(ctx, GRect(x, y, 3, s), 0, GCornerNone);
    graphics_fill_rect(ctx, GRect(x + s - 3, y, 3, s), 0, GCornerNone);
  } else {
    graphics_fill_circle(ctx, GPoint(x + head, y + s - head), head);
    graphics_draw_line(ctx, GPoint(x + head * 2 - 1, y + s - head), GPoint(x + head * 2 - 1, y));
    graphics_draw_line(ctx, GPoint(x + head * 2 - 1, y), GPoint(x + s - 1, y + head));
  }
}

// Track progress bar `width` px wide, 5 px tall; `unknown` (no track length) draws a dotted track only.
void feature_vector_icons_progress_bar(GContext *ctx, GPoint top_left, int width, int pct, bool unknown, GColor color) {
  graphics_context_set_stroke_color(ctx, color);
  graphics_context_set_fill_color(ctx, color);
  if (unknown) {
    for (int x = 0; x < width; x += 3) graphics_draw_pixel(ctx, GPoint(top_left.x + x, top_left.y + 2));
    return;
  }
  graphics_draw_rect(ctx, GRect(top_left.x, top_left.y, width, 5));
  int fill = ((width - 2) * (pct < 0 ? 0 : (pct > 100 ? 100 : pct))) / 100;
  if (fill > 0) graphics_fill_rect(ctx, GRect(top_left.x + 1, top_left.y + 1, fill, 3), 0, GCornerNone);
}
