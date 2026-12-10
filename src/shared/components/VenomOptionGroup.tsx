import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
  ready: boolean;
}

interface VenomOptionGroupProps {
  activeKey: string;
  className?: string;
  pillRadiusClass?: string;
  blobClassName?: string;
  /** Optional ink color; changes blend while the blob flows to the new option. */
  blobColor?: string;
  children: (register: (key: string) => (el: HTMLButtonElement | null) => void) => ReactNode;
}

/**
 * Renders a two-blob SVG gooey metaball ("Venom" liquid ink) layer behind option buttons
 * so the active background organically stretches off the old button and pours into the new one.
 */
export function VenomOptionGroup({
  activeKey,
  className = "",
  pillRadiusClass = "rounded-xl",
  blobClassName = "bg-[#0F0F0F] dark:bg-white",
  blobColor,
  children,
}: VenomOptionGroupProps) {
  const rawId = useId();
  const filterId = `venom-goo-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const prevKeyRef = useRef<string>(activeKey);
  const leadRef = useRef<HTMLSpanElement | null>(null);
  const tailRef = useRef<HTMLSpanElement | null>(null);
  const prevRef = useRef<{ rect: Rect; color?: string } | null>(null);

  const [rect, setRect] = useState<Rect>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    ready: false,
  });

  const measure = useCallback(() => {
    const el = buttonRefs.current[activeKey];
    const container = containerRef.current;
    if (!el || !container) return null;
    const elRect = el.getBoundingClientRect();
    const cRect = container.getBoundingClientRect();
    const next: Rect = {
      left: elRect.left - cRect.left + container.scrollLeft,
      top: elRect.top - cRect.top + container.scrollTop,
      width: elRect.width,
      height: elRect.height,
      ready: true,
    };
    setRect(next);
    return next;
  }, [activeKey]);

  useLayoutEffect(() => {
    const keyChanged = prevKeyRef.current !== activeKey;
    prevKeyRef.current = activeKey;
    const next = measure();
    const prev = prevRef.current;
    if (!next) return;
    prevRef.current = { rect: next, color: blobColor };

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!keyChanged || !prev || reduceMotion || !leadRef.current || !tailRef.current) return;

    const box = (r: Pick<Rect, "left" | "top" | "width" | "height">) => ({
      transform: `translate3d(${r.left}px, ${r.top}px, 0)`,
      width: `${r.width}px`,
      height: `${r.height}px`,
    });
    const from = prev.rect;
    const withColor = (frame: Keyframe, color?: string) =>
      prev.color && blobColor ? { ...frame, backgroundColor: color } : frame;

    // Lead blob: stretches across both options (thinning like pulled ink), then snaps into the new one.
    const spanLeft = Math.min(from.left, next.left);
    const spanRight = Math.max(from.left + from.width, next.left + next.width);
    const thinH = Math.min(from.height, next.height) * 0.78;
    const midTop = (from.top + next.top) / 2 + (Math.max(from.height, next.height) - thinH) / 2;
    leadRef.current.getAnimations().forEach((a) => a.cancel());
    leadRef.current.animate(
      [
        withColor({ ...box(from), offset: 0 }, prev.color),
        withColor({ ...box({ left: spanLeft, top: midTop, width: spanRight - spanLeft, height: thinH }), offset: 0.42 }, blobColor),
        withColor({ ...box(next), offset: 1 }, blobColor),
      ],
      { duration: 640, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );

    // Tail blob: keeps the old color, turns translucent and drips over late to form the liquid bridge.
    const midW = Math.min(from.width, next.width) * 0.55;
    tailRef.current.getAnimations().forEach((a) => a.cancel());
    tailRef.current.animate(
      [
        withColor({ ...box(from), opacity: 0.9, offset: 0 }, prev.color),
        withColor(
          {
            ...box({
              left: (from.left + from.width / 2 + next.left + next.width / 2) / 2 - midW / 2,
              top: midTop,
              width: midW,
              height: thinH,
            }),
            opacity: 0.45,
            offset: 0.55,
          },
          prev.color,
        ),
        withColor({ ...box(next), opacity: 1, offset: 1 }, blobColor),
      ],
      { duration: 860, delay: 70, fill: "backwards", easing: "cubic-bezier(0.32, 1.12, 0.38, 1)" },
    );
  }, [activeKey, measure, blobColor]);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const next = measure();
      if (next && prevRef.current) prevRef.current.rect = next;
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [measure]);

  const register = useCallback(
    (key: string) => (el: HTMLButtonElement | null) => {
      buttonRefs.current[key] = el;
    },
    [],
  );

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* SVG gooey metaball filter for organic liquid-ink stretching */}
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
        <defs>
          <filter id={filterId}>
            <feGaussianBlur in="SourceGraphic" stdDeviation="6.5" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      {/* Gooey liquid-ink layer behind button text */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 overflow-visible"
        style={{ filter: `url(#${filterId})` }}
      >
        {/* Lead symbiote blob: only animates when user clicks a different option */}
        <span
          ref={leadRef}
          className={`absolute left-0 top-0 ${pillRadiusClass} ${blobClassName} ${
            !rect.ready
              ? "opacity-0"
              : ""
          }`}
          style={{
            width: `${rect.width}px`,
            height: `${rect.height}px`,
            transform: `translate3d(${rect.left}px, ${rect.top}px, 0)`,
            backgroundColor: blobColor,
          }}
        />

        {/* Trailing symbiote blob: pulls away slower to create the liquid Venom bridge */}
        <span
          ref={tailRef}
          className={`absolute left-0 top-0 ${pillRadiusClass} ${blobClassName} ${
            !rect.ready
              ? "opacity-0"
              : ""
          }`}
          style={{
            width: `${rect.width}px`,
            height: `${rect.height}px`,
            transform: `translate3d(${rect.left}px, ${rect.top}px, 0)`,
            backgroundColor: blobColor,
          }}
        />
      </div>

      {children(register)}
    </div>
  );
}
