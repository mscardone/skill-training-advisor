/* Wiki links + the live "full guide" panel (MediaWiki API, CORS via origin=*). */
window.Wiki = (function () {
  var BASE = "https://runescape.wiki";

  function pagePath(title) {
    return BASE + "/w/" + encodeURIComponent(String(title).replace(/ /g, "_"))
      .replace(/%2F/g, "/").replace(/%3A/g, ":");
  }
  function sectionAnchor(s) {
    /* MediaWiki turns "Banite ore" into id "Banite_ore" */
    return String(s || "").trim().replace(/ /g, "_");
  }
  function guideUrl(page, section) {
    return pagePath(page) + (section ? "#" + encodeURIComponent(sectionAnchor(section)).replace(/%/g, ".") : "");
  }
  function itemUrl(name) { return pagePath(name); }

  /* Fetch the rendered guide HTML. Resolves to an HTML string. */
  function fetchGuide(page) {
    var url = BASE + "/api.php?action=parse&format=json&formatversion=2&origin=*" +
      "&prop=text&disableeditsection=1&redirects=1&page=" + encodeURIComponent(page);
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("wiki api " + r.status);
      return r.json();
    }).then(function (j) {
      if (j.error) throw new Error(j.error.info || "wiki api error");
      var html = j.parse.text;
      /* absolute-ify links and images, neutralise scripts */
      html = html.replace(/(href|src)=(["'])\//g, "$1=$2" + BASE + "/");
      html = html.replace(/srcset="([^"]*)"/g, function (_, v) {
        return 'srcset="' + v.replace(/(^|,\s*)\//g, "$1" + BASE + "/") + '"';
      });
      html = html.replace(/<script[\s\S]*?<\/script>/gi, "");
      return { title: j.parse.title, html: html };
    });
  }

  return { guideUrl: guideUrl, itemUrl: itemUrl, sectionAnchor: sectionAnchor, fetchGuide: fetchGuide, BASE: BASE };
})();
