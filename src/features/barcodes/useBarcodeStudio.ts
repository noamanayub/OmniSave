import { useEffect, useMemo, useState } from "react";
import JSZip from "jszip";

import type { NavSection } from "../../shared/config/navigation";
import { saveToolFile } from "../../shared/services/tauriBridge";
import { friendlyError } from "../../shared/utils/friendlyError";
import {
  buildBarcodeSvg,
  renderSvgToBytes,
  renderSvgToPngBlob,
  svgToDataUri,
} from "./barcodeRenderer";
import {
  DEFAULT_BARCODE_DESIGN,
  DEFAULT_QR_FIELDS,
  DEFAULT_QR_TEMPLATE_FIELDS,
  evaluateScannability,
  formatQrPayload,
  formatQrTemplatePayload,
  type BarcodeDesignConfig,
  type BarcodeExportFormat,
  type BarcodeExportSize,
  type CodeToolsTab,
  type DynamicBarcodeTab,
  type LinearBarcodeFormat,
  type LinearStudioTab,
  type QrPayloadFields,
  type QrPayloadKind,
  type QrStudioTab,
  type QrTemplateFields,
  type QrTemplateKind,
} from "./barcodeTypes";
import {
  buildLinearDynamicValue,
  buildShortLink,
  createDynamicRecord,
  loadDynamicRecords,
  saveDynamicRecords,
  type DynamicCodeRecord,
} from "./dynamicStore";

interface Deps {
  activeSection: NavSection;
  outputDir: string;
  showToast: (msg: string, kind?: "info" | "error") => void;
  onFeedback?: (type: "success" | "failed") => void;
  onSelectSection?: (section: NavSection) => void;
}

function cloneDefaultDesign(): BarcodeDesignConfig {
  return {
    ...DEFAULT_BARCODE_DESIGN,
    bodyFill: { ...DEFAULT_BARCODE_DESIGN.bodyFill },
    eyeOuterFill: { ...DEFAULT_BARCODE_DESIGN.eyeOuterFill },
    eyeInnerFill: { ...DEFAULT_BARCODE_DESIGN.eyeInnerFill },
    cornerColors: { ...DEFAULT_BARCODE_DESIGN.cornerColors },
    bgFill: { ...DEFAULT_BARCODE_DESIGN.bgFill },
  };
}

