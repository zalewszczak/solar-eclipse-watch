#pragma once

#include "../data/eclipse_data.h"

// Loads the complete persisted EclipseData snapshot. If any chunk is
// missing or has the wrong size, the destination is left zeroed/invalid.
// Call once start-up has got far enough that stored settings are known to be usable (clears the crash-loop counter).
void persistence_mark_boot_ok(void);
bool persistence_load(EclipseData *data);

// Saves EclipseData in Pebble-sized chunks.
bool persistence_save(const EclipseData *data);
