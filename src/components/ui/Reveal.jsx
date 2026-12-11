"use client";

import { useEffect, useRef, useState } from "react";

export default function Reveal({ children, delay = 0, className = "" }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const revealIfNearViewport = () => {
      const rect = el.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 300) {
        setVisible(true);
        return true;
      }
      return false;
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }

    const raf = requestAnimationFrame(() => {
      revealIfNearViewport();
    });

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting ||
          entry.boundingClientRect.top <= window.innerHeight + 300
        ) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0, rootMargin: "350px 0px 350px 0px" }
    );

    observer.observe(el);

    const onScroll = () => {
      if (revealIfNearViewport()) {
        window.removeEventListener("scroll", onScroll);
        observer.disconnect();
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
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
