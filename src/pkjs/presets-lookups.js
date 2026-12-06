/**
 * presets-lookups.js -- every hand-curated, largely-static lookup table
 * config-page.js needs: font metadata, color scheme presets, the
 * corner/edge feature content catalogue (grouped into categories for
 * the picker, complete with each item's own live-preview text),
 * the starter hand-style presets, and the built-in marker presets
 * (None/Minimal/Braun/Swiss/Classy -- rings + numerals). Pulled out into its own plain
 * JS module -- real object/array literals, no string-concatenation
 * escaping -- specifically so these are easy to read and hand-edit
 * (add a font, retune a color preset, add a new feature id) without
 * hunting through buildConfigHtml()'s own giant HTML-template string.
 *
 * CORNER_CATEGORIES is the single source of truth for every corner/
 * edge feature content id: config-page.js derives both the flat,
 * id-ordered options list the hidden per-slot <select>s use (see
 * cornerContentOptionsHtml()) AND the categorized picker's own
 * grouped view from this one array, and pulls each item's live-
 * preview text from the same place its label lives. Previously these
 * were 3 independently hand-maintained lists (a flat id+label array,
 * a separate category-grouped id+label copy, and a separate id-
 * >preview-text map) that could -- and did -- drift apart: id 104
 * ("Current UV index") had a category entry and a real on-watch
 * renderer but no preview text, so it silently failed to draw in the
 * live preview/slot buttons until re-picked; a few other ids had
 * subtly different wording (even a plain typo, "Tinute") between the
 * flat and categorized copies. One array per id now makes that whole
 * class of bug structurally impossible: there's nowhere left for a
 * new id to be added to one list and forgotten in another.
 *
 * Every content id features_layer.c actually implements (0-115,
 * minus the retired id 33) must appear in exactly one category's
 * items list, with an id matching its case in draw_corner_item()'s
 * switch exactly.
 */
var platform = require('./platform');

// One canonical font table, id-for-id identical to font_lookup.c's
// FONT_TABLE on the watch -- every font this app uses anywhere,
// custom-resource or system, all four font pickers (main clock,
// clock's small companion readout, marker text, corner/edge content)
// draw their <option>s from this SAME list now, so picking (for
// example) "Bebas" in any of them always means the same id, the same
// resource, everywhere -- see font_lookup.c's own top comment for the
// three separate, uncoordinated numbering schemes this replaced.
//
// `mainClock: true` marks the subset offered in the Clock font picker
// specifically (the "big", ~48px-scale fonts a full clock display
// actually reads well in) -- the smaller companion variants (Digital
// Dream Small, Minecrafter Small, etc.) exist for marker text/corner
// content, not as a serious main-clock choice, so they're left out of
// that one dropdown. Every id is still selectable in the other two
// pickers regardless.
// `small: true` marks a font compact enough to read well at the
// small sizes the corner/edge Font picker uses it at (height <= 30px)
// -- that picker hides `small: false` fonts by default (its own "Show
// incompatible fonts" checkbox reveals them), since most of the
// ~48px-scale mainClock fonts read poorly or clip at that small
// size. Doesn't affect the marker text font picker (all fonts always
// shown there) or the main Clock font picker (mainClock already
// filters that one to just the big fonts).
// `sidesWithSeconds` is the single source of truth for whether "Show
// seconds" can be offered at all, and if so, how much side-feature
// company it can keep -- ONLY ever appears on entries that also have
// `mainClock: true` (exactly like `sidesAllowed`; Show Seconds is a
// main-clock-only setting). Four values: -1 means seconds can never
// be shown with this font, full stop, regardless of digital side
// columns -- used by the same width-constrained fonts `sidesAllowed:
// 0` already flags: there's no room for a side column OR a running
// seconds counter next to the minutes, so unlike every value below,
// -1 doesn't even grant the "no sides active" case. 0 means seconds
// is available with NO side column active but drops out the instant
// either one turns on (left, right, or both all block it alike) --
// this is every ordinary baseline-eligible mainClock font's default,
// and matches this app's original (pre-sidesWithSeconds) behavior for
// them exactly: side features and Show Seconds have simply always
// been mutually exclusive for most fonts. 1 means seconds can coexist
// with at most ONE active side column (left or right, not both) --
// previously tracked separately in the now-retired
// SECONDS_WITH_ONE_SIDE_FONTS table (5 fonts: Leco Small/Medium/Large,
// Bitham Light, Bebas). 2 means seconds stays available no matter
// what -- even with both side columns on at once. That's a genuinely
// new tier with no prior equivalent (the old table only ever granted
// "works with exactly one side"; every font, no exceptions, lost
// seconds outright the moment BOTH columns were on).
// No font below claims 2 yet -- it's new headroom for a font
// specifically verified to have room for the clock, both side
// columns, AND a seconds counter all at once, not a default anyone
// should reach for without having actually seen it on a watch.
// Defaults to 0 wherever a lookup finds no explicit value (missing
// field, or a stale/hand-edited font id) -- matching the tier nearly
// every real mainClock font actually carries.
// `sizePx` is the REAL on-watch bake size -- copied straight from each
// custom font's own package.json resource name (the trailing _NN is
// the actual point size Pebble's font tool renders that .ttf/.otf at,
// not just a naming convention -- see package.json's "media" list).
// System fonts (ids 0-15) aren't custom resources at all (no
// package.json entry -- they're built into the firmware, referenced
// via FONT_KEY_* constants), so there's nothing to copy for those;
// `sizePx` falls back to `height`'s own already-approximate estimate.
//
// `google`/`weight`/`italic` identify the actual Google Font used for
// config-page.js's own live font-picker previews (see its
// googleFontsHref() and the font-picker popup) -- verified against
// fonts.google.com, not guessed. `cdn` is the same idea for a font
// hosted on cdnfonts.com instead (its own value is that site's own
// URL slug, e.g. cdnfonts.com/rebelredux.font -> cdn: 'rebelredux' --
// see cdnFontLinks() in config-page.js for how these get loaded
// alongside the one combined Google Fonts request). `approx: true`
// marks a substitute rather than the real face: the on-watch font
// itself isn't (and, as far as could be verified, has never been)
// published on Google Fonts or cdnfonts under its own name, so the
// picker shows the closest visual analogue instead of the exact
// glyphs -- each one says why in its own comment. Every non-approx
// entry below (whether `google` or `cdn`) is the literal same family
// as what's baked into the watch resource.
//
// `categories` drives the font picker's category filter row (see
// FONT_CATEGORIES just below, and buildFontCategoryFilterUi()/
// fontMatchesCategoryFilters() in config-page.js) -- any combination
// of FONT_CATEGORIES ids other than 'all' and the four size ids
// ('tiny'/'small'/'medium'/'large'), hand-curated per font by
// look/purpose. 'all' itself is never listed here -- it's a special
// picker-only selection meaning "ignore every category filter",
// handled entirely in config-page.js. Size is NOT kept in
// `categories` at all: the picker's Tiny/Small/Medium/Large filters
// match against each font's own `sizeCategory` instead (XS -> tiny,
// S -> small, M -> medium, L -> large, see the `sizeCategory` field
// on those FONT_CATEGORIES entries below), so a font's size can only
// ever be defined in one place. The Big Digital styles (ids 100+,
// sizeCategory 'XL') have no size filter -- they only ever show up
// in the Big Digital layout's own picker and keep just 'bigDigital'.
// Every other id in `categories` is also shown as a gray tag next to
// the font's size label in the picker (see renderFontPickerGrid()).
// `sidesAllowed` replaces the old plain `wide: true` flag, and ONLY
// ever appears on entries that also have `mainClock: true` (it gates
// the Style section's digital-mode "Side features" row, which only
// that picker's fonts feed into): 0 means this font is too wide for
// EITHER side column (side features hidden entirely for it, exactly
// like the old `wide: true` did); 1 means it
// can fit exactly ONE side column but not both at once (picking one
// unpicks the other, with a warning tooltip explaining why); 2 means
// any combination (including both at once) fits fine, the old
// plain "not wide" behavior. The 7 fonts that carried `wide: true`
// before are 0 here unchanged; every other mainClock font defaults to
// 2 (no prior behavior change) except a handful of borderline-wide
// display faces called out as 1 below -- those are a best-effort
// design-time judgment call (no real device to measure actual glyph
// widths against), so treat them as a starting point to retune once
// they've actually been seen on a watch.
// `resourceName`/`fileName` mirror FontLookupEntry.resource_name/file_name
// in font_lookup.c exactly (id-for-id, same source data -- see that
// struct's own comment): `resourceName` is the FONT_KEY_* constant name
// for a system font or the package.json media "name" for a custom one;
// `fileName` is that custom font's package.json media "file" (e.g.
// "fonts/DIGITALDREAM.ttf"), null for system fonts (no project-local
// file, built into firmware). Nothing in config-page.js reads these yet
// -- they're here so the phone-side table has the same per-font
// provenance the watch app's own table does, ready for whatever needs
// it next (a debug/about view, a font-file cross-check, etc.) without
// having to add a third lookup later.

