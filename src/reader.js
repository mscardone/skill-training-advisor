/* Screen reading: find the skills panel via the Attack-icon template and OCR
   every skill's level off it.  Works on the standard 3-wide skills grid at
   100% interface scale; run tools/calibrate.js on a screenshot to retune. */
window.Reader = (function () {
  var A = window.SkillAnchor;
  var FONT = window.OCR_pixel_digits_8px_shadow;
  var anchor = null;

  function init() {
    return A1lib.ImageDetect.imageDataFromUrl(A.PNG).then(function (d) {
      anchor = d; return true;
    });
  }

  function readNumber(img, rightX, topY, colors) {
    for (var ci = 0; ci < colors.length; ci++) {
      var col = colors[ci];
      for (var by = topY + 6; by <= topY + 9; by++) {
        var c = OCR.findChar(img, FONT, col, rightX - 26, by, 30, 1);
        if (!c) continue;
        var r = OCR.readLine(img, FONT, [col], c.x, c.y, true, true);
        if (r && /^\d{1,3}$/.test(r.text)) {
          var n = parseInt(r.text, 10);
          if (n >= 1 && n <= 200) return n;
        }
      }
    }
    return null;
  }

  /* Read the full grid at one anchor hit. Returns {levels, ok}. */
  function readGrid(img, ax, ay) {
    var levels = {}, ok = 0;
    var curCols = [A.DIGIT_COLOR].concat(A.ALT_COLORS);
    for (var i = 0; i < A.ORDER.length; i++) {
      var id = A.ORDER[i];
      if (!id) continue;
      var r = Math.floor(i / 3), c = i % 3;
      var rightX = ax + A.COL_RIGHT[c], topY = ay + A.ROW0_Y + r * A.ROW_PITCH;
      var cur = readNumber(img, rightX, topY, curCols);
      var base = readNumber(img, rightX + A.BASE_DX, topY + A.BASE_DY, [A.DIGIT_COLOR]);
      if (cur !== null || base !== null) {
        ok++;
        /* base level: normally the lower line; if a level target is set the
           lower line shows the target instead, so take the smaller of the two */
        var lvl = (cur !== null && base !== null) ? Math.min(cur, base) : (base !== null ? base : cur);
        levels[id] = { current: cur, base: lvl };
      }
    }
    return { levels: levels, ok: ok };
  }

  /* Returns {levels:{id:{current,base}}, ok, anchorX, anchorY} or {error}. */
  function read() {
    if (!window.alt1) return { error: "Alt1 is not running this page." };
    if (!alt1.permissionPixel) return { error: "Alt1 needs screen-capture permission for this app." };
    if (!anchor) return { error: "Still loading the template." };
    if (!alt1.rsLinked) return { error: "Alt1 can't see the RuneScape window." };

    var img = A1lib.captureHoldFullRs();
    var hits = A1lib.ImageDetect.findSubimage(img, anchor);
    if (!hits.length) return { error: "no-panel" };

    var best = null;
    for (var i = 0; i < Math.min(hits.length, 4); i++) {
      var g = readGrid(img, hits[i].x, hits[i].y);
      if (!best || g.ok > best.ok) { best = g; best.anchorX = hits[i].x; best.anchorY = hits[i].y; }
    }
    if (!best || best.ok < 15) return { error: "bad-grid", ok: best ? best.ok : 0 };
    return best;
  }

  return { init: init, read: read, _readGrid: readGrid, _readNumber: readNumber };
})();
