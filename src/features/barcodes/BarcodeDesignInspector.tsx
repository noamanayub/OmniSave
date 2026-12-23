import { useRef, useState } from "react";
import { Frame, Image as ImageIcon, Palette, Shapes, Trash2, Upload } from "lucide-react";

import { VenomOptionGroup } from "../../shared/components/VenomOptionGroup";
import type {
  ColorFill,
  ColorZoneKey,
  FillMode,
  FrameStyle,
  GradientKind,
  LinearBarShape,
  LogoPresetId,
  LogoShape,
  QrEccLevel,
  QrEyeDotShape,
  QrEyeFrameShape,
  QrModuleShape,
} from "./barcodeTypes";
import type { BarcodeStudioState } from "./useBarcodeStudio";

type InspectorTab = "shapes" | "colors" | "logo" | "frame";

const QUICK_PALETTE = [
  "#0F172A",
  "#E11D2E",
  "#2563EB",
  "#059669",
  "#7C3AED",
  "#D97706",
  "#DB2777",
  "#0891B2",
  "#FFFFFF",
];

const QR_MODULE_SHAPES: Array<{ id: QrModuleShape; label: string }> = [
  { id: "square", label: "Square" },
  { id: "rounded", label: "Rounded" },
  { id: "dots", label: "Dots" },
  { id: "bubbles", label: "Bubbles" },
  { id: "classy", label: "Classy" },
  { id: "diamond", label: "Diamond" },
  { id: "star", label: "Star" },
  { id: "bars_vertical", label: "Vertical Bars" },
];

const QR_EYE_FRAMES: Array<{ id: QrEyeFrameShape; label: string }> = [
  { id: "square", label: "Square" },
  { id: "rounded", label: "Rounded" },
  { id: "extra_rounded", label: "Soft" },
  { id: "circle", label: "Circle" },
  { id: "leaf", label: "Leaf" },
];

const QR_EYE_DOTS: Array<{ id: QrEyeDotShape; label: string }> = [
  { id: "square", label: "Square" },
  { id: "rounded", label: "Rounded" },
  { id: "circle", label: "Circle" },
  { id: "diamond", label: "Diamond" },
  { id: "leaf", label: "Leaf" },
];

const LINEAR_SHAPES: Array<{ id: LinearBarShape; label: string }> = [
  { id: "sharp", label: "Sharp" },
  { id: "rounded", label: "Rounded" },
  { id: "pill", label: "Pill" },
  { id: "bubbles", label: "Bubbles" },
  { id: "wave", label: "Wave" },
];

const LOGO_PRESETS: Array<{ id: LogoPresetId; label: string }> = [
  { id: "none", label: "None" },
  { id: "omnisave", label: "OmniSave" },
  { id: "youtube", label: "YouTube" },
  { id: "instagram", label: "Instagram" },
  { id: "wifi", label: "Wi-Fi" },
  { id: "link", label: "Link" },
  { id: "mail", label: "Mail" },
  { id: "phone", label: "Phone" },
  { id: "pin", label: "Location" },
];

const FRAME_STYLES: Array<{ id: FrameStyle; label: string }> = [
  { id: "none", label: "None" },
  { id: "card", label: "Card" },
  { id: "pill_bottom", label: "Pill Bottom" },
  { id: "pill_top", label: "Pill Top" },
  { id: "ticket", label: "Ticket" },
  { id: "border_glow", label: "Glow Border" },
];

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-subtle)] px-2.5 py-1.5">
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#0F172A"}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          aria-label={label}
          className="h-6 w-6 cursor-pointer rounded-md border-0 bg-transparent p-0"
        />
        <span className="text-[10.5px] font-bold text-[var(--text-primary)]">{label}</span>
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-[74px] rounded-md bg-[var(--surface-card)] px-2 py-0.5 text-center font-mono text-[10.5px] font-semibold text-[var(--text-primary)] outline-none"
      />
    </div>
  );
}

