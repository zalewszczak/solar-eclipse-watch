#pragma once
#include <pebble.h>
#include "../../data/eclipse_data.h"

// "Scroll on shake" for long complication texts (PHONE_SLOT_TICKER records). Idle: the first 15 characters
// (line 1) show. After a shake the ticker waits TEXT_TICKER_WAIT_MS, then moves a 15-character window one
// character every TEXT_TICKER_STEP_MS across the whole (up to 45 character) text, holds on the last window
// and goes back to line 1 when the shake window (shake_seconds) is over. Colour platforms only.
#define TEXT_TICKER_WINDOW   15
#define TEXT_TICKER_WAIT_MS  700
#define TEXT_TICKER_STEP_MS  250

#ifdef PBL_COLOR
// Called on every shake. `refresh` is invoked whenever the visible window changed.
void text_ticker_shake(const EclipseData *data, void (*refresh)(void *context), void *context);
// Characters the window is shifted right now (0 when idle).
uint8_t text_ticker_offset(void);
void text_ticker_deinit(void);
#else
static inline void text_ticker_shake(const EclipseData *data, void (*refresh)(void *context), void *context) {
  (void)data; (void)refresh; (void)context;
}
static inline uint8_t text_ticker_offset(void) { return 0; }
static inline void text_ticker_deinit(void) {}
#endif
