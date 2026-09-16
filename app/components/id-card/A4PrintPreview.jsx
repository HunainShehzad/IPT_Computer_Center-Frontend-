"use client";

/**
 * A4PrintPreview.jsx  — 6 cards per A4 page (2 columns × 3 rows)
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * CARD DIMENSIONS  — STRICT REQUIREMENT: 2.50 inches × 3.50 inches
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *   Card width  W = 63.5 mm  (2.50 inches)
 *   Card height H = 88.9 mm  (3.50 inches)
 *   Portrait check: H (88.9 mm) > W (63.5 mm) ✓
 *
 *   A4 portrait : 210 mm × 297 mm
 *   Grid        : 2 columns × 3 rows = 6 cards per page
 *   Gap         : 5 mm  (both axes)
 *
 *   Available width  after cards+gap : 210 - 2×63.5 - 5   = 78.0 mm  → pad H = 39.0 mm/side
 *   Available height after cards+gap : 297 - 3×88.9 - 10  = 20.3 mm  → pad V = 10.15 mm/side
 *
 *   Proof:
 *     cols : 2 × 63.5 + 1 × 5 + 2 × 39.0 = 127.0 + 5 + 78.0 = 210 mm ✓
 *     rows : 3 × 88.9 + 2 × 5 + 2 × 10.15 = 266.7 + 10 + 20.3 = 297 mm ✓
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * ARCHITECTURE  (preview/print parity — unchanged)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *   .ipt-a4-scaler          — screen-only outer wrapper; display:none at print
 *       transform:scale()   — shrinks the A4 page for the modal preview
 *
 *   .ipt-a4-print-root      — ALWAYS in normal flow; NEVER display:none
 *       contains one .ipt-a4-page per 6 cards
 *
 *   .ipt-a4-page            — exactly 210×297mm, CSS grid, no transform ever
 *       The scaler parent provides the visual shrink on screen only
 *
 *   At print time:
 *     • .ipt-a4-scaler → display:none
 *     • .ipt-a4-print-root is in normal document flow, position:absolute top:0
 *     • No transform, no zoom — mm dimensions are physically exact
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * BROWSER PRINT SETTING
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *   Print at 100% / Actual Size — do NOT use "Fit to page".
 *   Any browser scaling will change the physical card size.
 *   With 100% scale, each printed card measures exactly 63.5 mm × 88.9 mm (2.50 in × 3.50 in).
 */

import idCardConfig from "./idCardConfig";

// ── Physical card dimensions — STRICT REQUIREMENT: 2.50 in × 3.50 in ──────────
// 1 inch = 25.4 mm, so:
// Card width:  2.50 in = 63.5 mm
// Card height: 3.50 in = 88.9 mm
export const CARD_W_MM  = 63.5;    // 2.50 inches
export const CARD_H_MM  = 88.9;    // 3.50 inches
export const GAP_MM     = 5;       // gap between cards (both axes)

// Calculate padding to center 2×3 grid on A4 (210×297mm)
// Horizontal: 2 cards × 63.5mm + 1 gap × 5mm = 127mm + 5mm = 132mm
// Available width: 210mm - 132mm = 78mm → 39mm per side
export const PAD_H_MM   = 39.0;    // horizontal padding — (210 - 2×63.5 - 5) / 2 = 39.0 mm

// Vertical: 3 cards × 88.9mm + 2 gaps × 5mm = 266.7mm + 10mm = 276.7mm
// Available height: 297mm - 276.7mm = 20.3mm → 10.15mm per side
export const PAD_V_MM   = 10.15;   // vertical padding   — (297 - 3×88.9 - 10) / 2 = 10.15 mm

const PAGE_W_MM = 210;
const PAGE_H_MM = 297;
const COLS      = 2;
const ROWS      = 3;

// ── Screen preview scaling ─────────────────────────────────────────────────────
const MM_TO_PX      = 96 / 25.4;            // 96 dpi: 1 mm ≈ 3.7795 px
const A4_PX_W       = PAGE_W_MM * MM_TO_PX;  // ≈ 794 px
const A4_PX_H       = PAGE_H_MM * MM_TO_PX;  // ≈ 1123 px
const PREVIEW_SCALE = 0.68;                   // shrink for modal display

