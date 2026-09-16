"use client";

/**
 * IDCardPreview.jsx
 *
 * Used for the single-card on-screen preview and the single-card print.
 * NOT used inside A4PrintPreview — that component renders its own CardSlot.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * FONT SIZE STRATEGY — why mm, not px
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Any font size in px is device-dependent. The px value from
 * getBoundingClientRect() is wrong when the print engine renders the card
 * at a different physical size.
 *
 * Solution: mm for font-size. mm is a physical unit — the browser resolves
 * it to the correct device pixels regardless of DPI. Because the card is also
 * mm-sized in print (set by the single-card print CSS in page.js), font
 * proportions are identical on paper and on screen.
 *
 * For on-screen preview the card width is container-determined (maxWidth).
 * ResizeObserver measures the rendered card height and derives the
 * mm-equivalent px font size for screen display only — visually accurate.
 *
 * In print the text is clipped by overflow:hidden — it will not escape the
 * designated box even if too long.
 *
 * STRICT CARD SIZE: 2.50 inches wide × 3.50 inches tall (63.5 mm × 88.9 mm)
 * Single-card print page: 2.50 in × 3.50 in (matches A4 layout card size)
 */

import { useRef, useEffect, useState } from "react";
import idCardConfig from "./idCardConfig";

// ── Physical card dimensions for exact print size ────────────────────────────
// STRICT REQUIREMENT: Card must be exactly 2.50 inches wide × 3.50 inches tall
// 1 inch = 25.4 mm, so:
// Width:  2.50 in = 63.5 mm
// Height: 3.50 in = 88.9 mm
const CARD_WIDTH_IN = 2.50;
const CARD_HEIGHT_IN = 3.50;
const CARD_WIDTH_MM = CARD_WIDTH_IN * 25.4;  // 63.5 mm
const CARD_HEIGHT_MM = CARD_HEIGHT_IN * 25.4; // 88.9 mm

// For font sizing in print (uses mm for physical unit accuracy)
const PRINT_CARD_H_MM = CARD_HEIGHT_MM; // 88.9 mm

// Source image aspect ratio: 1024 × 1536 px (portrait)
// Used only for the on-screen preview scaling calculation.
// Card is portrait: 2.50 in wide × 3.50 in tall — objectFit:fill stretches image to fit.
// Note: Image aspect ratio is 1024/1536 = 0.666 (width/height)

export default function IDCardPreview({
  student   = null,
  signature = null,
  scale     = "100%",
  forPrint  = false,
}) {
  const containerRef = useRef(null);
  const [cardHeightPx, setCardHeightPx] = useState(0);

  // Track rendered card height for screen font-size derivation
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const read = () => {
      const h = el.getBoundingClientRect().height;
      if (h > 0) setCardHeightPx(h);
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cfg    = idCardConfig;
  const name   = student?.name          || "";
  const batch  = student?.batch?.name   || "";
  const timing = student?.batch?.timing || "";

  // ── Screen font size (shrink-to-fit) ─────────────────────────────────────
  function screenFontSizePx(field, text) {
    if (!text || cardHeightPx === 0) return null;
    // Use the actual image aspect ratio (1024/1536 = 0.666) to calculate width from height
    const imageAspectRatio = 1024 / 1536; // width / height = 0.666
    const cardWidthPx = cardHeightPx * imageAspectRatio;
    const base        = (field.fontSizePct    / 100) * cardHeightPx;
    const minSize     = (field.minFontSizePct / 100) * cardHeightPx;
    const maxW        = (field.widthPct / 100) * cardWidthPx;
    let size = base;
    try {
      const ctx = document.createElement("canvas").getContext("2d");
      while (size > minSize) {
        ctx.font = `${field.fontWeight} ${size}px Arial,sans-serif`;
        if (ctx.measureText(text).width <= maxW) break;
        size -= 0.5;
      }
    } catch {
      while (size > minSize && text.length * size * 0.58 > maxW) size -= 0.5;
    }
    return `${Math.max(size, minSize).toFixed(2)}px`;
  }

  // ── Font size: mm for print, px for screen ───────────────────────────────
  function fontSize(field, text) {
    if (forPrint) {
      const mmSize = (field.fontSizePct / 100) * PRINT_CARD_H_MM;
      return `${mmSize.toFixed(3)}mm`;
    }
    return screenFontSizePx(field, text) ?? `${(field.fontSizePct / 100) * 100}%`;
  }

  // ── Overlay box ──────────────────────────────────────────────────────────
  function box(field) {
    return {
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
    };
  }

  function textStyle(field, text) {
    return {
      fontFamily: "Arial, Helvetica, sans-serif",
      fontSize:   fontSize(field, text),
      fontWeight: field.fontWeight,
      color:      field.color,
      whiteSpace: "nowrap",
      overflow:   "hidden",
      lineHeight: "1",
      display:    "block",
      maxWidth:   "100%",
    };
  }

  return (
    <div
      ref={containerRef}
      style={{
        position:     "relative",
        // For print: use exact physical dimensions (2.50in × 3.50in)
        // For screen preview: use the provided scale with correct aspect ratio
        width:        forPrint ? `${CARD_WIDTH_IN}in` : scale,
        height:       forPrint ? `${CARD_HEIGHT_IN}in` : undefined,
        aspectRatio:  forPrint ? undefined : `${1024} / ${1536}`,
        flexShrink:   0,
        boxShadow:    forPrint ? "none" : "0 4px 24px rgba(0,0,0,0.18)",
        borderRadius: forPrint ? 0 : "8px",
        overflow:     "hidden",
        background:   "#000",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/id-card/student-id-card.png"
        alt="Student ID Card"
        draggable={false}
        style={{ display:"block", width:"100%", height:"100%", objectFit:"fill", userSelect:"none" }}
      />

      {name && (
        <div style={box(cfg.studentName)}>
          <span style={textStyle(cfg.studentName, name)}>{name}</span>
        </div>
      )}

      {batch && (
        <div style={box(cfg.batchName)}>
          <span style={textStyle(cfg.batchName, batch)}>{batch}</span>
        </div>
      )}

      {timing && (
        <div style={box(cfg.timing)}>
          <span style={textStyle(cfg.timing, timing)}>{timing}</span>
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
            style={{ maxWidth:"100%", maxHeight:"100%", objectFit:"contain", display:"block" }}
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
            backgroundColor: forPrint ? "transparent" : "rgba(255,255,255,0.1)", // subtle background for preview
            borderRadius:    forPrint ? 0 : "4px",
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
