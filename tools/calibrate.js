/* Regenerate src/anchor.js from a screenshot of the game with the skills
 * panel open (standard 3-column grid).
 *
 * Only needed if the app can't read your levels - e.g. you play at a different
 * interface scale, so everything is drawn at different pixel sizes than the
 * template was cut from.
 *
 *   node tools/calibrate.js shot.png          inspect only
 *   node tools/calibrate.js shot.png --write  rewrite src/anchor.js
 *
 * shot.png must be a lossless (PNG) capture at the game's real resolution -
 * a resized or JPEG screenshot will not match pixel for pixel.
 */
var fs = require("fs"), path = require("path"), PNG = require("pngjs").PNG;
var app = require("./loadapp.js");
var OCR = app.OCR, A1lib = app.A1lib, FONT = app.FONT, A = app.SkillAnchor;
var loadPng = require("./pngload.js");

var file = process.argv[2], write = process.argv.indexOf("--write") > 0;
if (!file) { console.error("usage: node tools/calibrate.js <screenshot.png> [--write]"); process.exit(2); }

var img = loadPng(file);
var W = img.width, H = img.height, D = img.data;
var COL = A.DIGIT_COLOR, TOL = 30;

function isDigitPx(x, y) {
  var i = (y * W + x) * 4;
  return Math.abs(D[i] - COL[0]) <= TOL && Math.abs(D[i + 1] - COL[1]) <= TOL && Math.abs(D[i + 2] - COL[2]) <= TOL;
}

/* ---- 1. find every level-number box by colour clustering ---- */
var seen = new Uint8Array(W * H), nums = [];
for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
  if (seen[y * W + x] || !isDigitPx(x, y)) continue;
  var st = [[x, y]], x0 = x, x1 = x, y0 = y, y1 = y, n = 0;
  seen[y * W + x] = 1;
  while (st.length) {
    var p = st.pop(); n++;
    if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
    if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
    for (var dx = -2; dx <= 2; dx++) for (var dy = -2; dy <= 2; dy++) {
      var nx = p[0] + dx, ny = p[1] + dy;
      if (nx >= 0 && nx < W && ny >= 0 && ny < H && !seen[ny * W + nx] && isDigitPx(nx, ny)) {
        seen[ny * W + nx] = 1; st.push([nx, ny]);
      }
    }
  }
  if (n >= 6 && y1 - y0 >= 5 && y1 - y0 <= 11) nums.push({ x0: x0, x1: x1, y0: y0, y1: y1 });
}
/* merge digit groups on the same line into numbers */
nums.sort(function (a, b) { return a.y0 - b.y0 || a.x0 - b.x0; });
var merged = [];
nums.forEach(function (b) {
  for (var i = 0; i < merged.length; i++) {
    var m = merged[i];
    if (Math.abs(b.y0 - m.y0) <= 3 && b.x0 - m.x1 <= 7 && b.x0 >= m.x0) {
      m.x1 = Math.max(m.x1, b.x1); m.y1 = Math.max(m.y1, b.y1); return;
    }
  }
  merged.push({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1 });
});
console.log("candidate number boxes: " + merged.length);

/* ---- 2. infer the grid: rows of 3 top-numbers with a base-number below-right ---- */
/* top numbers are the ones that have a partner ~BASE_DX right / ~BASE_DY down */
function near(a, b, t) { return Math.abs(a - b) <= t; }
var tops = merged.filter(function (m) {
  return merged.some(function (o) {
    return near(o.x1 - m.x1, 15, 3) && near(o.y0 - m.y0, 12, 3);
  });
});
console.log("top-number boxes with a base partner: " + tops.length);
if (tops.length < 20) { console.error("couldn't find the skills grid (need ~29 tiles). Is the panel open and unobstructed?"); process.exit(1); }

