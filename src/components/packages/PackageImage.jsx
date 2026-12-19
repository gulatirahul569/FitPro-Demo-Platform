import Image from "next/image";
import { Dumbbell } from "lucide-react";

// Fills its nearest `relative` parent. Next.js resizes and compresses the image
// and serves only the size the screen needs, based on the `sizes` prop.
//
// Pick a `variant` that matches how wide the image really renders. This is what
// removes the "fill + sizes" console warning and keeps downloads small.
//
//   full     -> edge-to-edge image (full-width hero background)
//   half     -> two-column section: half the screen on desktop, full on mobile
//   third    -> 3-column grid on desktop, 2 on tablet, 1 on mobile
//   quarter  -> 4-column grid on desktop, 2 on tablet
//
// Need something custom? Pass `sizes` and it overrides the variant.
const SIZES = {
  full: "100vw",
  half: "(min-width: 768px) 50vw, 100vw",
  third: "(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw",
  quarter: "(min-width: 1024px) 25vw, (min-width: 768px) 50vw, 100vw",
};

// Tiny dark placeholder shown instantly while the real image loads, so the
// slot never looks empty or "pops in" late. Works on server and client.
const BLUR_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 5'>" +
  "<filter id='b' color-interpolation-filters='sRGB'><feGaussianBlur stdDeviation='1'/></filter>" +
  "<rect width='8' height='5' fill='#0f172a'/>" +
  "<rect x='1' y='1' width='6' height='3' fill='#1e293b' filter='url(#b)'/>" +
  "</svg>";
const BLUR_DATA_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(BLUR_SVG)}`;

const ALLOWED_IMAGE_HOSTS = [
  "images.pexels.com",
  "images.unsplash.com",
];

function normalizeImageSrc(src) {
  if (!src || typeof src !== "string") return { src: "", optimizable: false };
  if (src.startsWith("/")) return { src, optimizable: true };

  try {
    const url = new URL(src);
    if (url.protocol !== "https:") return { src, optimizable: false };

    if (url.hostname === "images.pexels.com" && !url.search) {
      url.search = "?auto=compress&cs=tinysrgb&w=1200";
    }

    const isAllowed =
      ALLOWED_IMAGE_HOSTS.includes(url.hostname) ||
      url.hostname.endsWith(".r2.dev") ||
      url.hostname.endsWith(".public.blob.vercel-storage.com");

    return { src: url.toString(), optimizable: isAllowed };
  } catch {
    return { src, optimizable: false };
  }
}

export default function PackageImage({
  src,
  alt,
  className = "",
  variant = "half",
  sizes,
  priority = false, // true for above-the-fold images (hero) so they load first
  loading,
  quality = 75,
}) {
  if (!src) {
    return (
      <div
        className={`flex items-center justify-center bg-white/5 text-white/20 ${className}`}
      >
        <Dumbbell size={40} />
      </div>
    );
  }

  const normalized = normalizeImageSrc(src);
  const effectiveLoading = loading ?? (priority ? "eager" : "lazy");

  if (!normalized.optimizable) {
    return (
      // Fallback for unconfigured external hostnames (e.g. arbitrary user/trainer photo URLs)
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={normalized.src}
        alt={alt}
        loading={effectiveLoading}
        decoding="async"
        className={`absolute inset-0 h-full w-full object-cover ${className}`}
      />
    );
  }

  return (
    <Image
      src={normalized.src}
      alt={alt}
      fill
      sizes={sizes || SIZES[variant] || SIZES.half}
      quality={quality}
      priority={priority}
      loading={effectiveLoading}
      placeholder="blur"
      blurDataURL={BLUR_DATA_URL}
      className={`object-cover ${className}`}
    />
  );
}