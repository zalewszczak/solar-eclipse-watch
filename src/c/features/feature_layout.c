#include "./feature_layout.h"
#include "../rendering/background/background_layer.h"
#include "../rendering/background/marker_layer.h"
#include "../fonts/font_lookup.h"
#include "./primitives/primitive_catalogue.h"

#define FEATURE_LAYOUT_CORNER_INSET_PX 2

static bool primitive_sequence_enabled(const uint8_t ids[10]) { return ids[0] != PRIM_ID_NONE; }
static bool primitive_sequence_needs_second_refresh(const uint8_t ids[10]) {
  for (int i = 0; i < 10 && ids[i] != PRIM_ID_NONE; i++)
    if (primitive_catalogue_refresh_class_for((PrimitiveId)ids[i]) == PRIMITIVE_REFRESH_SECOND) return true;
  return false;
}

uint8_t feature_layout_digital_side_mode(uint8_t bottom_style) {
  return feature_layout_is_digital_top_layout(bottom_style) ? bottom_style - 5 : bottom_style;
}
bool feature_layout_is_digital_top_layout(uint8_t bottom_style) {
  return bottom_style >= 5 && bottom_style != BOTTOM_STYLE_BIG_DIGITAL && bottom_style != BOTTOM_STYLE_GRID;
}

void feature_layout_digital_clock_area(uint8_t bottom_style, int16_t screen_w, int16_t *out_x, int16_t *out_w) {
  uint8_t side = feature_layout_digital_side_mode(bottom_style);
  // Round: the side complications sit by the circular cut-off, so the clock only moves aside by half a column.
  const int16_t shift = PBL_IF_ROUND_ELSE(CORNER_BOX_W / 2, CORNER_BOX_W);
  if (side == 2) { // right side only -- shift left
    *out_x = 0;
    *out_w = screen_w - shift;
  } else if (side == 3) { // left side only -- shift right
    *out_x = shift;
    *out_w = screen_w - shift;
  } else { // 0 (no sides) or 4 (both sides) -- centered, full width
    *out_x = 0;
    *out_w = screen_w;
  }
}

#ifdef PBL_ROUND
// Round layouts place every slot by an absolute row position (box_y, screen coordinates) and, for the
// edge groups, an x inset taken from the circle's chord at that row so text never meets the cut-off.
#define RSLOT_CENTER 0 // centred on the screen
#define RSLOT_LEFT 1   // text aligned to the left edge of the circle at that row
#define RSLOT_RIGHT 2  // text aligned to the right edge of the circle at that row

static int16_t round_chord_inset(int16_t box_y) {
  const int16_t r = PBL_DISPLAY_WIDTH / 2;
  int16_t top = box_y + 2 - r, bottom = box_y + CORNER_ROW_H - 2 - r; // visible text band, relative to the centre
  int16_t dy = top < 0 ? -top : top;
  int16_t dy2 = bottom < 0 ? -bottom : bottom;
  if (dy2 > dy) dy = dy2;
  if (dy >= r) return r;
  int32_t rem = (int32_t)r * r - (int32_t)dy * dy, x = r;
  while (x * x > rem) x--; // integer square root
  return (int16_t)(r - x + 2);
}

static void round_slot(FeaturesState *state, int slot, const uint8_t *ids, uint8_t color_mode,
                       int16_t box_y, int mode) {
  state->slots[slot] = (FeatureSlot){
    .active = primitive_sequence_enabled(ids), .color_mode = color_mode,
    .is_top = true, .is_left = mode != RSLOT_RIGHT, .is_middle = mode != RSLOT_CENTER, .is_edge = false,
    .top_offset = box_y + 2, .bottom_shift = 0,
    .middle_inset = mode == RSLOT_CENTER ? 0 : round_chord_inset(box_y),
    .center_horizontal = mode == RSLOT_CENTER, .center_vertical = false, .allow_outline = true,
    .needs_second_refresh = primitive_sequence_needs_second_refresh(ids),
  };
}
static void round_edge_slot(FeaturesState *state, int slot, int line, int16_t box_y, int mode) {
  const EclipseData *d = state->data;
  round_slot(state, slot, d->edge_line_primitive_ids[line], d->edge_line_color_mode[line], box_y, mode);
}
static void round_corner_slot(FeaturesState *state, int slot, int corner, int16_t box_y, int mode) {
  const EclipseData *d = state->data;
  round_slot(state, slot, d->corner_primitive_ids[corner], d->corner_color_mode[corner], box_y, mode);
}