/* cluster right edges into 3 columns and tops into rows */
var xs = tops.map(function (m) { return m.x1; }).sort(function (a, b) { return a - b; });
var cols = [];
xs.forEach(function (v) {
  var c = cols.find(function (c) { return near(c.v / c.n, v, 8); });
  if (c) { c.v += v; c.n++; } else cols.push({ v: v, n: 1 });
});
cols = cols.map(function (c) { return Math.round(c.v / c.n); }).sort(function (a, b) { return a - b; });
var ys = tops.map(function (m) { return m.y0; }).sort(function (a, b) { return a - b; });
var rows = [];
ys.forEach(function (v) {
  var r = rows.find(function (r) { return near(r.v / r.n, v, 4); });
  if (r) { r.v += v; r.n++; } else rows.push({ v: v, n: 1 });
});
rows = rows.map(function (r) { return Math.round(r.v / r.n); }).sort(function (a, b) { return a - b; });
console.log("columns (right edges): " + JSON.stringify(cols));
console.log("rows (tops): " + JSON.stringify(rows));
if (cols.length !== 3 || rows.length < 9) { console.error("expected 3 columns and ~10 rows"); process.exit(1); }
var pitch = Math.round((rows[rows.length - 1] - rows[0]) / (rows.length - 1));

/* ---- 3. cut the anchor template: the Attack icon left of the first tile ---- */
/* icon box: from the col-1 right edge, the icon sits ~37px left and starts 3px above the number line */
var ax = cols[0] - 37, ay = rows[0] - 3;
var TW = 32, TH = 28;
var png = new PNG({ width: TW, height: TH });
var opaque = 0;
for (var ty = 0; ty < TH; ty++) for (var tx = 0; tx < TW; tx++) {
  var si = ((ay + ty) * W + (ax + tx)) * 4, di = (ty * TW + tx) * 4;
  if (D[si] + D[si + 1] + D[si + 2] >= 340) {
    png.data[di] = D[si]; png.data[di + 1] = D[si + 1]; png.data[di + 2] = D[si + 2]; png.data[di + 3] = 255;
    opaque++;
  }
}
var b64 = PNG.sync.write(png).toString("base64");
console.log("template " + TW + "x" + TH + " at " + ax + "," + ay + "  opaque=" + opaque);
if (opaque < 50) console.log("WARNING: few solid pixels - matching may be unreliable");

/* self-test: unique match at the cut position */
var needle = loadPng.fromDataUrl("data:image/png;base64," + b64);
var hits = A1lib.ImageDetect.findSubbuffer(img, needle);
console.log("self-test: " + hits.length + " hit(s) " + JSON.stringify(hits.slice(0, 3)));
if (hits.length !== 1 || hits[0].x !== ax || hits[0].y !== ay) {
  console.error("self-test failed - not writing anchor.js"); process.exit(1);
}

/* ---- 4. verify: read the whole grid through the new geometry ---- */
var COLR = cols.map(function (c) { return c - ax; });
var geo = { COL_RIGHT: COLR, ROW0_Y: rows[0] - ay, ROW_PITCH: pitch, BASE_DX: 15, BASE_DY: 12 };
console.log("geometry: " + JSON.stringify(geo));
var save = {}; Object.keys(geo).forEach(function (k) { save[k] = A[k]; A[k] = geo[k]; });
var g = app.Reader._readGrid(img, ax, ay);
console.log("tiles read: " + g.ok + "/29");
Object.keys(g.levels).forEach(function (id) {
  process.stdout.write("  " + id + "=" + g.levels[id].base + (g.levels[id].current !== g.levels[id].base ? "(" + g.levels[id].current + ")" : ""));
});
console.log("");
if (g.ok < 25) { console.error("too few tiles read - not writing"); process.exit(1); }

if (write) {
  var out = fs.readFileSync(path.join(__dirname, "../src/anchor.js"), "utf8")
    .replace(/PNG: "[^"]*"/, 'PNG: "data:image/png;base64,' + b64 + '"')
    .replace(/COL_RIGHT: \[[^\]]*\]/, "COL_RIGHT: [" + COLR.join(", ") + "]")
    .replace(/ROW0_Y: -?\d+/, "ROW0_Y: " + geo.ROW0_Y)
    .replace(/ROW_PITCH: \d+/, "ROW_PITCH: " + pitch);
  fs.writeFileSync(path.join(__dirname, "../src/anchor.js"), out);
  console.log("wrote src/anchor.js");
} else {
  console.log("(dry run - pass --write to update src/anchor.js)");
}