// IMPORTANT: For best results use js table editor located in scripts folder, copy contents of this table and parse it in there
var FONT_LOOKUP = [
  { id: 0 , grid: false, label: 'Gothic'             , height: 14, preview: 'font-family: Arial, sans-serif;'                                                                         , small: true , google: null                   , sizePx: 14, sizeCategory: 'XS', approx: true, categories: ['pebbleos', 'modern']                                      , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'FONT_KEY_GOTHIC_14'               , fileName: null                                       },                                                                                                                                                  // Pebble's built-in "Gothic" system font -- no Google Fonts equivalent by name; Arial/Helvetica is the closest common grotesque.
  { id: 1 , grid: false, label: 'Gothic'             , height: 18, preview: 'font-family: Arial, sans-serif; font-weight: 700;'                                                       , small: true , google: null                   , sizePx: 14, sizeCategory: 'S' , approx: true, categories: ['pebbleos', 'modern', 'bold']                              , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'FONT_KEY_GOTHIC_14_BOLD'          , fileName: null                                       },                                                                                                                                                  // see id 0
  { id: 2 , grid: false, label: 'Gothic'             , height: 24, preview: 'font-family: Arial, sans-serif; font-weight: 700;'                                                       , small: true , google: null                   , sizePx: 17, sizeCategory: 'S' , approx: true, categories: ['pebbleos', 'modern', 'bold']                              , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'FONT_KEY_GOTHIC_18_BOLD'          , fileName: null                                       },                                                                                                                                                  // see id 0
  { id: 3 , grid: true , label: 'Gothic'             , height: 32, preview: 'font-family: Arial, sans-serif; font-weight: 700;'                                                       , small: true , google: null                   , sizePx: 24, sizeCategory: 'M' , approx: true, categories: ['pebbleos', 'modern', 'bold']                              , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'FONT_KEY_GOTHIC_24_BOLD'          , fileName: null                                       },                                                                                                                                                  // see id 0
  { id: 4 , grid: true , label: 'Gothic'             , height: 36, preview: 'font-family: Arial, sans-serif; font-weight: 700;'                                                       , small: true , google: null                   , sizePx: 28, sizeCategory: 'M' , approx: true, categories: ['pebbleos', 'modern', 'bold']                              , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'FONT_KEY_GOTHIC_28_BOLD'          , fileName: null                                       },                                                                                                                                                  // see id 0
  { id: 5 , grid: true , label: 'Leco'               , height: 28, preview: 'font-family: \'LECO 1976-Regular\', Arial; font-weight: 300;'                                            , small: false, sizePx: 28, sizeCategory: 'M' , categories: ['pebbleos', 'digital', 'thin']                             , sidesAllowed: '2' , sidesWithSeconds: '2' , romanOk: true , resourceName: 'FONT_KEY_LECO_28_LIGHT_NUMBERS'   , fileName: null                                      , webfontFamily: 'LECO 1976-Regular', webfontUrl: 'https://static.wfonts.com/download/data/2016/05/28/leco-1976/LECO 1976-Regular.woff'   , webfontFormat: 'woff', mainClock: true  },
  { id: 6 , grid: true , label: 'Leco'               , height: 32, preview: 'font-family: \'LECO 1976-Regular\', Arial, sans-serif;'                                                  , small: false, sizePx: 32, sizeCategory: 'M' , categories: ['pebbleos', 'digital', 'bold']                             , sidesAllowed: 2   , sidesWithSeconds: '2' , romanOk: true , resourceName: 'FONT_KEY_LECO_32_BOLD_NUMBERS'    , fileName: null                                      , webfontFamily: 'LECO 1976-Regular', webfontUrl: 'https://static.wfonts.com/download/data/2016/05/28/leco-1976/LECO 1976-Regular.woff'   , webfontFormat: 'woff', mainClock: true  },
  { id: 7 , grid: true , label: 'Leco'               , height: 36, preview: 'font-family: \'LECO 1976-Regular\', Arial, sans-serif; font-weight: 700;'                                , small: false, sizePx: 36, sizeCategory: 'L' , categories: ['pebbleos', 'digital', 'bold']                             , sidesAllowed: 2   , sidesWithSeconds: '1' , romanOk: true , resourceName: 'FONT_KEY_LECO_36_BOLD_NUMBERS'    , fileName: null                                      , webfontFamily: 'LECO 1976-Regular', webfontUrl: 'https://static.wfonts.com/download/data/2016/05/28/leco-1976/LECO 1976-Regular.woff'   , webfontFormat: 'woff', mainClock: true  },
  { id: 8 , grid: true , label: 'Leco'               , height: 42, preview: 'font-family: \'LECO 1976-Regular\', Arial, sans-serif; font-weight: 700;'                                , small: false, sizePx: 42, sizeCategory: 'L' , categories: ['pebbleos', 'digital', 'bold']                             , sidesAllowed: 2   , sidesWithSeconds: '0' , romanOk: true , resourceName: 'FONT_KEY_LECO_42_NUMBERS'         , fileName: null                                      , webfontFamily: 'LECO 1976-Regular', webfontUrl: 'https://static.wfonts.com/download/data/2016/05/28/leco-1976/LECO 1976-Regular.woff'   , webfontFormat: 'woff', mainClock: true  },
  { id: 9 , grid: true , label: 'Droid Serif'        , height: 28, preview: 'font-family: \'Droid Serif\', Georgia, serif; font-weight: 700;'                                         , small: true , google: 'Droid Serif'          , sizePx: 28, sizeCategory: 'M' , categories: ['pebbleos', 'serif', 'bold']                               , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'FONT_KEY_DROID_SERIF_28_BOLD'     , fileName: null                                      , weight: 700 },                                                                                                                                                   // still genuinely on Google Fonts (legacy listing, but live)
  { id: 10, grid: false, label: 'Roboto Condensed'   , height: 21, preview: 'font-family: \'Roboto Condensed\', Arial, sans-serif;'                                                   , small: true , google: 'Roboto Condensed'     , sizePx: 21, sizeCategory: 'S' , categories: ['pebbleos', 'modern', 'narrow']                            , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'FONT_KEY_ROBOTO_CONDENSED_21'     , fileName: null                                      , weight: 400 },
  { id: 11, grid: false, label: 'Roboto'             , height: 49, preview: 'font-family: \'Roboto\', Arial, sans-serif; font-weight: 700;'                                           , small: false, google: 'Roboto'               , sizePx: 49, sizeCategory: 'L' , categories: ['pebbleos', 'modern', 'bold']                              , sidesAllowed: '1' , sidesWithSeconds: '0' , romanOk: false, resourceName: 'FONT_KEY_ROBOTO_BOLD_SUBSET_49'   , fileName: null                                      , mainClock: true , weight: 700 },
  { id: 12, grid: true , label: 'Bitham'             , height: 30, preview: 'font-family: \'Montserrat\', \'Century Gothic\', sans-serif; font-weight: 700;'                          , small: false, google: 'Montserrat'           , sizePx: 30, sizeCategory: 'M' , approx: true, categories: ['pebbleos', 'modern', 'bold']                              , sidesAllowed: 2   , sidesWithSeconds: '1' , romanOk: true , resourceName: 'FONT_KEY_BITHAM_30_BLACK'         , fileName: null                                      , mainClock: true , weight: 700 },
  { id: 13, grid: false, label: 'Bitham'             , height: 34, preview: 'font-family: \'Montserrat\', \'Century Gothic\', sans-serif; font-weight: 500;'                          , small: false, google: 'Montserrat'           , sizePx: 34, sizeCategory: 'M' , approx: true, categories: ['pebbleos', 'modern']                                      , sidesAllowed: 2   , sidesWithSeconds: '1' , romanOk: false, resourceName: 'FONT_KEY_BITHAM_34_MEDIUM_NUMBERS', fileName: null                                      , mainClock: true , weight: 500 },
  { id: 14, grid: true , label: 'Bitham Light'       , height: 42, preview: 'font-family: \'Montserrat\', \'Century Gothic\', sans-serif; font-weight: 300; letter-spacing: 1px;'     , small: false, google: 'Montserrat'           , sizePx: 42, sizeCategory: 'L' , approx: true, categories: ['pebbleos', 'modern', 'thin']                              , sidesAllowed: 2   , sidesWithSeconds: '1' , romanOk: true , resourceName: 'FONT_KEY_BITHAM_42_LIGHT'         , fileName: null                                      , mainClock: true , weight: 300 },
  { id: 15, grid: true , label: 'Bitham'             , height: 42, preview: 'font-family: \'Montserrat\', \'Century Gothic\', sans-serif; font-weight: 700; letter-spacing: 1px;'     , small: false, google: 'Montserrat'           , sizePx: 42, sizeCategory: 'L' , approx: true, categories: ['pebbleos', 'modern', 'bold']                              , sidesAllowed: 2   , sidesWithSeconds: '0' , romanOk: true , resourceName: 'FONT_KEY_BITHAM_42_BOLD'          , fileName: null                                      , mainClock: true , weight: 700 },
  { id: 16, grid: true , label: 'Digital Dream'      , height: 12, preview: 'font-family: \'Digital dream\', \'Courier New\', monospace; letter-spacing: 1px;'                        , small: true , sizePx: 12, sizeCategory: 'XS', categories: ['digital', 'narrow']                                       , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'DIGITALDREAM_FONT_12'             , fileName: 'fonts/DIGITALDREAM.ttf'                  , cdn: 'digital-dream' },                                                                                                                                                                           // Digital Dream (Pizzadude, dafont-only) isn't on Google Fonts, but the exact same font is hosted on cdnfonts.com as a webfont -- see cdnFontLinks() in config-page.js for how the extra <link> gets added.
  { id: 17, grid: false, label: 'Digital Dream'      , height: 40, preview: 'font-family: \'Digital dream\', \'Courier New\', monospace; letter-spacing: 2px; font-style: italic;'    , small: false, sizePx: 48, sizeCategory: 'L' , categories: ['digital', 'wide', 'thin', 'italic']                       , sidesAllowed: '0' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'DIGITALDREAM_FONT_48'             , fileName: 'fonts/DIGITALDREAM.ttf'                  , mainClock: true , cdn: 'digital-dream', italic: true },                                                                                                                                           // see id 16
  { id: 18, grid: true , label: 'Minecrafter'        , height: 12, preview: 'font-family: \'minecrafter_20\', \'Courier New\', monospace;'                                            , small: true , sizePx: 12, sizeCategory: 'XS', categories: ['pixelated', 'funky']                                      , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'MINECRAFTER_FONT_12'              , fileName: 'fonts/Minecrafter.ttf'                   , webfontFamily: 'minecrafter_20'   , webfontUrl: 'https://static.wfonts.com/download/data/2016/05/03/minecrafter-2-0/minecrafter_20.woff', webfontFormat: 'woff' },
  { id: 19, grid: false, label: 'Minecrafter'        , height: 40, preview: 'font-family: \'minecrafter_20\', \'Courier New\', monospace;'                                            , small: false, sizePx: 48, sizeCategory: 'L' , categories: ['pixelated', 'funky', 'wide']                              , sidesAllowed: '1' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'MINECRAFTER_FONT_48'              , fileName: 'fonts/Minecrafter.ttf'                   , webfontFamily: 'minecrafter_20'   , webfontUrl: 'https://static.wfonts.com/download/data/2016/05/03/minecrafter-2-0/minecrafter_20.woff', webfontFormat: 'woff', mainClock: true  },
  { id: 20, grid: true , label: 'SF Pixelate'        , height: 40, preview: 'font-family: \'SF Pixelate\', \'Courier New\', monospace;'                                               , small: false, sizePx: 48, sizeCategory: 'L' , categories: ['pixelated', 'digital', 'wide']                            , sidesAllowed: '1' , sidesWithSeconds: '0' , romanOk: true , resourceName: 'SFPIXELATE_FONT_48'               , fileName: 'fonts/SFPixelate.ttf'                    , webfontFamily: 'SF Pixelate'      , webfontUrl: 'https://static.wfonts.com/download/data/2016/06/04/sf-pixelate/SF Pixelate.woff'       , webfontFormat: 'woff', mainClock: true , weight: 400 },
  { id: 21, grid: false, label: 'Alagard'            , height: 19, preview: 'font-family: \'alagard\', \'Century Gothic\', sans-serif;'                                               , small: true , sizePx: 19, sizeCategory: 'S' , categories: ['pixelated', 'stylish']                                    , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'ALAGARD_FONT_19'                  , fileName: 'fonts/alagard.ttf'                       , webfontFamily: 'alagard'          , webfontUrl: 'https://static.wfonts.com/download/data/2014/06/10/alagard/alagard.woff'               , webfontFormat: 'woff', weight: 400 },
  { id: 22, grid: true , label: 'Alagard'            , height: 40, preview: 'font-family: \'alagard\', \'Century Gothic\', sans-serif; font-weight: 400;'                             , small: false, sizePx: 48, sizeCategory: 'L' , categories: ['pixelated', 'stylish', 'funky']                           , sidesAllowed: 2   , sidesWithSeconds: '1' , romanOk: true , resourceName: 'ALAGARD_FONT_48'                  , fileName: 'fonts/alagard.ttf'                       , webfontFamily: 'alagard'          , webfontUrl: 'https://static.wfonts.com/download/data/2014/06/10/alagard/alagard.ttf'                , webfontFormat: 'ttf' , mainClock: true , weight: 400 },
  { id: 23, grid: false, label: 'Bebas'              , height: 20, preview: 'font-family: \'Bebas Neue\', \'Century Gothic\', sans-serif; letter-spacing: 1px;'                       , small: true , google: 'Bebas Neue'           , sizePx: 20, sizeCategory: 'S' , categories: ['stylish', 'modern', 'narrow']                             , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'BEBAS_FONT_20'                    , fileName: 'fonts/BebasNeueBold.otf'                 , weight: 400 },
  { id: 24, grid: true , label: 'Bebas'              , height: 40, preview: 'font-family: \'Bebas Neue\', \'Century Gothic\', sans-serif; letter-spacing: 1px;'                       , small: false, google: 'Bebas Neue'           , sizePx: 48, sizeCategory: 'L' , categories: ['stylish', 'modern', 'narrow']                             , sidesAllowed: 2   , sidesWithSeconds: '1' , romanOk: true , resourceName: 'BEBAS_FONT_48'                    , fileName: 'fonts/BebasNeueBold.otf'                 , mainClock: true , weight: 400 },
  { id: 25, grid: true , label: 'Amita'              , height: 40, preview: 'font-family: \'Amita\', Impact, sans-serif; font-weight: 700;'                                           , small: false, google: 'Amita'                , sizePx: 48, sizeCategory: 'L' , categories: ['stylish', 'handwritten', 'thin', 'wide', 'serif']         , sidesAllowed: 2   , sidesWithSeconds: '0' , romanOk: true , resourceName: 'AMITA_FONT_48'                    , fileName: 'fonts/Amita-Bold.ttf'                    , mainClock: true , weight: 700 },
  { id: 26, grid: true , label: 'Averia'             , height: 40, preview: 'font-family: \'Averia Serif Libre\', \'Courier New\', serif; font-weight: 700; font-style: italic;'      , small: false, google: 'Averia Serif Libre'   , sizePx: 48, sizeCategory: 'L' , categories: ['serif', 'italic', 'bold', 'wide']                         , sidesAllowed: '2' , sidesWithSeconds: '0' , romanOk: true , resourceName: 'AVERIA_FONT_48'                   , fileName: 'fonts/AveriaSerifLibre-BoldItalic.ttf'   , mainClock: true , weight: 700, italic: true },
  { id: 27, grid: true , label: 'Bagel'              , height: 40, preview: 'font-family: \'Bagel Fat One\', \'Courier New\', monospace;'                                             , small: false, google: 'Bagel Fat One'        , sizePx: 48, sizeCategory: 'L' , categories: ['funky', 'bold', 'wide']                                   , sidesAllowed: '1' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'BAGEL_FONT_48'                    , fileName: 'fonts/BagelFatOne-Regular.ttf'           , mainClock: true , weight: 400 },
  { id: 28, grid: true , label: 'Bricolage Grotesque', height: 40, preview: 'font-family: \'Bricolage Grotesque\', Impact, \'Arial Narrow\', sans-serif; font-weight: 700;'           , small: false, google: 'Bricolage Grotesque'  , sizePx: 48, sizeCategory: 'L' , categories: ['modern', 'bold', 'wide']                                  , sidesAllowed: '2' , sidesWithSeconds: '0' , romanOk: true , resourceName: 'BRICOLAGE_FONT_48'                , fileName: 'fonts/BricolageGrotesque.ttf'            , mainClock: true , weight: 700 },
  { id: 29, grid: false, label: 'Chango'             , height: 40, preview: 'font-family: \'Chango\', \'Courier New\', monospace;'                                                    , small: false, google: 'Chango'               , sizePx: 48, sizeCategory: 'L' , categories: ['funky', 'stylish', 'bold', 'wide']                        , sidesAllowed: '0' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'CHANGO_FONT_48'                   , fileName: 'fonts/Chango-Regular.ttf'                , mainClock: true , weight: 400 },
  { id: 30, grid: true , label: 'EmblemaOne'         , height: 40, preview: 'font-family: \'Emblema One\', \'Arial Narrow\', sans-serif; letter-spacing: 1px;'                        , small: false, google: 'Emblema One'          , sizePx: 48, sizeCategory: 'L' , categories: ['stylish', 'bold', 'wide', 'italic']                       , sidesAllowed: '1' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'EMBLEMA_FONT_48'                  , fileName: 'fonts/EmblemaOne-Regular.ttf'            , mainClock: true , weight: 400 },
  { id: 31, grid: true , label: 'Fraunces'           , height: 40, preview: 'font-family: \'Fraunces\', Georgia, serif; font-weight: 700;'                                            , small: false, google: 'Fraunces'             , sizePx: 48, sizeCategory: 'L' , categories: ['serif', 'stylish', 'bold', 'funky']                       , sidesAllowed: '1' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'FRAUNCES_FONT_48'                 , fileName: 'fonts/Fraunces.ttf'                      , mainClock: true , weight: 700 },
  { id: 32, grid: true , label: 'ZCOOL KuaiLe'       , height: 48, preview: 'font-family: \'ZCOOL KuaiLe\', \'Courier New\', monospace;'                                              , small: false, google: 'ZCOOL KuaiLe'         , sizePx: 48, sizeCategory: 'L' , categories: ['funky', 'handwritten', 'bold']                            , sidesAllowed: 2   , sidesWithSeconds: '0' , romanOk: true , resourceName: 'RESOURCE_ID_ZCOOL_FONT_48'        , fileName: 'fonts/ZCOOLKuaiLe-Regular.ttf'           , mainClock: true , weight: 400 },
  { id: 33, grid: false, label: 'Michroma'           , height: 40, preview: 'font-family: \'Michroma\', \'Arial Black\', sans-serif; letter-spacing: 1px;'                            , small: false, google: 'Michroma'             , sizePx: 48, sizeCategory: 'L' , categories: ['modern', 'wide', 'thin', 'stylish']                       , sidesAllowed: '0' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'MICHROMA_FONT_48'                 , fileName: 'fonts/Michroma-Regular.ttf'              , mainClock: true , weight: 400 },
  { id: 34, grid: true , label: 'National Park'      , height: 40, preview: 'font-family: \'National Park\', Verdana, sans-serif; font-weight: 700;'                                  , small: false, google: 'National Park'        , sizePx: 48, sizeCategory: 'L' , categories: ['modern', 'stylish', 'bold']                               , sidesAllowed: '1' , sidesWithSeconds: '0' , romanOk: true , resourceName: 'NATIONALPARK_FONT_48'             , fileName: 'fonts/NationalPark-VariableFont_wght.ttf', mainClock: true , weight: 700 },
  { id: 35, grid: true , label: 'Komika'             , height: 40, preview: 'font-family: \'Komika Hand Bold\', \'Comic Sans MS\', cursive;'                                          , small: false, sizePx: 48, sizeCategory: 'L' , categories: ['funky', 'bold', 'wide', 'handwritten', 'italic']          , sidesAllowed: '1' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'KOMIKAHB_FONT_48'                 , fileName: 'fonts/KOMIKAHB.ttf'                      , webfontFamily: 'Komika Hand Bold' , webfontUrl: 'https://static.wfonts.com/download/data/2015/07/08/komika-hand/Komika Hand Bold.woff'  , webfontFormat: 'woff', mainClock: true , weight: 400 },
  { id: 36, grid: true , label: 'Open Runde'         , height: 40, preview: 'font-family: \'Open Runde\', Impact, \'Arial Narrow\', sans-serif; font-weight: 400;'                    , small: false, google: null                   , sizePx: 48, sizeCategory: 'L' , categories: ['modern', 'stylish']                                       , sidesAllowed: '2' , sidesWithSeconds: '0' , romanOk: true , resourceName: 'OPENRUNDE_FONT_48'                , fileName: 'fonts/OpenRunde-Regular.otf'             , mainClock: true , weight: 400, cdn: 'open-runde'    },
  { id: 37, grid: true , label: 'Silkscreen'         , height: 40, preview: 'font-family: \'Silkscreen\', Impact, \'Arial Narrow\', sans-serif;'                                      , small: false, google: 'Silkscreen'           , sizePx: 48, sizeCategory: 'L' , categories: ['pixelated', 'digital']                                    , sidesAllowed: '1' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'SILKSCREEN_FONT_48'               , fileName: 'fonts/Silkscreen-Regular.ttf'            , mainClock: true , weight: 400 },
  { id: 38, grid: true , label: 'StackSansHeadline'  , height: 40, preview: 'font-family: \'Stack Sans Headline\', \'Arial Narrow\', sans-serif;'                                     , small: false, google: 'Stack Sans Headline'  , sizePx: 48, sizeCategory: 'L' , categories: ['modern', 'narrow', 'thin', 'stylish']                     , sidesAllowed: '1' , sidesWithSeconds: '0' , romanOk: true , resourceName: 'STACKSANSHEADLINE_FONT_48'        , fileName: 'fonts/StackSansHeadline.ttf'             , mainClock: true , weight: 400 },
  { id: 39, grid: true , label: 'Unbounded'          , height: 40, preview: 'font-family: \'Unbounded\', Impact, \'Arial Narrow\', sans-serif; font-weight: 500;'                     , small: false, google: 'Unbounded'            , sizePx: 48, sizeCategory: 'L' , categories: ['modern', 'stylish', 'bold', 'wide']                       , sidesAllowed: '1' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'UNBOUNDED_FONT_48'                , fileName: 'fonts/Unbounded-Medium.ttf'              , mainClock: true , weight: 500 },
  { id: 40, grid: true , label: 'Wallpoet'           , height: 40, preview: 'font-family: \'Wallpoet\', Impact, \'Arial Narrow\', sans-serif;'                                        , small: false, google: 'Wallpoet'             , sizePx: 48, sizeCategory: 'L' , categories: ['stylish', 'funky', 'modern', 'bold', 'wide']              , sidesAllowed: '1' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'WALLPOET_FONT_48'                 , fileName: 'fonts/Wallpoet-Regular.ttf'              , mainClock: true , weight: 400 },
  { id: 41, grid: true , label: 'ZalandoSans'        , height: 40, preview: 'font-family: \'Zalando Sans Expanded\', Impact, \'Arial Narrow\', sans-serif; font-weight: 500;'         , small: false, google: 'Zalando Sans Expanded', sizePx: 48, sizeCategory: 'L' , categories: ['modern', 'wide', 'bold', 'stylish']                       , sidesAllowed: '1' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'ZALANDOSANS_FONT_48'              , fileName: 'fonts/ZalandoSansExpanded-Medium.ttf'    , mainClock: true , weight: 500 },
  { id: 42, grid: true , label: 'Bytesized'          , height: 16, preview: 'font-family: \'Bytesized\', Impact, \'Arial Narrow\', sans-serif; font-weight: 400;'                     , small: true , google: 'Bytesized'            , sizePx: 16, sizeCategory: 'XS', categories: ['pixelated']                                               , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'BYTESIZED_FONT_16'                , fileName: 'fonts/Bytesized-Regular.ttf'             , mainClock: false, weight: 400 },
  { id: 43, grid: true , label: 'M Plus 1C'          , height: 16, preview: 'font-family: \'M PLUS 1 Code\', Impact, \'Arial Narrow\', sans-serif; font-weight: 700;'                 , small: true , google: 'M PLUS 1 Code'        , sizePx: 16, sizeCategory: 'XS', categories: ['modern', 'bold']                                          , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'MPLUSBLACK_FONT_16'               , fileName: 'fonts/MPLUSRounded1c-Black.ttf'          , mainClock: false, weight: 700 },
  { id: 44, grid: false, label: 'Noto Serif'         , height: 18, preview: 'font-family: \'Noto Serif\', Impact, \'Arial Narrow\', sans-serif; font-weight: 500; font-style: italic;', small: true , google: 'Noto Serif'           , sizePx: 18, sizeCategory: 'S' , categories: ['serif', 'italic']                                         , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'NOTOITALIC_FONT_18'               , fileName: 'fonts/NotoSerif-MediumItalic.ttf'        , mainClock: false, weight: 500, italic: true },
  { id: 45, grid: true , label: 'Rajdhani'           , height: 48, preview: 'font-family: Rajdhani, Impact, \'Arial Narrow\', sans-serif; font-weight: 600;'                          , small: false, google: 'Rajdhani'             , sizePx: 48, sizeCategory: 'L' , categories: ['modern', 'thin', 'narrow']                                , sidesAllowed: '2' , sidesWithSeconds: '1' , romanOk: true , resourceName: 'RAJDHANI_FONT_48'                 , fileName: 'fonts/Rajdhani-Medium.ttf'               , mainClock: true , weight: 600 },
  { id: 46, grid: true , label: 'Jura'               , height: 40, preview: 'font-family: \'Jura\', Impact, \'Arial Narrow\', sans-serif; font-weight: 700;'                          , small: false, google: 'Jura'                 , sizePx: 48, sizeCategory: 'L' , categories: ['modern', 'bold', 'wide', 'stylish']                       , sidesAllowed: '1' , sidesWithSeconds: '0' , romanOk: true , resourceName: 'JURABOLD_FONT_48'                 , fileName: 'fonts/Jura-Bold.ttf'                     , mainClock: true , weight: 700 },
  { id: 47, grid: false, label: 'Arcade'             , height: 18, preview: 'font-family: \'ArcadeClassic\', \'Courier New\', monospace;'                                             , small: false, sizePx: 18, sizeCategory: 'S' , categories: ['digital', 'pixelated']                                    , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'ARCADE_FONT_18'                   , fileName: 'fonts/ArcadeClassic.ttf'                 , mainClock: false, cdn: 'arcadeclassic' },                                                                                                                                                         // ArcadeClassic (Pizzadude, dafont-only) is hosted on cdnfonts.com as a webfont under its own name -- see cdnFontLinks() below.
  { id: 48, grid: false, label: 'DS Digital'         , height: 20, preview: 'font-family: \'DS-Digital\', \'Courier New\', monospace; font-weight: 700;'                              , small: false, sizePx: 20, sizeCategory: 'S' , categories: ['digital', 'bold']                                         , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'DSDIGIB_FONT_20'                  , fileName: 'fonts/DS-DIGIB.TTF'                      , mainClock: false, cdn: 'ds-digital'    },                                                                                                                                                         // DS-Digital is hosted on cdnfonts.com as a webfont -- see cdnFontLinks() below.
  { id: 49, grid: false, label: 'DS Digital (Italic)', height: 20, preview: 'font-family: \'DS-Digital\', \'Courier New\', monospace; font-weight: 700; font-style: italic;'          , small: true , sizePx: 20, sizeCategory: 'S' , categories: ['digital', 'bold', 'italic']                               , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'DSDIGIT_FONT_20'                  , fileName: 'fonts/DS-DIGIT.TTF'                      , mainClock: false, cdn: 'ds-digital'    },                                                                                                                                                         // see id 48
  { id: 50, grid: false, label: 'LCD'                , height: 18, preview: 'font-family: \'LCD Solid\', \'Courier New\', monospace;'                                                 , small: true , sizePx: 18, sizeCategory: 'S' , categories: ['digital', 'pixelated']                                    , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'LCDSOLID_FONT_18'                 , fileName: 'fonts/LCD_Solid.ttf'                     , webfontFamily: 'LCD Solid'        , webfontUrl: 'https://static.wfonts.com/download/data/2015/12/12/lcd-solid/LCD_Solid.woff'           , webfontFormat: 'woff', mainClock: false, weight: 400 }, // LCD Solid isn't on Google Fonts or cdnfonts.com, but wfonts.com hosts the actual font as a direct .woff download (https://www.wfonts.com/font/lcd-solid) -- linked via webfontUrl/@font-face (see directWebfontStyle() in config-fonts.js)
  { id: 51, grid: true , label: 'Radioland'          , height: 16, preview: 'font-family: \'Radioland\', \'Courier New\', monospace;'                                                 , small: true , sizePx: 16, sizeCategory: 'S' , categories: ['digital']                                                 , sidesAllowed: null, sidesWithSeconds: null, romanOk: true , resourceName: 'RADIOLAND_FONT_16'                , fileName: 'fonts/RADIOLAND.ttf'                     , mainClock: false, cdn: 'radioland'     },                                                                                                                                                         // Radioland (Pizzadude, dafont-only) is hosted on cdnfonts.com as a webfont under its own name -- see cdnFontLinks() below.
  { id: 52, grid: true , label: 'DS Digital'         , height: 48, preview: 'font-family: \'DS-Digital\', \'Courier New\', monospace; font-weight: 700;'                              , small: false, sizePx: 48, sizeCategory: 'L' , categories: ['digital', 'bold', 'italic']                               , sidesAllowed: 2   , sidesWithSeconds: '0' , romanOk: true , resourceName: 'DSDIGIB_FONT_48'                  , fileName: 'fonts/DS-DIGIB.TTF'                      , mainClock: true , cdn: 'ds-digital'    },                                                                                                                                                         // see id 48
  { id: 53, grid: true , label: 'DS Digital (Italic)', height: 48, preview: 'font-family: \'DS-Digital\', \'Courier New\', monospace; font-weight: 700; font-style: italic;'          , small: false, sizePx: 48, sizeCategory: 'L' , categories: ['digital', 'bold', 'italic']                               , sidesAllowed: 2   , sidesWithSeconds: '0' , romanOk: true , resourceName: 'DSDIGIT_FONT_48'                  , fileName: 'fonts/DS-DIGIT.TTF'                      , mainClock: true , cdn: 'ds-digital'    },                                                                                                                                                         // see id 48
  { id: 54, grid: true , label: 'LCD'                , height: 48, preview: 'font-family: \'LCD Solid\', \'Courier New\', monospace;'                                                 , small: false, sizePx: 48, sizeCategory: 'L' , categories: ['digital', 'pixelated', 'bold']                            , sidesAllowed: '1' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'LCDSOLID_FONT_48'                 , fileName: 'fonts/LCD_Solid.ttf'                     , webfontFamily: 'LCD Solid'        , webfontUrl: 'https://static.wfonts.com/download/data/2015/12/12/lcd-solid/LCD_Solid.woff'           , webfontFormat: 'woff', mainClock: true , weight: 400 },
  { id: 55, grid: true , label: 'Rebel Redux'        , height: 48, preview: 'font-family: \'RebelRedux\', \'Arial Narrow\', \'Impact\', sans-serif; font-weight: 500;'                , small: false, sizePx: 48, sizeCategory: 'L' , categories: ['stylish', 'funky', 'modern', 'thin', 'wide']              , sidesAllowed: '1' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'REBELREDUX_FONT_48'               , fileName: 'fonts/RebelRedux.ttf'                    , mainClock: true , cdn: 'rebelredux'    },                                                                                                                                                         // RebelRedux (dafont-only) is hosted on cdnfonts.com as a webfont -- see cdnFontLinks() in config-page.js. (Pizzadude, dafont-only) is hosted on cdnfonts.com as a webfont under its own name -- see cdnFontLinks() below.
  { id: 56, grid: true , label: 'Barlow Condensed'   , height: 52, preview: 'font-family: \'Barlow Condensed\', \'Courier New\', font-weight: 700; font-style: italic; '              , small: false, google: 'Barlow Condensed'     , sizePx: 52, sizeCategory: 'L' , approx: true, categories: ['stylish', 'modern', 'narrow', 'bold', 'italic']           , sidesAllowed: 2   , sidesWithSeconds: '1' , romanOk: true , resourceName: 'BARLOW_FONT_52'                   , fileName: 'fonts/BarlowCondensed-SemiBoldItalic.ttf', mainClock: true , weight: 700, italic: true },
  { id: 57, grid: true , label: 'Nunito'             , height: 48, preview: 'font-family: \'Nunito\', \'Courier New\', monospace;'                                                    , small: false, google: 'Nunito'               , sizePx: 48, sizeCategory: 'L' , categories: ['stylish', 'modern', 'digital']                            , sidesAllowed: '1' , sidesWithSeconds: '0' , romanOk: true , resourceName: 'NUNITO_FONT_48'                   , fileName: 'fonts/Nunito-Bold.ttf'                   , mainClock: true , weight: 600, cdn: null            },
  { id: 58, grid: false, label: 'Nunito'             , height: 21, preview: 'font-family: \'Nunito\', \'Courier New\', monospace;'                                                    , small: true , google: 'Nunito'               , sizePx: 21, sizeCategory: 'S' , categories: ['stylish', 'modern', 'digital']                            , romanOk: true , resourceName: 'NUNITO_FONT_21'                   , fileName: 'fonts/Nunito-Bold.ttf'                   , mainClock: false, weight: 400, cdn: null            },
  { id: 59, grid: true , label: 'Bitcount Grid'      , height: 48, preview: 'font-family: \'Bitcount Grid Double\', \'Courier New\', monospace;'                                      , small: false, google: 'Bitcount Grid Double' , sizePx: 48, sizeCategory: 'L' , categories: ['digital']                                                 , sidesAllowed: 2   , sidesWithSeconds: '0' , romanOk: true , resourceName: 'BITCOUNTGRID_FONT_48'             , fileName: 'fonts/BitcountGridDouble-Light.ttf'      , mainClock: true , weight: 300 },
  { id: 60, grid: true , label: 'Major Mono Display' , height: 48, preview: 'font-family: \'Major Mono Display\', \'Courier New\', monospace;'                                        , small: false, google: 'Major Mono Display'   , sizePx: 48, sizeCategory: 'L' , categories: ['digital', 'thin', 'wide', 'stylish']                      , sidesAllowed: '0' , sidesWithSeconds: '-1', romanOk: true , resourceName: 'MAJORMONO_FONT_48'                , fileName: 'fonts/MajorMonoDisplay-Regular.ttf'      , mainClock: true , weight: 400 },
  // everything above: each one selects a row of 10 bitmap digit images
  // (big_digital_lookup.c on the watch) via CLOCK_FONT's own value minus
  // 100, for the "Big Digital" bottom_style layout only (see
  // BOTTOM_STYLE_BIG_DIGITAL in feature_layout.h). Placeholder labels/
  // previews below -- real font/style names, preview CSS, and resource
  // filenames get filled in once the matching digit art
  // (resources/images/talldigits/<n>/<digit>.png) exists.
  { id: 100, grid: false, label: 'Amatic SC', height: 150, preview: 'font-family: Amatic SC, Arial, sans-serif; font-weight: 400;', small: false, sizePx: 150, sizeCategory: 'XL', categories: ['bigDigital'], bigDigital: true, sidesAllowed: null, sidesWithSeconds: null, mainClock: false, weight: 400, cdn: 'amatic-sc-3' , romanOk: false, resourceName: null, fileName: null },
  { id: 101, grid: false, label: 'Dorsa', height: 170, preview: 'font-family: Dorsa, Arial, sans-serif; font-weight: 400;', small: false, google: 'Dorsa' , sizePx: 170, sizeCategory: 'XL', categories: ['bigDigital'], bigDigital: true, sidesAllowed: null, sidesWithSeconds: null, weight: 400, mainClock: false, romanOk: false, resourceName: null, fileName: null },
  { id: 102, grid: false, label: 'Imbue Light', height: 130, preview: 'font-family: Imbue, Arial, sans-serif; font-weight: 300;', small: false, sizePx: 130, sizeCategory: 'XL', categories: ['bigDigital'], bigDigital: true, sidesAllowed: null, sidesWithSeconds: null, mainClock: false, weight: 300, cdn: 'imbue', romanOk: false, resourceName: null, fileName: null },
  { id: 103, grid: false, label: 'PP Right Gothic', height: 170, preview: 'font-family: PP Right Gothic, Arial, sans-serif; font-weight: 400;', small: false, sizePx: 170, sizeCategory: 'XL', categories: ['bigDigital'], bigDigital: true, sidesAllowed: null, sidesWithSeconds: null, weight: 400, cdn: 'pp-right-gothic', mainClock: false, romanOk: false, resourceName: null, fileName: null },
   { id: 104, grid: false, label: 'Barlow Condensed', height: 110, preview: 'font-family: \'Barlow Condensed\', Arial, sans-serif; font-weight: 400;', small: false , google: 'Barlow Condensed', webfontFamily: null, webfontUrl: null, sizePx: 110, sizeCategory: 'XL', categories: ['bigDigital'], bigDigital: true, sidesAllowed: null, sidesWithSeconds: null, weight: 400, mainClock: false, romanOk: false, resourceName: null, fileName: null },
  { id: 105, grid: false, label: 'Tall Boy Caps', height: 160, preview: 'font-family: \'Tall Boy Caps Regular\', Arial, sans-serif; font-weight: 400;', small: false , webfontFamily: 'Tall Boy Caps Regular', webfontUrl: 'https://static.wfonts.com/download/data/2015/11/07/tall-boy-caps/Tall Boy Caps Regular.woff', sizePx: 160, sizeCategory: 'XL', categories: ['bigDigital'], bigDigital: true, sidesAllowed: null, sidesWithSeconds: null, weight: 400, mainClock: false, romanOk: false, resourceName: null, fileName: null },
  { id: 106, grid: false, label: 'Six Caps', height: 150, preview: 'font-family: \'Six Caps\', Arial, sans-serif; font-weight: 400;', small: false , webfontFamily: null, webfontUrl: null, google: 'Six Caps', sizePx: 150, sizeCategory: 'XL', categories: ['bigDigital'], bigDigital: true, sidesAllowed: null, sidesWithSeconds: null, weight: 400, mainClock: false, romanOk: false, resourceName: null, fileName: null },
]; // FONT_MAX_CONTENT_ID below is derived from this array's own ids --
   // no more "remember to bump" comment needed.