// A group of edge slots (rows listed top to bottom) that is only partly active: one active slot is centred in the
// group's span, several are spread over it, so a lone complication sits in the middle of its edge instead of at the
// end of an empty pair. Fully active (or fully empty) groups keep their rows.
static void round_spread_group(FeaturesState *state, const int *slots, const int16_t *rows, int n, int mode) {
  int idx[4], k = 0;
  for (int i = 0; i < n && k < 4; i++) {
    if (state->slots[slots[i]].active) idx[k++] = i;
  }
  if (k == 0 || k == n) return;
  const int16_t first = rows[0], last = rows[n - 1];
  for (int j = 0; j < k; j++) {
    const int16_t y = k == 1 ? (first + last) / 2 : first + (last - first) * j / (k - 1);
    FeatureSlot *slot = &state->slots[slots[idx[j]]];
    slot->top_offset = y + 2;
    slot->middle_inset = mode == RSLOT_CENTER ? 0 : round_chord_inset(y);
  }
}
#endif

void feature_layout_recompute(FeaturesState *state) {
  for (int i = 0; i < FEATURES_MAX_SLOTS; i++) state->slots[i].active = false;

  EclipseData *d = state->data;
  if (!d) return;

  bool is_analog = d->bottom_style == 1;
  bool is_big_digital = d->bottom_style == BOTTOM_STYLE_BIG_DIGITAL;
  bool is_grid = d->bottom_style == BOTTOM_STYLE_GRID;
  bool is_digital_top = feature_layout_is_digital_top_layout(d->bottom_style);
  uint8_t marker_style = d->big_analog_marker_style;
  bool marker_is_bitmap = marker_style >= 3 && marker_style <= 7;

  // Inner-empty-area margins: fixed per bitmap style (3-7); every other
  // style (the custom hour/second rings, which is also what the phone
  // sends for the Minimal/Braun/Swiss/Classy/None presets) is computed
  // from those rings + marker text below.
  typedef struct { int8_t top, bottom, left, right; } EdgeMargins;
#ifdef PBL_ROUND
  // Round dial art is its own set of images (resources/round); these margins are first estimates
  // taken from the equivalent Modern designs, to be tuned against the real round artwork.
  static const EdgeMargins BITMAP_STYLE_MARGINS[5] = {
    { 48, 48, 50, 50 }, // 3: Modern
    { 45, 45, 49, 49 }, // 4: Shadow
    { 51, 51, 48, 48 }, // 5: Tally
    { 58, 59, 65, 65 }, // 6: Bell
    { 50, 45, 39, 33 }, // 7: Fancy
  };
#else
  static const EdgeMargins BITMAP_STYLE_MARGINS[5] = {
    { 34, 30, 40, 35 }, // 3: Modern
    { 37, 33, 38, 33 }, // 4: Shadow
    { 44, 40, 25, 15 }, // 5: Tally
    { 46, 42, 45, 45 }, // 6: Bell
    { 44, 40, 30, 20 }, // 7: Fancy
  };
#endif
  int16_t dyn_upper_offset = 24, dyn_bottom_shift = 20, dyn_left_inset = 0, dyn_right_inset = 0;
  if (is_analog && marker_is_bitmap) {
    const EdgeMargins *m = &BITMAP_STYLE_MARGINS[marker_style - 3];
    dyn_upper_offset = m->top; dyn_bottom_shift = m->bottom; dyn_left_inset = m->left; dyn_right_inset = m->right;
  } else if (!marker_is_bitmap) {
    GRect screen = GRect(0, 0, PBL_DISPLAY_WIDTH, PBL_DISPLAY_HEIGHT);
    GPoint center = GPoint(screen.size.w / 2, screen.size.h / 2);
    uint8_t pct = d->custom_hour_marker.thickness != 0 ? d->custom_hour_marker.inner_border_pct : 100;
    uint8_t ecc = d->custom_hour_marker.thickness != 0 ? d->custom_hour_marker.inner_eccentricity : 100;
    GPoint top_pt = marker_layer_point_on_ring(center, screen, 0, pct, ecc);
    GPoint right_pt = marker_layer_point_on_ring(center, screen, TRIG_MAX_ANGLE / 4, pct, ecc);
    GPoint bottom_pt = marker_layer_point_on_ring(center, screen, TRIG_MAX_ANGLE / 2, pct, ecc);
    GPoint left_pt = marker_layer_point_on_ring(center, screen, (TRIG_MAX_ANGLE * 3) / 4, pct, ecc);
#ifdef PBL_ROUND
    int16_t margin = 2 + 3; // round: a little more room around programmatically drawn indices
#else
    int16_t margin = 2;
#endif
    if (top_pt.y + margin > dyn_upper_offset) dyn_upper_offset = top_pt.y + margin;
    if (screen.size.h - bottom_pt.y + margin > dyn_bottom_shift) dyn_bottom_shift = screen.size.h - bottom_pt.y + margin;
    int16_t left_reach = left_pt.x + margin, right_reach = screen.size.w - right_pt.x + margin;
    if (left_reach > dyn_left_inset) dyn_left_inset = left_reach;
    if (right_reach > dyn_right_inset) dyn_right_inset = right_reach;
  }

  if (is_analog) {
    bool has_line2 = primitive_sequence_enabled(d->edge_line_primitive_ids[1]);
    int16_t line1_offset = has_line2 ? dyn_upper_offset : dyn_upper_offset + CORNER_ROW_H / 2;
    state->slots[SLOT_UPPER_L1] = (FeatureSlot){
      .active = primitive_sequence_enabled(d->edge_line_primitive_ids[0]), .color_mode = d->edge_line_color_mode[0],
      .is_top = true, .is_left = true, .is_middle = false, .is_edge = false,
      .top_offset = line1_offset, .bottom_shift = 0, .middle_inset = 0,
      .center_horizontal = true, .center_vertical = false, .allow_outline = true,
      .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[0]),
    };
    if (has_line2) {
      state->slots[SLOT_UPPER_L2] = (FeatureSlot){
        .active = primitive_sequence_enabled(d->edge_line_primitive_ids[1]), .color_mode = d->edge_line_color_mode[1],
        .is_top = true, .is_left = true, .is_middle = false, .is_edge = false,
        .top_offset = dyn_upper_offset + CORNER_ROW_H, .bottom_shift = 0, .middle_inset = 0,
        .center_horizontal = true, .center_vertical = false, .allow_outline = true,
        .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[1]),
      };
    }

    has_line2 = primitive_sequence_enabled(d->edge_line_primitive_ids[3]);
    int16_t line1_shift = has_line2 ? dyn_bottom_shift + CORNER_ROW_H : dyn_bottom_shift + CORNER_ROW_H / 2;
    state->slots[SLOT_BOTTOM_L1] = (FeatureSlot){
      .active = primitive_sequence_enabled(d->edge_line_primitive_ids[2]), .color_mode = d->edge_line_color_mode[2],
      .is_top = false, .is_left = true, .is_middle = false, .is_edge = false,
      .top_offset = 0, .bottom_shift = line1_shift, .middle_inset = 0,
      .center_horizontal = true, .center_vertical = false, .allow_outline = true,
      .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[2]),
    };
    if (has_line2) {
      state->slots[SLOT_BOTTOM_L2] = (FeatureSlot){
        .active = primitive_sequence_enabled(d->edge_line_primitive_ids[3]), .color_mode = d->edge_line_color_mode[3],
        .is_top = false, .is_left = true, .is_middle = false, .is_edge = false,
        .top_offset = 0, .bottom_shift = dyn_bottom_shift, .middle_inset = 0,
        .center_horizontal = true, .center_vertical = false, .allow_outline = true,
        .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[3]),
      };
    }

    has_line2 = primitive_sequence_enabled(d->edge_line_primitive_ids[5]);
    line1_offset = has_line2 ? -(CORNER_ROW_H / 2) : 0;
    state->slots[SLOT_LEFT_L1] = (FeatureSlot){
      .active = primitive_sequence_enabled(d->edge_line_primitive_ids[4]), .color_mode = d->edge_line_color_mode[4],
      .is_top = false, .is_left = true, .is_middle = true, .is_edge = false,
      .top_offset = line1_offset, .bottom_shift = 0, .middle_inset = dyn_left_inset,
      .center_horizontal = false, .center_vertical = true, .allow_outline = true,
      .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[4]),
    };
    if (has_line2) {
      state->slots[SLOT_LEFT_L2] = (FeatureSlot){
        .active = primitive_sequence_enabled(d->edge_line_primitive_ids[5]), .color_mode = d->edge_line_color_mode[5],
        .is_top = false, .is_left = true, .is_middle = true, .is_edge = false,
        .top_offset = CORNER_ROW_H / 2, .bottom_shift = 0, .middle_inset = dyn_left_inset,
        .center_horizontal = false, .center_vertical = true, .allow_outline = true,
        .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[5]),
      };
    }

    has_line2 = primitive_sequence_enabled(d->edge_line_primitive_ids[7]);
    line1_offset = has_line2 ? -(CORNER_ROW_H / 2) : 0;
    state->slots[SLOT_RIGHT_L1] = (FeatureSlot){
      .active = primitive_sequence_enabled(d->edge_line_primitive_ids[6]), .color_mode = d->edge_line_color_mode[6],
      .is_top = false, .is_left = false, .is_middle = true, .is_edge = false,
      .top_offset = line1_offset, .bottom_shift = 0, .middle_inset = dyn_right_inset,
      .center_horizontal = false, .center_vertical = true, .allow_outline = true,
      .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[6]),
    };
    if (has_line2) {
      state->slots[SLOT_RIGHT_L2] = (FeatureSlot){
        .active = primitive_sequence_enabled(d->edge_line_primitive_ids[7]), .color_mode = d->edge_line_color_mode[7],
        .is_top = false, .is_left = false, .is_middle = true, .is_edge = false,
        .top_offset = CORNER_ROW_H / 2, .bottom_shift = 0, .middle_inset = dyn_right_inset,
        .center_horizontal = false, .center_vertical = true, .allow_outline = true,
        .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[7]),
      };
    }
  }

  // Big Digital: corners (set unconditionally below) plus exactly one
  // top-center and one bottom-center feature -- no sides, no seconds.
  // The two center features are pulled inward by one full feature row
  // (24px), leaving a deliberate gap from the screen edge. Grid has no
  // center features at all, so its corresponding slots stay inactive.
  if (is_big_digital) {
    state->slots[SLOT_UPPER_L1] = (FeatureSlot){
      .active = primitive_sequence_enabled(d->edge_line_primitive_ids[0]), .color_mode = d->edge_line_color_mode[0],
      .is_top = true, .is_left = true, .is_middle = false, .is_edge = false,
      .top_offset = CORNER_ROW_H, .bottom_shift = 0, .middle_inset = 0,
      .center_horizontal = true, .center_vertical = false, .allow_outline = true,
      .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[0]),
    };
    state->slots[SLOT_BOTTOM_L1] = (FeatureSlot){
      .active = primitive_sequence_enabled(d->edge_line_primitive_ids[2]), .color_mode = d->edge_line_color_mode[2],
      .is_top = false, .is_left = true, .is_middle = false, .is_edge = false,
      .top_offset = 0, .bottom_shift = CORNER_ROW_H, .middle_inset = 0,
      .center_horizontal = true, .center_vertical = false, .allow_outline = true,
      .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[2]),
    };
  }

