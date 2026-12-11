import { getDb } from "@/lib/db";
import { ObjectId } from "mongodb";
import bcrypt from "bcryptjs";

let indexesReady = false;

async function getCol() {
  const db = await getDb();
  const col = db.collection("users");
  if (!indexesReady) {
    indexesReady = true;
    try {
      await col.createIndex({ email: 1 }, { unique: true });
    } catch (error) {
      console.error("User index creation failed:", error);
    }
  }
  return col;
}

export async function getUserByEmail(email) {
  const col = await getCol();

  return col.findOne({
    email: String(email || "").trim().toLowerCase(),
  });
}

export async function getUserById(id) {
  if (!ObjectId.isValid(id)) return null;
  const col = await getCol();

  return col.findOne({
    _id: new ObjectId(id),
  });
}

export async function createUser({
  name,
  email,
  hashedPassword,
  role = "user",
}) {
  const col = await getCol();
  const normalizedEmail = String(email || "").trim().toLowerCase();

  const existing = await getUserByEmail(normalizedEmail);

  if (existing) {
    throw new Error("A user with this email already exists.");
  }

  try {
    const result = await col.insertOne({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role,

      // Optional profile fields
      phone: "",
      profileImage: "",
      bio: "",
      location: "",

      createdAt: new Date(),
    });

    return result.insertedId;
  } catch (err) {
    if (err?.code === 11000) {
      throw new Error("A user with this email already exists.");
    }
    throw err;
  }
}

export async function updateUserProfile(userId, data) {
  if (!ObjectId.isValid(userId)) return null;
  const col = await getCol();

  const allowedFields = {
    name: data.name,
    phone: data.phone,
    profileImage: data.profileImage,
    bio: data.bio,
    location: data.location,
  };

  // Remove undefined values
  Object.keys(allowedFields).forEach((key) => {
    if (allowedFields[key] === undefined) {
      delete allowedFields[key];
    }
  });

  const result = await col.findOneAndUpdate(
    {
      _id: new ObjectId(userId),
    },
    {
      $set: {
        ...allowedFields,
        updatedAt: new Date(),
      },
    },
    {
      returnDocument: "after",
    }
  );

  return result;
}

export async function getAllUsers() {
  const col = await getCol();
  return col.find({}).sort({ createdAt: -1 }).toArray();
}

export async function setUserRole(userId, role) {
  if (!ObjectId.isValid(userId)) return null;
  const col = await getCol();

  const result = await col.findOneAndUpdate(
    { _id: new ObjectId(userId) },
    { $set: { role, updatedAt: new Date() } },
    { returnDocument: "after" }
  );

  return result;
}

export async function getUserSettings(userId) {
  if (!ObjectId.isValid(userId)) return null;
  const col = await getCol();

  const user = await col.findOne(
    { _id: new ObjectId(userId) },
    { projection: { password: 0 } } // never fetch the password hash here
  );

  if (!user) return null;

  return {
    name: user.name,
    email: user.email,
    emailNotifications:
      user.settings?.emailNotifications ?? user.emailNotifications ?? true,
    bookingNotifications:
      user.settings?.bookingNotifications ?? user.bookingNotifications ?? true,
    trainingNotifications:
      user.settings?.trainingNotifications ?? user.trainingNotifications ?? true,
  };
}

export async function updateNotificationSettings(userId, prefs) {
  if (!ObjectId.isValid(userId)) return null;
  const col = await getCol();

  const setFields = { updatedAt: new Date() };
  if (typeof prefs?.emailNotifications === "boolean") {
    setFields["settings.emailNotifications"] = prefs.emailNotifications;
    setFields.emailNotifications = prefs.emailNotifications;
  }
  if (typeof prefs?.bookingNotifications === "boolean") {
    setFields["settings.bookingNotifications"] = prefs.bookingNotifications;
    setFields.bookingNotifications = prefs.bookingNotifications;
  }
  if (typeof prefs?.trainingNotifications === "boolean") {
    setFields["settings.trainingNotifications"] = prefs.trainingNotifications;
    setFields.trainingNotifications = prefs.trainingNotifications;
  }

  await col.updateOne(
    { _id: new ObjectId(userId) },
    { $set: setFields }
  );

  return getUserSettings(userId);
}

export async function changePassword(userId, currentPassword, newPassword) {
  if (!ObjectId.isValid(userId)) {
    throw new Error("User not found.");
  }
  const col = await getCol();

  const user = await col.findOne({
    _id: new ObjectId(userId),
  });

  if (!user) {
    throw new Error("User not found.");
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);

  if (!isMatch) {
    throw new Error("Current password is incorrect.");
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  await col.updateOne(
    { _id: new ObjectId(userId) },
    { $set: { password: hashedPassword, updatedAt: new Date() } }
  );

  return true;
}

export async function findUserByEmailForAssignment(email) {
  const col = await getCol();
  return col.findOne(
    { email: String(email || "").trim().toLowerCase() },
    { projection: { password: 0 } }
  );
}