"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useSession } from "next-auth/react";
import Swal from "sweetalert2";
import {
  CreditCard, Printer, Download, Eye, Users,
  Upload, Trash2, Loader2, ChevronDown, ChevronUp,
} from "lucide-react";
import IDCardPreview from "@/app/components/id-card/IDCardPreview";
import StudentSelector from "@/app/components/id-card/StudentSelector";
import StudentMultiSelector from "@/app/components/id-card/StudentMultiSelector";
import A4PrintPreview from "@/app/components/id-card/A4PrintPreview";
import {
  fetchIdCardStudents,
  fetchSetting,
  updateSetting,
} from "@/lib/api";

const SWAL_DARK = { background: "#1e293b", color: "#f1f5f9", confirmButtonColor: "#3b82f6" };

export default function IDCardsPage() {
  const { data: session } = useSession();
  const token = session?.accessToken;

  // ── Mode toggle ──────────────────────────────────────────────────────────
  const [mode, setMode] = useState("single"); // "single" | "multi"

  // ── Single-student state ─────────────────────────────────────────────────
  const [selectedStudent, setSelectedStudent] = useState(null);

  // ── Multi-student state ──────────────────────────────────────────────────
  const [selectedStudents, setSelectedStudents] = useState([]);

  // ── Signature state ──────────────────────────────────────────────────────
  const [signature, setSignature]         = useState(null);
  const [sigLoading, setSigLoading]       = useState(false);
  const [sigSaving,  setSigSaving]        = useState(false);
  const [showSigPanel, setShowSigPanel]   = useState(false);
  const signatureInputRef                 = useRef(null);

  // ── A4 preview modal ─────────────────────────────────────────────────────
  const [showA4Preview,   setShowA4Preview]   = useState(false);
  // When true, window.print() fires after the next render cycle in which
  // the A4 preview modal is fully mounted and cards have measured themselves.
  const [pendingA4Print,  setPendingA4Print]  = useState(false);
  const a4PrintRef                            = useRef(null);

  // ── PDF generation loading ────────────────────────────────────────────────
  const [pdfLoading, setPdfLoading] = useState(false);

  // ── Load principal signature on mount ────────────────────────────────────
  useEffect(() => {
    if (!token) return;
    setSigLoading(true);
    fetchSetting("principalSignature", token)
      .then((d) => setSignature(d?.value || null))
      .catch(() => setSignature(null))
      .finally(() => setSigLoading(false));
  }, [token]);

  // ── Fire print AFTER the A4 modal has rendered + cards have measured ─────
  // pendingA4Print is set to true by handlePrintA4.
  // This effect runs after the render where showA4Preview becomes true, giving
  // React one full paint cycle to mount the modal and for IDCardPreview's
  // getBoundingClientRect() to return real widths before window.print() fires.
  useEffect(() => {
    if (!pendingA4Print || !showA4Preview) return;
    
    const waitForImagesAndPrint = async () => {
      // Wait for the modal to be fully rendered
      await new Promise(resolve => requestAnimationFrame(resolve));
      
      // Wait for all images in the print root to load
      const printRoot = document.querySelector('.ipt-a4-print-root');
      if (printRoot) {
        const images = printRoot.querySelectorAll('img');
        const imageLoadPromises = Array.from(images).map(img => {
          if (img.complete) return Promise.resolve();
          return new Promise((resolve) => {
            img.onload = resolve;
            img.onerror = resolve; // Resolve even on error to continue
          });
        });
        await Promise.all(imageLoadPromises);
      }
      
      // Additional small delay to ensure everything is ready
      await new Promise(resolve => setTimeout(resolve, 100));
      
      setPendingA4Print(false);
      window.print();
    };
    
    waitForImagesAndPrint();
  }, [pendingA4Print, showA4Preview]);

  // ── Signature upload ──────────────────────────────────────────────────────
  const handleSignatureUpload = useCallback((e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      Swal.fire({ icon: "error", title: "Invalid File", text: "Please select an image file.", ...SWAL_DARK });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      Swal.fire({ icon: "error", title: "File Too Large", text: "Signature image must be under 2 MB.", ...SWAL_DARK });
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => setSignature(ev.target.result);
    reader.readAsDataURL(file);
    // Reset input so the same file can be re-selected
    e.target.value = "";
  }, []);

  const handleSignatureSave = useCallback(async () => {
    setSigSaving(true);
    try {
      await updateSetting("principalSignature", signature, token);
      Swal.fire({ icon: "success", title: "Signature Saved!", timer: 1800, timerProgressBar: true, showConfirmButton: false, ...SWAL_DARK });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Save Failed", text: err.message, ...SWAL_DARK });
    } finally {
      setSigSaving(false);
    }
  }, [signature, token]);

  const handleSignatureClear = useCallback(async () => {
    const confirm = await Swal.fire({
      title: "Remove Signature?",
      text: "This will clear the principal signature from all ID cards.",
      icon: "warning", showCancelButton: true,
      confirmButtonText: "Yes, Remove", cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626", cancelButtonColor: "#64748b",
      ...SWAL_DARK,
    });
    if (!confirm.isConfirmed) return;
    setSignature(null);
    try {
      await updateSetting("principalSignature", null, token);
      Swal.fire({ icon: "success", title: "Signature Removed", timer: 1500, timerProgressBar: true, showConfirmButton: false, ...SWAL_DARK });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Failed", text: err.message, ...SWAL_DARK });
    }
  }, [token]);

  // ── Single card print ─────────────────────────────────────────────────────
  async function handlePrintSingle() {
    if (!selectedStudent) {
      Swal.fire({ icon: "warning", title: "No Student Selected", text: "Please search and select a student first.", ...SWAL_DARK });
      return;
    }

    // Wait for all images to load before printing
    const printTarget = document.getElementById("single-card-print-target");
    if (!printTarget) {
      Swal.fire({ icon: "error", title: "Print Target Not Found", text: "Cannot find the card to print.", ...SWAL_DARK });
      return;
    }

    const images = printTarget.querySelectorAll("img");
    const imageLoadPromises = Array.from(images).map(img => {
      if (img.complete) return Promise.resolve();
      return new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve; // Resolve even on error to continue
      });
    });

    await Promise.all(imageLoadPromises);

    // Physical card dimensions — 2.50 in × 3.50 in portrait (STRICT REQUIREMENT)
    // Must match A4PrintPreview CARD_W_MM / CARD_H_MM exactly.
    // Portrait: H (88.9mm) > W (63.5mm) ✓
    const SINGLE_W = "63.5mm";
    const SINGLE_H = "88.9mm";

    const style = document.createElement("style");
    style.id = "__single-card-print-style";
    style.textContent = `
      @media print {
        @page {
          size: ${SINGLE_W} ${SINGLE_H};
          margin: 0;
        }

        body * {
          visibility: hidden !important;
        }

        #single-card-print-target,
        #single-card-print-target * {
          visibility: visible !important;
        }

        /*
         * position:absolute (not fixed) — anchors to page origin without
         * the cross-browser unpredictability of position:fixed in print.
         */
        #single-card-print-target {
          position:      absolute !important;
          left:          0 !important;
          top:           0 !important;
          width:         ${SINGLE_W} !important;
          height:        ${SINGLE_H} !important;
          margin:        0 !important;
          padding:       0 !important;
          overflow:      hidden !important;
          box-shadow:    none !important;
          border-radius: 0 !important;
          transform:     none !important;
          zoom:          1 !important;
        }

        /* IDCardPreview root — fill the page */
        #single-card-print-target > div {
          width:         ${SINGLE_W} !important;
          height:        ${SINGLE_H} !important;
          box-shadow:    none !important;
          border-radius: 0 !important;
          transform:     none !important;
          zoom:          1 !important;
        }

        #single-card-print-target img[alt="Student ID Card"] {
          width:      100% !important;
          height:     100% !important;
          object-fit: fill !important;
        }

        /* Ensure student photos are visible and properly sized */
        #single-card-print-target img[alt$="Photo"] {
          width:      100% !important;
          height:     100% !important;
          object-fit: cover !important;
        }
      }
    `;
    document.head.appendChild(style);
    window.print();
    setTimeout(() => {
      const el = document.getElementById("__single-card-print-style");
      if (el) document.head.removeChild(el);
    }, 1500);
  }

  // ── A4 print ──────────────────────────────────────────────────────────────
  // Opens the preview modal and schedules window.print() for after the next
  // render cycle (via the pendingA4Print → useEffect chain above).
  function handlePrintA4() {
    const students = mode === "single"
      ? (selectedStudent ? [selectedStudent] : [])
      : selectedStudents;
    if (!students.length) {
      Swal.fire({ icon: "warning", title: "No Students Selected", text: "Please select at least one student.", ...SWAL_DARK });
      return;
    }
    setShowA4Preview(true);
    setPendingA4Print(true);
  }

  // ── PDF download via html2canvas + jsPDF ─────────────────────────────────
  async function handleDownloadPDF() {
    const students = mode === "single"
      ? (selectedStudent ? [selectedStudent] : [])
      : selectedStudents;
    if (!students.length) {
      Swal.fire({ icon: "warning", title: "No Students Selected", text: "Please select at least one student.", ...SWAL_DARK });
      return;
    }

    setPdfLoading(true);
    try {
      // Dynamic imports to avoid SSR issues
      const [{ default: jsPDF }] = await Promise.all([
        import("jspdf"),
      ]);

      // ── PDF card dimensions — must match A4PrintPreview mm layout exactly ──
      // 2.50 in × 3.50 in portrait card (63.5 mm × 88.9 mm)
      // Page: A4 portrait, 2 cols × 3 rows = 6 cards per page
      // gap 5mm, h-pad 39.0mm, v-pad 10.15mm
      const MM_TO_PX     = 3.7795;
      const RENDER_SCALE = 8;           // 8× canvas → crisp output
      const CARD_W_MM    = 63.5;
      const CARD_H_MM    = 88.9;
      const CARD_W_PX    = Math.round(CARD_W_MM * MM_TO_PX * RENDER_SCALE);
      const CARD_H_PX    = Math.round(CARD_H_MM * MM_TO_PX * RENDER_SCALE);

      const GAP_MM       = 5;
      const PAD_H_MM     = 39.0;  // horizontal page padding — matches A4PrintPreview PAD_H_MM
      const PAD_V_MM     = 10.15; // vertical page padding   — matches A4PrintPreview PAD_V_MM
      const COLS         = 2;
      const ROWS         = 3;

      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const { default: cfg } = await import("@/app/components/id-card/idCardConfig");

      // Build pages of 6  (2 cols × 3 rows)
      const pages = [];
      for (let i = 0; i < students.length; i += COLS * ROWS) {
        pages.push(students.slice(i, i + COLS * ROWS));
      }

      // Pre-load the card background image once
      const bgImg = await new Promise((resolve) => {
        const img = new Image();
        img.onload  = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = "/id-card/student-id-card.png";
      });

      // Pre-load signature once if present
      const sigImg = signature ? await new Promise((resolve) => {
        const img = new Image();
        img.onload  = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = signature;
      }) : null;

      // Helper function to pre-load student photos
      const preloadStudentPhoto = async (photoUrl) => {
        if (!photoUrl) return null;
        return new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = "anonymous"; // Handle CORS for base64 images
          img.onload = () => resolve(img);
          img.onerror = () => {
            console.warn("Failed to load student photo:", photoUrl);
            resolve(null);
          };
          img.src = photoUrl;
        });
      };

      for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
        if (pageIdx > 0) pdf.addPage("a4", "portrait");

        const pageStudents = pages[pageIdx];

        for (let si = 0; si < pageStudents.length; si++) {
          const student = pageStudents[si];
          const col = si % COLS;
          const row = Math.floor(si / COLS);

          // mm position of this card on the page — matches A4PrintPreview CSS grid
          // Grid uses h-padding:28.5mm, v-padding:8.5mm, gap:5mm between cards.
          // cardX = PAD_H_MM + col × (CARD_W_MM + GAP_MM)
          // cardY = PAD_V_MM + row × (CARD_H_MM + GAP_MM)
          const cardX_mm = PAD_H_MM + col * (CARD_W_MM + GAP_MM);
          const cardY_mm = PAD_V_MM + row * (CARD_H_MM + GAP_MM);

          // Render card to high-res canvas
          const canvas = document.createElement("canvas");
          canvas.width  = CARD_W_PX;
          canvas.height = CARD_H_PX;
          const ctx = canvas.getContext("2d");

          if (bgImg) ctx.drawImage(bgImg, 0, 0, CARD_W_PX, CARD_H_PX);

          const pctX = (pct) => (pct / 100) * CARD_W_PX;
          const pctY = (pct) => (pct / 100) * CARD_H_PX;

          function drawTextField(field, text) {
            if (!text) return;
            let fsPx    = (field.fontSizePct    / 100) * CARD_H_PX;
            const minPx = (field.minFontSizePct / 100) * CARD_H_PX;
            const maxW  = pctX(field.widthPct);
            ctx.font = `${field.fontWeight} ${fsPx}px Arial, Helvetica, sans-serif`;
            while (ctx.measureText(text).width > maxW && fsPx > minPx) {
              fsPx -= 0.5;
              ctx.font = `${field.fontWeight} ${fsPx}px Arial, Helvetica, sans-serif`;
            }
            ctx.fillStyle    = field.color;
            ctx.textAlign    = "left";
            ctx.textBaseline = "middle";
            // Draw at vertical mid-point of the band
            ctx.fillText(text, pctX(field.xPct), pctY(field.yPct + field.heightPct / 2), maxW);
          }

          drawTextField(cfg.studentName, student.name           || "");
          drawTextField(cfg.batchName,   student.batch?.name    || "");
          drawTextField(cfg.timing,      student.batch?.timing  || "");

          if (sigImg) {
            const sx = pctX(cfg.signature.xPct);
            const sy = pctY(cfg.signature.yPct);
            const sw = pctX(cfg.signature.widthPct);
            const sh = pctY(cfg.signature.heightPct);
            const ratio = sigImg.width / sigImg.height;
            let dw = sw, dh = sw / ratio;
            if (dh > sh) { dh = sh; dw = sh * ratio; }
            ctx.drawImage(sigImg, sx + (sw - dw) / 2, sy + (sh - dh) / 2, dw, dh);
          }

          // Draw student photo if exists
          if (student?.photo) {
            try {
              const photoImg = await preloadStudentPhoto(student.photo);
              if (photoImg) {
                const px = pctX(cfg.photo.xPct);
                const py = pctY(cfg.photo.yPct);
                const pw = pctX(cfg.photo.widthPct);
                const ph = pctY(cfg.photo.heightPct);
                
                // Create a clipping path for the photo area (rounded rectangle)
                ctx.save();
                ctx.beginPath();
                // Add slight rounding (2px at render scale)
                const radius = 2 * RENDER_SCALE;
                ctx.roundRect(px, py, pw, ph, radius);
                ctx.clip();
                
                // Draw the photo with object-fit: cover behavior
                const imgRatio = photoImg.width / photoImg.height;
                const boxRatio = pw / ph;
                
                let drawWidth = pw;
                let drawHeight = ph;
                let drawX = px;
                let drawY = py;
                
                if (imgRatio > boxRatio) {
                  // Image is wider than box - fit to height, crop width
                  drawWidth = ph * imgRatio;
                  drawX = px - (drawWidth - pw) / 2;
                } else {
                  // Image is taller than box - fit to width, crop height
                  drawHeight = pw / imgRatio;
                  drawY = py - (drawHeight - ph) / 2;
                }
                
                ctx.drawImage(photoImg, drawX, drawY, drawWidth, drawHeight);
                ctx.restore();
              }
            } catch (err) {
              console.warn("Failed to draw student photo:", err);
            }
          }

          const imgData = canvas.toDataURL("image/jpeg", 0.95);
          pdf.addImage(imgData, "JPEG", cardX_mm, cardY_mm, CARD_W_MM, CARD_H_MM);
        }
      }

      const totalPages = pages.length;

      pdf.save(`IPT-ID-Cards-${new Date().toISOString().slice(0, 10)}.pdf`);
      Swal.fire({ icon: "success", title: "PDF Downloaded!", html: `<span style="color:#94a3b8;">${students.length} card${students.length !== 1 ? "s" : ""} on ${totalPages} page${totalPages !== 1 ? "s" : ""}.</span>`, timer: 2500, timerProgressBar: true, showConfirmButton: false, ...SWAL_DARK });
    } catch (err) {
      console.error("PDF generation error:", err);
      Swal.fire({ icon: "error", title: "PDF Failed", text: err.message || "Could not generate PDF.", ...SWAL_DARK });
    } finally {
      setPdfLoading(false);
    }
  }

  // ── Derived state ─────────────────────────────────────────────────────────
  const previewStudents = mode === "single"
    ? (selectedStudent ? [selectedStudent] : [])
    : selectedStudents;

  // ────────────────────────────────────────────────────────────────────────
  //  RENDER
  // ────────────────────────────────────────────────────────────────────────
  return (
    <div className="p-4 sm:p-6 space-y-6 text-slate-900 dark:text-zinc-50">

      {/* ── Page header ── */}
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <CreditCard size={22} className="text-blue-600" />
            Student ID Card Generator
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Generate, preview, print, and download student ID cards.
          </p>
        </div>
        {/* Mode toggle */}
        <div className="flex gap-2">
          <button
            onClick={() => setMode("single")}
            className={`px-4 py-2 text-sm font-semibold rounded-xl transition-colors border ${
              mode === "single"
                ? "bg-blue-600 text-white border-blue-600"
                : "border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800"
            }`}
          >
            Single Card
          </button>
          <button
            onClick={() => setMode("multi")}
            className={`px-4 py-2 text-sm font-semibold rounded-xl transition-colors border flex items-center gap-2 ${
              mode === "multi"
                ? "bg-blue-600 text-white border-blue-600"
                : "border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800"
            }`}
          >
            <Users size={14} /> Multi / A4
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* ── LEFT COLUMN: Controls ── */}
        <div className="space-y-5">

          {/* Student search / selector */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-3">
              {mode === "single" ? "Search & Select Student" : "Select Students for A4 Print"}
            </h2>

            {mode === "single" ? (
              <StudentSelector
                token={token}
                onSelect={setSelectedStudent}
                selectedId={selectedStudent?._id}
              />
            ) : (
              <StudentMultiSelector
                token={token}
                selectedStudents={selectedStudents}
                onSelectionChange={setSelectedStudents}
              />
            )}
          </div>

          {/* Principal Signature panel */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
            <button
              onClick={() => setShowSigPanel((v) => !v)}
              className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
            >
              <span className="flex items-center gap-2">
                <Upload size={14} className="text-blue-500" />
                Principle Signature
                {sigLoading && <Loader2 size={12} className="animate-spin text-blue-500 ml-1" />}
                {signature && !sigLoading && (
                  <span className="text-xs bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400 px-2 py-0.5 rounded-full font-semibold">Saved</span>
                )}
              </span>
              {showSigPanel ? <ChevronUp size={14} className="text-slate-400" /> : <ChevronDown size={14} className="text-slate-400" />}
            </button>
            {showSigPanel && (
              <div className="px-5 pb-5 pt-1 space-y-3 border-t border-slate-100 dark:border-zinc-800">
                <p className="text-xs text-slate-400 dark:text-zinc-500">
                  Upload the principal&apos;s signature image (PNG/JPG, max 2 MB).
                  It will appear in the signature box on every ID card.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => signatureInputRef.current?.click()}
                    className="flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors"
                  >
                    <Upload size={12} /> Upload Image
                  </button>
                  {signature && (
                    <>
                      <button
                        onClick={handleSignatureSave}
                        disabled={sigSaving}
                        className="flex items-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors"
                      >
                        {sigSaving ? <Loader2 size={12} className="animate-spin" /> : null}
                        {sigSaving ? "Saving…" : "Save Signature"}
                      </button>
                      <button
                        onClick={handleSignatureClear}
                        className="flex items-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition-colors"
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    </>
                  )}
                </div>
                {signature && (
                  <div className="mt-2 p-2 border border-slate-200 dark:border-zinc-700 rounded-lg bg-slate-50 dark:bg-zinc-800 inline-block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={signature} alt="Signature preview" className="h-14 object-contain" />
                  </div>
                )}
                <input
                  ref={signatureInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleSignatureUpload}
                />
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">
              Actions
            </h2>

            {mode === "single" && (
              <button
                onClick={handlePrintSingle}
                disabled={!selectedStudent}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-slate-700 hover:bg-slate-800 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition-colors"
              >
                <Printer size={15} /> Print Single Card
              </button>
            )}

            <button
              onClick={() => {
                if (!previewStudents.length) {
                  Swal.fire({ icon: "warning", title: "No Students Selected", text: "Please select at least one student.", ...SWAL_DARK });
                  return;
                }
                setShowA4Preview(true);
              }}
              disabled={!previewStudents.length}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition-colors"
            >
              <Eye size={15} /> A4 Print Preview
            </button>

            <button
              onClick={handlePrintA4}
              disabled={!previewStudents.length}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition-colors"
            >
              <Printer size={15} /> Print A4 (6 cards, 2.5×3.5in)
            </button>

            <button
              onClick={handleDownloadPDF}
              disabled={!previewStudents.length || pdfLoading}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-orange-600 hover:bg-orange-700 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition-colors"
            >
              {pdfLoading
                ? <><Loader2 size={15} className="animate-spin" /> Generating PDF…</>
                : <><Download size={15} /> Download A4 PDF</>
              }
            </button>
          </div>
        </div>

        {/* ── RIGHT COLUMN: Single card preview ── */}
        <div className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            ID Card Preview
          </h2>
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm flex justify-center">
            {mode === "single" ? (
              selectedStudent ? (
                <div id="single-card-print-target" style={{ width: "100%", maxWidth: "320px" }}>
                  <IDCardPreview
                    student={selectedStudent}
                    signature={signature}
                    scale="100%"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <CreditCard size={48} className="text-slate-200 dark:text-zinc-700 mb-3" />
                  <p className="text-sm text-slate-400 dark:text-zinc-500 font-medium">
                    Search and select a student
                  </p>
                  <p className="text-xs text-slate-300 dark:text-zinc-600 mt-1">
                    The ID card preview will appear here
                  </p>
                </div>
              )
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center w-full">
                <Users size={48} className="text-slate-200 dark:text-zinc-700 mb-3" />
                <p className="text-sm text-slate-400 dark:text-zinc-500 font-medium">
                  {selectedStudents.length === 0
                    ? "Select students using the panel on the left"
                    : `${selectedStudents.length} student${selectedStudents.length !== 1 ? "s" : ""} selected · ${Math.ceil(selectedStudents.length / 6)} A4 page${Math.ceil(selectedStudents.length / 6) !== 1 ? "s" : ""} (6 cards per page)`}
                </p>
                {selectedStudents.length > 0 && (
                  <p className="text-xs text-slate-300 dark:text-zinc-600 mt-1">
                    Click &ldquo;A4 Print Preview&rdquo; to see the full layout
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── A4 Preview Modal ── */}
      {showA4Preview && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 print:hidden">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Eye size={18} className="text-indigo-500" />
              A4 Print Preview
              <span className="text-sm font-normal text-slate-400 dark:text-zinc-500 ml-1">
                · {previewStudents.length} card{previewStudents.length !== 1 ? "s" : ""} · {Math.ceil(previewStudents.length / 6)} page{Math.ceil(previewStudents.length / 6) !== 1 ? "s" : ""} (2.5×3.5in, 6 per page)
              </span>
            </h3>
            <div className="flex gap-2">
              <button
                onClick={() => { setShowA4Preview(true); setPendingA4Print(true); }}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-colors"
              >
                <Printer size={14} /> Print
              </button>
              <button
                onClick={() => setShowA4Preview(false)}
                className="px-4 py-2 border border-slate-200 dark:border-zinc-700 text-sm font-semibold rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
              >
                ✕ Close
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center gap-6 bg-slate-100 dark:bg-zinc-950">
            <A4PrintPreview
              students={previewStudents}
              signature={signature}
              printRef={a4PrintRef}
            />
          </div>
        </div>
      )}

    </div>
  );
}
