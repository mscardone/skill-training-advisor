/* Headless checks: data files, advice logic, and - if you drop a screenshot
   in test/ - the whole skills-panel reading pipeline.
     npm test                      data + logic only
     npm test path/to/shot.png     also reads the skills panel out of the image */
var fs = require("fs"), path = require("path");
var app = require("../tools/loadapp.js");
var Advice = app.Advice, A = app.SkillAnchor;
var root = app.root;
var fails = 0, checks = 0;

function ok(name, cond, extra) {
  checks++;
  if (cond) { console.log("  ok   " + name); }
  else { fails++; console.log("  FAIL " + name + (extra !== undefined ? "  -> " + extra : "")); }
}

/* ---- index + data files ---- */
console.log("data files");
var index = JSON.parse(fs.readFileSync(path.join(root, "data/index.json"), "utf8"));
ok("index lists 29 skills", index.skills.length === 29, index.skills.length);
var GOALS = ["efficient", "afk", "profit"];
var dataFiles = {};
var missing = [];
index.skills.forEach(function (s) {
  if (dataFiles[s.data]) return;
  var p = path.join(root, "data/skills", s.data + ".json");
  if (!fs.existsSync(p)) { missing.push(s.data); return; }
  dataFiles[s.data] = JSON.parse(fs.readFileSync(p, "utf8"));
});
ok("all data files present", missing.length === 0, "missing: " + missing.join(", "));

Object.keys(dataFiles).forEach(function (name) {
  var d = dataFiles[name], msgs = [];
  if (!d.wikiPage) msgs.push("no wikiPage");
  if (!(d.cap >= 99 && d.cap <= 120)) msgs.push("odd cap " + d.cap);
  if (!Array.isArray(d.methods) || d.methods.length < 3) msgs.push("too few methods");
  var effCount = 0;
  (d.methods || []).forEach(function (m, i) {
    if (!m.name) msgs.push("method " + i + " unnamed");
    if (!(m.level >= 1 && m.level <= d.cap)) msgs.push(m.name + ": bad level " + m.level);
    if (m.endLevel != null && m.endLevel <= m.level) msgs.push(m.name + ": endLevel<=level");
    (m.goals || []).forEach(function (g) { if (GOALS.indexOf(g) < 0) msgs.push(m.name + ": bad goal " + g); });
    if ((m.goals || []).indexOf("efficient") >= 0) effCount++;
    if (m.effort && ["low", "medium", "high"].indexOf(m.effort) < 0) msgs.push(m.name + ": bad effort");
    (m.locations || []).forEach(function (L) { if (!L.name) msgs.push(m.name + ": unnamed location"); });
  });
  if (!effCount) msgs.push("no efficient methods");
  var early = (d.methods || []).some(function (m) { return m.level <= 20; });
  if (!early) msgs.push("no low-level entry method");
  ok(name + ".json valid", msgs.length === 0, msgs.join("; "));
});

/* ---- reader grid covers the index ---- */
console.log("reader grid");
var gridIds = A.ORDER.filter(Boolean);
ok("grid has 29 skills", gridIds.length === 29, gridIds.length);
var indexIds = index.skills.map(function (s) { return s.id; });
ok("grid ids match index ids", gridIds.slice().sort().join() === indexIds.slice().sort().join());

/* ---- advice logic ---- */
console.log("advice");
var demo = {
  cap: 110, wikiPage: "Demo", methods: [
    { name: "early", goals: ["efficient"], level: 1, endLevel: 50, xpRate: "x" },
    { name: "mid", goals: ["efficient", "profit"], level: 50, endLevel: 80 },
    { name: "afky", goals: ["afk"], level: 60, endLevel: null },
    { name: "late", goals: ["efficient"], level: 80, endLevel: null },
    { name: "top", goals: ["efficient"], level: 100, endLevel: null }
  ]
};
var p = Advice.plan(demo, 75, "efficient");
ok("75 efficient: mid is current", p.now.length && p.now[0].name === "mid", JSON.stringify(p.now.map(function (m) { return m.name; })));
ok("75 efficient: next is late@80", p.next[0] && p.next[0].name === "late");
p = Advice.plan(demo, 75, "afk");
ok("75 afk: afky", p.now[0] && p.now[0].name === "afky" && !p.fellBack);
p = Advice.plan(demo, 30, "profit");
ok("30 profit: nothing yet, next is mid", p.now.length === 1 && p.now[0].name === "early" || p.next[0] && p.next[0].name === "mid", JSON.stringify({ now: p.now.map(function (m) { return m.name; }), next: p.next.map(function (m) { return m.name; }) }));
p = Advice.plan(demo, 100, "efficient");
ok("100 efficient: top current, late still listed", p.now.some(function (m) { return m.name === "top"; }) && p.now.some(function (m) { return m.name === "late"; }));
p = Advice.plan({ cap: 99, methods: [{ name: "only", goals: ["efficient"], level: 1 }] }, 50, "profit");
ok("no profit methods: falls back to efficient", p.fellBack && p.now[0].name === "only");
p = Advice.plan(demo, NaN, "efficient");
ok("no level: whole ladder", p.now.length === 4 && p.next.length === 0, p.now.length + "/" + p.next.length);

