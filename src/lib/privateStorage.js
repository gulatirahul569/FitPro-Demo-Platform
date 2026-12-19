import {
  putPrivateR2Object,
  getPrivateR2ObjectStream,
  deletePrivateR2Object,
  privateR2ObjectExists,
} from "@/lib/r2";
import { validatePrivateUpload, buildPrivateBlobPath } from "@/lib/fileValidation";
import { createFileRecord } from "@/lib/models/file";

/**
 * Validates and uploads a sensitive file to the private Cloudflare R2 bucket
 * and persists metadata in the `files` collection. Never exposes a public URL.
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
  { blobPut } = {}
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

  const key = buildPrivateBlobPath({ folder, ext: validation.ext });

  if (typeof blobPut === "function") {
    await blobPut(key, buffer, {
      access: "private",
      addRandomSuffix: false,
      contentType: validation.contentType,
    });
  } else {
    await putPrivateR2Object({
      key,
      body: buffer,
      contentType: validation.contentType,
      metadata: {
        ownerid: String(ownerId || ""),
        ownertype: String(ownerType || ""),
        owneruserid: ownerUserId ? String(ownerUserId) : "",
        kind: String(kind || category),
        uploadedby: String(uploadedBy || "system"),
      },
    });
  }

  const record = await createFileRecord({
    ownerId,
    ownerType,
    ownerUserId,
    kind: kind || category,
    blobPath: key,
    blobUrl: key,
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
 * Streams a private file from Cloudflare R2 for authenticated download via /api/files/[id].
 */
export async function getPrivateFileStream(fileDoc, { blobGet } = {}) {
  const key = fileDoc?.blobPath || fileDoc?.storagePath || fileDoc?.blobUrl;
  if (!key) return null;

  if (typeof blobGet === "function") {
    const result = await blobGet(key, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    return {
      stream: result.stream,
      contentType:
        result.blob?.contentType || fileDoc.contentType || "application/octet-stream",
      size: result.blob?.size || fileDoc.size,
    };
  }

  const result = await getPrivateR2ObjectStream(key);
  if (!result) return null;

  return {
    stream: result.stream,
    contentType:
      fileDoc.contentType || result.contentType || "application/octet-stream",
    size: result.size ?? fileDoc.size,
  };
}

export async function deletePrivateFileBlob(fileDoc, { blobDel } = {}) {
  const key = fileDoc?.blobPath || fileDoc?.storagePath || fileDoc?.blobUrl;
  if (!key) return;

  if (typeof blobDel === "function") {
    await blobDel(key);
    return;
  }

  await deletePrivateR2Object(key);
}

export const deletePrivateFile = deletePrivateFileBlob;

export async function privateFileExists(fileDoc) {
  const key = fileDoc?.blobPath || fileDoc?.storagePath || fileDoc?.blobUrl;
  if (!key) return false;
  return privateR2ObjectExists(key);
}
