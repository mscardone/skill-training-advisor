(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("sta." + k); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("sta." + k, v); } catch (e) { } }
  };

  var INDEX = null, LOCS = {}, CACHE = {};
  var skillId = store.get("skill", "mining");
  var goal = store.get("goal", "efficient");
  var levels = {};
  try { levels = JSON.parse(store.get("levels", "{}")); } catch (e) { levels = {}; }

  function status(msg, warn) {
    var el = $("status");
    el.textContent = msg;
    el.className = warn ? "warn" : "";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function entryFor(id) {
    for (var i = 0; i < INDEX.skills.length; i++) if (INDEX.skills[i].id === id) return INDEX.skills[i];
    return null;
  }
  function loadData(entry) {
    if (CACHE[entry.data]) return Promise.resolve(CACHE[entry.data]);
    return fetch("./data/skills/" + entry.data + ".json").then(function (r) {
      if (!r.ok) throw new Error("missing data file " + entry.data + ".json");
      return r.json();
    }).then(function (j) { CACHE[entry.data] = j; return j; });
  }

  /* ---------- locations / map ---------- */
  function locKey(name) { return String(name).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function coordsFor(name) { return LOCS[locKey(name)] || null; }
  function openMap(name, c) {
    var q = "?x=" + c.x + "&y=" + c.y + "&plane=" + (c.plane || 0) + "&mapid=" + (c.mapid == null ? 28 : c.mapid) +
      "&label=" + encodeURIComponent(name);
    window.open("map.html" + q, "sta_map", "width=560,height=620");
  }

  /* ---------- rendering ---------- */
  function levelOf(id) { return levels[id] ? levels[id].base : null; }

  function cardHtml(m, kind, myLevel) {
    var h = '<div class="card ' + kind + '">';
    h += '<div class="head">';
    h += '<span class="name"><a href="#" data-sec="' + esc(m.wikiSection || "") + '" title="Open this section of the wiki guide">' + esc(m.name) + "</a></span>";
    h += '<span class="lvl">' + (kind === "next" ? "needs " : "") + m.level + (m.endLevel ? "–" + m.endLevel : "+") + "</span>";
    if (m.xpRate) h += '<span class="rate">' + esc(m.xpRate) + "</span>";
    if (m.gpRate) h += '<span class="gp">' + esc(m.gpRate) + "</span>";
    if (m.effort) h += '<span class="tag ' + esc(m.effort) + '">' + esc(m.effort) + " effort</span>";
    h += "</div>";
    if (m.how) h += '<div class="how">' + esc(m.how) + "</div>";
    if (m.equipment && m.equipment.length) {
      h += '<div class="equip">';
      m.equipment.forEach(function (e) {
        var note = e.note ? String(e.note) : "";
        h += '<a href="#" data-item="' + esc(e.name) + '" title="' + esc(note || e.name) + '">' + esc(e.name) +
          (note && note.length <= 26 ? ' <span class="note">— ' + esc(note) + "</span>" : "") + "</a>";
      });
      h += "</div>";
    }
    if (m.unlocks && m.unlocks.length) {
      h += '<ul class="reqs">';
      m.unlocks.forEach(function (u) {
        var c = Advice.checkReq(u, levels);
        h += '<li class="' + (c.met === true ? "met" : c.met === false ? "unmet" : "") + '">' + esc(u) + "</li>";
      });
      h += "</ul>";
    }
    if (m.locations && m.locations.length) {
      h += '<div class="locs">';
      m.locations.forEach(function (L) {
        var c = coordsFor(L.name);
        h += '<div class="loc"><span class="ln">' + esc(L.name);
        if (L.teleport) h += ' <span class="tp">' + esc(L.teleport) + "</span>";
        if (L.access) h += '<span class="acc">' + esc(L.access) + "</span>";
        h += "</span>";
        if (c) h += '<button data-map="' + esc(L.name) + '" title="Show on the map">Map</button>';
        if (!/^any\b/i.test(L.name)) h += '<a class="wl" href="#" data-page="' + esc(L.name) + '" title="Open the wiki page">↗</a>';
        h += "</div>";
      });
      h += "</div>";
    }
    return h + "</div>";
  }

  function render() {
    var entry = entryFor(skillId);
    if (!entry) return;
    var box = $("methods");
    loadData(entry).then(function (data) {
      var myLevel = levelOf(skillId);
      var manual = parseInt($("level").value, 10);
      if (isFinite(manual) && levels[skillId] && levels[skillId].src === "manual") myLevel = manual;
      var cap = Advice.capFor(entry, data);
      var p = Advice.plan(data, myLevel == null ? NaN : myLevel, goal);

      var note = $("levelnote");
      if (myLevel == null) {
        note.innerHTML = "No level known — <b>Read levels</b> with your skills panel open, or type it above. Showing the whole ladder.";
        note.className = "";
      } else {
        var src = levels[skillId] && levels[skillId].src === "read" ? "read from your skills panel" : "entered manually";
        note.innerHTML = "<b>" + esc(entry.name) + " " + myLevel + "</b> / " + cap + " — " + src +
          (p.fellBack ? ' · no ' + esc(goal) + " methods for this skill, showing efficient" : "");
        note.className = "";
      }

      var banner = $("banner");
      if (p.next.length && myLevel != null) {
        var n = p.next[0];
        banner.style.display = "";
        banner.innerHTML = "Next unlock at <b>" + n.level + "</b>: <b>" + esc(n.name) + "</b>" +
          (n.xpRate ? " — " + esc(n.xpRate) : "");
      } else banner.style.display = "none";

      var h = "";
      if (p.now.length) {
        h += "<h2>" + (myLevel == null ? "All methods (" + esc(p.goal) + ")" : "Do now") + "</h2>";
        p.now.forEach(function (m) { h += cardHtml(m, "now", myLevel); });
      }
      if (p.next.length) {
        h += "<h2>Next unlocks</h2>";
        p.next.forEach(function (m) { h += cardHtml(m, "next", myLevel); });
      }
      if (!h) h = '<div class="banner">No methods in the data file for this goal.</div>';
      box.innerHTML = h;

      $("datanote").innerHTML = 'Methods curated from the <a href="#" id="wikisrc">' + esc(data.wikiPage) +
        "</a> guide on the RuneScape Wiki (snapshot Aug 2026). Rates are the wiki’s estimates.";
      var ws = $("wikisrc");
      if (ws) ws.addEventListener("click", function (ev) { ev.preventDefault(); openWikiPanel(data.wikiPage, null); });

      /* wire card links */
      Array.prototype.forEach.call(box.querySelectorAll("a[data-sec]"), function (a) {
        a.addEventListener("click", function (ev) {
          ev.preventDefault(); openWikiPanel(data.wikiPage, a.getAttribute("data-sec") || null);
        });
      });
      Array.prototype.forEach.call(box.querySelectorAll("a[data-item]"), function (a) {
        a.addEventListener("click", function (ev) {
          ev.preventDefault(); window.open(Wiki.itemUrl(a.getAttribute("data-item")), "_blank");
        });
      });
      Array.prototype.forEach.call(box.querySelectorAll("a[data-page]"), function (a) {
        a.addEventListener("click", function (ev) {
          ev.preventDefault(); window.open(Wiki.itemUrl(a.getAttribute("data-page")), "_blank");
        });
      });
      Array.prototype.forEach.call(box.querySelectorAll("button[data-map]"), function (b) {
        b.addEventListener("click", function () {
          var name = b.getAttribute("data-map"), c = coordsFor(name);
          if (c) openMap(name, c);
        });
      });
    }).catch(function (e) {
      box.innerHTML = '<div class="banner">' + esc(e.message) + "</div>";
      status("couldn't load skill data — " + e.message, true);
    });
  }

  /* ---------- debug panel ---------- */
  function openDebug() {
    var panel = $("wikipanel");
    panel.classList.add("open");
    wikiLoadedPage = null;
    $("wikititle").textContent = "Reader debug";
    $("wikiopenext").style.display = "none";
    var d = Reader.debug();
    var target = $("wikicontent");
    var rows = [
      ["running in Alt1", String(d.alt1)],
      ["screen-capture permission", String(d.permissionPixel)],
      ["RS window linked", String(d.rsLinked)],
      ["capture size", d.capture || "—"],
      ["anchor (Attack icon) hits", d.hits.length ? d.hits.join("  ") : "none"],
      ["grid", d.grid || "—"],
      ["tiles read", d.tiles || "—"],
      ["error", d.error || "—"]
    ];
    var h = '<table class="dbg">';
    rows.forEach(function (r) { h += '<tr><td class="k">' + r[0] + "</td><td>" + esc(r[1]) + "</td></tr>"; });
    h += "</table>";
    if (d.levels) h += '<p style="font-size:10px;color:var(--dim)">' + esc(d.levels) + "</p>";
    if (d.hits.length === 0 && d.alt1 && d.permissionPixel) {
      h += '<p>No anchor hit means the skills panel isn’t on screen, or it’s drawn at a different pixel size than the calibration (interface scale, transparency). Download the capture and recalibrate.</p>';
    }
    target.innerHTML = h;
    if (d.captureUrl) {
      var a = document.createElement("a");
      a.className = "dlbtn";
      a.textContent = "Download this capture (PNG)";
      a.href = d.captureUrl;
      a.download = "alt1-capture.png";
      target.appendChild(a);
      var p = document.createElement("p");
      p.style.cssText = "font-size:10px;color:var(--dim)";
      p.textContent = "Attach that file in the Claude chat and the reader gets recalibrated against the real capture (node tools/calibrate.js alt1-capture.png --write does it locally too).";
      target.appendChild(p);
    }
  }

  /* ---------- wiki panel ---------- */
  var wikiLoadedPage = null;
  function openWikiPanel(page, section) {
    var panel = $("wikipanel");
    panel.classList.add("open");
    $("wikiopenext").style.display = "";
    $("wikititle").textContent = page;
    $("wikiopenext").onclick = function () { window.open(Wiki.guideUrl(page, section), "_blank"); };
    var target = $("wikicontent");
    function jump() {
      if (!section) { target.scrollTop = 0; return; }
      var el = document.getElementById(Wiki.sectionAnchor(section));
      if (el) el.scrollIntoView();
    }
    if (wikiLoadedPage === page) { jump(); return; }
    target.innerHTML = '<p style="color:var(--dim)">loading the wiki guide…</p>';
    Wiki.fetchGuide(page).then(function (g) {
      wikiLoadedPage = page;
      target.innerHTML = g.html;
      /* make wiki-internal links open externally */
      Array.prototype.forEach.call(target.querySelectorAll("a"), function (a) {
        a.setAttribute("target", "_blank");
      });
      jump();
    }).catch(function (e) {
      target.innerHTML = '<p style="color:var(--warn)">Couldn’t fetch the live guide (' + esc(e.message) +
        '). <a href="#" id="wikifallback">Open it in your browser instead.</a></p>';
      var fb = $("wikifallback");
      if (fb) fb.addEventListener("click", function (ev) { ev.preventDefault(); window.open(Wiki.guideUrl(page, section), "_blank"); });
    });
  }

  /* ---------- levels ---------- */
  function saveLevels() { store.set("levels", JSON.stringify(levels)); }
  function applyRead(r) {
    var n = 0;
    Object.keys(r.levels).forEach(function (id) {
      levels[id] = { base: r.levels[id].base, current: r.levels[id].current, src: "read" };
      n++;
    });
    saveLevels();
    syncLevelInput();
    render();
    status("read " + n + " skills from the panel at " + new Date().toLocaleTimeString());
  }
  function scan(manual) {
    var r;
    try { r = Reader.read(); }
    catch (e) { status("read failed: " + e.message, true); return; }
    if (r.error === "no-panel") {
      status(manual ? "couldn’t find the skills panel — open the Skills tab (standard 3-column grid, 100% interface scale), or type your level" : "skills panel not on screen", manual);
      return;
    }
    if (r.error === "bad-grid") {
      status("found the panel but only read " + r.ok + " skills — is the interface at 100% scale?", true);
      return;
    }
    if (r.error) { status(r.error, true); return; }
    applyRead(r);
  }
  function syncLevelInput() {
    var l = levels[skillId];
    $("level").value = l && l.base != null ? l.base : "";
  }

  /* ---------- wiring ---------- */
  function selectGoal(g) {
    goal = g; store.set("goal", g);
    Array.prototype.forEach.call(document.querySelectorAll("#goals button"), function (b) {
      b.classList.toggle("on", b.dataset.goal === g);
    });
    render();
  }
  Array.prototype.forEach.call(document.querySelectorAll("#goals button"), function (b) {
    b.addEventListener("click", function () { selectGoal(b.dataset.goal); });
  });
  $("skill").addEventListener("change", function () {
    skillId = this.value; store.set("skill", skillId);
    syncLevelInput(); render();
  });
  $("level").addEventListener("input", function () {
    var n = parseInt(this.value, 10);
    if (isFinite(n) && n >= 1 && n <= 200) {
      levels[skillId] = { base: n, current: n, src: "manual" };
      saveLevels(); render();
    } else if (this.value === "") {
      delete levels[skillId]; saveLevels(); render();
    }
  });
  $("scan").addEventListener("click", function () { scan(true); });
  $("openwiki").addEventListener("click", function () {
    var entry = entryFor(skillId);
    loadData(entry).then(function (d) { openWikiPanel(d.wikiPage, null); });
  });
  $("openrunapps").addEventListener("click", function () {
    window.open("https://runeapps.org/apps/map/", "_blank");
  });
  $("wikiclose").addEventListener("click", function () { $("wikipanel").classList.remove("open"); });
  $("dbg").addEventListener("click", function (ev) { ev.preventDefault(); openDebug(); });

  /* ---------- boot ---------- */
  Promise.all([
    fetch("./data/index.json").then(function (r) { return r.json(); }),
    fetch("./data/locations.json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
  ]).then(function (res) {
    INDEX = res[0]; LOCS = res[1] || {};
    var sel = $("skill");
    INDEX.skills.forEach(function (s) {
      var o = document.createElement("option");
      o.value = s.id; o.textContent = s.name;
      sel.appendChild(o);
    });
    if (!entryFor(skillId)) skillId = INDEX.skills[0].id;
    sel.value = skillId;
    syncLevelInput();

    if (window.alt1) {
      alt1.identifyAppUrl("./appconfig.json");
      Reader.init().then(function () {
        if (alt1.permissionPixel) {
          status("Alt1 linked — reading your skills panel…");
          setTimeout(function () { scan(false); }, 800);
        } else {
          status("grant this app screen-capture permission in Alt1 to read your levels", true);
        }
      });
    } else {
      status("not running in Alt1 — manual levels only");
    }
    render();
  }).catch(function (e) {
    status("couldn't load data/index.json (" + e.message + ") — serve this folder over http, don't open the file directly", true);
  });
})();
