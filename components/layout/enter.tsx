"use client";

import { useLayoutEffect, useRef, type ComponentPropsWithoutRef, type CSSProperties, type ElementType, type ReactNode } from "react";

/** The same as `.enter` in globals.css. */
const TIMING = { duration: 750, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
const STEP = 80;

const waiting = new Map<Element, Animation>();
let observer: IntersectionObserver | null = null;

function play(element: Element) {
  observer?.unobserve(element);
  waiting.get(element)?.play();
  waiting.delete(element);
}

function watch(element: Element) {
  if (!observer) {
    // The room above the screen counts too, so a fast scroll never leaves a part it jumped over hidden.
    observer = new IntersectionObserver((entries) => entries.forEach((entry) => entry.isIntersecting && play(entry.target)), { rootMargin: "1000000px 0px -6% 0px" });
    // Paper has no scrolling: show everything.
    window.addEventListener("beforeprint", () => {
      for (const [element, animation] of waiting) {
        observer?.unobserve(element);
        animation.cancel();
      }
      waiting.clear();
    });
  }
  observer.observe(element);
}

type EnterProps<Tag extends ElementType> = {
  as?: Tag;
  /** Where it comes from. */
  from?: "below" | "left" | "right";
  /** Its place in a group. Later ones start a little later. */
  order?: number;
  className?: string;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<Tag>, "as" | "className" | "children" | "style">;

/**
 * An entrance for a part of a public page. What is on screen when the page opens comes in straight away, with CSS
 * alone. What is further down waits until it is scrolled to, then comes in once. Without JavaScript, or with reduced
 * motion, everything is simply there.
 */
export function Enter<Tag extends ElementType = "div">({ as, from = "below", order = 0, className = "", children, ...rest }: EnterProps<Tag>) {
  const Element: ElementType = as ?? "div";
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight) return;
    const start = getComputedStyle(element).getPropertyValue("--enter-from");
    const animation = element.animate([{ opacity: 0, transform: start }, { opacity: 1, transform: "none" }], { ...TIMING, delay: order * STEP, fill: "backwards" });
    animation.pause();
    waiting.set(element, animation);
    watch(element);
    return () => {
      observer?.unobserve(element);
      waiting.delete(element);
      animation.cancel();
    };
  }, [order]);

  return (
    <Element ref={ref} className={`enter enter-${from} ${className}`.trim()} style={{ "--order": order } as CSSProperties} {...rest}>
      {children}
    </Element>
  );
}
