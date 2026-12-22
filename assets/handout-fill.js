/* Fills the teacher handout PDF with the student's profile, in the browser.
   Nothing is uploaded. Needs pdf-lib (assets/pdf-lib.min.js) to be loaded first.

   DLDHandout.fill(templateBytes, data) -> Promise<{bytes, dropped}>
     data: {name, teacher, date, strengths, challenges, helps, parent}
     bytes: the filled PDF (still fillable, so it can be edited afterwards)
     dropped: true if some characters could not be shown in the PDF font */
(function (root) {
  var NORMAL = 11, SMALLEST_LINE = 6, SMALLEST_BOX = 7;
  var INSET = 4;                          // gap between the printed box edge and the text
  var SLACK = 8;                          // spare room on the right: viewers draw the font slightly wider than it measures
  var INK = [0.180392, 0.062745, 0.396078]; // the dark purple the handout already uses
  // Letters the font lacks that do not split into "letter + accent".
  var SWAP = { '\u0141': 'L', '\u0142': 'l', '\u0110': 'D', '\u0111': 'd', '\u0131': 'i', '\u0126': 'H', '\u0127': 'h' };

  // The PDF's built-in font only has Western European letters. Keep what it can
  // show, strip accents it cannot show, and report anything that had to go.
  function clean(font, value) {
    var ok = new Set(font.getCharacterSet()), out = '', dropped = false;
    var s = String(value || '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\t\u00a0]/g, ' ');
    Array.from(s).forEach(function (ch) {
      if (ch === '\n' || ok.has(ch.codePointAt(0))) { out += ch; return; }
      var base = SWAP[ch] || ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
      if (base && Array.from(base).every(function (c) { return ok.has(c.codePointAt(0)); })) out += base;
      else dropped = true;
    });
    return { text: out.trim(), dropped: dropped };
  }

  // One-line boxes (name, date, teacher): shrink the text until it fits, then shorten it.
  function fitLine(font, width, text) {
    var size = NORMAL;
    while (size > SMALLEST_LINE && font.widthOfTextAtSize(text, size) > width) size -= 1;
    while (text.length > 1 && font.widthOfTextAtSize(text, size) > width) text = text.slice(0, -2).trim() + '\u2026';
    return { text: text, size: size };
  }

  // Big boxes: shrink the text until every line fits inside the box.
  // Some viewers (Apple Preview, iPhone, iPad) ignore the text drawn into the file and
  // lay it out again themselves: whole-number sizes only, lines about size + 2 apart,
  // and any line that does not fit is silently left out. So only whole sizes are used
  // and lines are counted at that wider spacing. Measured on macOS for sizes 7 to 11.
  function fitBox(wrap, height, text) {
    for (var size = NORMAL; size >= SMALLEST_BOX; size -= 1) {
      if (wrap(text, size).length <= Math.floor(height / (size + 2))) return { text: text, size: size };
    }
    return { text: text.replace(/\s*\n\s*/g, ' '), size: SMALLEST_BOX }; // last resort: join the lines to save space
  }

  async function fill(templateBytes, data) {
    var PDFLib = root.PDFLib;
    var doc = await PDFLib.PDFDocument.load(templateBytes, { updateMetadata: false });
    var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    var form = doc.getForm(), dropped = false, left = PDFLib.TextAlignment.Left;

    function put(fieldName, value, big) {
      var field = form.getTextField(fieldName), c = clean(font, value);
      dropped = dropped || c.dropped;
      var r = field.acroField.getWidgets()[0].getRectangle();
      var area = { x: INSET, y: INSET, width: r.width - INSET * 2 - SLACK, height: r.height - INSET * 2 };
      function wrap(text, size) {
        return PDFLib.layoutMultilineText(text, { alignment: left, fontSize: size, font: font, bounds: area }).lines;
      }
      var f = big ? fitBox(wrap, area.height, c.text) : fitLine(font, area.width, c.text.replace(/\n/g, ' '));

      field.setMaxLength(undefined);
      field.acroField.setDefaultAppearance('/Helv ' + f.size + ' Tf ' + INK.join(' ') + ' rg');
      field.setText(f.text);
      // Draw the text into the file ourselves so the SLACK is kept (pdf-lib's own drawing wraps right up to the edge).
      field.updateAppearances(font, function () {
        var lines = big ? wrap(f.text, f.size) : [PDFLib.layoutSinglelineText(f.text, { alignment: left, fontSize: f.size,
          font: font, bounds: { x: INSET, y: 1, width: area.width, height: r.height - 2 } }).line];
        return PDFLib.drawTextField({ x: 0, y: 0, width: r.width, height: r.height, borderWidth: 0, padding: 1,
          color: undefined, borderColor: undefined, textColor: PDFLib.rgb(INK[0], INK[1], INK[2]),
          font: font.name, fontSize: f.size, textLines: lines });
      });
    }

    put('name', data.name);
    put('date', data.date);
    put('teacher', data.teacher);
    put('strengths', data.strengths, true);
    put('challenges', data.challenges, true);
    put('helps', data.helps, true);
    put('parent_comments', data.parent, true);

    // The text is now drawn into the file, so viewers are not asked to re-flow it their own way.
    form.acroForm.dict.delete(PDFLib.PDFName.of('NeedAppearances'));
    return { bytes: await doc.save({ updateFieldAppearances: false }), dropped: dropped };
  }

  root.DLDHandout = { fill: fill };
})(typeof window !== 'undefined' ? window : globalThis);
