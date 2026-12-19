import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { extractExtension, hasMatchingMagicBytes } from "@/lib/fileValidation";
import {
  createPresignedPublicUploadUrl,
  putPublicR2Object,
} from "@/lib/r2";

const MAX_VIDEO_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB

const ALLOWED_PUBLIC_MEDIA = {
  mp4: { contentType: "video/mp4", maxBytes: MAX_VIDEO_UPLOAD_BYTES, kind: "video" },
  webm: { contentType: "video/webm", maxBytes: MAX_VIDEO_UPLOAD_BYTES, kind: "video" },
  mov: { contentType: "video/quicktime", maxBytes: MAX_VIDEO_UPLOAD_BYTES, kind: "video" },
  m4v: { contentType: "video/x-m4v", maxBytes: MAX_VIDEO_UPLOAD_BYTES, kind: "video" },
  jpg: { contentType: "image/jpeg", maxBytes: MAX_IMAGE_UPLOAD_BYTES, kind: "image" },
  jpeg: { contentType: "image/jpeg", maxBytes: MAX_IMAGE_UPLOAD_BYTES, kind: "image" },
  png: { contentType: "image/png", maxBytes: MAX_IMAGE_UPLOAD_BYTES, kind: "image" },
  webp: { contentType: "image/webp", maxBytes: MAX_IMAGE_UPLOAD_BYTES, kind: "image" },
};

function buildSafeKey(userId, rawFilename, ext) {
  const baseName = String(rawFilename || `upload.${ext}`)
    .split(/[\\/]/)
    .pop()
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 60);
  const suffix = randomBytes(4).toString("hex");
  return `public/trainer-videos/${userId}/${baseName || "upload"}-${suffix}.${ext}`;
}

async function readStreamWithLimit(body, maxBytes) {
  if (!body) return Buffer.alloc(0);
  const reader = body.getReader();
  const chunks = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new Error("FILE_TOO_LARGE");
    }
    chunks.push(Buffer.from(value));
  }

  return Buffer.concat(chunks, total);
}

export async function POST(request) {
  const session = await auth();

  if (!session?.user || (session.user.role !== "trainer" && session.user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const reqContentType = String(request.headers.get("content-type") || "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  // Direct presigned upload mode for large videos (> 4 MB bypasses Vercel API body limits)
  if (reqContentType === "application/json") {
    const body = await request.json().catch(() => null);
    const rawFilename = String(body?.filename || "");
    const size = Number(body?.size || 0);
    const ext = extractExtension(rawFilename);
    const rule = ALLOWED_PUBLIC_MEDIA[ext];

    if (!rawFilename || !rule) {
      return NextResponse.json(
        { error: "Only MP4, WebM, MOV, M4V videos or JPG, PNG, WebP thumbnails are allowed." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(size) || size <= 0 || size > rule.maxBytes) {
      return NextResponse.json(
        { error: `File exceeds the ${Math.round(rule.maxBytes / (1024 * 1024))} MB limit.` },
        { status: 400 }
      );
    }

    try {
      const key = buildSafeKey(session.user.id, rawFilename, ext);
      const presign = await createPresignedPublicUploadUrl({
        key,
        contentType: rule.contentType,
      });

      return NextResponse.json(presign);
    } catch (error) {
      console.error("R2 presign upload error:", error);
      return NextResponse.json({ error: "Upload setup failed." }, { status: 500 });
    }
  }

  const { searchParams } = new URL(request.url);
  const rawFilename = searchParams.get("filename");

  if (!rawFilename) {
    return NextResponse.json({ error: "Missing filename." }, { status: 400 });
  }

  const ext = extractExtension(rawFilename);
  const rule = ALLOWED_PUBLIC_MEDIA[ext];
  if (!rule) {
    return NextResponse.json(
      { error: "Only MP4, WebM, MOV, M4V videos or JPG, PNG, WebP thumbnails are allowed." },
      { status: 400 }
    );
  }

  if (
    reqContentType &&
    reqContentType !== "application/octet-stream" &&
    !reqContentType.startsWith(rule.kind === "video" ? "video/" : "image/")
  ) {
    return NextResponse.json(
      { error: "File Content-Type does not match the selected media extension." },
      { status: 400 }
    );
  }

  const declaredLen = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(declaredLen) && declaredLen > rule.maxBytes) {
    return NextResponse.json(
      { error: `File exceeds the ${Math.round(rule.maxBytes / (1024 * 1024))} MB limit.` },
      { status: 400 }
    );
  }

  let buffer;
  try {
    buffer = await readStreamWithLimit(request.body, rule.maxBytes);
  } catch (err) {
    if (err?.message === "FILE_TOO_LARGE") {
      return NextResponse.json(
        { error: `File exceeds the ${Math.round(rule.maxBytes / (1024 * 1024))} MB limit.` },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Invalid upload stream." }, { status: 400 });
  }

  if (buffer.length === 0) {
    return NextResponse.json({ error: "Uploaded file is empty." }, { status: 400 });
  }

  if (rule.kind === "image" && !hasMatchingMagicBytes(buffer, ext)) {
    return NextResponse.json(
      { error: "Image contents do not match the file extension." },
      { status: 400 }
    );
  }

  try {
    const key = buildSafeKey(session.user.id, rawFilename, ext);
    const { url } = await putPublicR2Object({
      key,
      body: buffer,
      contentType: rule.contentType,
    });

    return NextResponse.json({ url, key });
  } catch (error) {
    console.error("R2 video upload error:", error);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
