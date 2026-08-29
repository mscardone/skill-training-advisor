/* Pure logic: pick which training methods to show for a skill, level and goal.
   No DOM, so the node tests can drive it. */
(function (root) {
  "use strict";

  /* Methods eligible for a goal; falls back to "efficient" when the skill has
     no methods tagged with the requested goal (e.g. no profit methods). */
  function eligible(data, goal) {
    var m = data.methods.filter(function (x) { return (x.goals || []).indexOf(goal) >= 0; });
    if (m.length) return { methods: m, goal: goal, fellBack: false };
    return {
      methods: data.methods.filter(function (x) { return (x.goals || []).indexOf("efficient") >= 0; }),
      goal: "efficient", fellBack: goal !== "efficient"
    };
  }

  /* Split into what you can do NOW and what unlocks NEXT.
     now:  methods whose level req is met and that a later same-goal method
           hasn't clearly replaced (endLevel), best bracket first.
     next: the first few methods above the current level, soonest first. */
  function plan(data, level, goal) {
    var e = eligible(data, goal);
    var ms = e.methods.slice().sort(function (a, b) { return a.level - b.level; });
    var now = [], next = [];
    if (typeof level === "number" && isFinite(level)) {
      ms.forEach(function (m) {
        if (m.level <= level) {
          if (m.endLevel == null || level < m.endLevel) now.push(m);
        } else next.push(m);
      });
      /* if everything below has been out-levelled keep the highest anyway */
      if (!now.length) {
        var done = ms.filter(function (m) { return m.level <= level; });
        if (done.length) now = [done[done.length - 1]];
      }
      now.sort(function (a, b) { return b.level - a.level; });
      now = now.slice(0, 4);
      next = next.slice(0, 3);
    } else {
      /* no level known: show the whole ladder */
      now = ms;
    }
    return { now: now, next: next, goal: e.goal, fellBack: e.fellBack, all: ms };
  }

  /* Check "90 Smithing", "level 80 Magic" style requirements against known
     levels. Returns {text, met} with met true/false/null(unknown). */
  var SKILL_WORDS = ("attack strength defence constitution ranged prayer magic runecrafting construction " +
    "dungeoneering archaeology agility herblore thieving crafting fletching slayer hunter divination " +
    "invention necromancy mining smithing fishing cooking firemaking woodcutting farming summoning").split(" ");
  function checkReq(text, levels) {
    if (!levels) return { text: text, met: null };
    var m = /(?:level\s+)?(\d{1,3})\s+([A-Za-z]+)/.exec(text);
    if (m) {
      var skill = m[2].toLowerCase();
      if (SKILL_WORDS.indexOf(skill) >= 0 && levels[skill] != null) {
        var have = typeof levels[skill] === "object" ? levels[skill].base : levels[skill];
        return { text: text, met: have >= parseInt(m[1], 10) };
      }
    }
    return { text: text, met: null };
  }

  /* Highest level this skill can reach (index.json override beats data cap). */
  function capFor(entry, data) {
    return (entry && entry.cap) || data.cap || 99;
  }

  var Advice = { eligible: eligible, plan: plan, checkReq: checkReq, capFor: capFor };
  if (typeof module !== "undefined" && module.exports) module.exports = Advice;
  else root.Advice = Advice;
})(this);
