"use client";

/**
 * StaffIDCardPreview.jsx
 *
 * Used for staff/teacher ID card preview and print.
 * Based on IDCardPreview.jsx but adapted for staff data.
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

export default function StaffIDCardPreview({
  staff      = null,
  signature  = null,
  scale      = "100%",
  forPrint   = false,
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
  const name   = staff?.name              || "";
  const department = staff?.department    || "";
  const email  = staff?.email             || "";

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
    return Math.max(size, minSize);
  }

  // ── Font size: mm for print, px for screen ───────────────────────────────
  function fontSize(field, text) {
    if (forPrint) {
      const mmSize = (field.fontSizePct / 100) * PRINT_CARD_H_MM;
      return `${mmSize.toFixed(3)}mm`;
    }
    const px = screenFontSizePx(field, text);
    return px ? `${px.toFixed(1)}px` : `${base}px`;
  }

  // Background image — using existing Staff ID Card design
  const bgSrc = "/teacher-id-card/teacher-id-card.png";

  // Text display fields
  const hasName = !!name;
  const hasDepartment = !!department;
  const hasEmail = !!staff?.email;

  // Helper for percentage positioning
  const pctX = (pct) => `${pct}%`;
  const pctY = (pct) => `${pct}%`;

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
      {/* Background image — fills the entire card */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={bgSrc}
        alt="Staff ID Card"
        style={{
          position:   "absolute",
          left:       0,
          top:        0,
          width:      "100%",
          height:     "100%",
          objectFit:  "fill",
          pointerEvents: "none",
        }}
      />

      {/* STAFF NAME */}
      {hasName && (
        <div
          style={{
            position:       "absolute",
            left:           `${cfg.staffName.xPct}%`,
            top:            `${cfg.staffName.yPct}%`,
            width:          `${cfg.staffName.widthPct}%`,
            height:         `${cfg.staffName.heightPct}%`,
            display:        "flex",
            alignItems:     "center",
            pointerEvents:  "none",
            overflow:       "hidden",
            boxSizing:      "border-box",
          }}
        >
          <div
            style={{
              width:         "100%",
              fontFamily:    "Arial, sans-serif",
              fontWeight:    cfg.staffName.fontWeight,
              fontSize:      fontSize(cfg.staffName, name),
              color:         cfg.staffName.color,
              textAlign:     cfg.staffName.textAlign,
              whiteSpace:    "nowrap",
              overflow:      "hidden",
              textOverflow:  "ellipsis",
            }}
          >
            {name}
          </div>
        </div>
      )}

      {/* DEPARTMENT */}
      {hasDepartment && (
        <div
          style={{
            position:       "absolute",
            left:           `${cfg.staffDepartment.xPct}%`,
            top:            `${cfg.staffDepartment.yPct}%`,
            width:          `${cfg.staffDepartment.widthPct}%`,
            height:         `${cfg.staffDepartment.heightPct}%`,
            display:        "flex",
            alignItems:     "center",
            pointerEvents:  "none",
            overflow:       "hidden",
            boxSizing:      "border-box",
          }}
        >
          <div
            style={{
              width:         "100%",
              fontFamily:    "Arial, sans-serif",
              fontWeight:    cfg.staffDepartment.fontWeight,
              fontSize:      fontSize(cfg.staffDepartment, department),
              color:         cfg.staffDepartment.color,
              textAlign:     cfg.staffDepartment.textAlign,
              whiteSpace:    "nowrap",
              overflow:      "hidden",
              textOverflow:  "ellipsis",
            }}
          >
            {department}
          </div>
        </div>
      )}

      {/* EMAIL */}
      {hasEmail && (
        <div
          style={{
            position:       "absolute",
            left:           `${cfg.staffEmail.xPct}%`,
            top:            `${cfg.staffEmail.yPct}%`,
            width:          `${cfg.staffEmail.widthPct}%`,
            height:         `${cfg.staffEmail.heightPct}%`,
            display:        "flex",
            alignItems:     "center",
            pointerEvents:  "none",
            overflow:       "hidden",
            boxSizing:      "border-box",
          }}
        >
          <div
            style={{
              width:         "100%",
              fontFamily:    "Arial, sans-serif",
              fontWeight:    cfg.staffEmail.fontWeight,
              fontSize:      fontSize(cfg.staffEmail, email),
              color:         cfg.staffEmail.color,
              textAlign:     cfg.staffEmail.textAlign,
              whiteSpace:    "nowrap",
              overflow:      "hidden",
              textOverflow:  "ellipsis",
            }}
          >
            {email}
          </div>
        </div>
      )}

      {/* PRINCIPAL SIGNATURE */}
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

      {/* CIRCULAR TEACHER PICTURE */}
      {staff?.profilePicture && (
        <div
          style={{
            position:       "absolute",
            left:           `${cfg.staffPhoto.xPct}%`,
            top:            `${cfg.staffPhoto.yPct}%`,
            width:          `${cfg.staffPhoto.widthPct}%`,
            height:         `${cfg.staffPhoto.heightPct}%`,
            display:        "flex",
            alignItems:     "center",
            justifyContent: "center",
            pointerEvents:  "none",
            overflow:       "hidden",
            boxSizing:      "border-box",
            borderRadius:   "50%", // Circular mask
            border:         forPrint ? "none" : "2px solid rgba(255,255,255,0.3)",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={staff.profilePicture}
            alt={`${staff.name}'s Photo`}
            style={{ 
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />
        </div>
      )}
    </div>
  );
}