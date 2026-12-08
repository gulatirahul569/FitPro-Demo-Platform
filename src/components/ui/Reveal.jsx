"use client";

import { useEffect, useRef, useState } from "react";

export default function Reveal({ children, delay = 0, className = "" }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Skip animation for users who prefer reduced motion or elements already in/near view
    const rect = el.getBoundingClientRect();
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      rect.top <= window.innerHeight + 180
    ) {
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting ||
          entry.boundingClientRect.top <= window.innerHeight + 180
        ) {
          setVisible(true);
          observer.disconnect(); // animate once, then stop observing
        }
      },
      { threshold: 0, rootMargin: "200px 0px 200px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: visible ? `${Math.min(delay, 240)}ms` : "0ms" }}
      className={`transition-[opacity,transform] duration-500 ease-out ${
        visible
          ? "translate-y-0 opacity-100"
          : "translate-y-4 opacity-0 will-change-[opacity,transform]"
      } ${className}`}
    >
      {children}
    </div>
  );
}