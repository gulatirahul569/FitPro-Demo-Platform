import { getDb } from "@/lib/db";
import { randomBytes } from "crypto";

const plain = (doc) => (doc ? JSON.parse(JSON.stringify(doc)) : null);

let indexesReady = false;

async function getCol() {
  const db = await getDb();
  const col = db.collection("files");

  if (!indexesReady) {
    indexesReady = true;
    try {
      await col.createIndex({ fileId: 1 }, { unique: true });
      await col.createIndex({ ownerId: 1, kind: 1 });
      await col.createIndex({ ownerUserId: 1 });
    } catch (error) {
      console.error("Files index creation failed:", error);
    }
  }

  return col;
}

export async function createFileRecord({
  ownerId,
  ownerType,
  ownerUserId = null,
  kind,
  blobPath,
  blobUrl,
  contentType,
  size,
  ext,
  uploadedBy = "system",
}) {
  const col = await getCol();
  const now = new Date();
  const fileId = `FILE-${randomBytes(8).toString("hex").toUpperCase()}`;

  const doc = {
    fileId,
    ownerId: String(ownerId),
    ownerType: String(ownerType),
    ownerUserId: ownerUserId ? String(ownerUserId) : null,
    kind: String(kind),
    blobPath,
    blobUrl,
    contentType,
    size: Number(size) || 0,
    ext: String(ext || ""),
    uploadedBy: String(uploadedBy),
    uploadedAt: now,
  };

  await col.insertOne(doc);
  return plain(doc);
}

export async function getFileById(fileId) {
  if (!fileId || typeof fileId !== "string") return null;
  const col = await getCol();
  return plain(await col.findOne({ fileId }));
}

export async function listFilesByOwner(ownerId, kind = "") {
  const col = await getCol();
  const filter = { ownerId: String(ownerId) };
  if (kind) filter.kind = kind;
  return plain(await col.find(filter).sort({ uploadedAt: -1 }).toArray());
}

export async function linkFilesToOwnerUser(ownerId, ownerUserId) {
  const col = await getCol();
  await col.updateMany(
    { ownerId: String(ownerId) },
    { $set: { ownerUserId: String(ownerUserId) } }
  );
}

/**
 * Determines whether the authenticated user may download a private file.
 * Admin: all files. Trainer / Customer: only their own files. Everyone else: false.
 */
export function canUserAccessFile(file, user, { customerOwnerIds = [] } = {}) {
  if (!file || !user?.id) return false;
  if (user.role === "admin") return true;

  const uid = String(user.id);
  if (user.role === "trainer") {
    return file.ownerUserId === uid || file.ownerId === uid;
  }

  if (user.role === "user") {
    if (file.ownerUserId === uid || file.ownerId === uid) return true;
    if (file.ownerType === "customer" && customerOwnerIds.includes(file.ownerId)) {
      return true;
    }
    return false;
  }

  return false;
}
