// Hand settings and per-hand editor
var esc = require('./config-template').esc;
var schemeColorOptionsHtml = require('./config-colors').schemeColorOptionsHtml;
var platform = require('../platform');

function handHiddenInputsHtml(current) {
  var d = {
    handHourStyle: '1', handHourWidth: '12', handHourLength: '51', handHourBackOffset: '0',
    handHourMiddleOffset: '0', handHourSecondaryWidth: '6',
    handHourColor: '0', handHourOutlineEnabled: 'false', handHourOutlineColor: '0', handHourTranslucent: 'false',
    handHourShadowEnabled: 'false', handHourShadowDistance: '2',
    handHourHollow: 'false', handHourHollowThickness: '1',
    handMinStyle: '1', handMinWidth: '18', handMinLength: '78', handMinBackOffset: '0',
    handMinMiddleOffset: '0', handMinSecondaryWidth: '6',
    handMinColor: '0', handMinOutlineEnabled: 'false', handMinOutlineColor: '0', handMinTranslucent: 'false',
    handMinShadowEnabled: 'false', handMinShadowDistance: '2',
    handMinHollow: 'false', handMinHollowThickness: '1',
    handSecStyle: '0', handSecWidth: '2', handSecLength: '85', handSecBackOffset: '0',
    handSecMiddleOffset: '0', handSecSecondaryWidth: '6',
    handSecColor: '1', handSecOutlineEnabled: 'false', handSecOutlineColor: '0', handSecTranslucent: 'false',
    handSecShadowEnabled: 'false', handSecShadowDistance: '2',
    handSecHollow: 'false', handSecHollowThickness: '1'
  };
  var html = '';
  for (var key in d) {
    var val = current[key] !== undefined ? current[key] : d[key];
    html += '<input type="hidden" id="' + key + '" value="' + esc(val) + '">';
  }
  return html;
}

// One dropdown for an outline: Off, then the three scheme colours as a thin outline, then as a thick one
// (values "off", "0".."2", "t0".."t2"). The thickness belongs to the hand itself, not to the complications.
function outlineOptionsHtml(selected, offLabel) {
  var sel = selected === undefined || selected === null || selected === '' ? 'off' : String(selected);
  var out = '<option value="off"' + (sel === 'off' ? ' selected' : '') + '>' + (offLabel || 'Off') + '</option>';
  [['0', 'Main color'], ['1', 'Accent color'], ['2', 'Background color']].forEach(function (c) {
    if (c[0] === '1' && platform.bw) return;
    out += '<option value="' + c[0] + '"' + (sel === c[0] ? ' selected' : '') + '>' + c[1] + '</option>';
  });
  [['0', 'Main color'], ['1', 'Accent color'], ['2', 'Background color']].forEach(function (c) {
    if (c[0] === '1' && platform.bw) return;
    out += '<option value="t' + c[0] + '"' + (sel === 't' + c[0] ? ' selected' : '') + '>Thick ' + c[1].toLowerCase() + '</option>';
  });
  return out;
}

var HAND_COPY_SOURCE = { hour: 'min', min: 'hour', sec: 'min' };
var HAND_COPY_SOURCE_LABEL = { hour: 'minute', min: 'hour', sec: 'minute' };

