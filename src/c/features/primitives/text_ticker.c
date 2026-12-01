#include "./text_ticker.h"

#ifdef PBL_COLOR

static AppTimer *s_timer = NULL;
static uint8_t s_offset = 0;
static uint32_t s_remaining_ms = 0;
static void (*s_refresh)(void *) = NULL;
static void *s_context = NULL;

static bool has_ticker(const EclipseData *data) {
  const uint8_t *p = data->phone_slots;
  const uint8_t *end = p + PHONE_SLOTS_BYTES;
  while (p + 3 <= end && p[0] != PHONE_SLOT_END) {
    bool icon = (p[0] & PHONE_SLOT_ICON) != 0;
    uint8_t size = icon ? 5 : (uint8_t)(3 + p[2]);
    if (p + size > end) return false;
    if (!icon && (p[0] & PHONE_SLOT_TICKER) && p[2] > TEXT_TICKER_WINDOW) return true;
    p += size;
  }
  return false;
}

static void finish(void) {
  s_timer = NULL;
  if (s_offset != 0) {
    s_offset = 0;
    if (s_refresh) s_refresh(s_context);
  }
}

static void step(void *data) {
  (void)data;
  s_timer = NULL;
  if (s_remaining_ms <= TEXT_TICKER_STEP_MS) { s_remaining_ms = 0; finish(); return; }
  s_remaining_ms -= TEXT_TICKER_STEP_MS;
  if (s_offset < 2 * TEXT_TICKER_WINDOW) { // 45 characters at most: 30 shifts reach the last window
    s_offset++;
    if (s_refresh) s_refresh(s_context);
  }
  s_timer = app_timer_register(TEXT_TICKER_STEP_MS, step, NULL);
}

static void begin(void *data) {
  (void)data;
  s_timer = NULL;
  step(NULL);
}

void text_ticker_shake(const EclipseData *data, void (*refresh)(void *context), void *context) {
  if (!has_ticker(data)) return;
  s_refresh = refresh;
  s_context = context;
  uint32_t seconds = data->shake_label_seconds > 0 ? data->shake_label_seconds : 3;
  uint32_t total = seconds * 1000;
  if (total <= TEXT_TICKER_WAIT_MS) return;
  if (s_timer) app_timer_cancel(s_timer);
  bool moved = s_offset != 0;
  s_offset = 0;
  if (moved && s_refresh) s_refresh(s_context); // a new shake restarts from line 1
  s_remaining_ms = total - TEXT_TICKER_WAIT_MS + TEXT_TICKER_STEP_MS;
  s_timer = app_timer_register(TEXT_TICKER_WAIT_MS, begin, NULL);
}

uint8_t text_ticker_offset(void) { return s_offset; }

void text_ticker_deinit(void) {
  if (s_timer) { app_timer_cancel(s_timer); s_timer = NULL; }
  s_offset = 0;
  s_refresh = NULL;
}

#endif