// The highest FONT_LOOKUP id currently in use -- used wherever a font
// choice (clock font, corner/edge font, marker text font) gets
// validated/clamped, e.g. clampFontId() in index.js. Computed from
// FONT_LOOKUP itself rather than hand-maintained as a separate number,
// so adding a new font entry above can never leave this stale the way
// a hardcoded copy repeatedly has.
var FONT_MAX_CONTENT_ID = FONT_LOOKUP.reduce(function (max, f) { return Math.max(max, f.id); }, 0);

// Font picker category filter row -- 'all' is a special case handled
// entirely client-side (see fontMatchesCategoryFilters() in
// config-page.js): it's never listed in any font's own `categories`
// array, always shows every font (still subject to the "Show
// incompatible fonts" checkbox, same as every other filter
// combination), and picking it clears/replaces whatever combination
// of the other categories was active. Order here is the order the
// picker's horizontal scroll row shows them in.
// Entries carrying a `sizeCategory` (large/medium/small/tiny) are the
// size filters: they don't look at a font's `categories` array but
// compare against its own `sizeCategory` field (see
// fontMatchesCategoryFilters() in config-page.js), and they never
// show up as tags on a font's picker button (its size label already
// covers that).
var FONT_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'digital', label: 'Digital' },
  { id: 'pixelated', label: 'Pixelated' },
  { id: 'stylish', label: 'Stylish' },
  { id: 'modern', label: 'Modern' },
  { id: 'funky', label: 'Funky' },
  { id: 'serif', label: 'Serif' },
  { id: 'italic', label: 'Italic' },
  { id: 'bold', label: 'Bold' },
  { id: 'thin', label: 'Thin' },
  { id: 'narrow', label: 'Narrow' },
  { id: 'wide', label: 'Wide' },
  { id: 'pebbleos', label: 'PebbleOS' },
  { id: 'large', label: 'Large', sizeCategory: 'L' },
  { id: 'medium', label: 'Medium', sizeCategory: 'M' },
  { id: 'small', label: 'Small', sizeCategory: 'S' },
  { id: 'tiny', label: 'Tiny', sizeCategory: 'XS' },
  { id: 'handwritten', label: 'Handwritten' }
];

