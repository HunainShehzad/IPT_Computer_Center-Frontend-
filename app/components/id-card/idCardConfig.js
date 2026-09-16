/**
 * idCardConfig.js
 *
 * All values are CSS percentages of the card's rendered width/height.
 * Applied as left/top/width/height on position:absolute elements.
 * Because they are percentages of the card itself, they remain correct
 * at any physical card size — no recalculation needed when card size changes.
 *
 * To adjust a field position:
 *   Too HIGH  → increase yPct
 *   Too LOW   → decrease yPct
 *   Too RIGHT → decrease xPct
 *   Too LEFT  → increase xPct
 *
 * Source image: 1024 × 1536 px  (width × height, portrait)
 * Card physical size: 2.50 inches wide × 3.50 inches tall (63.5 mm × 88.9 mm)
 *
 * FONT SIZE:
 *   fontSizePct = % of card HEIGHT.
 *   Rendered as mm: (fontSizePct / 100) × CARD_H_MM.
 *   mm is a physical unit → identical on screen and printer at any DPI.
 *
 *   Card height = 88.9 mm (3.50 inches)
 *   fontSizePct 4.0 % → 4.0/100 × 88.9 mm = 3.556 mm  (clear, readable)
 *   fontSizePct 5.0 % → 5.0/100 × 88.9 mm = 4.445 mm   (bold headers)
 */

const idCardConfig = {

  // ── STUDENT NAME ──────────────────────────────────────────────────────────
  // White value band: y = 858..972 px  (114 px tall, 1536 px card height)
  // Top:    858/1536 × 100 = 55.86 %
  // Left:   x ≈ 470 px  →  470/1024 × 100 = 45.90 %
  // Width:  to x ≈ 930 px  →  (930−470)/1024 × 100 = 44.92 %
  // Height: 114/1536 × 100 = 7.42 %
  studentName: {
    xPct:          50.00,
    yPct:          57.86,
    widthPct:      64.92,
    heightPct:      7.42,

    fontSizePct:    4.0,    // 4.0/100 × 88.9 mm = 3.556 mm
    minFontSizePct: 2.0,

    fontWeight: "400",
    color:      "#111111",
    textAlign:  "left",
  },

  // ── BATCH NAME ────────────────────────────────────────────────────────────
  // White value band: y = 1011..1079 px  (68 px tall)
  // Top:    1011/1536 × 100 = 65.82 %
  // Height: 68/1536 × 100 = 4.43 %
  batchName: {
    xPct:          50.00,
    yPct:          65.82,
    widthPct:      44.92,
    heightPct:      4.43,

    fontSizePct:    4.0,
    minFontSizePct: 2.0,

    fontWeight: "400",
    color:      "#111111",
    textAlign:  "left",
  },

  // ── TIMING ────────────────────────────────────────────────────────────────
  // White value band: y = 1122..1188 px  (66 px tall)
  // Top:    1122/1536 × 100 = 73.05 %
  // Height: 66/1536 × 100 = 4.30 %
  timing: {
    xPct:          50.00,
    yPct:          73.05,
    widthPct:      44.92,
    heightPct:      4.30,

    fontSizePct:    4.0,
    minFontSizePct: 2.0,

    fontWeight: "400",
    color:      "#111111",
    textAlign:  "left",
  },

  // ── PRINCIPAL SIGNATURE ───────────────────────────────────────────────────
  // White band: y = 1242..1326 px  (84 px tall)
  // Top:    1242/1536 × 100 = 80.86 %
  // Left:   531/1024 × 100 = 51.86 %
  // Width:  Increased from (865−531)/1024 × 100 = 32.62 % to 45% for larger signature
  // Height: Increased from 84/1536 × 100 = 5.47 % to 7.47% for larger signature
  signature: {
    xPct:      48.00,    // Centered more
    yPct:      75.86,    // Slightly higher
    widthPct:  50.00,    // Increased width from 32.62%
    heightPct:  15.47,    // Increased height from 5.47%
  },

  // ── STUDENT PHOTO AREA ───────────────────────────────────────────────────
  // Estimated position for "Passport Size Picture" area
  // Typically on right side, upper-middle part of ID card
  // Assuming: x = 680-880px (right side), y = 200-400px (upper-middle)
  // Width: 200px (880-680) / 1024 × 100 = 19.53%
  // Height: 200px (400-200) / 1536 × 100 = 13.02%
  // Center x: (680+880)/2 = 780px / 1024 × 100 = 76.17%
  // Center y: (200+400)/2 = 300px / 1536 × 100 = 19.53%
  photo: {
    xPct:      36.56,    // Right side of card
    yPct:      30.53,    // Upper-middle area
    widthPct:  26.50,    // ~200px wide
    heightPct: 25.00,    // ~200px tall (square-ish area)
  },

  // ── STAFF ID CARD FIELDS ────────────────────────────────────────────────
  // Custom positions for Staff ID Card design (teacher-id-card.png)
  // Assumes circular picture area on right side, text fields on left side
  staffName: {
    xPct:          45.00,
    yPct:          60.00,
    widthPct:      50.00,
    heightPct:      8.00,
    fontSizePct:    4.5,
    minFontSizePct: 2.5,
    fontWeight: "600",
    color:      "#000000",
    textAlign:  "center",
  },

  staffDepartment: {
    xPct:          45.00,
    yPct:          70.00,
    widthPct:      50.00,
    heightPct:      6.00,
    fontSizePct:    3.5,
    minFontSizePct: 2.0,
    fontWeight: "400",
    color:      "#333333",
    textAlign:  "center",
  },

  staffEmail: {
    xPct:          45.00,
    yPct:          78.00,
    widthPct:      50.00,
    heightPct:      6.00,
    fontSizePct:    3.0,
    minFontSizePct: 1.8,
    fontWeight: "400",
    color:      "#555555",
    textAlign:  "center",
  },

  // Circular Teacher Picture Area - right side of card
  staffPhoto: {
    xPct:          70.00,    // Right side
    yPct:          25.00,    // Upper middle
    widthPct:      25.00,    // Circular diameter
    heightPct:     25.00,    // Circular diameter (square for circular mask)
  },

};

export default idCardConfig;