// ── mm → font size helper ──────────────────────────────────────────────────────
// Physical font size = percentage of card height in mm.
// mm is a physical unit — resolves identically on screen and printer.
// Card height = 88.9 mm (3.50 inches)
function mmFontSize(field) {
  return (field.fontSizePct / 100) * CARD_H_MM;
}

// ── Single card slot ───────────────────────────────────────────────────────────
function CardSlot({ student, signature }) {
  const cfg    = idCardConfig;
  const name   = student?.name          || "";
  const batch  = student?.batch?.name   || "";
  const timing = student?.batch?.timing || "";

  // Overlay box — percentage of the card's own rendered dimensions.
  // Because positions are %, they are correct at any physical card size.
  const box = (field) => ({
    position:       "absolute",
    left:           `${field.xPct}%`,
    top:            `${field.yPct}%`,
    width:          `${field.widthPct}%`,
    height:         `${field.heightPct}%`,
    display:        "flex",
    alignItems:     "center",
    justifyContent: "flex-start",
    overflow:       "hidden",
    pointerEvents:  "none",
    boxSizing:      "border-box",
  });

  // mm font size → physically identical on screen and paper
  const textStyle = (field) => ({
    fontFamily: "Arial, Helvetica, sans-serif",
    fontSize:   `${mmFontSize(field).toFixed(3)}mm`,
    fontWeight: field.fontWeight,
    color:      field.color,
    whiteSpace: "nowrap",
    overflow:   "hidden",
    lineHeight: "1",
    display:    "block",
    maxWidth:   "100%",
  });

  return (
    <div
      className="ipt-card-root"
      style={{
        position:   "relative",
        width:      `${CARD_W_MM}mm`,
        height:     `${CARD_H_MM}mm`,
        overflow:   "hidden",
        flexShrink: 0,
        background: "#000",
        // No transform, no zoom — ever.
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/id-card/student-id-card.png"
        alt="Student ID Card"
        draggable={false}
        style={{
          display:    "block",
          width:      "100%",
          height:     "100%",
          objectFit:  "fill",
          userSelect: "none",
        }}
      />

      {name && (
        <div style={box(cfg.studentName)}>
          <span style={textStyle(cfg.studentName)}>{name}</span>
        </div>
      )}

      {batch && (
        <div style={box(cfg.batchName)}>
          <span style={textStyle(cfg.batchName)}>{batch}</span>
        </div>
      )}

      {timing && (
        <div style={box(cfg.timing)}>
          <span style={textStyle(cfg.timing)}>{timing}</span>
        </div>
      )}

      {signature && (
        <div
          style={{
            position:       "absolute",
            left:           `${cfg.signature.xPct}%`,
            top:            `${cfg.signature.yPct}%`,
            width:          `${cfg.signature.widthPct}%`,
            height:         `${cfg.signature.heightPct}%`,
            display:        "flex",
            alignItems:     "center",
            justifyContent: "center",
            pointerEvents:  "none",
            overflow:       "hidden",
            boxSizing:      "border-box",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={signature}
            alt="Signature"
            style={{
              maxWidth:   "100%",
              maxHeight:  "100%",
              objectFit:  "contain",
              display:    "block",
            }}
          />
        </div>
      )}

      {/* STUDENT PHOTO - Show student's uploaded photo in passport picture area */}
      {student?.photo && (
        <div
          style={{
            position:       "absolute",
            left:           `${cfg.photo.xPct}%`,
            top:            `${cfg.photo.yPct}%`,
            width:          `${cfg.photo.widthPct}%`,
            height:         `${cfg.photo.heightPct}%`,
            display:        "flex",
            alignItems:     "center",
            justifyContent: "center",
            pointerEvents:  "none",
            overflow:       "hidden",
            boxSizing:      "border-box",
            backgroundColor: "transparent",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={student.photo}
            alt={`${student.name}'s Photo`}
            style={{ 
              maxWidth: "100%", 
              maxHeight: "100%", 
              objectFit: "cover", 
              display: "block",
              width: "100%",
              height: "100%",
            }}
          />
        </div>
      )}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function A4PrintPreview({ students = [], signature = null, printRef }) {
  if (!students.length) return null;

  // Split into pages of 6 (2 cols × 3 rows)
  const pages = [];
  for (let i = 0; i < students.length; i += COLS * ROWS) {
    pages.push(students.slice(i, i + COLS * ROWS));
  }

  // A4 page grid style — used identically on screen and in print.
  // On screen this element lives inside .ipt-a4-scaler (which applies scale()).
  // At print time .ipt-a4-scaler is display:none and .ipt-a4-print-root is
  // in normal flow — same style object, zero layout drift.
  const pageGridStyle = {
    width:                 `${PAGE_W_MM}mm`,
    height:                `${PAGE_H_MM}mm`,
    display:               "grid",
    gridTemplateColumns:   `repeat(${COLS}, ${CARD_W_MM}mm)`,
    gridTemplateRows:      `repeat(${ROWS}, ${CARD_H_MM}mm)`,
    gap:                   `${GAP_MM}mm`,
    paddingTop:            `${PAD_V_MM}mm`,
    paddingBottom:         `${PAD_V_MM}mm`,
    paddingLeft:           `${PAD_H_MM}mm`,
    paddingRight:          `${PAD_H_MM}mm`,
    boxSizing:             "border-box",
    background:            "white",
    // NO transform here — ever. Scaling is done by the parent .ipt-a4-scaler.
  };

  return (
    <>
      {/* ── Print CSS ──────────────────────────────────────────────────────── */}
      <style>{`
        @media print {
          /*
           * A4 portrait, zero browser margin.
           * All spacing lives in .ipt-a4-page padding.
           *
           * CRITICAL: In the browser print dialog select:
           *   Scale → 100%  (or "Actual size" / "None")
           * Any browser-level scaling changes the physical card size.
           * At 100% each card prints at exactly 63.5 mm × 88.9 mm (2.50 in × 3.50 in).
           */
          @page {
            size: A4 portrait;
            margin: 0;
          }

          /* Hide everything except our print root */
          body * {
            visibility: hidden !important;
          }

          /*
           * Reveal the print root and all its children.
           * Safe because .ipt-a4-print-root is NEVER inside a display:none
           * ancestor — visibility:visible is not blocked by it.
           */
          .ipt-a4-print-root,
          .ipt-a4-print-root * {
            visibility: visible !important;
          }

          /*
           * Anchor the print root to page origin.
           * position:absolute (not fixed) obeys @page margin:0.
           * No transform, no zoom — physical mm dimensions are exact.
           */
          .ipt-a4-print-root {
            position:   absolute !important;
            top:        0 !important;
            left:       0 !important;
            width:      210mm !important;
            margin:     0 !important;
            padding:    0 !important;
            background: #fff !important;
            transform:  none !important;
            zoom:       1 !important;
          }

          /* Screen-only scale wrapper: gone at print time */
          .ipt-a4-scaler {
            display: none !important;
          }

          /*
           * A4 page grid — exact physical dimensions.
           * No transform. No zoom. No scale.
           *
           * Card: 63.5 mm wide × 88.9 mm tall  (2.50 in × 3.50 in portrait)
           * Layout (6 cards, 2 cols × 3 rows):
           *   padding-left/right : 39.0 mm  (centres cards horizontally)
           *   padding-top/bottom : 10.15 mm  (centres cards vertically)
           *   gap                :  5.0 mm  (between cards)
           *
           * Verification:
           *   cols : 2 × 63.5 + 1 × 5  + 2 × 39.0 = 127.0 + 5 + 78.0 = 210 mm ✓
           *   rows : 3 × 88.9 + 2 × 5  + 2 × 10.15 = 266.7 + 10 + 20.3 = 297 mm ✓
           */
          .ipt-a4-page {
            width:                  210mm !important;
            height:                 297mm !important;
            display:                grid !important;
            grid-template-columns:  repeat(${COLS}, ${CARD_W_MM}mm) !important;
            grid-template-rows:     repeat(${ROWS}, ${CARD_H_MM}mm) !important;
            gap:                    ${GAP_MM}mm !important;
            padding-top:            ${PAD_V_MM}mm !important;
            padding-bottom:         ${PAD_V_MM}mm !important;
            padding-left:           ${PAD_H_MM}mm !important;
            padding-right:          ${PAD_H_MM}mm !important;
            box-sizing:             border-box !important;
            background:             #fff !important;
            transform:              none !important;
            zoom:                   1 !important;
            margin:                 0 !important;
          }

          /*
           * Page-break rules.
           * Each .ipt-a4-page fills exactly one A4 sheet (6 cards).
           * last-child avoids a spurious trailing blank page.
           */
          .ipt-a4-page {
            break-inside:       avoid;
            page-break-inside:  avoid;
            break-after:        page;
            page-break-after:   always;
          }
          .ipt-a4-page:last-child {
            break-after:        avoid !important;
            page-break-after:   avoid !important;
          }

          /* Card slot — exact 2.50 in × 3.50 in portrait size */
          .ipt-card-root {
            width:          ${CARD_W_MM}mm !important;
            height:         ${CARD_H_MM}mm !important;
            overflow:       hidden !important;
            box-shadow:     none !important;
            border-radius:  0 !important;
            transform:      none !important;
            zoom:           1 !important;
          }

          /* Background image fills the card exactly */
          .ipt-card-root > img[alt="Student ID Card"] {
            width:       100% !important;
            height:      100% !important;
            object-fit:  fill !important;
          }

          /* Ensure student photos are visible and properly sized in print */
          .ipt-card-root img[alt$="Photo"] {
            width:      100% !important;
            height:     100% !important;
            object-fit: cover !important;
          }
        }
      `}</style>

      {/* ── Screen preview (hidden at print via .ipt-a4-scaler → display:none) ── */}
      <div className="ipt-a4-scaler">
        {pages.map((pageStudents, pageIdx) => (
          <div key={`screen-${pageIdx}`} style={{ marginBottom: "24px" }}>
            {/* Page label */}
            <p style={{
              fontSize: "11px", fontWeight: 600, letterSpacing: "0.08em",
              textTransform: "uppercase", color: "#94a3b8", marginBottom: "8px",
            }}>
              Page {pageIdx + 1} — {pageStudents.length} card{pageStudents.length !== 1 ? "s" : ""}
            </p>

            {/*
             * Outer clip box — reserves exactly the scaled pixel footprint
             * so the A4 page doesn't overflow the modal.
             */}
            <div style={{
              width:        `${Math.round(A4_PX_W * PREVIEW_SCALE)}px`,
              height:       `${Math.round(A4_PX_H * PREVIEW_SCALE)}px`,
              overflow:     "hidden",
              boxShadow:    "0 2px 16px rgba(0,0,0,0.18)",
              borderRadius: "6px",
              flexShrink:   0,
            }}>
              {/* Scale wrapper — the ONLY place transform lives */}
              <div style={{ transformOrigin: "top left", transform: `scale(${PREVIEW_SCALE})` }}>
                <div className="ipt-a4-page" style={pageGridStyle}>
                  {pageStudents.map((student) => (
                    <div
                      key={student._id}
                      style={{ width: `${CARD_W_MM}mm`, height: `${CARD_H_MM}mm`, overflow: "hidden" }}
                    >
                      <CardSlot student={student} signature={signature} />
                    </div>
                  ))}
                  {/* Empty slots on a partial last page */}
                  {Array.from({ length: COLS * ROWS - pageStudents.length }).map((_, i) => (
                    <div
                      key={`empty-${i}`}
                      style={{ width: `${CARD_W_MM}mm`, height: `${CARD_H_MM}mm` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/*
       * ── Print-only root ─────────────────────────────────────────────────
       *
       * Always in normal document flow — never inside a display:none wrapper.
       * On screen: off-screen (left: -99999px), invisible behind the overlay.
       * At print:  .ipt-a4-print-root * { visibility: visible } reveals it.
       *
       * No transform. No zoom. Pure mm layout.
       * This is what the printer renders — identical to the preview grid above.
       */}
      <div
        ref={printRef}
        className="ipt-a4-print-root"
        style={{
          position:   "absolute",
          left:       "-99999px",
          top:        0,
          width:      `${PAGE_W_MM}mm`,
          background: "white",
        }}
      >
        {pages.map((pageStudents, pageIdx) => (
          <div
            key={`print-${pageIdx}`}
            className="ipt-a4-page"
            style={pageGridStyle}
          >
            {pageStudents.map((student) => (
              <div
                key={student._id}
                style={{ width: `${CARD_W_MM}mm`, height: `${CARD_H_MM}mm`, overflow: "hidden" }}
              >
                <CardSlot student={student} signature={signature} />
              </div>
            ))}
            {/* Empty slots on a partial last page */}
            {Array.from({ length: COLS * ROWS - pageStudents.length }).map((_, i) => (
              <div
                key={`empty-${i}`}
                style={{ width: `${CARD_W_MM}mm`, height: `${CARD_H_MM}mm` }}
              />
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