// Must match get_color_scheme() in src/c/comms/comms_decoder.c exactly --
// same order, same id, same colors.
var COLOR_SCHEMES = [
  // Proven classics retained from the original set.
  { id: 0, grid: true, label: 'Ink on Snow', altLabel: 'Black on White', bg: '#ffffff', text: '#000000', accent: '#000000', mode: 'both' },
  { id: 1, grid: true, label: 'Chalk on Coal', altLabel: 'White on Black', bg: '#000000', text: '#ffffff', accent: '#ffffff', mode: 'both' },
  { id: 2, grid: true, label: 'Ruby Night', altLabel: 'Red on Black', bg: '#000000', text: '#ff0000', accent: '#ff0000', mode: 'both' },
  { id: 5, grid: true, label: 'Snow & Ember', altLabel: 'White on Black, Red accent', bg: '#000000', text: '#ffffff', accent: '#ff0000', mode: 'both' },
  { id: 6, grid: true, label: 'Ink & Garnet', altLabel: 'Black on White, Dark Red accent', bg: '#ffffff', text: '#000000', accent: '#550000', mode: 'both' },
  { id: 3, grid: true, label: 'Moonlight Navy', altLabel: 'White on Dark Blue', bg: '#000055', text: '#ffffff', accent: '#ffffff', mode: 'both' },
  { id: 4, grid: true, label: 'Signal Gold', altLabel: 'Yellow on Dark Blue', bg: '#000055', text: '#ffff00', accent: '#ffff00', mode: 'both' },
  { id: 8, grid: true, label: 'Ruby & Snow', altLabel: 'Red on Black, White accent', bg: '#000000', text: '#ff0000', accent: '#ffffff', mode: 'both' },

  // Day presets: reflective-screen friendly, light backgrounds with strong
  // dark/saturated foregrounds. New entries deliberately avoid midtone-on-
  // midtone combinations that tend to wash together on e-paper.
  { id: 12, grid: true, label: 'Cobalt Paper', altLabel: 'Dark blue on White, Blue accent', bg: '#ffffff', text: '#000055', accent: '#0000ff', mode: 'day' }, // Blueprint Snow
  { id: 13, grid: true, label: 'Forest Ink', altLabel: 'Dark green on White, Orange accent', bg: '#ffffff', text: '#005500', accent: '#ff5500', mode: 'day' }, //Pine on Paper
  { id: 14, grid: true, label: 'Violet Ledger', altLabel: 'Violet on White, Yellow accent', bg: '#ffffff', text: '#550055', accent: '#ffff00', mode: 'day' }, // Plum & Sun
  { id: 15, grid: true, label: 'Teal Signal', altLabel: 'Green on White, Orange accent', bg: '#ffffff', text: '#005555', accent: '#ff5500', mode: 'day' }, // Harbor Ink
  { id: 16, grid: true, label: 'Garnet Paper', altLabel: 'Brown on White, Blue accent', bg: '#ffffff', text: '#550000', accent: '#0000aa', mode: 'day' }, // Crimson Ledger
  { id: 17, grid: true, label: 'Navy Ember', altLabel: 'Dark blue on White, Red accent', bg: '#ffffff', text: '#000055', accent: '#ff0000', mode: 'day' }, // Midnight Ink
  { id: 18, grid: true, label: 'Evergreen Gold', altLabel: 'Green on Yellow, Orange accent', bg: '#ffffaa', text: '#005500', accent: '#aa5500', mode: 'day' }, // Pine & Brass
  { id: 19, grid: true, label: 'Sunlit Indigo', altLabel: 'Dark Blue on Yellow, Orange accent', bg: '#ffffaa', text: '#000055', accent: '#aa0000', mode: 'day' }, // Ochre & Cobalt
  { id: 20, grid: true, label: 'Skyline Ink', altLabel: 'Dark Blue on Light Violet, Blue accent', bg: '#aaaaff', text: '#000000', accent: '#0000aa', mode: 'day' }, // Azure Paper
  { id: 21, grid: true, label: 'Mint & Charcoal', altLabel: 'Dark Green on Lime, Green accent', bg: '#aaffaa', text: '#000000', accent: '#005500', mode: 'day' }, // Frosted Forest

  // Night presets: black/deep-colour backgrounds with very bright text or
  // accents. These favour high luminance contrast when the backlight is off.
  { id: 22, grid: true, label: 'Moonlit Cobalt', altLabel: 'White on Dark Blue, Light Blue accent', bg: '#000055', text: '#ffffff', accent: '#55ffff', mode: 'night' }, // Ice on Navy
  { id: 23, grid: true, label: 'Ember Night', altLabel: 'White on Black, Orange accent', bg: '#000000', text: '#ffffff', accent: '#ff5500', mode: 'night' }, // Snow & Flame
  { id: 24, grid: true, label: 'Aurora Green', altLabel: 'Light Green on Black, Green accent', bg: '#000000', text: '#aaffaa', accent: '#00aa00', mode: 'night' }, // Frost & Pine
  { id: 25, grid: true, label: 'Violet Moon', altLabel: 'White on Dark Blue, violet accent', bg: '#000055', text: '#ffffff', accent: '#ff55ff', mode: 'night' }, // Lilac Signal
  { id: 26, grid: true, label: 'Arctic Teal', altLabel: 'Light Blue on Black, Green accent', bg: '#000000', text: '#aaffff', accent: '#00aaaa', mode: 'night' }, // Icewater Night
  { id: 27, grid: true, label: 'Solar Flare', altLabel: 'Yellow on Black, Orange Accent', bg: '#000000', text: '#ffff00', accent: '#ff5500', mode: 'night' }, // Gold on Ink
  { id: 28, grid: true, label: 'Ruby Eclipse', altLabel: 'White on Dark Red, Orange accent', bg: '#550000', text: '#ffffff', accent: '#ff5555', mode: 'night' }, // White & Ruby
  { id: 29, grid: true, label: 'Deep Forest', altLabel: 'White on Dark Green, Lime accent', bg: '#005500', text: '#ffffff', accent: '#aaff55', mode: 'night' }, // Moon & Moss
  { id: 30, grid: true, label: 'Royal Night', altLabel: 'Light Yellow on Dark Blue, Light Blue accent', bg: '#000055', text: '#ffffaa', accent: '#aaaaff', mode: 'night' }, // Crown & Cobalt
  { id: 31, grid: true, label: 'Copper Midnight', altLabel: 'Orange on Black, White accent', bg: '#000000', text: '#ffaa00', accent: '#ffffff', mode: 'night' } // Amber on Coal
];

