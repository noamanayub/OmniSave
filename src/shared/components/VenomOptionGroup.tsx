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
  children,
}: VenomOptionGroupProps) {
  const rawId = useId();
  const filterId = `venom-goo-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const prevKeyRef = useRef<string>(activeKey);
  const [shouldAnimate, setShouldAnimate] = useState(false);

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
    if (!el || !container) return;
    const elRect = el.getBoundingClientRect();
    const cRect = container.getBoundingClientRect();
    setRect({
      left: elRect.left - cRect.left + container.scrollLeft,
      top: elRect.top - cRect.top + container.scrollTop,
      width: elRect.width,
      height: elRect.height,
      ready: true,
    });
  }, [activeKey]);

  useLayoutEffect(() => {
    const keyChanged = prevKeyRef.current !== activeKey;
    prevKeyRef.current = activeKey;
    setShouldAnimate(keyChanged);
    measure();
  }, [activeKey, measure]);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setShouldAnimate(false);
      measure();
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
          className={`absolute left-0 top-0 ${pillRadiusClass} ${blobClassName} ${
            !rect.ready
              ? "opacity-0"
              : shouldAnimate
                ? "transition-[transform,width,height] duration-[560ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                : "transition-none"
          }`}
          style={{
            width: `${rect.width}px`,
            height: `${rect.height}px`,
            transform: `translate3d(${rect.left}px, ${rect.top}px, 0)`,
          }}
        />

        {/* Trailing symbiote blob: pulls away slower to create the liquid Venom bridge */}
        <span
          className={`absolute left-0 top-0 ${pillRadiusClass} ${blobClassName} ${
            !rect.ready
              ? "opacity-0"
              : shouldAnimate
                ? "transition-[transform,width,height] duration-[780ms] delay-[65ms] ease-[cubic-bezier(0.32,1.12,0.38,1)]"
                : "transition-none"
          }`}
          style={{
            width: `${rect.width}px`,
            height: `${rect.height}px`,
            transform: `translate3d(${rect.left}px, ${rect.top}px, 0)`,
          }}
        />
      </div>

      {children(register)}
    </div>
  );
}
