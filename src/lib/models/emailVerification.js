import { createHash, randomBytes } from "crypto";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db";
import { getUserById } from "@/lib/models/user";

const TTL_MS = 60 * 60 * 1000; // 1 hour
const hash = (token) => createHash("sha256").update(String(token)).digest("hex");

export async function createEmailToken(userId) {
  const token = randomBytes(32).toString("hex");
  const db = await getDb();
  await db.collection("users").updateOne(
    { _id: new ObjectId(userId) },
    { $set: { emailTokenHash: hash(token), emailTokenExpiresAt: new Date(Date.now() + TTL_MS) } }
  );
  return token;
}

// Works only for the same account that asked for the link.
export async function consumeEmailToken(userId, token) {
  const db = await getDb();
  const result = await db.collection("users").updateOne(
    { _id: new ObjectId(userId), emailTokenHash: hash(token), emailTokenExpiresAt: { $gt: new Date() } },
    { $set: { emailVerifiedAt: new Date() }, $unset: { emailTokenHash: "", emailTokenExpiresAt: "" } }
  );
  return result.modifiedCount === 1;
}

export async function hasVerifiedEmail(sessionUser) {
  if (sessionUser?.provider === "google") return true;
  const user = await getUserById(sessionUser?.id);
  return Boolean(user?.emailVerifiedAt);
}
