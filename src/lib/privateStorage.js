import { put, get, del } from "@vercel/blob";
import { validatePrivateUpload, buildPrivateBlobPath } from "@/lib/fileValidation";
import { createFileRecord } from "@/lib/models/file";

function getPrivateBlobToken() {
  return process.env.BLOB_PRIVATE_READ_WRITE_TOKEN || "";
}

/**
 * Validates and uploads a sensitive file to the dedicated private Vercel Blob store
 * and persists metadata in the `files` collection. Never exposes the raw blob URL.
 */
export async function uploadPrivateFile(
  {
    buffer,
    filename,
    contentType,
    category = "document",
    folder = "docs",
    ownerId,
    ownerType,
    ownerUserId = null,
    kind,
    uploadedBy = "system",
  },
  { blobPut = put } = {}
) {
  const validation = validatePrivateUpload({
    filename,
    contentType,
    size: buffer?.byteLength ?? buffer?.length,
    buffer,
    category,
  });

  if (!validation.ok) {
    const err = new Error(validation.error);
    err.code = "INVALID_UPLOAD";
    throw err;
  }

  const token = getPrivateBlobToken();
  if (!token && blobPut === put) {
    const err = new Error("Private file storage is not configured.");
    err.code = "STORAGE_NOT_CONFIGURED";
    throw err;
  }

  const blobPath = buildPrivateBlobPath({ folder, ext: validation.ext });

  const blob = await blobPut(blobPath, buffer, {
    access: "private",
    addRandomSuffix: false,
    contentType: validation.contentType,
    token,
  });

  const record = await createFileRecord({
    ownerId,
    ownerType,
    ownerUserId,
    kind: kind || category,
    blobPath: blob?.pathname || blobPath,
    blobUrl: blob?.url || blobPath,
    contentType: validation.contentType,
    size: validation.size,
    ext: validation.ext,
    uploadedBy,
  });

  return {
    fileId: record.fileId,
    kind: record.kind,
    contentType: record.contentType,
    size: record.size,
    uploadedAt: record.uploadedAt,
  };
}

/**
 * Streams a private file from Vercel Blob using `access: "private"`.
 */
export async function getPrivateFileStream(fileDoc, { blobGet = get } = {}) {
  if (!fileDoc) return null;

  const token = getPrivateBlobToken();
  if (!token && blobGet === get) {
    const err = new Error("Private file storage is not configured.");
    err.code = "STORAGE_NOT_CONFIGURED";
    throw err;
  }

  const target = fileDoc.blobPath || fileDoc.blobUrl;
  const result = await blobGet(target, {
    access: "private",
    token,
  });

  if (!result || result.statusCode !== 200 || !result.stream) {
    return null;
  }

  return {
    stream: result.stream,
    contentType: result.blob?.contentType || fileDoc.contentType || "application/octet-stream",
    size: result.blob?.size || fileDoc.size,
  };
}

export async function deletePrivateFileBlob(fileDoc, { blobDel = del } = {}) {
  if (!fileDoc) return;
  const token = getPrivateBlobToken();
  if (!token && blobDel === del) return;
  const target = fileDoc.blobUrl || fileDoc.blobPath;
  if (!target) return;
  await blobDel(target, { token });
}
