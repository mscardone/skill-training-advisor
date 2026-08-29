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

  /* Read the grid given explicit geometry: {cols:[right edges], row0, pitch},
     all in the buffer's own coordinates. Handles 2- or 3-column layouts:
     the skills fill the grid row-major whatever the width. */
  function readGridGeo(img, geo) {
    var levels = {}, ok = 0;
    var curCols = [A.DIGIT_COLOR].concat(A.ALT_COLORS);
    var N = geo.cols.length;
    for (var i = 0; i < A.ORDER.length; i++) {
      var id = A.ORDER[i];
      if (!id) continue;
      var r = Math.floor(i / N), c = i % N;
      var rightX = geo.cols[c], topY = geo.row0 + r * geo.pitch;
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
    return { levels: levels, ok: ok, columns: N };
  }

  /* Read at an anchor hit using the calibrated 3-column geometry. */
  function readGrid(img, ax, ay) {
    return readGridGeo(img, {
      cols: A.COL_RIGHT.map(function (v) { return ax + v; }),
      row0: ay + A.ROW0_Y, pitch: A.ROW_PITCH
    });
  }

  /* Find the grid inside a buffer by clustering digit-coloured pixels -
     independent of column count, so reflowed narrower panels still read
     (the font itself still has to be 100% interface scale). */
  function detectGeometry(buf) {
    var W = buf.width, H = buf.height, D = buf.data;
    var C = A.DIGIT_COLOR, TOL = 30;
    function isD(x, y) {
      var i = (y * W + x) * 4;
      return Math.abs(D[i] - C[0]) <= TOL && Math.abs(D[i + 1] - C[1]) <= TOL && Math.abs(D[i + 2] - C[2]) <= TOL;
    }
    var seen = new Uint8Array(W * H), nums = [];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (seen[y * W + x] || !isD(x, y)) continue;
      var st = [[x, y]], x0 = x, x1 = x, y0 = y, y1 = y, n = 0;
      seen[y * W + x] = 1;
      while (st.length) {
        var p = st.pop(); n++;
        if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
        if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
        for (var dx = -2; dx <= 2; dx++) for (var dy = -2; dy <= 2; dy++) {
          var nx = p[0] + dx, ny = p[1] + dy;
          if (nx >= 0 && nx < W && ny >= 0 && ny < H && !seen[ny * W + nx] && isD(nx, ny)) {
            seen[ny * W + nx] = 1; st.push([nx, ny]);
          }
        }
      }
      if (n >= 6 && y1 - y0 >= 5 && y1 - y0 <= 11) {
        /* merge into an existing number on the same line */
        var merged = false;
        for (var i = 0; i < nums.length; i++) {
          var m = nums[i];
          if (Math.abs(y0 - m.y0) <= 3 && x0 - m.x1 <= 7 && x0 >= m.x0 - 2) {
            m.x1 = Math.max(m.x1, x1); m.y1 = Math.max(m.y1, y1); merged = true; break;
          }
        }
        if (!merged) nums.push({ x0: x0, x1: x1, y0: y0, y1: y1 });
      }
    }
    function near(a, b, t) { return Math.abs(a - b) <= t; }
    var tops = nums.filter(function (m) {
      return nums.some(function (o) { return near(o.x1 - m.x1, A.BASE_DX, 3) && near(o.y0 - m.y0, A.BASE_DY, 3); });
    });
    if (tops.length < 8) return null;
    var cols = [];
    tops.forEach(function (m) {
      for (var i = 0; i < cols.length; i++) if (near(cols[i].v / cols[i].n, m.x1, 8)) { cols[i].v += m.x1; cols[i].n++; return; }
      cols.push({ v: m.x1, n: 1 });
    });
    cols = cols.map(function (c2) { return Math.round(c2.v / c2.n); }).sort(function (a, b) { return a - b; });
    var rows = [];
    tops.forEach(function (m) {
      for (var i = 0; i < rows.length; i++) if (near(rows[i].v / rows[i].n, m.y0, 4)) { rows[i].v += m.y0; rows[i].n++; return; }
      rows.push({ v: m.y0, n: 1 });
    });
    rows = rows.map(function (r2) { return Math.round(r2.v / r2.n); }).sort(function (a, b) { return a - b; });
    if (cols.length < 2 || cols.length > 3 || rows.length < 8) return null;
    return { cols: cols, row0: rows[0], pitch: Math.round((rows[rows.length - 1] - rows[0]) / (rows.length - 1)) };
  }

  /* The pixel extent to materialise around an anchor hit: wide enough for the
     3-column grid, tall enough for a reflowed 2-column (15-row) one. */
  function gridBox() {
    return {
      dx: -8, dy: -8,
      w: Math.max(A.COL_RIGHT[2] + A.BASE_DX + 40, 300),
      h: A.ROW0_Y + 15 * A.ROW_PITCH + A.BASE_DY + 40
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
      /* try dynamic grid detection first, calibrated constants as fallback */
      var geo = detectGeometry(buf);
      var g = geo ? readGridGeo(buf, geo) : readGrid(buf, h.x - rx, h.y - ry);
      if (geo && g.ok < 15) g = readGrid(buf, h.x - rx, h.y - ry);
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
        var geo = detectGeometry(buf);
        d.grid = geo ? geo.cols.length + " columns detected (pitch " + geo.pitch + ")" : "using calibrated geometry";
        var g = geo ? readGridGeo(buf, geo) : readGrid(buf, h.x - rx, h.y - ry);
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
    _readRef: readRef, _readGrid: readGrid, _readGridGeo: readGridGeo,
    _detectGeometry: detectGeometry, _readNumber: readNumber,
    _setAnchor: function (b) { anchor = b; }   /* node tests / calibration */
  };
})();