#ifdef PBL_ROUND
  // Round layouts (260x260 circle). Edge slots are placed by absolute row; see round_slot().
  if (is_grid) {
    // Grid: two lines above, two below and two on each side of the grid square (8 edge slots).
    round_edge_slot(state, SLOT_UPPER_L1, 0, 8, RSLOT_CENTER);
    round_edge_slot(state, SLOT_UPPER_L2, 1, 26, RSLOT_CENTER);
    round_edge_slot(state, SLOT_BOTTOM_L1, 2, 210, RSLOT_CENTER);
    round_edge_slot(state, SLOT_BOTTOM_L2, 3, 228, RSLOT_CENTER);
    round_edge_slot(state, SLOT_LEFT_L1, 4, 106, RSLOT_LEFT);
    round_edge_slot(state, SLOT_LEFT_L2, 5, 130, RSLOT_LEFT);
    round_edge_slot(state, SLOT_RIGHT_L1, 6, 106, RSLOT_RIGHT);
    round_edge_slot(state, SLOT_RIGHT_L2, 7, 130, RSLOT_RIGHT);
    { static const int up[] = {SLOT_UPPER_L1, SLOT_UPPER_L2}, dn[] = {SLOT_BOTTOM_L1, SLOT_BOTTOM_L2};
      static const int lf[] = {SLOT_LEFT_L1, SLOT_LEFT_L2}, rt[] = {SLOT_RIGHT_L1, SLOT_RIGHT_L2};
      static const int16_t r_up[] = {8, 26}, r_dn[] = {210, 228}, r_side[] = {106, 130};
      round_spread_group(state, up, r_up, 2, RSLOT_CENTER); round_spread_group(state, dn, r_dn, 2, RSLOT_CENTER);
      round_spread_group(state, lf, r_side, 2, RSLOT_LEFT); round_spread_group(state, rt, r_side, 2, RSLOT_RIGHT); }
  } else if (is_big_digital) {
    // Big digital: three lines above (upper 1-2 + top-left corner slot), three below (bottom 1-2 + bottom-left
    // corner slot) and two on each side.
    round_edge_slot(state, SLOT_UPPER_L1, 0, 4, RSLOT_CENTER);
    round_edge_slot(state, SLOT_UPPER_L2, 1, 22, RSLOT_CENTER);
    round_corner_slot(state, SLOT_CORNER_TL, 0, 40, RSLOT_CENTER);
    round_corner_slot(state, SLOT_CORNER_BL, 2, 196, RSLOT_CENTER);
    round_edge_slot(state, SLOT_BOTTOM_L1, 2, 214, RSLOT_CENTER);
    round_edge_slot(state, SLOT_BOTTOM_L2, 3, 232, RSLOT_CENTER);
    round_edge_slot(state, SLOT_LEFT_L1, 4, 106, RSLOT_LEFT);
    round_edge_slot(state, SLOT_LEFT_L2, 5, 130, RSLOT_LEFT);
    round_edge_slot(state, SLOT_RIGHT_L1, 6, 106, RSLOT_RIGHT);
    round_edge_slot(state, SLOT_RIGHT_L2, 7, 130, RSLOT_RIGHT);
    { static const int up[] = {SLOT_UPPER_L1, SLOT_UPPER_L2, SLOT_CORNER_TL}, dn[] = {SLOT_CORNER_BL, SLOT_BOTTOM_L1, SLOT_BOTTOM_L2};
      static const int lf[] = {SLOT_LEFT_L1, SLOT_LEFT_L2}, rt[] = {SLOT_RIGHT_L1, SLOT_RIGHT_L2};
      static const int16_t r_up[] = {4, 22, 40}, r_dn[] = {196, 214, 232}, r_side[] = {106, 130};
      round_spread_group(state, up, r_up, 3, RSLOT_CENTER); round_spread_group(state, dn, r_dn, 3, RSLOT_CENTER);
      round_spread_group(state, lf, r_side, 2, RSLOT_LEFT); round_spread_group(state, rt, r_side, 2, RSLOT_RIGHT); }
  } else if (!is_analog) {
    // Digital top / bar. Main complication on the sky side of the clock, one more on the screen edge on the
    // clock's far side (BOTTOM_L2), the two-line left/right edge groups (always available) and, tied to
    // "Side complications", two corner-slot rows per side next to the clock by the circular cut-off.
    const int16_t H = DIGITAL_PANEL_H, bar_top = PBL_DISPLAY_HEIGHT - H;
    const uint8_t sides = feature_layout_digital_side_mode(d->bottom_style);
    const bool left_on = sides == 3 || sides == 4, right_on = sides == 2 || sides == 4;
    const int16_t main_y = is_digital_top ? H - 26 : bar_top - 2 + DIGITAL_BAR_DROP * 2 / 5; // bar: the arc is lower now, so the main line follows it
    round_edge_slot(state, SLOT_BOTTOM_L1, 2, main_y, RSLOT_CENTER);
    round_edge_slot(state, SLOT_BOTTOM_L2, 3, is_digital_top ? 4 : PBL_DISPLAY_HEIGHT - 28, RSLOT_CENTER);
    const int16_t mid_shift = is_digital_top ? 0 : -8; // keep the edge groups clear of the panel
    for (int side = 0; side < 2; side++) {
      const bool left = side == 0;
      const int first = left ? 4 : 6;
      const int16_t y = PBL_DISPLAY_HEIGHT / 2 - CORNER_ROW_H + mid_shift + (is_digital_top ? 16 : 0);
      round_edge_slot(state, left ? SLOT_LEFT_L1 : SLOT_RIGHT_L1, first, y, left ? RSLOT_LEFT : RSLOT_RIGHT);
      round_edge_slot(state, left ? SLOT_LEFT_L2 : SLOT_RIGHT_L2, first + 1, y + CORNER_ROW_H, left ? RSLOT_LEFT : RSLOT_RIGHT);
    }
    const int16_t side_y1 = is_digital_top ? 34 : bar_top + 26;
    const int16_t side_y2 = side_y1 + CORNER_ROW_H;
    round_corner_slot(state, SLOT_CORNER_TL, 0, side_y1, RSLOT_LEFT);
    round_corner_slot(state, SLOT_CORNER_BL, 2, side_y2, RSLOT_LEFT);
    round_corner_slot(state, SLOT_CORNER_TR, 1, side_y1, RSLOT_RIGHT);
    round_corner_slot(state, SLOT_CORNER_BR, 3, side_y2, RSLOT_RIGHT);
    if (!left_on) state->slots[SLOT_CORNER_TL].active = state->slots[SLOT_CORNER_BL].active = false;
    if (!right_on) state->slots[SLOT_CORNER_TR].active = state->slots[SLOT_CORNER_BR].active = false;
  }
