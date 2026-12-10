import { useEffect, type RefObject } from "react";
import Lenis from "lenis";

/**
 * Attaches Lenis smooth scrolling to a dedicated scrollable container.
 * Uses the container's first child as the Lenis content element so dynamic
 * height changes and tab switches resize smoothly.
 */
export function useSmoothScroll(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const wrapper = ref.current;
    if (!wrapper) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const content = (wrapper.firstElementChild as HTMLElement | null) ?? wrapper;
    const lenis = new Lenis({
      wrapper,
      content,
      autoRaf: true,
      autoResize: true,
      smoothWheel: true,
      lerp: 0.1,
      wheelMultiplier: 1,
      touchMultiplier: 1.5,
    });

    return () => {
      lenis.destroy();
    };
  }, [ref]);
}