export function useBarcodeStudio({
  activeSection,
  outputDir,
  showToast,
  onFeedback,
  onSelectSection,
}: Deps) {
  const [qrTab, setQrTab] = useState<QrStudioTab>("standard");
  const [linearTab, setLinearTab] = useState<LinearStudioTab>("single");
  const [dynamicTab, setDynamicTab] = useState<DynamicBarcodeTab>("manage");
  const [toolsTab, setToolsTab] = useState<CodeToolsTab>("scan");

  // QR state
  const [qrKind, setQrKind] = useState<QrPayloadKind>("url");
  const [qrFields, setQrFields] = useState<QrPayloadFields>(DEFAULT_QR_FIELDS);
  const [qrTemplateKind, setQrTemplateKind] = useState<QrTemplateKind>("event");
  const [qrTemplateFields, setQrTemplateFields] = useState<QrTemplateFields>(
    DEFAULT_QR_TEMPLATE_FIELDS,
  );
  const [qrDesign, setQrDesign] = useState<BarcodeDesignConfig>(() => cloneDefaultDesign());
  const [qrBatchInput, setQrBatchInput] = useState(
    "https://www.youtube.com/@AriseAbility\nhttps://www.linkedin.com/in/noamanayub/\nhttps://www.instagram.com/ariseabilityofficial/",
  );

  // 1D Linear Barcode state
  const [linearFormat, setLinearFormat] = useState<LinearBarcodeFormat>("CODE128");
  const [linearValue, setLinearValue] = useState("ARISE-2026");
  const [linearDesign, setLinearDesign] = useState<BarcodeDesignConfig>(() =>
    cloneDefaultDesign(),
  );
  const [linearBatchInput, setLinearBatchInput] = useState(
    "ARISE-2026\nOMNISAVE-01\nNOAMAN-PRO",
  );

  // Dynamic Codes state
  const [dynamicRecords, setDynamicRecords] = useState<DynamicCodeRecord[]>(() =>
    loadDynamicRecords(),
  );
  const [selectedDynamicId, setSelectedDynamicId] = useState<string>(() => {
    const initial = loadDynamicRecords();
    return initial[0]?.id ?? "";
  });

  // Export state
  const [exportFormat, setExportFormat] = useState<BarcodeExportFormat>("png");
  const [exportSize, setExportSize] = useState<BarcodeExportSize>(1024);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    saveDynamicRecords(dynamicRecords);
  }, [dynamicRecords]);

  const isQrMode = activeSection === "barcode_qr";
  const isLinearMode = activeSection === "barcode_linear";
  const isDynamicMode = activeSection === "barcode_dynamic";
  const isToolsMode = activeSection === "barcode_tools";

  const selectedDynamic = useMemo(
    () => dynamicRecords.find((r) => r.id === selectedDynamicId) ?? dynamicRecords[0] ?? null,
    [dynamicRecords, selectedDynamicId],
  );

  const activeKind: "qr" | "linear" = isDynamicMode
    ? selectedDynamic?.kind ?? "qr"
    : isLinearMode
      ? "linear"
      : "qr";

  const activeLinearFormat: LinearBarcodeFormat = isDynamicMode ? "CODE128" : linearFormat;

  const isBatchMode =
    (isQrMode && qrTab === "batch") || (isLinearMode && linearTab === "batch");

  const activePayload = useMemo(() => {
    if (isDynamicMode) {
      if (!selectedDynamic) return "";
      return selectedDynamic.kind === "qr"
        ? buildShortLink(selectedDynamic)
        : buildLinearDynamicValue(selectedDynamic);
    }
    if (isLinearMode) {
      if (linearTab === "batch") {
        const first = linearBatchInput
          .split(/\r?\n/)
          .map((line) => line.trim())
          .find(Boolean);
        return first ?? "ARISE-2026";
      }
      return linearValue;
    }
    if (qrTab === "templates") {
      return formatQrTemplatePayload(qrTemplateKind, qrTemplateFields);
    }
    if (qrTab === "batch") {
      const first = qrBatchInput
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find(Boolean);
      return first ?? "https://www.youtube.com/@AriseAbility";
    }
    return formatQrPayload(qrKind, qrFields);
  }, [
    isDynamicMode,
    isLinearMode,
    selectedDynamic,
    linearTab,
    linearBatchInput,
    linearValue,
    qrTab,
    qrTemplateKind,
    qrTemplateFields,
    qrBatchInput,
    qrKind,
    qrFields,
  ]);

  const activeDesign: BarcodeDesignConfig = isDynamicMode
    ? selectedDynamic?.design ?? qrDesign
    : isLinearMode
      ? linearDesign
      : qrDesign;

  const updateDesign = (
    updater:
      | Partial<BarcodeDesignConfig>
      | ((prev: BarcodeDesignConfig) => BarcodeDesignConfig),
  ) => {
    const apply = (prev: BarcodeDesignConfig): BarcodeDesignConfig =>
      typeof updater === "function" ? updater(prev) : { ...prev, ...updater };

    if (isDynamicMode && selectedDynamic) {
      const targetId = selectedDynamic.id;
      setDynamicRecords((prev) =>
        prev.map((rec) =>
          rec.id === targetId
            ? {
                ...rec,
                updatedAt: new Date().toISOString(),
                design: apply(rec.design),
              }
            : rec,
        ),
      );
    } else if (isLinearMode) {
      setLinearDesign((prev) => apply(prev));
    } else {
      setQrDesign((prev) => apply(prev));
    }
  };

  const resetDesign = () => {
    updateDesign(() => cloneDefaultDesign());
    showToast("Reset style to default");
  };

  const renderResult = useMemo(
    () =>
      buildBarcodeSvg(
        activeKind,
        activePayload,
        activeLinearFormat,
        activeDesign,
        isDynamicMode ? "dyn" : isLinearMode ? "lin" : "qr",
      ),
    [activeKind, activePayload, activeLinearFormat, activeDesign, isDynamicMode, isLinearMode],
  );

  const previewDataUri = useMemo(
    () => svgToDataUri(renderResult.svgString),
    [renderResult.svgString],
  );

  const scannability = useMemo(
    () => evaluateScannability(activeDesign, activeKind === "qr"),
    [activeDesign, activeKind],
  );

  const openInQrStudio = (payload: string) => {
    if (/^https?:\/\//i.test(payload.trim())) {
      setQrKind("url");
      setQrFields((prev) => ({ ...prev, url: payload.trim() }));
    } else {
      setQrKind("text");
      setQrFields((prev) => ({ ...prev, text: payload }));
    }
    setQrTab("standard");
    onSelectSection?.("barcode_qr");
    showToast("Loaded into QR Codes");
  };

  const openInLinearStudio = (format: LinearBarcodeFormat, value: string) => {
    setLinearFormat(format);
    setLinearValue(value);
    setLinearTab("single");
    onSelectSection?.("barcode_linear");
    showToast(`Loaded into ${format}`);
  };

  const updateDynamicRecord = (
    id: string,
    patch: Partial<DynamicCodeRecord>,
  ) => {
    setDynamicRecords((prev) =>
      prev.map((rec) =>
        rec.id === id
          ? { ...rec, ...patch, updatedAt: new Date().toISOString() }
          : rec,
      ),
    );
  };

  const addDynamicRecord = (kind: "qr" | "linear") => {
    const next = createDynamicRecord(kind, dynamicRecords.length + 1);
    setDynamicRecords((prev) => [next, ...prev]);
    setSelectedDynamicId(next.id);
    showToast(`Created ${next.name}`);
  };

  const duplicateDynamicRecord = (id: string) => {
    const orig = dynamicRecords.find((r) => r.id === id);
    if (!orig) return;
    const copy = createDynamicRecord(orig.kind, dynamicRecords.length + 1);
    const merged: DynamicCodeRecord = {
      ...orig,
      id: copy.id,
      name: `${orig.name} Copy`,
      slug: copy.slug,
      testScans: 0,
      createdAt: copy.createdAt,
      updatedAt: copy.updatedAt,
      design: {
        ...orig.design,
        bodyFill: { ...orig.design.bodyFill },
        eyeOuterFill: { ...orig.design.eyeOuterFill },
        eyeInnerFill: { ...orig.design.eyeInnerFill },
        cornerColors: { ...orig.design.cornerColors },
        bgFill: { ...orig.design.bgFill },
      },
    };
    setDynamicRecords((prev) => [merged, ...prev]);
    setSelectedDynamicId(merged.id);
    showToast(`Duplicated ${orig.name}`);
  };

  const deleteDynamicRecord = (id: string) => {
    if (dynamicRecords.length <= 1) {
      showToast("Keep at least one dynamic barcode in the registry", "info");
      return;
    }
    const nextList = dynamicRecords.filter((r) => r.id !== id);
    setDynamicRecords(nextList);
    if (selectedDynamicId === id) {
      setSelectedDynamicId(nextList[0]?.id ?? "");
    }
    showToast("Removed dynamic barcode");
  };

  const handleUploadLogo = (file: File) => {
    if (!file.type.startsWith("image/")) {
      showToast("Please select a PNG, JPG, WEBP, or SVG image", "error");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      showToast("Logo image must be smaller than 3 MB", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateDesign((prev) => ({
          ...prev,
          logoDataUrl: reader.result as string,
          logoPreset: "none",
          ecc: prev.ecc === "L" || prev.ecc === "M" ? "H" : prev.ecc,
        }));
        showToast("Logo added (error correction set to H for safe scans)");
      }
    };
    reader.onerror = () => {
      showToast("Could not read this image file", "error");
    };
    reader.readAsDataURL(file);
  };

  const handleExportSingle = async () => {
    if (!renderResult.valid || !renderResult.svgString) {
      showToast(renderResult.error || "Enter valid content first", "error");
      return;
    }
    if (!outputDir) {
      showToast("Choose a save folder in the top bar first", "error");
      return;
    }
    setIsExporting(true);
    try {
      const bytes = await renderSvgToBytes(renderResult.svgString, exportFormat, exportSize);
      const stem = isDynamicMode
        ? `dynamic_${selectedDynamic?.slug || "code"}`
        : activeKind === "qr"
          ? `qr_${qrTab === "templates" ? qrTemplateKind : qrKind}`
          : `barcode_${activeLinearFormat.toLowerCase()}`;
      const savedPath = await saveToolFile(outputDir, {
        name: `${stem}.${exportFormat}`,
        bytes,
      });
      onFeedback?.("success");
      showToast(`Saved ${savedPath.split(/[\\/]/).pop()}`);
    } catch (err) {
      onFeedback?.("failed");
      showToast(friendlyError(err), "error");
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportBatchZip = async () => {
    const rawBatch = isLinearMode ? linearBatchInput : qrBatchInput;
    const batchKind: "qr" | "linear" = isLinearMode ? "linear" : "qr";
    const items = rawBatch
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 100);
    if (!items.length) {
      showToast("Enter at least one line to export", "error");
      return;
    }
    if (!outputDir) {
      showToast("Choose a save folder in the top bar first", "error");
      return;
    }
    setIsExporting(true);
    try {
      const zip = new JSZip();
      let exported = 0;
      for (let i = 0; i < items.length; i += 1) {
        const res = buildBarcodeSvg(
          batchKind,
          items[i],
          linearFormat,
          activeDesign,
          `b${i}`,
        );
        if (!res.valid || !res.svgString) continue;
        const bytes = await renderSvgToBytes(res.svgString, exportFormat, exportSize);
        const safe =
          items[i].replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 28) || `item_${i + 1}`;
        zip.file(`${String(i + 1).padStart(2, "0")}_${safe}.${exportFormat}`, bytes);
        exported += 1;
      }
      if (!exported) {
        throw new Error("None of the entered lines were valid for the selected format.");
      }
      const zipBytes = await zip.generateAsync({ type: "uint8array" });
      const prefix = isLinearMode ? "omnisave_1d_barcodes" : "omnisave_qr_codes";
      const savedPath = await saveToolFile(outputDir, {
        name: `${prefix}_${exported}.zip`,
        bytes: zipBytes,
      });
      onFeedback?.("success");
      showToast(`Saved ${exported} codes in ${savedPath.split(/[\\/]/).pop()}`);
    } catch (err) {
      onFeedback?.("failed");
      showToast(friendlyError(err), "error");
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyImage = async () => {
    if (!renderResult.valid || !renderResult.svgString) {
      showToast("No valid code to copy", "info");
      return;
    }
    try {
      const blob = await renderSvgToPngBlob(renderResult.svgString, Math.min(1024, exportSize));
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      showToast("Copied PNG image to clipboard");
    } catch {
      showToast("Image copy is not supported here. Use Copy SVG or Download.", "info");
    }
  };

  const handleCopySvg = async () => {
    if (!renderResult.valid || !renderResult.svgString) {
      showToast("No valid SVG to copy", "info");
      return;
    }
    try {
      await navigator.clipboard.writeText(renderResult.svgString);
      showToast("Copied SVG vector markup");
    } catch {
      showToast("Could not copy SVG markup", "error");
    }
  };

  const handleSaveRedirectFile = async (filename: string, content: string) => {
    if (!outputDir) {
      showToast("Choose a save folder in the top bar first", "error");
      return;
    }
    try {
      const bytes = new TextEncoder().encode(content);
      const savedPath = await saveToolFile(outputDir, { name: filename, bytes });
      onFeedback?.("success");
      showToast(`Saved ${savedPath.split(/[\\/]/).pop()}`);
    } catch (err) {
      onFeedback?.("failed");
      showToast(friendlyError(err), "error");
    }
  };

  const handleCopyText = async (text: string, label: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label}`);
    } catch {
      showToast(`Could not copy ${label}`, "error");
    }
  };

  const navigateSection = (section: NavSection) => {
    onSelectSection?.(section);
  };

  return {
    activeSection,
    isQrMode,
    isLinearMode,
    isDynamicMode,
    isToolsMode,
    isBatchMode,
    qrTab,
    setQrTab,
    linearTab,
    setLinearTab,
    dynamicTab,
    setDynamicTab,
    toolsTab,
    setToolsTab,
    qrKind,
    setQrKind,
    qrFields,
    setQrFields,
    qrTemplateKind,
    setQrTemplateKind,
    qrTemplateFields,
    setQrTemplateFields,
    qrBatchInput,
    setQrBatchInput,
    linearFormat,
    setLinearFormat,
    linearValue,
    setLinearValue,
    linearBatchInput,
    setLinearBatchInput,
    dynamicRecords,
    selectedDynamicId,
    setSelectedDynamicId,
    selectedDynamic,
    updateDynamicRecord,
    addDynamicRecord,
    duplicateDynamicRecord,
    deleteDynamicRecord,
    activeKind,
    activeLinearFormat,
    activePayload,
    activeDesign,
    updateDesign,
    resetDesign,
    renderResult,
    previewDataUri,
    scannability,
    exportFormat,
    setExportFormat,
    exportSize,
    setExportSize,
    isExporting,
    handleUploadLogo,
    handleExportSingle,
    handleExportBatchZip,
    handleCopyImage,
    handleCopySvg,
    handleSaveRedirectFile,
    handleCopyText,
    openInQrStudio,
    openInLinearStudio,
    navigateSection,
  };
}

export type BarcodeStudioState = ReturnType<typeof useBarcodeStudio>;