// The fields of one hand (diagram + sliders), shown in the matching tab of the Hands style popup.
function handEditorBodyHtml(kind) {
  var p = 'he' + kind.charAt(0).toUpperCase() + kind.slice(1);
  return (
'    <img class="hand-editor-diagram" id="' + p + 'Diagram" src="" alt="">' +

'    <label>Shape</label>' +
'    <select id="' + p + 'Style" style="display:none;" onchange="onCustomHandStyleChange(\'' + kind + '\')">' +
'      <option value="0">Baton</option>' +
'      <option value="1">Galba</option>' +
'      <option value="2">Pencil</option>' +
'      <option value="3">Dauphine</option>' +
'      <option value="4">Sword</option>' +
'      <option value="5">Pomme</option>' +
'      <option value="6">Spade</option>' +
'      <option value="7">Arrow</option>' +
'      <option value="8">Leaf</option>' +
'      <option value="9">Syringe</option>' +
'      <option value="10">Serpentine</option>' +
'    </select>' +
'    <button type="button" class="font-picker-btn font-picker-trigger" id="' + p + 'StyleTrigger" onclick="openHandStyleIconPicker(\'' + p + '\', \'' + kind + '\')">' +
'      <span class="font-picker-preview hand-style-icon-preview"></span>' +
'      <span class="font-picker-name"></span>' +
'    </button>' +

'    <div class="slider-row">' +
'      <label for="' + p + 'Width">A. Width <span class="val" id="' + p + 'WidthVal"></span></label>' +
'      <div class="slider-with-buttons">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'Width\', -1)">&minus;</button>' +
'      <input type="range" id="' + p + 'Width" min="1" max="40" step="1" oninput="onHandSliderInput(\'' + kind + '\')">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'Width\', 1)">+</button>' +
'      </div>' +
'    </div>' +
'    <div class="slider-row">' +
'      <label for="' + p + 'Length">B. Length <span class="val" id="' + p + 'LengthVal"></span></label>' +
'      <div class="slider-with-buttons">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'Length\', -1)">&minus;</button>' +
'      <input type="range" id="' + p + 'Length" min="10" max="100" step="1" oninput="onHandSliderInput(\'' + kind + '\')">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'Length\', 1)">+</button>' +
'      </div>' +
'    </div>' +
'    <div class="slider-row">' +
'      <label for="' + p + 'BackOffset">C. Back offset <span class="val" id="' + p + 'BackOffsetVal"></span></label>' +
'      <div class="slider-with-buttons">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'BackOffset\', -1)">&minus;</button>' +
'      <input type="range" id="' + p + 'BackOffset" min="-40" max="40" step="1" oninput="onHandSliderInput(\'' + kind + '\')">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'BackOffset\', 1)">+</button>' +
'      </div>' +
'    </div>' +
'    <div class="help">Moves the end of the hand behind the center. Positive values extend the tail; negative values leave a gap.</div>' +

'    <div class="slider-row" id="' + p + 'MiddleOffsetRow">' +
'      <label for="' + p + 'MiddleOffset">D. Middle offset <span class="val" id="' + p + 'MiddleOffsetVal"></span></label>' +
'      <div class="slider-with-buttons">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'MiddleOffset\', -1)">&minus;</button>' +
'      <input type="range" id="' + p + 'MiddleOffset" min="-40" max="80" step="1" oninput="onHandSliderInput(\'' + kind + '\')">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'MiddleOffset\', 1)">+</button>' +
'      </div>' +
'    </div>' +
'    <div class="slider-row" id="' + p + 'SecondaryWidthRow">' +
'      <label for="' + p + 'SecondaryWidth">E. Secondary width <span class="val" id="' + p + 'SecondaryWidthVal"></span></label>' +
'      <div class="slider-with-buttons">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'SecondaryWidth\', -1)">&minus;</button>' +
'      <input type="range" id="' + p + 'SecondaryWidth" min="1" max="40" step="1" oninput="onHandSliderInput(\'' + kind + '\')">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'SecondaryWidth\', 1)">+</button>' +
'      </div>' +
'    </div>' +
'    <div class="help" id="' + p + 'MiddleSecondaryHelp">Middle offset and secondary width change the hand\'s middle/secondary section; the effect depends on the selected hand shape.</div>' +

'    <label for="' + p + 'Color">Color</label>' +
'    <select id="' + p + 'Color" onchange="onHandSliderInput(\'' + kind + '\')">' + schemeColorOptionsHtml('0') + '<option value="3">None (don\'t fill)</option></select>' +
'    <div class="help">Removes the fill. Combine with Outline to create a hollow hand.</div>' +

'    <div class="checkbox-row" style="margin-top:12px;">' +
'      <input type="checkbox" id="' + p + 'Translucent" onchange="onHandSliderInput(\'' + kind + '\')">' +
'      <label for="' + p + 'Translucent" style="margin:0;">Semi-transparent</label>' +
'    </div>' +
'    <div class="help">Uses dithering to make the hand appear about 50% transparent.</div>' +

'    <div class="checkbox-row" style="margin-top:12px;">' +
'      <input type="checkbox" id="' + p + 'Hollow" onchange="onHandHollowChange(\'' + kind + '\')">' +
'      <label for="' + p + 'Hollow" style="margin:0;">Hollow</label>' +
'    </div>' +
'    <div class="help">Draws the outline inside the hand shape instead of outside it.</div>' +
'    <div class="slider-row" id="' + p + 'HollowThicknessRow">' +
'      <label for="' + p + 'HollowThickness">F. Hollow thickness <span class="val" id="' + p + 'HollowThicknessVal"></span></label>' +
'      <div class="slider-with-buttons">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'HollowThickness\', -1)">&minus;</button>' +
'      <input type="range" id="' + p + 'HollowThickness" min="1" max="40" step="1" oninput="onHandSliderInput(\'' + kind + '\')">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'HollowThickness\', 1)">+</button>' +
'      </div>' +
'    </div>' +

'    <label for="' + p + 'OutlineColor" style="margin-top:12px;">Outline</label>' +
'    <select id="' + p + 'OutlineColor" onchange="onHandSliderInput(\'' + kind + '\')">' + outlineOptionsHtml('off', 'Off') + '</select>' +
'    <div class="help">Thin or thick outline around this hand, independent of the complications outline.</div>' +

'    <button type="button" class="marker-edit-btn" style="margin-top:8px;" onclick="copyHandConfig(\'' + kind + '\')">Copy ' + HAND_COPY_SOURCE_LABEL[kind] + ' hand settings</button>' +

''
  );
}

// Per-hand shadow controls live in the SHADOW tab of the Hands popup (same element ids as before).
function handShadowBodyHtml(kind) {
  var p = 'he' + kind.charAt(0).toUpperCase() + kind.slice(1);
  return (
'    <div class="checkbox-row" style="margin-top:12px;">' +
'      <input type="checkbox" id="' + p + 'ShadowEnabled" onchange="onHandSliderInput(\'' + kind + '\')">' +
'      <label for="' + p + 'ShadowEnabled" style="margin:0;">Shadow</label>' +
'    </div>' +
'    <div class="help">Adds a fixed-offset shadow behind the hand.</div>' +
'    <div class="slider-row">' +
'      <label for="' + p + 'ShadowDistance">G. Shadow distance <span class="val" id="' + p + 'ShadowDistanceVal"></span></label>' +
'      <div class="slider-with-buttons">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'ShadowDistance\', -1)">&minus;</button>' +
'      <input type="range" id="' + p + 'ShadowDistance" min="1" max="5" step="1" oninput="onHandSliderInput(\'' + kind + '\')">' +
'      <button type="button" class="slider-step-btn" onclick="stepSlider(\'' + p + 'ShadowDistance\', 1)">+</button>' +
'      </div>' +
'    </div>' 
  );
}

module.exports = {
  handShadowBodyHtml: handShadowBodyHtml,
  handHiddenInputsHtml: handHiddenInputsHtml,
  outlineOptionsHtml: outlineOptionsHtml,
  HAND_COPY_SOURCE: HAND_COPY_SOURCE,
  HAND_COPY_SOURCE_LABEL: HAND_COPY_SOURCE_LABEL,
  handEditorBodyHtml: handEditorBodyHtml
};