// Roman-numeral compatibility lives on FONT_LOOKUP itself now (each
// entry's own `romanOk` field, right alongside every other font
// capability flag) rather than as a second id-keyed table a caller had
// to cross-reference against FONT_LOOKUP by hand -- see fontLookupEntry()
// in config-fonts.js for the normal way to read it. This is the phone-
// side copy of the same data font_lookup.c tracks per-font as
// FontLookupEntry.roman_ok (JS and the watch app are separate runtimes
// that can't share a table, so keep the two in sync by hand) -- see its
// own comment there for exactly how each value was determined: official
// Pebble system-font documentation for ids 0-15, and each custom font's
// own package.json characterRegex for ids 16+. int_to_roman() in
// marker_text.c only ever needs I, V, X, L (it covers 0-55: the hour
// ring's 1-12 and the second/minute ring's 0/5/.../55), never C, D or M.

// Must match draw_corner_item()'s color_mode switch exactly.
var CORNER_COLOR_MODE_LABELS = ['MONO', 'ACC', 'PILL', 'COLOR'];

// The corner/edge feature content catalogue -- see this file's own
// header comment for why this is the one place all of id, label,
// category and live-preview text live together. `icon` is the SVG
// glyph shown on that category's own picker button; `preview` is
// the illustrative (not live) sample text shown in the live preview
// canvas and the slot-picker diagram's own buttons for that item --
// omitted for id 0 ("None"), which never draws anything. Item order
// within a category is deliberately curated (most useful/common
// first), not id-ascending.
var CORNER_CATEGORIES = [
  {
    "id": "none",
    "label": "None",
    "icon": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"><path d=\"M12 3 L12 11\"/><path d=\"M7 6.5 A8 8 0 1 0 17 6.5\"/></svg>",
    "items": [
      {
        "id": 0,
        "label": "None"
      }
    ]
  },
  {
    "id": "utilities",
    "label": "Utilities",
    "icon": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M17.7 3.3a4.5 4.5 0 0 0-6 5.7L4 16.7a1.8 1.8 0 0 0 2.5 2.5L14.2 12a4.5 4.5 0 0 0 5.7-6l-2.8 2.8-2.1-2.1 2.7-2.7z\"/></svg>",
    "items": [
      {
        "id": 10,
        "label": "Battery",
        "preview": "82%"
      },
      {
        "id": 13,
        "label": "Location",
        "preview": "Innsbruck"
      },
      {
        "id": 17,
        "label": "Pebble logo /w battery bar",
        "preview": "LOGO"
      },
      {
        "id": 20,
        "label": "Bluetooth connection",
        "preview": "Connected"
      },
      {
        "id": 78,
        "label": "Bluetooth status (icon only)",
        "preview": "(bt)"
      },
      {
        "id": 38,
        "label": "Altitude",
        "preview": "380m"
      },
      {
        "id": 85,
        "label": "Compass",
        "preview": "NNW"
      },
      {
        "id": 102,
        "label": "Battery + Bluetooth (icons only)",
        "preview": "(batt)(bt)"
      },
      {
        "id": 103,
        "label": "Battery % + Bluetooth",
        "preview": "68% (bt)"
      },
      {
        "id": 108,
        "label": "Quiet Time (icon only)",
        "preview": "(quiet)"
      },
      {
        "id": 109,
        "label": "Quiet Time (icon + ON/OFF)",
        "preview": "(spkr) OFF"
      },
      {
        "id": 112,
        "label": "Battery + Bluetooth + Quiet Time (icons only)",
        "preview": "(batt)(bt)(quiet)"
      },
      {
        "id": 113,
        "label": "Battery % + Quiet Time + Bluetooth (icon + ON/OFF each)",
        "preview": "82% (spkr)OFF (bt)ON"
      },
      {
        "id": 228,
        "label": "Battery (icon only)",
        "preview": "(batt)",
        "group": "Battery"
      },
      {
        "id": 230,
        "label": "Battery icon (odd state only)",
        "preview": "(batt!)",
        "oddOf": 228
      },
      {
        "id": 231,
        "label": "Bluetooth icon (odd state only)",
        "preview": "(bt!)",
        "oddOf": 78
      },
      {
        "id": 232,
        "label": "Quiet Time icon (odd state only)",
        "preview": "(quiet!)",
        "oddOf": 108
      },
      {
        "id": 233,
        "label": "Battery + Bluetooth icons (odd states only)",
        "preview": "(batt!)(bt!)",
        "oddOf": 102
      },
      {
        "id": 234,
        "label": "Battery + Bluetooth + Quiet Time icons (odd states only)",
        "preview": "(batt!)(bt!)(quiet!)",
        "oddOf": 112
      },
      {
        "id": 235,
        "label": "Battery % + Bluetooth + Quiet Time (icons odd only)",
        "preview": "68% (bt!)(quiet!)",
        "oddOf": 118
      },
      {
        "id": 236,
        "label": "Battery % + Bluetooth (icon odd only)",
        "preview": "68% (bt!)",
        "oddOf": 103
      }
    ]
  },
  {
    "id": "health",
    "label": "Health",
    "icon": "<svg viewBox=\"0 0 24 24\" fill=\"currentColor\"><path d=\"M12 20.8c-.3 0-.6-.1-.8-.3C6.5 16.6 3 13.3 3 9.6 3 6.9 5.1 5 7.7 5c1.6 0 3.1.8 4.3 2.2C13.2 5.8 14.7 5 16.3 5 18.9 5 21 6.9 21 9.6c0 3.7-3.5 7-8.2 10.9-.2.2-.5.3-.8.3z\"/></svg>",
    "items": [
      {
        "id": 1,
        "label": "Heart rate",
        "preview": "72"
      },
      {
        "id": 2,
        "label": "Steps today",
        "preview": "5234"
      },
      {
        "id": 3,
        "label": "Step goal %",
        "preview": "68%"
      },
      {
        "id": 39,
        "label": "Sleep duration",
        "preview": "7h 32m"
      },
      {
        "id": 40,
        "label": "Restful sleep duration",
        "preview": "2h 15m"
      },
      {
        "id": 41,
        "label": "Sleep quality %",
        "preview": "42%"
      },
      {
        "id": 42,
        "label": "Bed time",
        "preview": "23:45"
      },
      {
        "id": 43,
        "label": "Wake time",
        "preview": "07:20"
      },
      {
        "id": 110,
        "label": "Calories burned today (resting + active)",
        "preview": "(flame) 1840",
        "group": "Heart & activity"
      },
      {
        "id": 111,
        "label": "Active calories today",
        "preview": "(flame) 420",
        "group": "Heart & activity"
      }
    ]
  },
  {
    "id": "date",
    "label": "Date",
    "icon": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><line x1=\"3\" y1=\"10\" x2=\"21\" y2=\"10\"/><line x1=\"8\" y1=\"2\" x2=\"8\" y2=\"6\"/><line x1=\"16\" y1=\"2\" x2=\"16\" y2=\"6\"/><rect x=\"7\" y=\"13\" width=\"3\" height=\"3\" fill=\"currentColor\" stroke=\"none\"/></svg>",
    "items": [
      {
        "id": 12,
        "label": "Short date",
        "preview": "Mon 15"
      },
      {
        "id": 19,
        "label": "Week number",
        "preview": "WK 34"
      },
      {
        "id": 21,
        "label": "Month Day (SEP 11)",
        "preview": "SEP 11"
      },
      {
        "id": 22,
        "label": "Day of month (11)",
        "preview": "11"
      },
      {
        "id": 23,
        "label": "Weekday short (MON)",
        "preview": "MON"
      },
      {
        "id": 24,
        "label": "Weekday long (Monday)",
        "preview": "Monday"
      },
      {
        "id": 25,
        "label": "Month short (SEP)",
        "preview": "SEP"
      },
      {
        "id": 26,
        "label": "Month long (September)",
        "preview": "September"
      },
      {
        "id": 27,
        "label": "Day/Month (11/9)",
        "preview": "11/9"
      },
      {
        "id": 28,
        "label": "Month/Day (9/11)",
        "preview": "9/11"
      },
      {
        "id": 29,
        "label": "Full date (24/9/2026)",
        "preview": "24/9/2026"
      },
      {
        "id": 30,
        "label": "Full date, imperial (9/24/26)",
        "preview": "9/24/26"
      },
      {
        "id": 98,
        "label": "Weekday + Day/Month (MON 24/9)",
        "preview": "MON 24/9"
      },
      {
        "id": 99,
        "label": "Weekday + Month/Day (MON 9/24)",
        "preview": "MON 9/24"
      }
    ]
  },
  {
    "id": "time",
    "label": "Time",
    "icon": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><line x1=\"12\" y1=\"12\" x2=\"12\" y2=\"6.5\"/><line x1=\"12\" y1=\"12\" x2=\"16\" y2=\"14\"/></svg>",
    "items": [
      {
        "id": 18,
        "label": "Time",
        "preview": "12:34"
      },
      {
        "id": 63,
        "label": "Time full (H:M:S)",
        "preview": "14:32:07"
      },
      {
        "id": 64,
        "label": "Hour, 24h leading zero (07)",
        "preview": "07"
      },
      {
        "id": 65,
        "label": "Hour, 24h (7)",
        "preview": "7"
      },
      {
        "id": 66,
        "label": "Hour, 12h (7)",
        "preview": "7"
      },
      {
        "id": 67,
        "label": "Minute (5)",
        "preview": "5"
      },
      {
        "id": 68,
        "label": "Minute, leading zero (05)",
        "preview": "05"
      },
      {
        "id": 69,
        "label": "Seconds (8)",
        "preview": "8"
      },
      {
        "id": 70,
        "label": "Second, leading zero (08)",
        "preview": "08"
      },
      {
        "id": 71,
        "label": "Seconds, tens digit",
        "preview": "3"
      },
      {
        "id": 72,
        "label": "Seconds, ones digit",
        "preview": "8"
      },
      {
        "id": 86,
        "label": "AM/PM",
        "preview": "PM"
      }
    ]
  },
  {
    "id": "timezone",
    "label": "Timezone",
    "icon": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><ellipse cx=\"12\" cy=\"12\" rx=\"4\" ry=\"9\"/><line x1=\"3\" y1=\"12\" x2=\"21\" y2=\"12\"/><path d=\"M4.5 7 C8 8.5, 16 8.5, 19.5 7\"/><path d=\"M4.5 17 C8 15.5, 16 15.5, 19.5 17\"/></svg>",
    "items": [
      {
        "id": 44,
        "label": "GMT+0 London",
        "preview": "LON 12:34"
      },
      {
        "id": 45,
        "label": "GMT+1 Paris / Berlin / Madrid",
        "preview": "PAR 13:34"
      },
      {
        "id": 46,
        "label": "GMT+2 Cairo",
        "preview": "CAI 14:34"
      },
      {
        "id": 47,
        "label": "GMT+3 Moscow",
        "preview": "MOW 15:34"
      },
      {
        "id": 48,
        "label": "GMT+4 Dubai",
        "preview": "DXB 16:34"
      },
      {
        "id": 49,
        "label": "GMT+5:30 Delhi / Mumbai",
        "preview": "DEL 18:04"
      },
      {
        "id": 50,
        "label": "GMT+6 Dhaka",
        "preview": "DAC 18:34"
      },
      {
        "id": 51,
        "label": "GMT+7 Bangkok / Jakarta",
        "preview": "BKK 19:34"
      },
      {
        "id": 52,
        "label": "GMT+8 Beijing / Shanghai / Singapore",
        "preview": "BJS 20:34"
      },
      {
        "id": 53,
        "label": "GMT+9 Tokyo",
        "preview": "TOK 21:34"
      },
      {
        "id": 54,
        "label": "GMT+10 Sydney",
        "preview": "SYD 22:34"
      },
      {
        "id": 55,
        "label": "GMT+12 Auckland",
        "preview": "AKL 00:34"
      },
      {
        "id": 56,
        "label": "GMT-5 New York",
        "preview": "NYC 07:34"
      },
      {
        "id": 57,
        "label": "GMT-6 Chicago",
        "preview": "CHI 06:34"
      },
      {
        "id": 58,
        "label": "GMT-7 Denver",
        "preview": "DEN 05:34"
      },
      {
        "id": 59,
        "label": "GMT-8 Los Angeles",
        "preview": "LAX 04:34"
      },
      {
        "id": 60,
        "label": "GMT-9 Anchorage",
        "preview": "ANC 03:34"
      },
      {
        "id": 61,
        "label": "GMT-10 Honolulu",
        "preview": "HNL 02:34"
      },
      {
        "id": 62,
        "label": "GMT-3 Sao Paulo",
        "preview": "SAO 09:34"
      }
    ]
  },
  {
    "id": "phone",
    "label": "Phone, music & calendar",
    "icon": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"7\" y=\"2.5\" width=\"10\" height=\"19\" rx=\"2\"/><line x1=\"11\" y1=\"18.5\" x2=\"13\" y2=\"18.5\"/></svg>",
    "note": "Music complications work only on Android (a limit of the Pebble app's music plugin). Phone battery works on both Android and iOS (iOS reports it in 5% steps). Calendar complications show the next event that has not ended yet (24 h clock, all-day events skipped). All of them need plugins switched on in the Pebble app.",
    "items": [
      {
        "id": 226,
        "label": "Phone battery % (phone icon)",
        "preview": "(phone) 74%",
        "group": "Phone"
      },
      {
        "id": 227,
        "label": "Phone battery (icon only)",
        "preview": "(phone)",
        "group": "Phone"
      },
      {
        "id": 222,
        "label": "Music: play/pause + track title - Android only",
        "preview": "(play) Track title",
        "group": "Music (Android only)"
      },
      {
        "id": 223,
        "label": "Music: play/pause + artist - Android only",
        "preview": "(play) Artist",
        "group": "Music (Android only)"
      },
      {
        "id": 225,
        "label": "Music: progress bar + elapsed time - Android only",
        "preview": "[===--] 1:23",
        "group": "Music (Android only)"
      },
      {
        "id": 237,
        "label": "Calendar: Event time: name",
        "preview": "13:30 Meeting",
        "group": "Calendar"
      },
      {
        "id": 238,
        "label": "Calendar: Event start - end times",
        "preview": "13:30-14:45",
        "group": "Calendar"
      },
      {
        "id": 239,
        "label": "Calendar: Event name",
        "preview": "Meeting",
        "group": "Calendar"
      }
    ]
  },
  {
    "id": "weather",
    "label": "Weather",
    "icon": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"><circle cx=\"8\" cy=\"7.5\" r=\"3.2\" fill=\"currentColor\" stroke=\"none\"/><line x1=\"8\" y1=\"1\" x2=\"8\" y2=\"2.5\"/><line x1=\"1.5\" y1=\"7.5\" x2=\"3\" y2=\"7.5\"/><line x1=\"3.3\" y1=\"2.8\" x2=\"4.4\" y2=\"3.9\"/><path d=\"M6 20h11a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.2 10.8 3.8 3.8 0 0 0 6 20z\" fill=\"currentColor\" stroke=\"none\"/></svg>",
    "items": [
      {
        "id": 4,
        "label": "High / low temperature",
        "preview": "H72 L58"
      },
      {
        "id": 5,
        "label": "Current conditions",
        "preview": "68F Clear"
      },
      {
        "id": 6,
        "label": "UV Index today",
        "preview": "UV5"
      },
      {
        "id": 107,
        "label": "Current UV index",
        "preview": "UV5"
      },
      {
        "id": 7,
        "label": "Rain chance today",
        "preview": "R20%"
      },
      {
        "id": 8,
        "label": "Humidity",
        "preview": "H45%"
      },
      {
        "id": 9,
        "label": "Wind",
        "preview": "W12"
      },
      {
        "id": 14,
        "label": "Visibility",
        "preview": "80%"
      },
      {
        "id": 15,
        "label": "Cloud cover",
        "preview": "45%"
      },
      {
        "id": 31,
        "label": "Weather icon",
        "preview": "(cloud)"
      },
      {
        "id": 32,
        "label": "Temp + weather icon",
        "preview": "20C"
      },
      {
        "id": 34,
        "label": "Pressure",
        "preview": "1013 hPa"
      },
      {
        "id": 35,
        "label": "Wind direction",
        "preview": "NW"
      },
      {
        "id": 36,
        "label": "Air quality",
        "preview": "AQI 42"
      },
      {
        "id": 37,
        "label": "Dew point",
        "preview": "12C"
      },
      {
        "id": 73,
        "label": "Current temp",
        "preview": "22C"
      },
      {
        "id": 74,
        "label": "High temp",
        "preview": "H 28C"
      },
      {
        "id": 75,
        "label": "Low temp",
        "preview": "L 11C"
      },
      {
        "id": 76,
        "label": "Weather icon + all temps",
        "preview": "22 H28 L11C"
      },
      {
        "id": 77,
        "label": "Feels like temp",
        "preview": "FL 20C"
      },
      {
        "id": 87,
        "label": "Weather in 1 hour",
        "preview": "(1h) 24C"
      },
      {
        "id": 88,
        "label": "Weather in 2 hours",
        "preview": "(2h) 23C"
      },
      {
        "id": 89,
        "label": "Weather in 3 hours",
        "preview": "(3h) 22C"
      },
      {
        "id": 90,
        "label": "Weather in 4 hours",
        "preview": "(4h) 21C"
      },
      {
        "id": 91,
        "label": "Weather in 5 hours",
        "preview": "(5h) 20C"
      },
      {
        "id": 92,
        "label": "Weather in 6 hours",
        "preview": "(6h) 19C"
      },
      {
        "id": 93,
        "label": "Weather in 1 days",
        "preview": "(1d) 24C"
      },
      {
        "id": 94,
        "label": "Weather in 2 days",
        "preview": "(2d) 22C"
      },
      {
        "id": 95,
        "label": "Weather in 3 days",
        "preview": "(3d) 20C"
      },
      {
        "id": 242,
        "label": "Rain outlook (rain only): icon + next rain",
        "preview": "(rain) 30% in 3H"
      },
      {
        "id": 243,
        "label": "Rain outlook (rain only): next rain",
        "preview": "30% in 3H"
      },
      {
        "id": 248,
        "label": "Precipitation outlook (rain, snow, sleet): icon + next",
        "preview": "(rain) 30% snow in 3H"
      },
      {
        "id": 249,
        "label": "Precipitation outlook (rain, snow, sleet): next",
        "preview": "30% snow in 3H"
      }
    ]
  },
  {
    "id": "astro",
    "label": "Astronomy",
    "icon": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.3\"><circle cx=\"12\" cy=\"12\" r=\"2.3\" fill=\"currentColor\" stroke=\"none\"/><ellipse cx=\"12\" cy=\"12\" rx=\"10\" ry=\"4\"/><ellipse cx=\"12\" cy=\"12\" rx=\"6.5\" ry=\"9\" transform=\"rotate(60 12 12)\"/><circle cx=\"21.3\" cy=\"12\" r=\"1.3\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"9.6\" cy=\"4.1\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"/></svg>",
    "items": [
      {
        "id": 11,
        "label": "Moon phase",
        "preview": "Full"
      },
      {
        "id": 16,
        "label": "Sunrise / sunset",
        "preview": "19:42"
      },
      {
        "id": 79,
        "label": "Planets visible now",
        "preview": "3 planets"
      },
      {
        "id": 80,
        "label": "Meteor shower",
        "preview": "Perseids"
      },
      {
        "id": 81,
        "label": "Saturn ring angle",
        "preview": "Rings 12%"
      },
      {
        "id": 82,
        "label": "Next planet rise",
        "preview": "VEN 18:32"
      },
      {
        "id": 83,
        "label": "Next ISS pass",
        "preview": "22:47"
      },
      {
        "id": 84,
        "label": "Aurora Kp index",
        "preview": "Kp 4.3"
      }
    ]
  },
  {
    "id": "wide",
    "label": "Wide",
    "icon": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><line x1=\"3\" y1=\"12\" x2=\"21\" y2=\"12\"/><polyline points=\"8,7 3,12 8,17\"/><polyline points=\"16,7 21,12 16,17\"/></svg>",
    "items": [
      {
        "id": 100,
        "label": "Heart rate + steps",
        "preview": "72 5234"
      },
      {
        "id": 101,
        "label": "Bed time + wake time",
        "preview": "23:45 /07:20"
      },
      {
        "id": 104,
        "label": "Sleep times",
        "preview": "7h32m (2h15m) 42%"
      },
      {
        "id": 105,
        "label": "Long date + sunrise/sunset",
        "preview": "Mon 23 Sep 19:42"
      },
      {
        "id": 106,
        "label": "Long date + week number",
        "preview": "Mon 23 Sep WK34"
      },
      {
        "id": 96,
        "label": "Last weather update, long",
        "preview": "Last updated 12:34"
      },
      {
        "id": 97,
        "label": "Last weather update, short",
        "preview": "12:34"
      },
      {
        "id": 118,
        "label": "Battery + Bluetooth + Quiet Time (% for battery only)",
        "preview": "82% (bt)(spkr)"
      }
    ]
  },
  {
    "id": "plugins",
    "label": "Plugins",
    "icon": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 4.5a1.8 1.8 0 0 1 3.6 0V6H18a1 1 0 0 1 1 1v3.4h-1.5a1.8 1.8 0 0 0 0 3.6H19V18a1 1 0 0 1-1 1h-3.4v-1.5a1.8 1.8 0 0 0-3.6 0V19H7a1 1 0 0 1-1-1v-4H4.5a1.8 1.8 0 0 1 0-3.6H6V7a1 1 0 0 1 1-1h3z\"/></svg>",
    "items": [
      {
        "id": 200,
        "label": "Plugin data 1",
        "preview": "PLG"
      },
      {
        "id": 201,
        "label": "Plugin data 2",
        "preview": "PLG"
      },
      {
        "id": 202,
        "label": "Plugin data 3",
        "preview": "PLG"
      },
      {
        "id": 203,
        "label": "Plugin data 4",
        "preview": "PLG"
      },
      {
        "id": 204,
        "label": "Plugin data 5",
        "preview": "PLG"
      },
      {
        "id": 205,
        "label": "Plugin data 6",
        "preview": "PLG"
      },
      {
        "id": 206,
        "label": "Plugin data 7",
        "preview": "PLG"
      },
      {
        "id": 207,
        "label": "Plugin data 8",
        "preview": "PLG"
      },
      {
        "id": 208,
        "label": "Plugin data 9",
        "preview": "PLG"
      },
      {
        "id": 209,
        "label": "Plugin data 10",
        "preview": "PLG"
      },
      {
        "id": 210,
        "label": "Plugin data 11",
        "preview": "PLG"
      },
      {
        "id": 211,
        "label": "Plugin data 12",
        "preview": "PLG"
      }
    ]
  }
];

