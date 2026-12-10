import { useEffect, type RefObject } from "react";

/**
 * Adds silky 60fps damped inertia wheel scrolling to a scrollable container.
 * Mouse wheel steps glide smoothly with exponential easing; native trackpad
 * gestures and prefers-reduced-motion remain untouched.
 */
export function useSmoothScroll(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let targetTop = el.scrollTop;
    let currentTop = el.scrollTop;
    let rafId = 0;
    let animating = false;

    const animate = () => {
      const diff = targetTop - currentTop;
      if (Math.abs(diff) < 0.45) {
        currentTop = targetTop;
        el.scrollTop = targetTop;
        animating = false;
        return;
      }
      currentTop += diff * 0.14;
      el.scrollTop = currentTop;
      rafId = window.requestAnimationFrame(animate);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const maxScroll = el.scrollHeight - el.clientHeight;
      if (maxScroll <= 0) return;

      // Only intercept discrete mouse-wheel ticks; let pixel trackpads stay native
      const isTrackpad = e.deltaMode === 0 && Math.abs(e.deltaY) < 40;
      if (isTrackpad) return;

      e.preventDefault();
      if (!animating) {
        currentTop = el.scrollTop;
        targetTop = el.scrollTop;
      }

      const step = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY * 1.05;
      targetTop = Math.max(0, Math.min(maxScroll, targetTop + step));

      if (!animating) {
        animating = true;
        rafId = window.requestAnimationFrame(animate);
      }
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [ref]);
}
