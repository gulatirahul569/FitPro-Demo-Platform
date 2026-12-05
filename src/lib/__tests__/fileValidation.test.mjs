import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_PRIVATE_FILE_BYTES,
  validatePrivateUpload,
  buildPrivateBlobPath,
} from "../fileValidation.js";

const PDF_BYTES = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n", "utf8");
const JPG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ZIP_BYTES = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);

test("validatePrivateUpload accepts valid PDF, JPG, PNG and ZIP for matching categories", () => {
  assert.equal(
    validatePrivateUpload({ filename: "cv.pdf", contentType: "application/pdf", buffer: PDF_BYTES, category: "resume" }).ok,
    true
  );
  assert.equal(
    validatePrivateUpload({ filename: "selfie.jpg", contentType: "image/jpeg", buffer: JPG_BYTES, category: "selfie" }).ok,
    true
  );
  assert.equal(
    validatePrivateUpload({ filename: "cert.png", contentType: "image/png", buffer: PNG_BYTES, category: "certificate" }).ok,
    true
  );
  const zipRes = validatePrivateUpload({
    filename: "offline.zip",
    contentType: "application/x-zip-compressed",
    buffer: ZIP_BYTES,
    category: "aadhaar",
  });
  assert.equal(zipRes.ok, true);
  assert.equal(zipRes.contentType, "application/zip");
});

test("validatePrivateUpload rejects mismatched extension, spoofed magic bytes, and oversized files", () => {
  assert.equal(
    validatePrivateUpload({ filename: "cv.jpg", contentType: "application/pdf", buffer: PDF_BYTES, category: "resume" }).ok,
    false
  );
  assert.equal(
    validatePrivateUpload({ filename: "fake.pdf", contentType: "application/pdf", buffer: JPG_BYTES, category: "resume" }).ok,
    false
  );
  assert.equal(
    validatePrivateUpload({ filename: "selfie.pdf", contentType: "application/pdf", buffer: PDF_BYTES, category: "selfie" }).ok,
    false
  );
  assert.equal(
    validatePrivateUpload({
      filename: "big.pdf",
      contentType: "application/pdf",
      size: MAX_PRIVATE_FILE_BYTES + 1,
      category: "document",
    }).ok,
    false
  );
  assert.equal(
    validatePrivateUpload({
      filename: "empty.pdf",
      contentType: "application/pdf",
      buffer: Buffer.alloc(0),
      category: "document",
    }).ok,
    false
  );
});

test("buildPrivateBlobPath ignores client filename and produces random private path", () => {
  const a = buildPrivateBlobPath({ folder: "aadhaar", ext: "zip" });
  const b = buildPrivateBlobPath({ folder: "aadhaar", ext: "zip" });
  assert.match(a, /^private\/aadhaar\/[0-9a-f]{32}\.zip$/);
  assert.notEqual(a, b);
});
