// changelog.js -- release notes shown by the "NEW!" button in the settings page.
//
// Newest version FIRST. When you bump "version" in package.json, add a new entry on top here (keep its version
// identical to package.json -- tests/pkjs/changelog.test.js checks that) and add short bullets while you work.
// Keep every bullet to a few words. The version at index 0 is what the NEW! button pulses for.
module.exports = [
  { version: '1.5.0', items: [
    'Round watch (Pebble Round 2) support',
    'Weather, aurora, ISS, air quality and flights via plugins',
    'No direct web services any more (extras plugin 1.1.0)',
    'Color picker: watch colors first, night/day backdrop',
    'COLOR scheme shows a gradient legend',
    'Battery breakdown rows jump to the setting',
    'Round complications picker redrawn',
    'Settings popups have a close button',
    'Color scheme view switch is a slider',
    'Plugin slots kept across platforms',
    'Lone edge complications are centered',
    'Round bar sits lower',
    'Font filter shows grid fonts first',
    'Round: layouts fit the circle, curved digital bar',
    'Round: fisheye sky option',
    'Separate settings per platform',
    'Calendar complications',
    'Phone battery complication',
    'Music complications (Android)',
    'Calories burned complication',
    'Rain outlook complication',
    'Precipitation outlook: rain, snow and sleet',
    'Long plugin text scrolls on shake',
    'Color scheme picker shows live previews',
    'Full color icon outlines follow the art',
    'Round markers keep inside the visible circle',
    'Fresh install fills only upper and bottom slots',
    'Weather icons on forecast complications',
    'Wind direction and pressure trend icons',
    'Multi-line plugin text',
    'Vibrate when Bluetooth is lost',
    'Battery estimate rebuilt from the code',
    'Icon atlases, icons aligned with text',
    'Outlined clock text on digital layouts',
    'Shake animations: pick one or both',
    'Hourly vibrations renamed hourly indications',
    'Refresh interval up to 3 hours',
    'Refresh when you move far away',
    'Battery usage estimate',
    'Smaller watch app'
  ] },
  { version: '1.4.2', items: [
    'Previous release'
  ] }
];