#else
  // Digital-mode-only equivalent of the 4 blocks above -- the 8 edge
  if (!is_analog && !is_big_digital && !is_grid) {
    int16_t clock_x, clock_w;
    feature_layout_digital_clock_area(d->bottom_style, PBL_DISPLAY_WIDTH, &clock_x, &clock_w);

    // 1 = nearest the clock, 3 = nearest the screen's own outer edge
    int16_t row1_off = CORNER_ROW_H * 2, row2_off = CORNER_ROW_H, row3_off = 0;
    state->slots[SLOT_LEFT_L1] = (FeatureSlot){
      .active = primitive_sequence_enabled(d->edge_line_primitive_ids[4]), .color_mode = d->edge_line_color_mode[4],
      .is_top = is_digital_top, .is_left = true, .is_middle = false, .is_edge = true,
      .top_offset = is_digital_top ? row1_off : 0, .bottom_shift = is_digital_top ? 0 : row1_off, .middle_inset = 0,
      .center_horizontal = false, .center_vertical = false, .allow_outline = true,
      .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[4]),
    };
    state->slots[SLOT_LEFT_L2] = (FeatureSlot){
      .active = primitive_sequence_enabled(d->edge_line_primitive_ids[5]), .color_mode = d->edge_line_color_mode[5],
      .is_top = is_digital_top, .is_left = true, .is_middle = false, .is_edge = true,
      .top_offset = is_digital_top ? row2_off : 0, .bottom_shift = is_digital_top ? 0 : row2_off, .middle_inset = 0,
      .center_horizontal = false, .center_vertical = false, .allow_outline = true,
      .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[5]),
    };
    state->slots[SLOT_UPPER_L1] = (FeatureSlot){ // reused: digital left column, row 3 -- reads upper_middle_line1
      .active = primitive_sequence_enabled(d->edge_line_primitive_ids[0]), .color_mode = d->edge_line_color_mode[0],
      .is_top = is_digital_top, .is_left = true, .is_middle = false, .is_edge = true,
      .top_offset = row3_off, .bottom_shift = row3_off, .middle_inset = 0,
      .center_horizontal = false, .center_vertical = false, .allow_outline = true,
      .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[0]),
    };

    state->slots[SLOT_RIGHT_L1] = (FeatureSlot){
      .active = primitive_sequence_enabled(d->edge_line_primitive_ids[6]), .color_mode = d->edge_line_color_mode[6],
      .is_top = is_digital_top, .is_left = false, .is_middle = false, .is_edge = true,
      .top_offset = is_digital_top ? row1_off : 0, .bottom_shift = is_digital_top ? 0 : row1_off, .middle_inset = 0,
      .center_horizontal = false, .center_vertical = false, .allow_outline = true,
      .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[6]),
    };
    state->slots[SLOT_RIGHT_L2] = (FeatureSlot){
      .active = primitive_sequence_enabled(d->edge_line_primitive_ids[7]), .color_mode = d->edge_line_color_mode[7],
      .is_top = is_digital_top, .is_left = false, .is_middle = false, .is_edge = true,
      .top_offset = is_digital_top ? row2_off : 0, .bottom_shift = is_digital_top ? 0 : row2_off, .middle_inset = 0,
      .center_horizontal = false, .center_vertical = false, .allow_outline = true,
      .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[7]),
    };
    state->slots[SLOT_UPPER_L2] = (FeatureSlot){ // reused: digital right column, row 3 -- reads upper_middle_line2
      .active = primitive_sequence_enabled(d->edge_line_primitive_ids[1]), .color_mode = d->edge_line_color_mode[1],
      .is_top = is_digital_top, .is_left = false, .is_middle = false, .is_edge = true,
      .top_offset = row3_off, .bottom_shift = row3_off, .middle_inset = 0,
      .center_horizontal = false, .center_vertical = false, .allow_outline = true,
      .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[1]),
    };

    // Single bottom feature -- reuses bottom_middle_line1 (analog's
    state->slots[SLOT_BOTTOM_L1] = (FeatureSlot){
      .active = primitive_sequence_enabled(d->edge_line_primitive_ids[2]), .color_mode = d->edge_line_color_mode[2],
      .is_top = is_digital_top, .is_left = true, .is_middle = false, .is_edge = false,
      .top_offset = 0, .bottom_shift = 0, .middle_inset = 0,
      .center_horizontal = false, .center_vertical = false, .allow_outline = true,
      .custom_box = true, .box_x = clock_x, .box_w = clock_w,
      .needs_second_refresh = primitive_sequence_needs_second_refresh(d->edge_line_primitive_ids[2]),
    };
  }