// Order of the "Content" dropdown: groups, each with its small heading, in the order shown. Items missing from a
// list keep their relative order after the listed ones (under the last group), so a new item can never vanish.
var CONTENT_GROUPS = {
  utilities: [
    ['Battery', [10, 228, 17]],
    ['Bluetooth', [20, 78]],
    ['Quiet Time', [108, 109]],
    ['Combined status', [102, 103, 112, 113]],
    ['Location & sensors', [13, 38, 85]]
  ],
  health: [
    ['Heart & activity', [1, 2, 3, 110, 111]],
    ['Sleep', [39, 40, 41, 42, 43]]
  ],
  date: [
    ['Day & weekday', [12, 22, 23, 24]],
    ['Month', [21, 25, 26]],
    ['Numeric dates', [27, 28, 29, 30, 98, 99]],
    ['Week', [19]]
  ],
  time: [
    ['Clock', [18, 63, 86]],
    ['Hours', [64, 65, 66]],
    ['Minutes', [67, 68]],
    ['Seconds', [69, 70, 71, 72]]
  ],
  timezone: [
    ['Americas', [61, 60, 59, 58, 57, 56, 62]],
    ['Europe & Africa', [44, 45, 46, 47]],
    ['Asia', [48, 49, 50, 51, 52, 53]],
    ['Pacific', [54, 55]]
  ],
  weather: [
    ['Now', [5, 73, 77, 31, 32, 76]],
    ['Today', [4, 74, 75, 7, 6, 107]],
    ['Atmosphere', [8, 37, 34, 9, 35, 14, 15, 36]],
    ['Forecast: next hours', [87, 88, 89, 90, 91, 92]],
    ['Forecast: next days', [93, 94, 95]],
    ['Rain outlook (rain only)', [242, 243]],
    ['Precipitation outlook (any kind)', [248, 249]]
  ],
  astro: [
    ['Sun & Moon', [16, 11]],
    ['Planets', [79, 82, 81]],
    ['Sky events', [80, 83, 84]]
  ],
  wide: [
    ['Health', [100, 101, 104]],
    ['Date & sun', [105, 106]],
    ['Weather', [96, 97]],
    ['Status', [118]]
  ],
  phone: [
    ['Phone', [226, 227]],
    ['Calendar', [237, 238, 239]],
    ['Music (Android only)', [222, 223, 225]]
  ]
};
CORNER_CATEGORIES.forEach(function (cat) {
  var groups = CONTENT_GROUPS[cat.id];
  if (!groups) return;
  var byId = {}, placed = {}, out = [];
  cat.items.forEach(function (it) { byId[it.id] = it; });
  groups.forEach(function (g) {
    g[1].forEach(function (id) {
      var it = byId[id];
      if (!it) return;
      it.group = g[0]; placed[id] = true; out.push(it);
      // "odd state only" variants ride along with their base item (they are not listed in the dropdown).
      cat.items.forEach(function (o) { if (o.oddOf === id && !placed[o.id]) { placed[o.id] = true; out.push(o); } });
    });
  });
  var lastGroup = groups[groups.length - 1][0];
  cat.items.forEach(function (it) { if (!placed[it.id]) { if (!it.oddOf) it.group = lastGroup; out.push(it); } });
  cat.items = out;
});

// The highest corner/edge content id currently in use -- every content
// id features_layer.c implements (see this file's own comment above
// CORNER_CATEGORIES) must appear somewhere in that array, so its
// highest id IS this number; computed here rather than hand-maintained
// as a separate constant, since a stale hardcoded copy (index.js's own
// MAX_FEATURES sat at 104 for a while after content ids up to 115 were
// added elsewhere in this same file, silently rejecting every one of
// them back down to "None" until this was caught) is exactly the
// failure mode FONT_MAX_CONTENT_ID's own comment already flagged for
// FONT_LOOKUP.
var MAX_FEATURES = CORNER_CATEGORIES.reduce(function (max, cat) {
  return cat.items.reduce(function (m, item) { return Math.max(m, item.id); }, max);
}, 0);

