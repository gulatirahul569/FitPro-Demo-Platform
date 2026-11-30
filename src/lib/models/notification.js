import { getDb } from "@/lib/db";
import { ObjectId } from "mongodb";

// In-app notifications (the bell icon).
//
//   {
//     _id, type, title, body, href,
//     userId?: string   // for one person (a trainer, for example)
//     role?: string     // for everyone with that role ("sales" or "admin"): a team inbox
//     readBy: [userId], // who has already seen it (matters for the team inbox)
//     hiddenBy: [userId], // who deleted it from their own bell (team inbox only)
//     createdAt
//   }
//
// Exactly one of userId / role is set. A person sees:
//   - notifications addressed to their userId
//   - for sales and admin: notifications addressed to their role
// Deleting: a personal notification is removed for real. A team notification is only
// hidden for the person who deleted it, so one sales person clearing their bell does not
// remove the alert for the rest of the team.
// Notifications are deleted automatically after 60 days.

const UNREAD_WINDOW_DAYS = 30;
const TTL_SECONDS = 60 * 24 * 60 * 60;

const plain = (doc) => (doc ? JSON.parse(JSON.stringify(doc)) : null);

let indexesReady = false;

async function getCol() {
  const db = await getDb();
  const col = db.collection("notifications");

  if (!indexesReady) {
    indexesReady = true;
    try {
      await col.createIndex({ userId: 1, createdAt: -1 });
      await col.createIndex({ role: 1, createdAt: -1 });
      await col.createIndex({ createdAt: 1 }, { expireAfterSeconds: TTL_SECONDS });
    } catch (error) {
      console.error("Notification index creation failed:", error);
    }
  }

  return col;
}

// Which notifications may this signed-in person be addressed by?
function audienceFilter(user) {
  const or = [{ userId: String(user.id) }];

  if (user.role === "sales" || user.role === "admin") {
    or.push({ role: user.role });
  }

  return or;
}

// What the person actually sees: their audience, minus what they deleted.
function visibleFilter(user) {
  return { $or: audienceFilter(user), hiddenBy: { $ne: String(user.id) } };
}

export async function createNotification({ userId, role, type, title, body = "", href = "" }) {
  if ((!userId && !role) || (userId && role)) {
    throw new Error("A notification needs either a userId or a role.");
  }

  if (!title) throw new Error("A notification needs a title.");

  const col = await getCol();

  const doc = {
    type: type || "info",
    title: String(title).slice(0, 140),
    body: String(body).slice(0, 300),
    href: String(href).slice(0, 200),
    readBy: [],
    hiddenBy: [],
    createdAt: new Date(),
  };

  if (userId) doc.userId = String(userId);
  else doc.role = role;

  await col.insertOne(doc);
}

export async function listNotifications(user, { limit = 20 } = {}) {
  const col = await getCol();

  const docs = await col
    .find(visibleFilter(user))
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

  // Never send other people's ids to the browser.
  return plain(docs).map(({ readBy, hiddenBy, userId, role, ...rest }) => ({
    ...rest,
    unread: !(readBy || []).includes(String(user.id)),
  }));
}

export async function countUnread(user) {
  const col = await getCol();

  const since = new Date(Date.now() - UNREAD_WINDOW_DAYS * 24 * 60 * 60 * 1000);

  return col.countDocuments({
    ...visibleFilter(user),
    readBy: { $ne: String(user.id) },
    createdAt: { $gte: since },
  });
}

// { all: true } marks everything read; { id } marks one. Only the person's own
// notifications can be touched (the audience filter is part of every update).
export async function markRead(user, { id, all } = {}) {
  const col = await getCol();
  const me = String(user.id);

  if (all) {
    await col.updateMany(
      { $or: audienceFilter(user), readBy: { $ne: me } },
      { $addToSet: { readBy: me } }
    );

    return true;
  }

  if (!id || !ObjectId.isValid(id)) return false;

  const result = await col.updateOne(
    { _id: new ObjectId(id), $or: audienceFilter(user) },
    { $addToSet: { readBy: me } }
  );

  return result.matchedCount > 0;
}

// Delete one notification from this person's bell.
export async function deleteNotification(user, id) {
  if (!id || !ObjectId.isValid(id)) return false;

  const col = await getCol();
  const me = String(user.id);

  const doc = await col.findOne({ _id: new ObjectId(id), $or: audienceFilter(user) });

  if (!doc) return false;

  if (doc.userId === me) {
    await col.deleteOne({ _id: doc._id, userId: me });
  } else {
    await col.updateOne({ _id: doc._id }, { $addToSet: { hiddenBy: me } });
  }

  return true;
}

// Clear this person's whole bell.
export async function deleteAllNotifications(user) {
  const col = await getCol();
  const me = String(user.id);

  await col.deleteMany({ userId: me });

  if (user.role === "sales" || user.role === "admin") {
    await col.updateMany(
      { role: user.role, hiddenBy: { $ne: me } },
      { $addToSet: { hiddenBy: me } }
    );
  }

  return true;
}
