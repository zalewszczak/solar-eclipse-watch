#include "./grid_display.h"
#include "../../fonts/font_lookup.h"
#include "../../data/eclipse_ui.h"
#include "../../features/feature_rules.h"
#include "../../features/feature_render.h"

#define GRID_SIZE 4
#define GRID_CELLS (GRID_SIZE * GRID_SIZE)
#ifdef PBL_ROUND
// The 4x4 area is a 176 px square centred on the 260 px circle: its corners are 124.5 px from the centre (radius 130).
#define GRID_PAD_SIDES 42
#define GRID_PAD_TOPBOTTOM 42
#else
#define GRID_PAD_SIDES 10
#define GRID_PAD_TOPBOTTOM 24
#endif
#define GRID_EXTRA_BUFFER 20

static EclipseData *s_data;
static Layer *s_panel_layer;
static TextLayer *s_cells[GRID_CELLS];
static char s_cell_text[GRID_CELLS][2]; // 1 char + NUL; TextLayer keeps a pointer, not a copy
static FontSlot s_font_slot = FONT_SLOT_EMPTY;
static GFont s_font;
static GColor s_main_color;

// The panel is drawn before its children, so the outline of every character is painted here, and the TextLayers
// on top draw the characters themselves (no extra layers).
static void grid_panel_update_proc(Layer *layer, GContext *ctx) {
  (void)layer;
  if (!s_data || !s_data->outline_style || !s_font) return;
  for (int i = 0; i < GRID_CELLS; i++) {
    if (!s_cells[i] || s_cell_text[i][0] == ' ' || s_cell_text[i][0] == '\0') continue;
    GRect f = layer_get_frame(text_layer_get_layer(s_cells[i]));
    feature_render_draw_text_outline_only(ctx, s_cell_text[i], s_font, GRect(0 + f.origin.x, f.origin.y, f.size.w, f.size.h),
                                          GTextOverflowModeFill, GTextAlignmentCenter, s_main_color, s_data->outline_style);
  }
}
static int16_t s_grid_x0, s_grid_y0, s_cell_w, s_cell_h;

static const char *ordinal_suffix(int day) {
  int mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return "TH";
  switch (day % 10) {
    case 1: return "ST";
    case 2: return "ND";
    case 3: return "RD";
    default: return "TH";
  }
}

static void set_cell(int idx, char c) {
  s_cell_text[idx][0] = c;
  s_cell_text[idx][1] = '\0';
  text_layer_set_text(s_cells[idx], s_cell_text[idx]);
}

void grid_display_refresh(void) {
  if (!s_data || !s_cells[0]) return;
  time_t now = time(NULL);
  struct tm *t = localtime(&now);

  GColor bg, main_color, accent_color;
  eclipse_ui_get_active_color_scheme(s_data, now, &bg, &main_color, &accent_color);
  (void)bg;

  char buf[10];

  // Row 0: HH MM, one digit per cell, always zero-padded.
  int hour = t->tm_hour, minute = t->tm_min;
  if (!clock_is_24h_style()) {
    hour = hour % 12;
  }
  set_cell(0, (char)('0' + hour / 10));
  set_cell(1, (char)('0' + hour % 10));
  set_cell(2, (char)('0' + minute / 10));
  set_cell(3, (char)('0' + minute % 10));

  // Row 1: first 4 letters of the weekday name, uppercased.
  strftime(buf, sizeof(buf), "%A", t);
  feature_rules_to_upper_str(buf);
  for (int i = 0; i < 4; i++) set_cell(4 + i, buf[i] ? buf[i] : ' ');

  // Row 2: day of month (zero-padded) + its ordinal suffix, e.g. "14TH".
  int day = t->tm_mday;
  const char *suffix = ordinal_suffix(day);
  set_cell(8, (char)('0' + day / 10));
  set_cell(9, (char)('0' + day % 10));
  set_cell(10, suffix[0]);
  set_cell(11, suffix[1]);

  // Row 3: first 4 letters of the month name, uppercased -- blank cells
  // for a shorter name (e.g. "MAY ").
  strftime(buf, sizeof(buf), "%B", t);
  feature_rules_to_upper_str(buf);
  for (int i = 0; i < 4; i++) set_cell(12 + i, buf[i] ? buf[i] : ' ');

  for (int i = 0; i < GRID_CELLS; i++) {
    text_layer_set_text_color(s_cells[i], main_color);
  }
  s_main_color = main_color;
  if (s_panel_layer) layer_mark_dirty(s_panel_layer);
}

