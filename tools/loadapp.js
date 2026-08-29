/* Loads the browser-side app sources into node so they can be tested headlessly. */
var path = require("path"), fs = require("fs"), vm = require("vm");
var root = path.join(__dirname, "..");
global.window = global;
global.A1lib = require(path.join(root, "vendor/a1lib.js"));
global.OCR = require(path.join(root, "vendor/ocr.js"));
global.OCR_pixel_digits_8px_shadow = require(path.join(root, "vendor/font_pixel_digits_8px_shadow.js"));
vm.runInThisContext(fs.readFileSync(path.join(root, "src/anchor.js"), "utf8"), { filename: "anchor.js" });
vm.runInThisContext(fs.readFileSync(path.join(root, "src/reader.js"), "utf8"), { filename: "reader.js" });
module.exports = {
  root: root,
  A1lib: global.A1lib, OCR: global.OCR,
  FONT: global.OCR_pixel_digits_8px_shadow,
  SkillAnchor: global.SkillAnchor,
  Reader: global.Reader,
  Advice: require(path.join(root, "src/advice.js"))
};
