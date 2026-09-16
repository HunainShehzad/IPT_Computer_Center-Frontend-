"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useSearchParams, useRouter } from "next/navigation";
import Swal from "sweetalert2";
import {
  CreditCard, Printer, Download, Eye, Users,
  Upload, Trash2, Loader2, ChevronDown, ChevronUp, ArrowLeft,
  User,
} from "lucide-react";
import StaffIDCardPreview from "@/app/components/id-card/StaffIDCardPreview";
import TeacherSelector from "@/app/components/id-card/TeacherSelector";
import {
  fetchIdCardTeachers,
  fetchSetting,
  updateSetting,
} from "@/lib/api";

const SWAL_DARK = { background: "#1e293b", color: "#f1f5f9", confirmButtonColor: "#3b82f6" };

export default function StaffIDCardsPage() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const searchParams = useSearchParams();
  const router = useRouter();

  // Get teacher ID from URL query parameters
  const teacherId = searchParams.get("id");
  const teacherName = searchParams.get("name");

  // ── Teacher state ────────────────────────────────────────────────────────
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(false);

  // ── Signature state ──────────────────────────────────────────────────────
  const [signature, setSignature]         = useState(null);
  const [sigLoading, setSigLoading]       = useState(false);
  const [sigSaving,  setSigSaving]        = useState(false);
  const [showSigPanel, setShowSigPanel]   = useState(false);
  const signatureInputRef                 = useRef(null);

  // ── PDF generation loading ────────────────────────────────────────────────
  const [pdfLoading, setPdfLoading] = useState(false);

  // Background image for PDF generation - using existing Staff ID Card design
  const bgSrc = "/teacher-id-card/teacher-id-card.png";

  // ── Load teachers and select the specified one ───────────────────────────
  useEffect(() => {
    if (!token || !teacherId) return;

    const loadTeacher = async () => {
      setLoading(true);
      try {
        // Fetch the specific teacher by ID
        const teachersData = await fetchIdCardTeachers({ ids: teacherId }, token);
        if (teachersData.length > 0) {
          setSelectedTeacher(teachersData[0]);
          setTeachers(teachersData);
        } else {
          Swal.fire({ 
            icon: "error", 
            title: "Teacher Not Found", 
            text: "The requested teacher could not be found.", 
            ...SWAL_DARK 
          }).then(() => {
            router.push("/dashboard/teachers");
          });
        }
      } catch (error) {
        console.error("Failed to load teacher:", error);
        Swal.fire({ 
          icon: "error", 
          title: "Error", 
          text: "Failed to load teacher data.", 
          ...SWAL_DARK 
        });
      } finally {
        setLoading(false);
      }
    };

    loadTeacher();
  }, [token, teacherId, router]);

  // ── Load principal signature on mount ────────────────────────────────────
  useEffect(() => {
    if (!token) return;
    setSigLoading(true);
    fetchSetting("principalSignature", token)
      .then((d) => setSignature(d?.value || null))
      .catch(() => setSignature(null))
      .finally(() => setSigLoading(false));
  }, [token]);

  // ── Search teachers ──────────────────────────────────────────────────────
  const handleSearch = useCallback(async (query) => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await fetchIdCardTeachers({ q: query }, token);
      setTeachers(data);
    } catch (error) {
      console.error("Search failed:", error);
      Swal.fire({ icon: "error", title: "Search Failed", text: error.message, ...SWAL_DARK });
    } finally {
      setLoading(false);
    }
  }, [token]);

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
    if (!selectedTeacher) {
      Swal.fire({ icon: "warning", title: "No Teacher Selected", text: "Please select a teacher first.", ...SWAL_DARK });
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

        #single-card-print-target img[alt="Staff ID Card"] {
          width:      100% !important;
          height:     100% !important;
          object-fit: fill !important;
        }

        /* Ensure staff photos are visible and properly sized */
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

  // ── PDF download for staff ID card ────────────────────────────────────────
  async function handleDownloadPDF() {
    if (!selectedTeacher) {
      Swal.fire({ icon: "warning", title: "No Teacher Selected", text: "Please select a teacher first.", ...SWAL_DARK });
      return;
    }

    setPdfLoading(true);
    try {
      // Dynamic imports to avoid SSR issues
      const [{ default: jsPDF }] = await Promise.all([
        import("jspdf"),
      ]);

      // Physical card dimensions — 2.50 in × 3.50 in portrait
      const CARD_WIDTH_IN = 2.50;
      const CARD_HEIGHT_IN = 3.50;
      const CARD_WIDTH_MM = CARD_WIDTH_IN * 25.4;  // 63.5 mm
      const CARD_HEIGHT_MM = CARD_HEIGHT_IN * 25.4; // 88.9 mm

      // Create PDF with single card size
      const pdf = new jsPDF({ 
        orientation: "portrait", 
        unit: "mm", 
        format: [CARD_WIDTH_MM, CARD_HEIGHT_MM] 
      });

      // Import configuration
      const { default: cfg } = await import("@/app/components/id-card/idCardConfig");

      // Pre-load background image
      const bgImg = await new Promise((resolve) => {
        const img = new Image();
        img.onload  = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = bgSrc;
      });

      // Pre-load signature if present
      const sigImg = signature ? await new Promise((resolve) => {
        const img = new Image();
        img.onload  = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = signature;
      }) : null;

      // Pre-load staff photo if exists
      const staffPhotoImg = selectedTeacher.profilePicture ? await new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => {
          console.warn("Failed to load staff photo:", selectedTeacher.profilePicture);
          resolve(null);
        };
        img.src = selectedTeacher.profilePicture;
      }) : null;

      // Create canvas for rendering
      const MM_TO_PX = 3.7795;
      const RENDER_SCALE = 8;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(CARD_WIDTH_MM * MM_TO_PX * RENDER_SCALE);
      canvas.height = Math.round(CARD_HEIGHT_MM * MM_TO_PX * RENDER_SCALE);
      const ctx = canvas.getContext("2d");

      // Helper functions for percentage positioning
      const pctX = (pct) => (pct / 100) * canvas.width;
      const pctY = (pct) => (pct / 100) * canvas.height;

      // Clear canvas
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw background image
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);
      }

      // Draw staff name
      if (selectedTeacher.name) {
        const field = cfg.staffName;
        const text = selectedTeacher.name;
        const x = pctX(field.xPct);
        const y = pctY(field.yPct);
        const w = pctX(field.widthPct);
        const h = pctY(field.heightPct);
        
        ctx.fillStyle = field.color;
        ctx.font = `${field.fontWeight} ${(field.fontSizePct / 100) * CARD_HEIGHT_MM * RENDER_SCALE}px Arial,sans-serif`;
        ctx.textAlign = field.textAlign;
        ctx.textBaseline = "middle";
        
        // Simple text measurement and drawing
        ctx.fillText(text, x, y + h / 2);
      }

      // Draw department
      if (selectedTeacher.department) {
        const field = cfg.staffDepartment;
        const text = selectedTeacher.department;
        const x = pctX(field.xPct);
        const y = pctY(field.yPct);
        const w = pctX(field.widthPct);
        const h = pctY(field.heightPct);
        
        ctx.fillStyle = field.color;
        ctx.font = `${field.fontWeight} ${(field.fontSizePct / 100) * CARD_HEIGHT_MM * RENDER_SCALE}px Arial,sans-serif`;
        ctx.textAlign = field.textAlign;
        ctx.textBaseline = "middle";
        
        ctx.fillText(text, x, y + h / 2);
      }

      // Draw employee ID (using username)
      if (selectedTeacher.username) {
        const field = cfg.staffEmployeeId;
        const text = `ID: ${selectedTeacher.username}`;
        const x = pctX(field.xPct);
        const y = pctY(field.yPct);
        const w = pctX(field.widthPct);
        const h = pctY(field.heightPct);
        
        ctx.fillStyle = field.color;
        ctx.font = `${field.fontWeight} ${(field.fontSizePct / 100) * CARD_HEIGHT_MM * RENDER_SCALE}px Arial,sans-serif`;
        ctx.textAlign = field.textAlign;
        ctx.textBaseline = "middle";
        
        ctx.fillText(text, x, y + h / 2);
      }

      // Draw signature if exists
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

      // Draw staff photo if exists
      if (staffPhotoImg) {
        try {
          const px = pctX(cfg.photo.xPct);
          const py = pctY(cfg.photo.yPct);
          const pw = pctX(cfg.photo.widthPct);
          const ph = pctY(cfg.photo.heightPct);
          
          // Create a clipping path for the photo area
          ctx.save();
          ctx.beginPath();
          const radius = 2 * RENDER_SCALE;
          ctx.roundRect(px, py, pw, ph, radius);
          ctx.clip();
          
          // Draw the photo with object-fit: cover behavior
          const imgRatio = staffPhotoImg.width / staffPhotoImg.height;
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
          
          ctx.drawImage(staffPhotoImg, drawX, drawY, drawWidth, drawHeight);
          ctx.restore();
        } catch (err) {
          console.warn("Failed to draw staff photo:", err);
        }
      }

      // Convert canvas to image and add to PDF
      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      pdf.addImage(imgData, "JPEG", 0, 0, CARD_WIDTH_MM, CARD_HEIGHT_MM);

      // Download PDF
      pdf.save(`Staff-ID-Card-${selectedTeacher.name.replace(/\s+/g, '-')}.pdf`);

      Swal.fire({ 
        icon: "success", 
        title: "PDF Downloaded!", 
        text: `Staff ID card for ${selectedTeacher.name} has been downloaded.`, 
        timer: 2000, 
        timerProgressBar: true, 
        showConfirmButton: false, 
        ...SWAL_DARK 
      });

    } catch (err) {
      console.error("PDF generation failed:", err);
      Swal.fire({ 
        icon: "error", 
        title: "PDF Generation Failed", 
        text: err.message || "An error occurred while generating the PDF.", 
        ...SWAL_DARK 
      });
    } finally {
      setPdfLoading(false);
    }
  }

  // ── Back to teacher management ────────────────────────────────────────────
  const handleBack = () => {
    router.push("/dashboard/teachers");
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 text-slate-900 dark:text-zinc-50">
      {/* Header with back button */}
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={handleBack}
            className="p-2 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
            title="Back to Teacher Management"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <CreditCard size={22} className="text-emerald-500" /> Staff ID Card Generator
            </h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
              {teacherName ? `Generating ID card for: ${teacherName}` : "Generate ID cards for staff members"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-zinc-400">
          <span className="text-xs px-2.5 py-1 bg-slate-100 dark:bg-zinc-800 rounded-full font-semibold">
            Card size: 2.50in × 3.50in
          </span>
        </div>
      </div>

      {/* Main content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left panel: Teacher selection */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
            <h2 className="font-bold text-lg flex items-center gap-2 mb-4">
              <Users size={16} className="text-blue-500" /> Select Staff Member
            </h2>
            
            {/* Teacher selector */}
            <div className="mb-4">
              <TeacherSelector
                token={token}
                onSelect={setSelectedTeacher}
                selectedId={selectedTeacher?._id}
              />
            </div>

            {/* Selected teacher info */}
            {selectedTeacher && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/50">
                  <div className="flex items-start gap-3">
                    <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 overflow-hidden">
                      {selectedTeacher.profilePicture ? (
                        <img
                          src={selectedTeacher.profilePicture}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User size={20} className="text-slate-400 dark:text-zinc-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-lg text-slate-900 dark:text-zinc-100">
                        {selectedTeacher.name}
                      </p>
                      <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
                        <span className="font-medium">{selectedTeacher.department}</span>
                      </p>
                      <p className="text-sm text-slate-500 dark:text-zinc-400">
                        Employee ID: <span className="font-mono">{selectedTeacher.username}</span>
                      </p>
                      <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">
                        {selectedTeacher.email}
                      </p>
                    </div>
                    <span
                      className={`ml-auto text-xs px-2 py-1 rounded-full shrink-0 font-semibold ${
                        selectedTeacher.status === "active"
                          ? "bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400"
                          : "bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400"
                      }`}
                    >
                      {selectedTeacher.status}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Signature management */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-lg flex items-center gap-2">
                <Upload size={16} className="text-amber-500" /> Principal Signature
              </h2>
              <button
                onClick={() => setShowSigPanel(!showSigPanel)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-500"
              >
                {showSigPanel ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            </div>

            {showSigPanel && (
              <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-zinc-800">
                {sigLoading ? (
                  <div className="flex justify-center py-4">
                    <Loader2 size={18} className="animate-spin text-slate-400" />
                  </div>
                ) : signature ? (
                  <div className="space-y-3">
                    <div className="bg-slate-50 dark:bg-zinc-800 rounded-xl p-4 border border-slate-200 dark:border-zinc-700">
                      <p className="text-sm text-slate-500 dark:text-zinc-400 mb-2">Current signature:</p>
                      <div className="h-20 flex items-center justify-center bg-white dark:bg-zinc-900 rounded-lg overflow-hidden">
                        <img src={signature} alt="Principal Signature" className="max-h-full max-w-full object-contain" />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleSignatureClear}
                        className="flex-1 py-2.5 rounded-lg border border-red-200 dark:border-red-500/20 bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-sm font-semibold hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors"
                      >
                        <Trash2 size={14} className="inline mr-2" /> Remove
                      </button>
                      <button
                        onClick={handleSignatureSave}
                        disabled={sigSaving}
                        className="flex-1 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                      >
                        {sigSaving ? "Saving..." : "Save"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm text-slate-500 dark:text-zinc-400">
                      Upload a principal signature image (max 2 MB, JPG/PNG/WebP).
                    </p>
                    <label className="block">
                      <input
                        ref={signatureInputRef}
                        type="file"
                        accept="image/jpeg,image/jpg,image/png,image/webp"
                        onChange={handleSignatureUpload}
                        className="hidden"
                      />
                      <div className="py-8 border-2 border-dashed border-slate-300 dark:border-zinc-700 rounded-xl text-center cursor-pointer hover:border-blue-400 transition-colors">
                        <Upload size={24} className="mx-auto text-slate-400 mb-2" />
                        <div className="text-sm font-semibold text-slate-500 dark:text-zinc-400">Click to upload signature</div>
                      </div>
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right panel: Card preview and actions */}
        <div className="lg:col-span-2 space-y-6">
          {/* Card preview */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
            <h2 className="font-bold text-lg flex items-center gap-2 mb-4">
              <Eye size={16} className="text-emerald-500" /> ID Card Preview
            </h2>
            
            {selectedTeacher ? (
              <div className="flex flex-col items-center">
                {/* Preview card */}
                <div className="mb-6">
                  <StaffIDCardPreview
                    staff={selectedTeacher}
                    signature={signature}
                    scale="320px"
                    forPrint={false}
                  />
                </div>

                {/* Print target (hidden) */}
                <div id="single-card-print-target" className="hidden">
                  <StaffIDCardPreview
                    staff={selectedTeacher}
                    signature={signature}
                    forPrint={true}
                  />
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap gap-3 justify-center">
                  <button
                    onClick={handlePrintSingle}
                    disabled={!selectedTeacher}
                    className="flex items-center gap-2 px-5 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition-colors"
                  >
                    <Printer size={16} /> Print ID Card
                  </button>
                  <button
                    onClick={handleDownloadPDF}
                    disabled={!selectedTeacher || pdfLoading}
                    className="flex items-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition-colors"
                  >
                    {pdfLoading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" /> Generating PDF...
                      </>
                    ) : (
                      <>
                        <Download size={16} /> Download PDF
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-12">
                <CreditCard size={48} className="mx-auto text-slate-300 dark:text-zinc-700 mb-4" />
                <h3 className="font-semibold text-slate-400 dark:text-zinc-500 mb-2">No Staff Selected</h3>
                <p className="text-sm text-slate-400 dark:text-zinc-600 max-w-sm mx-auto">
                  Select a staff member from the list to preview and generate their ID card.
                </p>
              </div>
            )}
          </div>

          {/* Instructions */}
          <div className="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 rounded-2xl p-5">
            <h3 className="font-bold text-lg flex items-center gap-2 mb-3 text-blue-700 dark:text-blue-400">
              <CreditCard size={18} /> Printing Instructions
            </h3>
            <ul className="space-y-2 text-sm text-blue-600 dark:text-blue-300">
              <li className="flex items-start gap-2">
                <span className="mt-0.5">•</span>
                <span><strong>Card size:</strong> Each card prints at exactly 2.50 inches wide × 3.50 inches tall (63.5 mm × 88.9 mm)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5">•</span>
                <span><strong>Print settings:</strong> In the browser print dialog, select "Scale: 100%" or "Actual size"</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5">•</span>
                <span><strong>Paper:</strong> Use standard A4 paper. Each print produces one staff ID card</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5">•</span>
                <span><strong>Photo:</strong> Ensure staff has uploaded a profile picture for the ID card photo</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}