void grid_display_apply_font(void) {
  if (!s_data) return;
  GFont font = font_lookup_resolve(&s_font_slot, s_data->clock_font);
  s_font = font;
  // Same technique as clock_display.c's own digital clock: a fixed
  // per-cell box tall enough for the tallest font would leave every
  // shorter font sitting high in its cell (Pebble draws text top-aligned
  // within its box), so instead each cell's own box is resized to the
  // selected font's real height + fine-tune offset and re-centered on
  // that cell's fixed center point -- text_layer_set_font() alone
  // doesn't touch layout, so this has to happen here too, not just at
  // creation.
  int16_t font_h = font_lookup_height(s_data->clock_font) + font_lookup_y_offset(s_data->clock_font);
  for (int i = 0; i < GRID_CELLS; i++) {
    if (!s_cells[i]) continue;
    text_layer_set_font(s_cells[i], font);
    int16_t row = i / GRID_SIZE, col = i % GRID_SIZE;
    int16_t cell_cy = s_grid_y0 + row * s_cell_h + s_cell_h / 2;
    GRect cell_frame = GRect(s_grid_x0 + col * s_cell_w - GRID_EXTRA_BUFFER / 2, cell_cy - font_h / 2, s_cell_w + GRID_EXTRA_BUFFER, font_h + GRID_EXTRA_BUFFER);
    layer_set_frame(text_layer_get_layer(s_cells[i]), cell_frame);
  }
}

void grid_display_init(EclipseData *data) {
  s_data = data;
}

void grid_display_deinit(void) {
  font_lookup_release(&s_font_slot);
  s_font = NULL;
  s_data = NULL;
}

Layer *grid_display_panel_layer(void) {
  return s_panel_layer;
}

void grid_display_create_panel(Layer *parent, GRect frame) {
  s_panel_layer = layer_create(frame);
  layer_add_child(parent, s_panel_layer);
  layer_set_update_proc(s_panel_layer, grid_panel_update_proc);

  int16_t grid_w = frame.size.w - 2 * GRID_PAD_SIDES;
  int16_t grid_h = frame.size.h - 2 * GRID_PAD_TOPBOTTOM;
  s_grid_x0 = GRID_PAD_SIDES;
  s_grid_y0 = GRID_PAD_TOPBOTTOM;
  s_cell_w = grid_w / GRID_SIZE;
  s_cell_h = grid_h / GRID_SIZE;

  for (int i = 0; i < GRID_CELLS; i++) {
    // Real per-cell frame (font-height-aware) is set by
    // grid_display_apply_font() below, once the font is known -- this
    // placeholder just needs to exist so text_layer_create() has
    // somewhere to put it first; its exact position/size doesn't matter.
    TextLayer *cell = text_layer_create(GRectZero);
    text_layer_set_background_color(cell, GColorClear);
    text_layer_set_text_alignment(cell, GTextAlignmentCenter);
    s_cell_text[i][0] = ' ';
    s_cell_text[i][1] = '\0';
    text_layer_set_text(cell, s_cell_text[i]);
    layer_add_child(s_panel_layer, text_layer_get_layer(cell));
    s_cells[i] = cell;
  }

  grid_display_apply_font();
  grid_display_refresh();
}

void grid_display_destroy_panel(void) {
  if (!s_panel_layer) return;
  for (int i = 0; i < GRID_CELLS; i++) {
    if (s_cells[i]) {
      text_layer_destroy(s_cells[i]);
      s_cells[i] = NULL;
    }
  }
  layer_destroy(s_panel_layer);
  s_panel_layer = NULL;
}
