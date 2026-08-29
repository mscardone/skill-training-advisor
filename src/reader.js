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

  /* The grid's pixel extent relative to the anchor (with margins). */
  function gridBox() {
    return {
      dx: -8, dy: -8,
      w: A.COL_RIGHT[2] + A.BASE_DX + 40,
      h: A.ROW0_Y + 10 * A.ROW_PITCH + A.BASE_DY + 30
    };
  }

  /* Core pipeline on any ImgRef (a handle, not pixels - the OCR needs a real
     buffer, so each candidate grid region is materialised with img.read()).
     Returns {levels:{id:{current,base}}, ok, anchorX, anchorY} or {error}. */
  function readRef(img) {
    var hits = A1lib.ImageDetect.findSubimage(img, anchor);
    if (!hits.length) return { error: "no-panel" };

    var box = gridBox();
    var best = null;
    for (var i = 0; i < Math.min(hits.length, 4); i++) {
      var h = hits[i];
      var rx = Math.max(0, h.x + box.dx), ry = Math.max(0, h.y + box.dy);
      var rw = Math.min(img.width - rx, box.w - box.dx), rh = Math.min(img.height - ry, box.h - box.dy);
      if (rw < 60 || rh < 60) continue;
      var buf = img.read(rx, ry, rw, rh);
      var g = readGrid(buf, h.x - rx, h.y - ry);
      if (!best || g.ok > best.ok) { best = g; best.anchorX = h.x; best.anchorY = h.y; }
    }
    if (!best || best.ok < 15) return { error: "bad-grid", ok: best ? best.ok : 0 };
    return best;
  }

  function read() {
    if (!window.alt1) return { error: "Alt1 is not running this page." };
    if (!alt1.permissionPixel) return { error: "Alt1 needs screen-capture permission for this app." };
    if (!anchor) return { error: "Still loading the template." };
    if (!alt1.rsLinked) return { error: "Alt1 can't see the RuneScape window." };
    return readRef(A1lib.captureHoldFullRs());
  }

  /* Everything the "reader debug" panel wants to show, in one safe call. */
  function debug() {
    var d = { alt1: !!window.alt1, permissionPixel: null, rsLinked: null, capture: null, hits: [], tiles: null, error: null, captureUrl: null };
    try {
      if (!window.alt1) { d.error = "not running inside Alt1"; return d; }
      d.permissionPixel = !!alt1.permissionPixel;
      d.rsLinked = !!alt1.rsLinked;
      if (!d.permissionPixel) { d.error = "no screen-capture permission"; return d; }
      if (!anchor) { d.error = "anchor template still loading"; return d; }
      var img = A1lib.captureHoldFullRs();
      d.capture = img.width + "x" + img.height;
      var hits = A1lib.ImageDetect.findSubimage(img, anchor);
      d.hits = hits.slice(0, 5).map(function (h) { return h.x + "," + h.y; });
      if (hits.length) {
        var box = gridBox(), h = hits[0];
        var rx = Math.max(0, h.x + box.dx), ry = Math.max(0, h.y + box.dy);
        var buf = img.read(rx, ry, Math.min(img.width - rx, box.w - box.dx), Math.min(img.height - ry, box.h - box.dy));
        var g = readGrid(buf, h.x - rx, h.y - ry);
        d.tiles = g.ok + "/29";
        d.levels = Object.keys(g.levels).map(function (k) { return k + "=" + g.levels[k].base; }).join(" ");
      }
      /* full capture as a PNG for recalibration */
      var full = img.toData(img.x, img.y, img.width, img.height);
      var cv = document.createElement("canvas");
      cv.width = full.width; cv.height = full.height;
      cv.getContext("2d").putImageData(full, 0, 0);
      d.captureUrl = cv.toDataURL("image/png");
    } catch (e) { d.error = String(e && e.message || e); }
    return d;
  }

  return {
    init: init, read: read, debug: debug,
    _readRef: readRef, _readGrid: readGrid, _readNumber: readNumber,
    _setAnchor: function (b) { anchor = b; }   /* node tests / calibration */
  };
})();