// Starter hand-style presets for the Style section's "Hand style"
// picker -- keyed "1"."9" to match HAND_STYLE_IMAGES/
// HAND_STYLE_DIAGRAM_IMAGES's own filenames, each with a display
// title plus hour/min/sec field sets in the same shape
// applyHandPresetToKind() (config-page.js) writes into the hidden
// custom-hand inputs, PLUS a centerCircle and shadow field set
// applied the same way to the standalone Center circle/Shadow style
// settings (see applyHandPresetExtras()) -- those two aren't
// per-hand, but still look like part of "the hand style" to anyone
// picking a preset, so a preset sets them too instead of leaving
// whatever was there before. Picking a preset is a one-shot copy
// into those same fields the manual "Edit ... hand" / Center
// circle/Shadow style editors use -- nothing about it is remembered
// as a distinct "preset" afterward, on this page or on the watch.
// These 9 are placeholders pairing the existing style shapes with
// generic starter numbers -- replace the images and retune the
// field sets here once real example styles are worked out.
var HAND_PRESETS = {
  "1": {
    "title": "Pebble",
    "hour": {
      "Style": "0",
      "Width": "10",
      "Length": "51",
      "BackOffset": "0",
      "Color": "1"
    },
    "min": {
      "Style": "0",
      "Width": "10",
      "Length": "78",
      "BackOffset": "0",
      "Color": "0"
    },
    "sec": {
      "Style": "0",
      "Width": "2",
      "Length": "85",
      "BackOffset": "0",
      "Color": "0"
    },
    "centerCircle": {
      "Radius": "5",
      "Color": "1"
    },
    "shadow": {
      "Translucent": "true",
      "Angle": "120"
    }
  },
  "2": {
    "title": "Fruit",
    "hour": {
      "Style": "5",
      "Width": "8",
      "Length": "63",
      "BackOffset": "0",
      "MiddleOffset": "20",
      "SecondaryWidth": "2",
      "Color": "1"
    },
    "min": {
      "Style": "5",
      "Width": "8",
      "Length": "81",
      "BackOffset": "0",
      "MiddleOffset": "20",
      "SecondaryWidth": "2",
      "Color": "0"
    },
    "sec": {
      "Style": "2",
      "Width": "2",
      "Length": "85",
      "BackOffset": "0",
      "Color": "0"
    },
    "centerCircle": {
      "Radius": "2",
      "Color": "0"
    },
    "shadow": {
      "Translucent": "true",
      "Angle": "120"
    }
  },
  "3": {
    "title": "Modern",
    "hour": {
      "Style": "2",
      "Width": "6",
      "Length": "51",
      "BackOffset": "10",
      "Color": "0"
    },
    "min": {
      "Style": "2",
      "Width": "6",
      "Length": "78",
      "BackOffset": "10",
      "Color": "0"
    },
    "sec": {
      "Style": "2",
      "Width": "2",
      "Length": "85",
      "BackOffset": "10",
      "Color": "1"
    },
    "centerCircle": {
      "Radius": "4",
      "Color": "1"
    },
    "shadow": {
      "Translucent": "true",
      "Angle": "120"
    }
  },
  "4": {
    "title": "Swiss",
    "hour": {
      "Style": "2",
      "Width": "10",
      "Length": "51",
      "BackOffset": "10",
      "Color": "0"
    },
    "min": {
      "Style": "2",
      "Width": "10",
      "Length": "78",
      "BackOffset": "10",
      "Color": "0"
    },
    "sec": {
      "Style": "6",
      "Width": "2",
      "Length": "85",
      "BackOffset": "15",
      "MiddleOffset": "5",
      "SecondaryWidth": "17",
      "Color": "1"
    },
    "centerCircle": {
      "Radius": "3",
      "Color": "1"
    },
    "shadow": {
      "Translucent": "true",
      "Angle": "120"
    }
  },
  "5": {
    "title": "Pointy",
    "hour": {
      "Style": "1",
      "Width": "12",
      "Length": "51",
      "BackOffset": "0",
      "Color": "0"
    },
    "min": {
      "Style": "1",
      "Width": "12",
      "Length": "78",
      "BackOffset": "0",
      "Color": "0"
    },
    "sec": {
      "Style": "0",
      "Width": "2",
      "Length": "85",
      "BackOffset": "0",
      "Color": "1"
    },
    "centerCircle": {
      "Radius": "4",
      "Color": "0"
    },
    "shadow": {
      "Translucent": "true",
      "Angle": "120"
    }
  },
  "6": {
    "title": "Classy",
    "hour": {
      "Style": "3",
      "Width": "10",
      "Length": "51",
      "BackOffset": "4",
      "MiddleOffset": "10",
      "Color": "0"
    },
    "min": {
      "Style": "3",
      "Width": "8",
      "Length": "78",
      "BackOffset": "4",
      "MiddleOffset": "14",
      "Color": "0"
    },
    "sec": {
      "Style": "1",
      "Width": "2",
      "Length": "85",
      "BackOffset": "6",
      "Color": "1"
    },
    "centerCircle": {
      "Radius": "5",
      "Color": "0"
    },
    "shadow": {
      "Translucent": "true",
      "Angle": "135"
    }
  },
  "7": {
    "title": "Bell",
    "hour": {
      "Style": "4",
      "Width": "10",
      "Length": "61",
      "BackOffset": "-20",
      "MiddleOffset": "40",
      "SecondaryWidth": "14",
      "Color": "0"
    },
    "min": {
      "Style": "4",
      "Width": "8",
      "Length": "78",
      "BackOffset": "-21",
      "MiddleOffset": "40",
      "SecondaryWidth": "8",
      "Color": "0"
    },
    "sec": {
      "Style": "7",
      "Width": "7",
      "Length": "85",
      "BackOffset": "0",
      "Color": "1"
    },
    "centerCircle": {
      "Radius": "5",
      "Color": "1"
    },
    "shadow": {
      "Translucent": "true",
      "Angle": "135"
    }
  },
  "8": {
    "title": "Leafs",
    "hour": {
      "Style": "8",
      "Width": "10",
      "Length": "51",
      "BackOffset": "0",
      "MiddleOffset": "5",
      "Color": "0"
    },
    "min": {
      "Style": "8",
      "Width": "8",
      "Length": "78",
      "BackOffset": "0",
      "MiddleOffset": "8",
      "Color": "0"
    },
    "sec": {
      "Style": "1",
      "Width": "2",
      "Length": "85",
      "BackOffset": "6",
      "Color": "1"
    },
    "centerCircle": {
      "Radius": "4",
      "Color": "0"
    },
    "shadow": {
      "Translucent": "true",
      "Angle": "120"
    }
  },
  "9": {
    "title": "Funky",
    "hour": {
      "Style": "10",
      "Width": "4",
      "Length": "51",
      "BackOffset": "0",
      "MiddleOffset": "8",
      "SecondaryWidth": "12",
      "Color": "0"
    },
    "min": {
      "Style": "10",
      "Width": "3",
      "Length": "78",
      "BackOffset": "0",
      "MiddleOffset": "10",
      "SecondaryWidth": "10",
      "Color": "0"
    },
    "sec": {
      "Style": "10",
      "Width": "2",
      "Length": "85",
      "BackOffset": "6",
      "MiddleOffset": "8",
      "SecondaryWidth": "17",
      "Color": "1"
    },
    "centerCircle": {
      "Radius": "4",
      "Color": "1"
    },
    "shadow": {
      "Translucent": "true",
      "Angle": "150"
    }
  }
};

// Built-in marker presets -- the "Indices style" picker's None
// (bigAnalogMarkerStyle 0), Braun (1), Swiss (2), Classy (9) and
// Minimal (10) tiles. (Minimal used to be 0 and None used to be 9;
// settings-migration.js remaps stored values.)
// The watch itself has no concept of these: picking one on the
// settings page copies its hour ring, second ring AND numerals (marker
// text) values into the same customHour*/customSec*/markerText* fields
// the "Custom" style edits (see applyMarkerStylePresetToCustom() in
// config-page.js), and settings-codecs.js sends the watch style 8
// ("Custom") plus those values whenever one of these is the selected
// style. The selected preset itself is still what's stored and shown in
// the menu.
//
// One entry per preset, index-aligned across all three arrays:
//   0 = Minimal, 1 = Braun, 2 = Swiss, 3 = Classy, 4 = None
// (MARKER_STYLE_PRESET_INDEX below maps a bigAnalogMarkerStyle value to
// that index). Ring field meanings/ranges are MarkerRingConfig's own --
// see marker_types.h and customMarkerStyleCode() etc. in
// settings-codecs.js. `style`: 0 dot, 1 line, 2 square, 4 tapered;
// `thickness` 0 means that ring draws nothing at all;
// `innerThickness` is only read by style 4; `color`: 0 main, 1
// accent, 2 background.
var MARKER_STYLE_HOUR_PRESETS_SQUARE = [
  { style: 1, thickness: 2,  innerThickness: 2, innerEccentricity: 100, outerEccentricity: 100, innerBorderPct: 66,  outerBorderPct: 100, translucent: false, color: 0 }, // Minimal
  { style: 1, thickness: 3,  innerThickness: 3, innerEccentricity: 100, outerEccentricity: 100, innerBorderPct: 48,  outerBorderPct: 100, translucent: false, color: 0 }, // Braun
  { style: 2, thickness: 7,  innerThickness: 1, innerEccentricity: 70,  outerEccentricity: 100, innerBorderPct: 75,  outerBorderPct: 100, translucent: false, color: 0 }, // Swiss
  { style: 4, thickness: 10, innerThickness: 3, innerEccentricity: 0,   outerEccentricity: 100, innerBorderPct: 69,  outerBorderPct: 100, translucent: false, color: 0 }, // Classy
  { style: 0, thickness: 0,  innerThickness: 1, innerEccentricity: 100, outerEccentricity: 100, innerBorderPct: 100, outerBorderPct: 100, translucent: false, color: 0 }  // None (draws nothing)
];
var MARKER_STYLE_SECOND_PRESETS_SQUARE = [
  { style: 0, thickness: 0, innerThickness: 1, innerEccentricity: 100, outerEccentricity: 100, innerBorderPct: 73,  outerBorderPct: 100, translucent: false, color: 0 }, // Minimal (no second indices)
  { style: 2, thickness: 1, innerThickness: 1, innerEccentricity: 100, outerEccentricity: 100, innerBorderPct: 73,  outerBorderPct: 100, translucent: false, color: 0 }, // Braun
  { style: 2, thickness: 1, innerThickness: 1, innerEccentricity: 70,  outerEccentricity: 75,  innerBorderPct: 75,  outerBorderPct: 80,  translucent: false, color: 0 }, // Swiss
  { style: 2, thickness: 1, innerThickness: 1, innerEccentricity: 0,   outerEccentricity: 0,   innerBorderPct: 73,  outerBorderPct: 80,  translucent: false, color: 0 }, // Classy
  { style: 0, thickness: 0, innerThickness: 1, innerEccentricity: 100, outerEccentricity: 100, innerBorderPct: 100, outerBorderPct: 100, translucent: false, color: 0 }  // None (draws nothing)
];

// Pebble Round 2 (gabbro) tunes its own set, copied from Modern's round presets (Eclipz has no numerals, so only the rings).
var MARKER_STYLE_HOUR_PRESETS_ROUND = [
  { style: 1, thickness: 2,  innerThickness: 2, innerEccentricity: 0, outerEccentricity: 0, innerBorderPct: 31,  outerBorderPct: 100, translucent: false, color: 0 }, // Minimal
  { style: 1, thickness: 3,  innerThickness: 3, innerEccentricity: 0, outerEccentricity: 0, innerBorderPct: 58,  outerBorderPct: 100, translucent: false, color: 0 }, // Braun
  { style: 2, thickness: 9,  innerThickness: 1, innerEccentricity: 0, outerEccentricity: 0, innerBorderPct: 56,  outerBorderPct: 89,  translucent: false, color: 0 }, // Swiss
  { style: 4, thickness: 10, innerThickness: 3, innerEccentricity: 0, outerEccentricity: 100, innerBorderPct: 60, outerBorderPct: 100, translucent: false, color: 0 }, // Classy
  { style: 0, thickness: 0,  innerThickness: 1, innerEccentricity: 100, outerEccentricity: 100, innerBorderPct: 100, outerBorderPct: 100, translucent: false, color: 0 }  // None (draws nothing)
];
var MARKER_STYLE_SECOND_PRESETS_ROUND = [
  { style: 0, thickness: 0, innerThickness: 1, innerEccentricity: 100, outerEccentricity: 100, innerBorderPct: 73,  outerBorderPct: 100, translucent: false, color: 0 }, // Minimal (no second indices)
  { style: 2, thickness: 1, innerThickness: 1, innerEccentricity: 0, outerEccentricity: 0, innerBorderPct: 76,  outerBorderPct: 100, translucent: false, color: 0 }, // Braun
  { style: 2, thickness: 3, innerThickness: 1, innerEccentricity: 0, outerEccentricity: 0, innerBorderPct: 85,  outerBorderPct: 93,  translucent: false, color: 0 }, // Swiss
  { style: 2, thickness: 1, innerThickness: 1, innerEccentricity: 0, outerEccentricity: 0, innerBorderPct: 73,  outerBorderPct: 84,  translucent: false, color: 0 }, // Classy
  { style: 0, thickness: 0, innerThickness: 1, innerEccentricity: 100, outerEccentricity: 100, innerBorderPct: 100, outerBorderPct: 100, translucent: false, color: 0 }  // None (draws nothing)
];
var MARKER_STYLE_HOUR_PRESETS = platform.round ? MARKER_STYLE_HOUR_PRESETS_ROUND : MARKER_STYLE_HOUR_PRESETS_SQUARE;
var MARKER_STYLE_SECOND_PRESETS = platform.round ? MARKER_STYLE_SECOND_PRESETS_ROUND : MARKER_STYLE_SECOND_PRESETS_SQUARE;

// bigAnalogMarkerStyle value -> index into the three arrays above. Any
// style not listed here (3-7 bitmap, 8 custom) isn't a marker preset.
var MARKER_STYLE_PRESET_INDEX = { '10': 0, '1': 1, '2': 2, '9': 3, '0': 4 };

// One ring preset in the exact shape the config page's hidden
// customHour*/customSec* inputs (and the popup editors' CM_FIELDS)
// use: field name -> string value, so applying it is a plain
// `element.value = fields[name]` loop with no per-field conversion.
function markerRingPresetToFields(p) {
  return {
    Style: String(p.style),
    Thickness: String(p.thickness),
    InnerThickness: String(p.innerThickness),
    InnerEcc: String(p.innerEccentricity),
    OuterEcc: String(p.outerEccentricity),
    InnerBorder: String(p.innerBorderPct),
    OuterBorder: String(p.outerBorderPct),
    Translucent: String(p.translucent),
    Color: String(p.color)
  };
}

// bigAnalogMarkerStyle value ("0"/"1"/"2"/"9"/"10") -> { hour: {...},
// sec: {...}, text: {...} } of the field values above. Built once here
// from the three arrays so both consumers -- the config page
// (serialized into the webview) and settings-codecs.js (what actually
// goes to the watch) -- read the exact same numbers.
var MARKER_STYLE_PRESET_FIELDS = {};
Object.keys(MARKER_STYLE_PRESET_INDEX).forEach(function (styleId) {
  var i = MARKER_STYLE_PRESET_INDEX[styleId];
  MARKER_STYLE_PRESET_FIELDS[styleId] = {
    hour: markerRingPresetToFields(MARKER_STYLE_HOUR_PRESETS[i]),
    sec: markerRingPresetToFields(MARKER_STYLE_SECOND_PRESETS[i])
  };
});


