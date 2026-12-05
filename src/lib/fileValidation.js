import { randomBytes } from "crypto";

// Maximum private file upload size: 4 MB (Vercel request body limit is ~4.5 MB).
export const MAX_PRIVATE_FILE_BYTES = 4 * 1024 * 1024;

export const ALLOWED_UPLOAD_TYPES = {
  "application/pdf": { ext: "pdf", exts: ["pdf"], kindGroup: "doc" },
  "image/jpeg": { ext: "jpg", exts: ["jpg", "jpeg"], kindGroup: "image" },
  "image/png": { ext: "png", exts: ["png"], kindGroup: "image" },
  "image/webp": { ext: "webp", exts: ["webp"], kindGroup: "image" },
  "application/zip": { ext: "zip", exts: ["zip"], kindGroup: "zip" },
  "application/x-zip-compressed": { ext: "zip", exts: ["zip"], kindGroup: "zip" },
};

export const UPLOAD_CATEGORY_RULES = {
  aadhaar: ["application/zip", "application/x-zip-compressed"],
  resume: ["application/pdf"],
  selfie: ["image/jpeg", "image/png", "image/webp"],
  certificate: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  police: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  document: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  aadhaar_photo: ["image/jpeg", "image/png", "image/webp"],
};

export function extractExtension(filename) {
  const raw = String(filename || "").trim().toLowerCase();
  const idx = raw.lastIndexOf(".");
  if (idx <= 0 || idx === raw.length - 1) return "";
  return raw.slice(idx + 1).replace(/[^a-z0-9]/g, "");
}

export function hasMatchingMagicBytes(buffer, ext) {
  if (!buffer || buffer.length < 4) return false;
  const b = buffer instanceof Uint8Array ? buffer : Buffer.from(buffer);

  switch (ext) {
    case "pdf":
      return b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46; // %PDF
    case "jpg":
    case "jpeg":
      return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    case "png":
      return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
    case "webp":
      return (
        b.length >= 12 &&
        b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && // RIFF
        b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50   // WEBP
      );
    case "zip":
      return b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05) && (b[3] === 0x04 || b[3] === 0x06);
    default:
      return false;
  }
}

/**
 * Validates file upload size, MIME type, filename extension, and magic bytes.
 * Returns { ok: true, ext, contentType, size } or { ok: false, error }.
 */
export function validatePrivateUpload({
  filename,
  contentType,
  size,
  buffer,
  category = "document",
}) {
  const allowedMimes = UPLOAD_CATEGORY_RULES[category];
  if (!allowedMimes) {
    return { ok: false, error: "Unsupported upload category." };
  }

  const normalizedMime = String(contentType || "").split(";")[0].trim().toLowerCase();
  const mimeRule = ALLOWED_UPLOAD_TYPES[normalizedMime];
  if (!mimeRule || !allowedMimes.includes(normalizedMime)) {
    return {
      ok: false,
      error:
        category === "aadhaar"
          ? "Please upload an Aadhaar Offline e-KYC ZIP file."
          : category === "resume"
            ? "Resume must be a PDF file."
            : category === "selfie"
              ? "Selfie must be a JPG, PNG, or WebP image."
              : "Only PDF, JPG, PNG, or WebP files are allowed.",
    };
  }

  const ext = extractExtension(filename);
  if (!ext || !mimeRule.exts.includes(ext)) {
    return {
      ok: false,
      error: "File extension does not match the file type.",
    };
  }

  const byteLen = buffer ? buffer.byteLength ?? buffer.length : Number(size || 0);
  if (!Number.isFinite(byteLen) || byteLen <= 0) {
    return { ok: false, error: "The uploaded file is empty." };
  }

  if (byteLen > MAX_PRIVATE_FILE_BYTES) {
    return { ok: false, error: "File is too large. Maximum size is 4 MB." };
  }

  if (buffer && !hasMatchingMagicBytes(buffer, mimeRule.ext)) {
    return { ok: false, error: "File contents do not match the selected file format." };
  }

  return {
    ok: true,
    ext: mimeRule.ext,
    contentType: normalizedMime === "application/x-zip-compressed" ? "application/zip" : normalizedMime,
    size: byteLen,
  };
}

/**
 * Generates an unpredictable random path inside the private blob store,
 * never incorporating the client-supplied filename.
 */
export function buildPrivateBlobPath({ folder = "docs", ext }) {
  const safeFolder = String(folder || "docs")
    .toLowerCase()
    .replace(/[^a-z0-9/_-]+/g, "")
    .replace(/^\/+|\/+$/g, "") || "docs";
  const safeExt = String(ext || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
  return `private/${safeFolder}/${randomBytes(16).toString("hex")}.${safeExt}`;
}