function PillChoice({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl px-2.5 py-1.5 text-[10.5px] font-bold transition active:scale-95 ${
        active
          ? "bg-[#0F0F0F] text-white shadow-sm dark:bg-white dark:text-[#0F0F0F]"
          : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
      }`}
    >
      {label}
    </button>
  );
}

export function BarcodeDesignInspector({ studio }: { studio: BarcodeStudioState }) {
  const { activeDesign, activeKind, updateDesign, handleUploadLogo } = studio;
  const [tab, setTab] = useState<InspectorTab>("shapes");
  const [colorZone, setColorZone] = useState<ColorZoneKey>("body");
  const fileRef = useRef<HTMLInputElement | null>(null);

  const isQr = activeKind === "qr";

  const zoneOptions: Array<{ id: ColorZoneKey; label: string }> = isQr
    ? [
        { id: "body", label: "Body" },
        { id: "eyeOuter", label: "Eye Outer" },
        { id: "eyeInner", label: "Eye Inner" },
        { id: "background", label: "Background" },
      ]
    : [
        { id: "body", label: "Bars" },
        { id: "eyeOuter", label: "Guards & Text" },
        { id: "background", label: "Background" },
      ];

  const effectiveZone: ColorZoneKey =
    !isQr && colorZone === "eyeInner" ? "eyeOuter" : colorZone;

  const activeFill: ColorFill =
    effectiveZone === "body"
      ? activeDesign.bodyFill
      : effectiveZone === "eyeOuter"
        ? activeDesign.eyeOuterFill
        : effectiveZone === "eyeInner"
          ? activeDesign.eyeInnerFill
          : activeDesign.bgFill;

  const patchFill = (patch: Partial<ColorFill>) => {
    updateDesign((prev) => {
      if (effectiveZone === "body") return { ...prev, bodyFill: { ...prev.bodyFill, ...patch } };
      if (effectiveZone === "eyeOuter") {
        return { ...prev, eyeOuterFill: { ...prev.eyeOuterFill, ...patch } };
      }
      if (effectiveZone === "eyeInner") {
        return { ...prev, eyeInnerFill: { ...prev.eyeInnerFill, ...patch } };
      }
      return { ...prev, bgFill: { ...prev.bgFill, ...patch } };
    });
  };

  return (
    <section className="flex flex-col gap-3 rounded-[22px] bg-[var(--surface-card)] p-4 shadow-[0_12px_28px_rgba(15,15,15,0.06)]">
      <VenomOptionGroup
        activeKey={tab}
        pillRadiusClass="rounded-xl"
        className="grid grid-cols-4 gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1"
      >
        {(register) =>
          (
            [
              { id: "shapes", label: "Shapes", icon: Shapes },
              { id: "colors", label: "Colors", icon: Palette },
              { id: "logo", label: "Logo", icon: ImageIcon },
              { id: "frame", label: "Frame", icon: Frame },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const selected = tab === item.id;
            return (
              <button
                key={item.id}
                ref={register(item.id)}
                type="button"
                onClick={() => setTab(item.id)}
                className="flex items-center justify-center gap-1 rounded-xl py-1.5 text-[10.5px] font-bold"
              >
                <span
                  className={`relative z-20 flex items-center gap-1 transition-colors duration-300 ${
                    selected
                      ? "text-white dark:text-[#0F0F0F]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-3 w-3 shrink-0" strokeWidth={2} />
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })
        }
      </VenomOptionGroup>

      {tab === "shapes" && isQr && (
        <div className="flex flex-col gap-3.5">
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Module & Bubble Design
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {QR_MODULE_SHAPES.map((s) => (
                <PillChoice
                  key={s.id}
                  label={s.label}
                  active={activeDesign.moduleShape === s.id}
                  onClick={() => updateDesign({ moduleShape: s.id })}
                />
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Corner Eye Frame
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {QR_EYE_FRAMES.map((s) => (
                <PillChoice
                  key={s.id}
                  label={s.label}
                  active={activeDesign.eyeFrameShape === s.id}
                  onClick={() => updateDesign({ eyeFrameShape: s.id })}
                />
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Corner Eye Pupil
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {QR_EYE_DOTS.map((s) => (
                <PillChoice
                  key={s.id}
                  label={s.label}
                  active={activeDesign.eyeDotShape === s.id}
                  onClick={() => updateDesign({ eyeDotShape: s.id })}
                />
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Error Correction
            </p>
            <VenomOptionGroup
              activeKey={activeDesign.ecc}
              pillRadiusClass="rounded-xl"
              className="grid grid-cols-4 gap-1.5"
            >
              {(register) =>
                (["L", "M", "Q", "H"] as QrEccLevel[]).map((level) => (
                  <button
                    key={level}
                    ref={register(level)}
                    type="button"
                    onClick={() => updateDesign({ ecc: level })}
                    className="rounded-xl bg-[var(--surface-subtle)] py-1.5 text-[11px] font-bold"
                  >
                    <span
                      className={`relative z-20 transition-colors ${
                        activeDesign.ecc === level
                          ? "text-white dark:text-[#0F0F0F]"
                          : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {level}
                    </span>
                  </button>
                ))
              }
            </VenomOptionGroup>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              <span>Quiet Zone Margin</span>
              <span className="tabular-nums text-[var(--text-primary)]">{activeDesign.quietZone}</span>
            </div>
            <input
              type="range"
              min={1}
              max={8}
              value={activeDesign.quietZone}
              onChange={(e) => updateDesign({ quietZone: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </div>
        </div>
      )}

      {tab === "shapes" && !isQr && (
        <div className="flex flex-col gap-3.5">
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Bar Style Shape
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {LINEAR_SHAPES.map((s) => (
                <PillChoice
                  key={s.id}
                  label={s.label}
                  active={activeDesign.linearBarShape === s.id}
                  onClick={() => updateDesign({ linearBarShape: s.id })}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              <span>Bar Height</span>
              <span className="tabular-nums text-[var(--text-primary)]">{activeDesign.linearHeight}px</span>
            </div>
            <input
              type="range"
              min={48}
              max={180}
              value={activeDesign.linearHeight}
              onChange={(e) => updateDesign({ linearHeight: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="flex cursor-pointer items-center justify-between rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
              <span>Show Human-Readable Text</span>
              <input
                type="checkbox"
                checked={activeDesign.linearShowText}
                onChange={(e) => updateDesign({ linearShowText: e.target.checked })}
                className="h-3.5 w-3.5 accent-[var(--accent)]"
              />
            </label>

            {activeDesign.linearShowText && (
              <div className="grid grid-cols-2 gap-1.5">
                <PillChoice
                  label="Text Below"
                  active={activeDesign.linearTextPos === "bottom"}
                  onClick={() => updateDesign({ linearTextPos: "bottom" })}
                />
                <PillChoice
                  label="Text Above"
                  active={activeDesign.linearTextPos === "top"}
                  onClick={() => updateDesign({ linearTextPos: "top" })}
                />
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-between rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
              <span>Accent Guard Bars</span>
              <input
                type="checkbox"
                checked={activeDesign.linearGuardAccent}
                onChange={(e) => updateDesign({ linearGuardAccent: e.target.checked })}
                className="h-3.5 w-3.5 accent-[var(--accent)]"
              />
            </label>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              <span>Quiet Zone Margin</span>
              <span className="tabular-nums text-[var(--text-primary)]">{activeDesign.quietZone}</span>
            </div>
            <input
              type="range"
              min={1}
              max={6}
              value={activeDesign.quietZone}
              onChange={(e) => updateDesign({ quietZone: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </div>
        </div>
      )}

      {tab === "colors" && (
        <div className="flex flex-col gap-3">
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Color Location
            </p>
            <div className={`grid gap-1.5 ${isQr ? "grid-cols-2" : "grid-cols-3"}`}>
              {zoneOptions.map((z) => (
                <PillChoice
                  key={z.id}
                  label={z.label}
                  active={effectiveZone === z.id}
                  onClick={() => setColorZone(z.id)}
                />
              ))}
            </div>
          </div>

          {effectiveZone === "background" && (
            <label className="flex cursor-pointer items-center justify-between rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
              <span>Transparent Background</span>
              <input
                type="checkbox"
                checked={activeDesign.bgTransparent}
                onChange={(e) => updateDesign({ bgTransparent: e.target.checked })}
                className="h-3.5 w-3.5 accent-[var(--accent)]"
              />
            </label>
          )}

          {isQr && (effectiveZone === "eyeOuter" || effectiveZone === "eyeInner") && (
            <label className="flex cursor-pointer items-center justify-between rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
              <span>Split 3 Corners Independently</span>
              <input
                type="checkbox"
                checked={activeDesign.splitThreeCorners}
                onChange={(e) => updateDesign({ splitThreeCorners: e.target.checked })}
                className="h-3.5 w-3.5 accent-[var(--accent)]"
              />
            </label>
          )}

          {isQr &&
          activeDesign.splitThreeCorners &&
          (effectiveZone === "eyeOuter" || effectiveZone === "eyeInner") ? (
            <div className="flex flex-col gap-2">
              <ColorField
                label="Top-Left Corner"
                value={activeDesign.cornerColors.topLeft}
                onChange={(hex) =>
                  updateDesign((prev) => ({
                    ...prev,
                    cornerColors: { ...prev.cornerColors, topLeft: hex },
                  }))
                }
              />
              <ColorField
                label="Top-Right Corner"
                value={activeDesign.cornerColors.topRight}
                onChange={(hex) =>
                  updateDesign((prev) => ({
                    ...prev,
                    cornerColors: { ...prev.cornerColors, topRight: hex },
                  }))
                }
              />
              <ColorField
                label="Bottom-Left Corner"
                value={activeDesign.cornerColors.bottomLeft}
                onChange={(hex) =>
                  updateDesign((prev) => ({
                    ...prev,
                    cornerColors: { ...prev.cornerColors, bottomLeft: hex },
                  }))
                }
              />
            </div>
          ) : effectiveZone === "background" && activeDesign.bgTransparent ? (
            <p className="rounded-xl bg-[var(--surface-subtle)] p-3 text-xs text-[var(--text-secondary)]">
              PNG and SVG exports keep full transparency. JPG falls back to white.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              <VenomOptionGroup
                activeKey={activeFill.mode}
                pillRadiusClass="rounded-xl"
                className="grid grid-cols-3 gap-1.5"
              >
                {(register) =>
                  (
                    [
                      { id: "solid", label: "Plain" },
                      { id: "gradient2", label: "2-Color" },
                      { id: "gradient3", label: "3-Color" },
                    ] as Array<{ id: FillMode; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      ref={register(m.id)}
                      type="button"
                      onClick={() => patchFill({ mode: m.id })}
                      className="rounded-xl bg-[var(--surface-subtle)] py-1.5 text-[10.5px] font-bold"
                    >
                      <span
                        className={`relative z-20 transition-colors ${
                          activeFill.mode === m.id
                            ? "text-white dark:text-[#0F0F0F]"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {m.label}
                      </span>
                    </button>
                  ))
                }
              </VenomOptionGroup>

              <ColorField
                label={activeFill.mode === "solid" ? "Color" : "Stop 1 (Start)"}
                value={activeFill.color1}
                onChange={(hex) => patchFill({ color1: hex })}
              />
              {activeFill.mode !== "solid" && (
                <ColorField
                  label={activeFill.mode === "gradient2" ? "Stop 2 (End)" : "Stop 2 (Mid)"}
                  value={activeFill.color2}
                  onChange={(hex) => patchFill({ color2: hex })}
                />
              )}
              {activeFill.mode === "gradient3" && (
                <ColorField
                  label="Stop 3 (End)"
                  value={activeFill.color3}
                  onChange={(hex) => patchFill({ color3: hex })}
                />
              )}

              {activeFill.mode !== "solid" && (
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["linear", "radial"] as GradientKind[]).map((kind) => (
                      <PillChoice
                        key={kind}
                        label={kind === "linear" ? "Linear Gradient" : "Radial Gradient"}
                        active={activeFill.gradientKind === kind}
                        onClick={() => patchFill({ gradientKind: kind })}
                      />
                    ))}
                  </div>
                  {activeFill.gradientKind === "linear" && (
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                        <span>Gradient Angle</span>
                        <span className="tabular-nums text-[var(--text-primary)]">{activeFill.angle} deg</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        value={activeFill.angle}
                        onChange={(e) => patchFill({ angle: Number(e.target.value) })}
                        className="w-full accent-[var(--accent)]"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {QUICK_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Use color ${hex}`}
                    onClick={() => patchFill({ color1: hex })}
                    className="h-5 w-5 rounded-full ring-1 ring-black/15 transition hover:scale-110"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "logo" && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadLogo(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F0F0F] px-3 py-2 text-[11px] font-bold text-white transition hover:bg-[#242424] active:scale-95 dark:bg-white dark:text-[#0F0F0F]"
            >
              <Upload className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Upload Custom Logo</span>
            </button>
            {(activeDesign.logoDataUrl || activeDesign.logoPreset !== "none") && (
              <button
                type="button"
                aria-label="Remove logo"
                onClick={() => updateDesign({ logoDataUrl: null, logoPreset: "none" })}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-red-500/12 text-red-600 transition hover:bg-red-500/20 dark:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            )}
          </div>

          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Built-in Vector Badges
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {LOGO_PRESETS.map((p) => (
                <PillChoice
                  key={p.id}
                  label={p.label}
                  active={!activeDesign.logoDataUrl && activeDesign.logoPreset === p.id}
                  onClick={() =>
                    updateDesign((prev) => ({
                      ...prev,
                      logoDataUrl: null,
                      logoPreset: p.id,
                      ecc:
                        p.id !== "none" && (prev.ecc === "L" || prev.ecc === "M")
                          ? "H"
                          : prev.ecc,
                    }))
                  }
                />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              <span>Logo Size</span>
              <span className="tabular-nums text-[var(--text-primary)]">{activeDesign.logoSizePct}%</span>
            </div>
            <input
              type="range"
              min={12}
              max={30}
              value={activeDesign.logoSizePct}
              onChange={(e) => updateDesign({ logoSizePct: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              <span>Logo Padding</span>
              <span className="tabular-nums text-[var(--text-primary)]">{activeDesign.logoPadding}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={14}
              value={activeDesign.logoPadding}
              onChange={(e) => updateDesign({ logoPadding: Number(e.target.value) })}
              className="w-full accent-[var(--accent)]"
            />
          </div>

          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Logo Shape Backdrop
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {(["none", "circle", "rounded", "square"] as LogoShape[]).map((shape) => (
                <PillChoice
                  key={shape}
                  label={shape[0].toUpperCase() + shape.slice(1)}
                  active={activeDesign.logoShape === shape}
                  onClick={() => updateDesign({ logoShape: shape })}
                />
              ))}
            </div>
          </div>

          <ColorField
            label="Backdrop Color"
            value={activeDesign.logoBg}
            onChange={(hex) => updateDesign({ logoBg: hex })}
          />

          {isQr && (
            <label className="flex cursor-pointer items-center justify-between rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
              <span>Excavate Modules Behind Logo</span>
              <input
                type="checkbox"
                checked={activeDesign.logoExcavate}
                onChange={(e) => updateDesign({ logoExcavate: e.target.checked })}
                className="h-3.5 w-3.5 accent-[var(--accent)]"
              />
            </label>
          )}
        </div>
      )}

      {tab === "frame" && (
        <div className="flex flex-col gap-3">
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              Scan Frame Style
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {FRAME_STYLES.map((f) => (
                <PillChoice
                  key={f.id}
                  label={f.label}
                  active={activeDesign.frameStyle === f.id}
                  onClick={() => updateDesign({ frameStyle: f.id })}
                />
              ))}
            </div>
          </div>

          {activeDesign.frameStyle !== "none" && (
            <>
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  Frame Caption Text
                </label>
                <input
                  type="text"
                  maxLength={28}
                  value={activeDesign.frameText}
                  onChange={(e) => updateDesign({ frameText: e.target.value })}
                  placeholder="SCAN ME"
                  className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] outline-none ring-1 ring-transparent transition focus:ring-[var(--accent)]/40"
                />
              </div>
              <ColorField
                label="Frame Background"
                value={activeDesign.frameBg}
                onChange={(hex) => updateDesign({ frameBg: hex })}
              />
              <ColorField
                label="Frame Text Color"
                value={activeDesign.frameTextColor}
                onChange={(hex) => updateDesign({ frameTextColor: hex })}
              />
            </>
          )}
        </div>
      )}
    </section>
  );
}