#endif

#ifdef PBL_ROUND
  if (is_analog) { // analog: the four corner slots become two lines on each side by the cut-off
    round_corner_slot(state, SLOT_CORNER_TL, 0, 52, RSLOT_LEFT);
    round_corner_slot(state, SLOT_CORNER_TR, 1, 52, RSLOT_RIGHT);
    round_corner_slot(state, SLOT_CORNER_BL, 2, 184, RSLOT_LEFT);
    round_corner_slot(state, SLOT_CORNER_BR, 3, 184, RSLOT_RIGHT);
  }
#else
  // Corners always just draw whatever d->corner_primitive_ids[] says, for
  int16_t top_corner_shift = is_digital_top ? DIGITAL_PANEL_H : 0;
  state->slots[SLOT_CORNER_TL] = (FeatureSlot){
    .active = primitive_sequence_enabled(d->corner_primitive_ids[0]), .color_mode = d->corner_color_mode[0],
    .is_top = true, .is_left = true, .is_middle = false, .is_edge = true,
    .top_offset = FEATURE_LAYOUT_CORNER_INSET_PX + top_corner_shift, .bottom_shift = 0,
    .center_horizontal = false, .center_vertical = false, .allow_outline = true,
    .needs_second_refresh = primitive_sequence_needs_second_refresh(d->corner_primitive_ids[0]),
  };
  state->slots[SLOT_CORNER_TR] = (FeatureSlot){
    .active = primitive_sequence_enabled(d->corner_primitive_ids[1]), .color_mode = d->corner_color_mode[1],
    .is_top = true, .is_left = false, .is_middle = false, .is_edge = true,
    .top_offset = FEATURE_LAYOUT_CORNER_INSET_PX + top_corner_shift, .bottom_shift = 0,
    .center_horizontal = false, .center_vertical = false, .allow_outline = true,
    .needs_second_refresh = primitive_sequence_needs_second_refresh(d->corner_primitive_ids[1]),
  };
  // Bottom corners (BL/BR): stay anchored to the SKY's own bottom
  int16_t bottom_corner_shift = (is_analog || is_digital_top || is_big_digital || is_grid) ? 0 : DIGITAL_PANEL_H;
  state->slots[SLOT_CORNER_BL] = (FeatureSlot){
    .active = primitive_sequence_enabled(d->corner_primitive_ids[2]), .color_mode = d->corner_color_mode[2],
    .is_top = false, .is_left = true, .is_middle = false, .is_edge = true,
    .top_offset = 0, .bottom_shift = bottom_corner_shift,
    .center_horizontal = false, .center_vertical = false, .allow_outline = true,
    .needs_second_refresh = primitive_sequence_needs_second_refresh(d->corner_primitive_ids[2]),
  };
  state->slots[SLOT_CORNER_BR] = (FeatureSlot){
    .active = primitive_sequence_enabled(d->corner_primitive_ids[3]), .color_mode = d->corner_color_mode[3],
    .is_top = false, .is_left = false, .is_middle = false, .is_edge = true,
    .top_offset = 0, .bottom_shift = bottom_corner_shift,
    .center_horizontal = false, .center_vertical = false, .allow_outline = true,
    .needs_second_refresh = primitive_sequence_needs_second_refresh(d->corner_primitive_ids[3]),
  };
#endif
}