console.log("requirement checking");
var lv = { smithing: { base: 85 }, agility: { base: 60 } };
ok("met", Advice.checkReq("80 Smithing for masterwork", lv).met === true);
ok("unmet", Advice.checkReq("90 Smithing for primal", lv).met === false);
ok("level word", Advice.checkReq("level 50 Agility", lv).met === true);
ok("unknown skill text", Advice.checkReq("Plague's End completed", lv).met === null);
ok("no levels known", Advice.checkReq("80 Smithing", null).met === null);

/* ---- caps ---- */
console.log("caps");
var att = index.skills.filter(function (s) { return s.id === "attack"; })[0];
var dfc = index.skills.filter(function (s) { return s.id === "defence"; })[0];
if (dataFiles.melee) {
  ok("attack cap override 120", Advice.capFor(att, dataFiles.melee) === 120);
  ok("defence cap override 99", Advice.capFor(dfc, dataFiles.melee) === 99);
}

/* ---- locations ---- */
var locPath = path.join(root, "data/locations.json");
if (fs.existsSync(locPath)) {
  console.log("locations");
  var locs = JSON.parse(fs.readFileSync(locPath, "utf8"));
  var keys = Object.keys(locs), bad = [];
  keys.forEach(function (k) {
    var c = locs[k];
    var sane = c.mapid === 28
      ? (c.x > 2000 && c.x < 4700 && c.y > 2400 && c.y < 4900)
      : (c.x > 0 && c.x < 20000 && c.y > 0 && c.y < 20000);
    if (!sane) bad.push(k + " " + JSON.stringify(c));
  });
  ok(keys.length + " locations have sane coords", bad.length === 0, bad.slice(0, 4).join("; "));
} else {
  console.log("locations  (skipped - data/locations.json not built yet)");
}

/* ---- screen reading ---- */
var shot = process.argv[2] || (function () {
  var dir = path.join(__dirname);
  var png = fs.readdirSync(dir).filter(function (f) { return /\.png$/i.test(f); })[0];
  return png ? path.join(dir, png) : null;
})();

if (shot) {
  console.log("screen reading  (" + shot + ")");
  var loadPng = require("../tools/pngload.js");
  var img = loadPng(shot);
  var anchor = loadPng.fromDataUrl(A.PNG);
  var hits = app.A1lib.ImageDetect.findSubbuffer(img, anchor);
  ok("found the Attack-icon anchor", hits.length >= 1, hits.length + " hits");
  if (hits.length) {
    var g = app.Reader._readGrid(img, hits[0].x, hits[0].y);
    ok("read at least 25 of 29 tiles", g.ok >= 25, g.ok);
    var vals = Object.keys(g.levels).map(function (k) { return g.levels[k].base; });
    ok("levels in range", vals.every(function (v) { return v >= 1 && v <= 200; }));
    var line = Object.keys(g.levels).map(function (k) { return k + "=" + g.levels[k].base; }).join(" ");
    console.log("       " + line);
  }

  /* the full live pipeline, exactly as Alt1 drives it: an ImgRef handle whose
     pixels must be materialised with .read() before OCR (the launch-day bug) */
  if (typeof global.ImageData === "undefined") {
    global.ImageData = function (w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); };
  }
  app.Reader._setAnchor(anchor);
  var ref = new app.A1lib.ImgRefData(img, 0, 0);
  var r = app.Reader._readRef(ref);
  ok("ImgRef pipeline reads the panel", !r.error && r.ok >= 25, r.error || ("ok=" + r.ok));

  /* dynamic grid detection: rebuild the same tiles as a 2-column panel and
     check the reader copes with the reflowed layout */
  if (hits.length && !r.error) {
    var ax = hits[0].x, ay = hits[0].y;
    var W2 = 220, H2 = 15 * A.ROW_PITCH + 60;
    var buf2 = { width: W2, height: H2, data: new Uint8ClampedArray(W2 * H2 * 4) };
    for (var i = 0; i < 29; i++) {
      var sc = i % 3, sr = Math.floor(i / 3), dc = i % 2, dr = Math.floor(i / 2);
      var sx = ax + A.COL_RIGHT[sc] - 28, sy = ay + A.ROW0_Y + sr * A.ROW_PITCH - 3;
      var dx = (30 + dc * 80) - 28, dy = (12 + dr * A.ROW_PITCH) - 3;
      for (var yy = 0; yy < 26; yy++) for (var xx = 0; xx < 50; xx++) {
        var si = ((sy + yy) * img.width + (sx + xx)) * 4, di = ((dy + yy) * W2 + (dx + xx)) * 4;
        buf2.data[di] = img.data[si]; buf2.data[di + 1] = img.data[si + 1];
        buf2.data[di + 2] = img.data[si + 2]; buf2.data[di + 3] = 255;
      }
    }
    var geo2 = app.Reader._detectGeometry(buf2);
    ok("2-column layout detected", !!geo2 && geo2.cols.length === 2, geo2 && JSON.stringify(geo2));
    if (geo2) {
      var g2 = app.Reader._readGridGeo(buf2, geo2);
      var match = g2.ok >= 27 && Object.keys(g2.levels).every(function (k) {
        return !r.levels[k] || g2.levels[k].base === r.levels[k].base;
      });
      ok("2-column grid reads the same levels", match, "ok=" + g2.ok);
    }
  }
} else {
  console.log("screen reading  (skipped - drop a skills-panel screenshot in test/ or pass one as an argument)");
}

console.log("");
console.log(fails ? fails + " of " + checks + " checks FAILED" : "all " + checks + " checks passed");
process.exit(fails ? 1 : 0);
