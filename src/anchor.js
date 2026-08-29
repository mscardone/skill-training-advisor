/* Pixel template + geometry for reading the skills panel.
   The template is the Attack icon (top-left tile of the skills grid): only its
   bright core pixels are opaque, everything else is transparent, which Alt1's
   subimage search treats as a wildcard.
   Cut from a 100% interface-scale screenshot with tools/calibrate.js.

   Geometry, relative to the template's top-left corner:
   - COL_RIGHT[c]: right edge of the *current level* number in grid column c
   - ROW0_Y + r * ROW_PITCH: top of that number's line in grid row r
   - the *base level* number sits BASE_DX right / BASE_DY down from the current
   Each number is right-aligned, drawn in DIGIT_COLOR with the pixel_digits_8px
   shadow font. */
window.SkillAnchor = {
  PNG: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAcCAYAAAAAwr0iAAABpklEQVR4Ae3BT0hTcQAH8O9vPUTaxYMHx4PmVZjbRTw0lOwQKNjNunfwkPOWzbcI5imxJhqIehQdiA+HEyUofP5JLbTLewxCqkOHJ5pKb0NUBPlGsMOIWro99y77fFDmNIFrcpw5or4xi2Brp0CWpSlEjqq7LwTs9iwS4elJmsvLS0QelqYQdotGn/Pi/DNNUyfysDSFyJJgk+GhGEOP27B3cA5ZDgiU0sjIa5qmTj1lEP9haQqRQ0KR1Jlp3g7W4beAzy9QSomEStPUqacM4hIsTSH+IKFAyWSCPv9NHP4UCPj8AgUSKMDa+hpl+QSVFR7IckCgCBKuyPiwSXdNBpUVHsQGJ1EsF64gtfWR7poMbnkEJqbeYjD2SqBILlzS4sI800cGamUvXg4biIR7BGzgwj+Yn0JE1pPeML9+2UZjixdj4+8QCfcI2EQgjzfx+zyW7mF3dx93gg3Y+X6GBx0PBWx0A3nEEzt9U6PV0fr0Dwy8r8LTrkcCpbQyFyKcsjIXInLMDjQTpbIw2U78xTe1hbhuan8T4RS1v5lwymqymygrc8AvDneihVwoQIAAAAAASUVORK5CYII=",
  COL_RIGHT: [37, 108, 180],
  ROW0_Y: 3,
  ROW_PITCH: 27,
  BASE_DX: 15,
  BASE_DY: 12,
  DIGIT_COLOR: [240, 190, 121],
  /* boosted / drained level colours seen on the current-level number */
  ALT_COLORS: [[0, 255, 0], [104, 255, 104], [255, 0, 0], [255, 112, 112], [255, 255, 255]],
  /* the grid, row-major, 3 tiles per row; null = empty cell */
  ORDER: [
    "attack",        "constitution", "mining",
    "strength",      "agility",      "smithing",
    "defence",       "herblore",     "fishing",
    "ranged",        "thieving",     "cooking",
    "prayer",        "crafting",     "firemaking",
    "magic",         "fletching",    "woodcutting",
    "runecrafting",  "slayer",       "farming",
    "construction",  "hunter",       "summoning",
    "dungeoneering", "divination",   "invention",
    "archaeology",   "necromancy",   null
  ]
};