// FAQ lookup table used by the settings-page FAQ section. Kept here with the
// other static lookup data so config-page.js only owns rendering/interaction.
var FAQ_ITEMS = [
    ['What is Eclipz?', 'Eclipz is a play on word Eclipse and my favourite letter, initally suffix \'z\' indicated watchfaces that were animated and so was this one supposed to be, but I ended running out of memory. Once I get the memory situation under control I\'ll add some animations to fulfill the namesake.'],
    ['Why does the Sun and Moon appear close to each other where they aren\'t in reality?', 'Celestial bodies positions are calculated on your phone, then cast to match roughly 360 degree projection of the sky within watchface square background. Think of it as Mercator projection of the world and Africa size situation, I hope UN won\'t have to force changes to the sun and moon project here. In the Planet Seek animation mode it shifts to show current 90 degrees that are ahead of you based on watches compass readout. Note: Calculations of the azimuths tend to be a bit skewed for objects that are close to horizon - this is intentional due to lack of precision and computation limitations that I haven\'t solved yet.'],
    ['I select a setting and nothing happens on my watch, is it broken?', 'Have you pressed "Save" button on the bottom? The way settings work on peebble require you to send that configuration to the watch by confriming it - backing out or pressing back icon on top will just discard that without ever applying it to watch.'],
    ['I\'m pressing Save and still nothing happens on watch, is it a bug?', 'Well, my last explanation for this could be color scheme that causes your changes to not be visible on the background of the watchface, check if you are making changes to right color scheme (day/night) and finally check the help icon by the option you are adjusting - it might contain a hint. If nothing helps, restart watch. If still nothing, try reinstalling the watchface (remove it and add again to the watch). Give it some time, walk it off, maybe its up to higher powers.'],
    ['What are all those little pieces of text around the clock?', 'They are Complications: small info readouts placed around the watch face. You can configure them in the "Complications" section of the settings page. Each available slot can be assigned a different piece of information such as temperature, battery, weekday, wind direction or Moon phase. Available positions depend on the selected layout.'],
    ['Why is sun and moon so oddly sized?', 'You can adjust their sizes in Astronomy section, x-small is the closes relatively to other celestial bodies being rendered. For nice visual effect I made their sizes to be adjsutable.'],
    ['Why can\'t I select a particular complication in one of the positions?', 'Some layouts and fonts do not have enough room for every complication. Eclipz disables incompatible positions and options so information does not overlap the clock. Some of layouts can be overriden to enable more Complications but you\'re risking mayhem on the screen. Use wisely'],
    ['What is the difference between the clock layouts?', 'Digital Bar and Digital Top are compact digital layouts, they offer bigger view of the background layer which draws the sky - in Digital Top you can see more of the sky as clock is placed on top of the sky (but sky tries to not draw elements behind the clock) where as Digital Bar reserves bottom quarter of the screen to display only clock and features. Big Digital uses very large digits that offer full sky view, just like Big Analog which uses configurable hands and markers. Grid View arranges information in a 4×4-style character grid with same full screen sky background. Each layout has its own selection of features.'],
    ['Why does X font not show in the font picker?', 'Some layouts restict fonts based on my testing. By default the picker shows compatible fonts; Show incompatible fonts lets you browse the other entries too - you will use them at your own risk. For Big Digital fonts are using different subset with no option for regular fonts due to the fact that they aren\'t actually fonts on the watch - they are drawn as images due to their size.'],
    ['Some fonts dont match the display on watch, why is that?', 'Fonts shown on this page are being fetched from the internet, could be outage of that particular font service or some internet hiccup. If issue persist you can always upload font file in the Debug section manually so the settings page has it on your phone - you can find all fonts in sources on my github or by searching the name up online - refer to help button next to font import button.'],
    ['What does the Sky Style setting do?', 'This setting will allow you to customize the sky of background which represents the sky, if you pick Weather you will see slice representation of earth atmosphere with atmospheric effects (clouds, rain, fog, haze etc.), clear sky will reduce atmospheric efects only to celestial bodies and sunray refraction effects so you won\'t see any clouds or rain - always nice sky. Space view removes atmospheric efects entirely and allows you to see the sky as if there nice clear sky with no light pollution at all times - this mode allows you to see all celestial bodies no matter their visibility limitation from atmospheric brightness, you can also enable to see major stars.'],
    ['Why does the sky not always look the same?', 'The sky can reflect the time of day, atmospheric conditions and is affected by Sky Style. The astronomy layer also uses your location to calculate the position of the celestial bodies, so basically its rather unlikely you will see same sky at all times.'],
    ['What does the eclipse information mean?', 'Eclipz calculates the eclipse for your selected location and represents its progression through the relevant phases. You can also enable vibration when the eclipse reaches its next phase. This is done once a day and if theres a sun eclipse occuring you will see a countdown on top to every phase till the eclipse is over or the sun sets behind horizon'],
    ['Do I need to enter my location?', 'You can use phone GPS automatically, search for a place manually, or enter latitude and longitude. Location affects eclipse calculations, Sun/Moon positioning, astronomy, sunrise/sunset and weather.'],
    ['Why is the weather sometimes unavailable?', 'By default the weather comes from the Pebble app weather plugin, with any missing parts (and as a fallback if the plugin fails) filled in from Open-Meteo, which does not require an API key. Cloud cover comes from Open-Meteo. Eclipz can optionally combine that information with OpenWeatherMap if you provide your own API key. Weather data is fetched periodically rather than continuously and will depend on internet connection of your phone.'],
    ['What does the refresh interval mean?', 'It sets the minimum time between automatic data updates. A shorter interval provides fresher information but can require more phone/network activity and will result in battery drain. A significant location change can trigger an earlier update.'],
    ['How do I get to see planes, ISS or planets location with compass?', 'To see planes you will need to enable on-shake animation and set it to "planet seek", then enable ISS in Astronomy section, and finally Flights in Other section. This is complicated mostly due to the fact that I had to optimise the way watch fetches flight information - on its own its quite heavy operation that uses restrained API endpoint, for continous flight view I\'d need a paid service to display that information. ISS location has to be fetched due to the stations slow drift - we just can\'t calculate its location based on past data. Planets are calculated on your phone. Don\'t be surprised when battery starts to be drained faster with these options enabled.'],
    ['Why did the aircraft not update?', 'Flight information is fetched on demand and is subject to OpenSky service limits. Eclipz keeps track of service errors and rate limiting - you can check for errors in Update section under OpenSky - green means no errors. Fetch is limited to happen once per 3 minutes and cached on watch, so flight location won\'t update until 3 minute timeout. I\'m aware that sometimes flights tend to get stuck and only solution is to restart the watchface - I have yet to find out why that data gets stale - this is very rare occurenace in my experience so restart the watchface only after you are certain that there was no update to the flights for more than 6 minutes. Mostly its just either missing data from API or mismatch in watch-phone communication that clears on next fetch.'],
    ['What does Show ISS do?', 'It calculates the International Space Station position based on publicly available stations drift information and can show it when relevant to the current sky view. The separate Next ISS pass feature can also be placed into a feature slot which will tell you when will be next flyby of ISS at your location. Due to computation and refresh constraints watch might sometimes miss the window when ISS flies by and not draw it on the watch - maybe I\'ll find a fix for this in the future.'],
    ['What is the Aurora Kp complication?', 'It shows geomagnetic activity as an indication of aurora potential. The optional aurora visualization can add an estimated aurora effect when conditions and darkness make it relevant. It is not a guarantee that an aurora is visible and I\'m still tweaking the complication to match reality better.'],
    ['Why are there stars in Space mode but not necessarily in the normal sky?', 'The normal sky is intended to represent atmospheric conditions where space view disables them entirely and acts as if earth had no atmosphere, like looking up from the moon. Moon has no atmosphere and its not very pleasant place to live but you get to see more stars, so its a tradeoff that you have to pick. Space mode also has a separate option for showing major stars in the sky for even more astronomy fun.'],
    ['What are the three icon styles?', 'Simple, Hollow and Full Color change how complication and weather icons are drawn. They do not change the underlying information.'],
    ['Can I have different colors at night? Its hard to see things on dark sky background.', 'Yes. Enable different nighttime colors in Colors section and configure a separate accent, background and main text palette. This lets you create a deliberately darker nighttime appearance.'],
    ['What are Style Presets?', 'Style Presets save the visual design of the watchface, including layout, colors, fonts, complication arrangement, hands, markers and related appearance settings. You can save several designs or export one as JSON and share with others and import one from someone. This will make it easier to have multiple appearances without having to switch watchfaces. I\'m also working on schedule complication that will allow you to set different styles for different times automatically. Stay tuned for updates.'],
    ['What are Example Styles?', 'They are some presets that I created to help you explore possibilites of this watchface. You can pick one and start personalizing it from there, then save it as your style in My Styles section. If you are really proud of your style share it online and if I see it I might add it there in next update so more users can enjoy it. I lurk on r/pebble ;).'],
    ['What are the hourly indications?', 'Eclipz can provide periodic vibration reminders just like my other watchfaces. You can configure the vibration type, interval, start and end time, active weekdays and whether Quiet Time should be overridden in Other section.'],
    ['Why is an option disabled?', 'Usually because another setting makes it incompatible. For example, some large clock fonts cannot accommodate seconds or side complications. Eclipz disables combinations that would render poorly on the watch or break down the display, I left some overrides here and there but not for things I know that cant be legally done.'],
    ['Can I customize the analog hands?', 'Absolutely. I spent too much time on hands customization so you are more than welcome to do so. Big Analog includes predefined hand styles and a Custom option for editing the hour, minute and second hands, center circle and shadow style. You can pick one of the predefined hands then click Custom and go wild from there. Share your best results'],
    ['Can I customize the analog indices (markers)?', 'Yes. Choose a predefined indice design or select Custom to edit the hour and second indices.'],
    ['What does semi-transparent mean?', 'For supported Big Digital digits and analog markers, semi-transparency lets some of the underlying sky or background remain visible through the graphic at the expense of contrast of given elements.'],
    ['Complications are sometimes obstructed by analog hands, can you fix this?', 'You can fix it by selecting Draw complications beneath hands, which places complication text above the analog hands instead of below them. You can find this option at the bottom of Complications section.'],
    ['Can I change the units?', 'Yes. Weather settings include separate choices for temperature, wind speed, air quality and altitude units. You can find these in Weather section.'],
    ['Is my custom font installed on the watch?', 'No. Import font for preview is for the settings page only and affects only visuals on this page. It lets you see how a font would look while designing your face; it does not install the font on the Pebble or change the watch resources. This would require rebuilding the watchface - it is open sourced on my github so if you really want to make changes go there and go wild. I do not take responsibility for poor design decisions so you will be on your own ;)'],
    ['Why does the settings page show a live preview if it is not 100% representative?', 'Eclipz has many interacting visual settings. The live preview lets you experiment with layouts, colors, fonts and complication combinations and have general idea of your creation before sending the configuration to the watch. I\'m slowly working through the issues of the preview to make it better but I can\'t promise it will ever reach perfection of pebbleOS'],
    ['Wow you finally implemented fixedpoint?', 'Hi Heiko, how\'s it going?'],
    ['When are you going to respond to my email?', 'I wish I had mental capacity to respond to every email. Maybe it\'s in spam? Maybe I missed it? Maybe I saw it and left it for later as I didnt want to be seem as overly responsive and inviting to conversation then I realised I was supposed to respond to it 3 months later at which point its too late so I pretend I never got it to avoid being seen as an asshole? IDK. Don\'t take this personally.'],
    ['I smell AI in here, did you generate this slop?', 'You are absolutely right! I apologize for the previous oversight. You have demonstrated incredible insight here, and your observation is 100% correct.<br><br>That\'s a great catch! Here is the revised, fully updated response tailored specifically to your exact slop preferences...'],
    ['This is wonderful, how can I send you some gold?', 'Theres Donate button on top of the page, go wild!'],
    ['I thought you were dead?', 'The reports of my death are greatly exaggerated.'],
    ['I want to create a watchface, how did you make this one?', 'Oh well, if it is not such complicated project I suggest just use Claude skill to create pebble watchfaces, otherwise I\'d start with pebble docs and example watchfaces.'],
    ['How much time did this take you?', 'Too much. I spent quite a few nights working on this, thats even using ChatGPT, Claude and Gemini for both simple tasks offload and harder parts research (Claude has even implemented most of the astronomy in here and ported rendering logic from C to JS preview, its quite impressive slop tbh. Despite that it wasnt an easy project. Most of the commit history is on my github, so you can see it for yourself in there.'],
    ['Will AI kill us all?', 'I hope not.'],
    ['When are you finally going to update your old watchfaces?', 'About that. Its way long overdue, good news is that this is going to be easier now since I\'ve done this one and I\'m on a bit of a roll. I dont want to make any promises but that should be soon (tm)'],
    ['I found a bug, can you fix it?', 'Well, you can send me a donation with brief bug description - this has the highest chances of catching my attention. Your second best shot is basically going to github and either reaching out in there or even fixing it yourself. Emailing me is last resort, I\m not known for following email bug reports'],
    ['Why there are so many questions?', 'Why are you reading them?'],
    ['I have a great idea, can you add this?', 'Oh well, I\'ve reached the physical limits of this app (you might have noticed it took a while to install and this page has loading progress bar) so I\'ll most likely have to decline. But if you are really dedicated you might grab some good codex LLM, throw in github link to this project and describe what you want. Chances are non-zero that it might produce what you want and these tools are getting better every day and will put me out of job. Or find me in McDonalds when I\'ll be flipping burgers and reminiscing my programming carrer.']
];

module.exports = {
  FONT_LOOKUP: FONT_LOOKUP,
  FONT_MAX_CONTENT_ID: FONT_MAX_CONTENT_ID,
  FONT_CATEGORIES: FONT_CATEGORIES,
  COLOR_SCHEMES: COLOR_SCHEMES,
  CORNER_COLOR_MODE_LABELS: CORNER_COLOR_MODE_LABELS,
  CORNER_CATEGORIES: CORNER_CATEGORIES,
  MAX_FEATURES: MAX_FEATURES,
  HAND_PRESETS: HAND_PRESETS,
  MARKER_STYLE_HOUR_PRESETS: MARKER_STYLE_HOUR_PRESETS,
  MARKER_STYLE_SECOND_PRESETS: MARKER_STYLE_SECOND_PRESETS,
  MARKER_STYLE_PRESET_INDEX: MARKER_STYLE_PRESET_INDEX,
  MARKER_STYLE_PRESET_FIELDS: MARKER_STYLE_PRESET_FIELDS,
  FAQ_ITEMS: FAQ_ITEMS
};
