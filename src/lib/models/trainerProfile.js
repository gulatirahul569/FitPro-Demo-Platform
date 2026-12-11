import { getDb } from "@/lib/db";
import { FEATURES } from "@/lib/features";
import { maskAadhaarLast4 } from "@/lib/customerId";
import { verifyAndExtractAadhaarOffline } from "@/lib/aadhaarOffline";
import { validatePrivateUpload } from "@/lib/fileValidation";
import { uploadPrivateFile } from "@/lib/privateStorage";
import { writeAuditLog } from "@/lib/models/auditLog";
import { getComplianceSettings } from "@/lib/models/setting";
import { StageRuleError } from "@/lib/trainerStageRules";
import {
  checkTrainerSelectable,
  getTrainerEligibility,
} from "@/lib/trainerEligibility";
import {
  addDays,
  addMonths,
  applyStrikeToProfile,
  buildStrike,
  DOCUMENT_VALIDITY_MONTHS,
  evaluateTrainerCompliance,
  POLICE_WINDOW_DAYS,
  removeStrikeFromProfile,
} from "@/lib/trainerStrikeRules";
import {
  notifyListingDecision,
  notifyTrainerComplianceReminder,
  notifyTrainerDelistedWithActiveWork,
  notifyTrainerIdentityReviewed,
  notifyTrainerOnboardingSubmitted,
  notifyTrainerPoliceReviewed,
  notifyTrainerPoliceUploaded,
  notifyTrainerStrikeChanged,
} from "@/lib/notifications";

export const TRAINER_CONSENT_VERSION = "trainer-onboarding-v1";
export const TRAINER_CONSENT_TEXT =
  "I consent to KP WELLORA collecting and verifying my Aadhaar offline e-KYC data, live selfie, certificates, police clearance, emergency contact, and payout details for trainer onboarding and platform safety.";

const plain = (doc) => (doc ? JSON.parse(JSON.stringify(doc)) : null);

export class TrainerProfileRuleError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.name = "TrainerProfileRuleError";
    this.code = code;
    Object.assign(this, extra);
  }
}

export async function getTrainerProfile(userId) {
  const db = await getDb();
  return db.collection("trainerProfiles").findOne({ userId });
}

export async function getTrainerOnboardingStage(userId) {
  const db = await getDb();
  const doc = await db
    .collection("trainerProfiles")
    .findOne({ userId }, { projection: { onboardingStage: 1 } });
  return doc?.onboardingStage || null;
}

export async function upsertTrainerProfile(userId, data) {
  const db = await getDb();
  const existing = await getTrainerProfile(userId);

  const safeData = { ...data };
  // Never erase an already-stored DOB when a sanitized non-admin form submits blank DOB.
  if (!safeData.dob && existing?.dob) {
    delete safeData.dob;
  }

  await db.collection("trainerProfiles").updateOne(
    { userId },
    {
      $set: {
        ...safeData,
        userId,
        updatedAt: new Date(),
      },
      $setOnInsert: {
        strikes: [],
        remindersSent: [],
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );

  return getTrainerProfile(userId);
}

/**
 * Redacts sensitive personal fields outside admin responses.
 * Never returns raw DOB or Aadhaar digits to trainer, sales, user, or public responses.
 */
export function sanitizeTrainerProfileForRole(profile, role = "public") {
  if (!profile) return null;
  const p = plain(profile);
  const v = p.verification || {};
  const eligibility = getTrainerEligibility(p);

  if (role === "admin") {
    return {
      ...p,
      aadhaarMasked: v.aadhaarLast4 ? maskAadhaarLast4(v.aadhaarLast4) : "",
      eligibility,
    };
  }

  if (role === "trainer") {
    const cleanV = { ...v };
    delete cleanV.aadhaarLast4;
    delete cleanV.aadhaarDob;
    delete cleanV.aadhaarZipFileId;

    return {
      ...p,
      dob: undefined,
      hasDob: Boolean(p.dob),
      aadhaarMasked: v.aadhaarLast4 ? maskAadhaarLast4(v.aadhaarLast4) : "",
      verification: cleanV,
      eligibility,
    };
  }

  if (role === "sales") {
    return {
      _id: p._id,
      userId: p.userId,
      name: p.name,
      email: p.email,
      phone: p.phone,
      gender: p.gender || "",
      location: p.location || "",
      specialization: p.specialization || "",
      category: p.category || "",
      experience: p.experience || "",
      certification: p.certification || "",
      bio: p.bio || "",
      price: p.price || 0,
      profileImage: p.profileImage || "",
      languages: p.languages || [],
      areasServed: p.areasServed || [],
      schedule: p.schedule || getDefaultSchedule(),
      isListed: Boolean(p.isListed),
      onboardingStage: p.onboardingStage || "",
      suspendedAt: p.suspendedAt || null,
      isVerifiedTrainer: Boolean(eligibility.eligible),
      eligibility,
    };
  }

  // Public directory / trainer card view
  return {
    _id: p._id,
    userId: p.userId,
    name: p.name,
    gender: p.gender || "",
    location: p.location || "",
    specialization: p.specialization || "",
    category: p.category || "",
    experience: p.experience || "",
    certification: p.certification || "",
    bio: p.bio || "",
    price: p.price || 0,
    profileImage: p.profileImage || "",
    languages: p.languages || [],
    areasServed: p.areasServed || [],
    schedule: p.schedule || getDefaultSchedule(),
    isListed: Boolean(p.isListed),
    isVerifiedTrainer: Boolean(eligibility.eligible),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export async function getTrainerActiveWorkSummary(userId) {
  const db = await getDb();
  const uid = String(userId);
  const [upcomingCount, activePackagesCount] = await Promise.all([
    db.collection("demoBookings").countDocuments({
      trainerId: uid,
      status: { $in: ["Waiting for Trainer", "Waiting for Customer", "Confirmed", "Rescheduled"] },
    }),
    db.collection("enrollments").countDocuments({
      trainerId: uid,
      status: "Active",
    }),
  ]);
  return { upcomingCount, activePackagesCount };
}

export async function setProfileListingStatus(userId, isListed) {
  const db = await getDb();

  await db.collection("trainerProfiles").updateOne(
    { userId },
    {
      $set: {
        isListed,
        updatedAt: new Date(),
      },
    }
  );

  return getTrainerProfile(userId);
}

export async function listPublicTrainerProfiles() {
  const db = await getDb();

  const list = await db
    .collection("trainerProfiles")
    .find({ isListed: true })
    .sort({ updatedAt: -1 })
    .toArray();

  return list.filter((profile) => {
    if (profile.suspendedAt || profile.onboardingStage === "suspended") return false;
    if (FEATURES.trainerVerification) {
      return getTrainerEligibility(profile).eligible;
    }
    return true;
  });
}

/* --------------------------------
   TRAINER SCHEDULE
--------------------------------- */

export function getDefaultSchedule() {
  return {
    monday: { enabled: false, start: "", end: "" },
    tuesday: { enabled: false, start: "", end: "" },
    wednesday: { enabled: false, start: "", end: "" },
    thursday: { enabled: false, start: "", end: "" },
    friday: { enabled: false, start: "", end: "" },
    saturday: { enabled: false, start: "", end: "" },
    sunday: { enabled: false, start: "", end: "" },
  };
}

export async function getTrainerSchedule(userId) {
  const db = await getDb();

  const profile = await db.collection("trainerProfiles").findOne(
    { userId },
    { projection: { schedule: 1 } }
  );

  return profile?.schedule || getDefaultSchedule();
}

export async function updateTrainerSchedule(userId, schedule) {
  const db = await getDb();

  await db.collection("trainerProfiles").updateOne(
    { userId },
    {
      $set: {
        schedule,
        updatedAt: new Date(),
      },
      $setOnInsert: {
        userId,
      },
    },
    { upsert: true }
  );

  return schedule;
}

export async function getAllTrainerProfilesMap(projection = null) {
  const db = await getDb();
  const cursor = db.collection("trainerProfiles").find({});
  if (projection) cursor.project(projection);
  const profiles = await cursor.toArray();

  const map = new Map();
  profiles.forEach((p) => map.set(p.userId, p));
  return map;
}

export async function requestListing(userId) {
  const db = await getDb();
  const profile = await getTrainerProfile(userId);
  if (!profile) {
    throw new StageRuleError("NOT_FOUND", "Trainer profile not found.");
  }

  const selectable = checkTrainerSelectable(profile, {
    requireListed: false,
    enforceVerification: FEATURES.trainerVerification,
  });
  if (!selectable.ok) {
    throw new StageRuleError(
      "TRAINER_INELIGIBLE",
      selectable.reasons[0] || "Trainer is not eligible to request listing yet."
    );
  }

  const updateFields = {
    listingStatus: "pending",
    listingRequestedAt: new Date(),
    updatedAt: new Date(),
  };
  if (FEATURES.trainerVerification && profile.onboardingStage === "verified") {
    updateFields.onboardingStage = "listing_requested";
  }

  const result = await db.collection("trainerProfiles").findOneAndUpdate(
    { userId },
    { $set: updateFields },
    { returnDocument: "after" }
  );

  return result;
}

export async function unlistProfile(userId, { reason = "Trainer unlisted", actor = null } = {}) {
  const db = await getDb();
  const profile = await getTrainerProfile(userId);

  const updateFields = { isListed: false, updatedAt: new Date() };
  if (profile?.onboardingStage === "listed") {
    updateFields.onboardingStage = "verified";
  }

  const result = await db.collection("trainerProfiles").findOneAndUpdate(
    { userId },
    { $set: updateFields },
    { returnDocument: "after" }
  );

  if (result && profile?.isListed) {
    const work = await getTrainerActiveWorkSummary(userId);
    if (work.upcomingCount > 0 || work.activePackagesCount > 0) {
      await notifyTrainerDelistedWithActiveWork({
        profile: result,
        reason,
        ...work,
      });
    }
    if (actor) {
      await writeAuditLog({
        actor,
        action: "trainer.unlisted",
        targetType: "trainerProfile",
        targetId: userId,
        reason,
      });
    }
  }

  return result;
}

export async function republish(userId) {
  const db = await getDb();
  const profile = await getTrainerProfile(userId);
  if (!profile) return null;

  const selectable = checkTrainerSelectable(profile, {
    requireListed: false,
    enforceVerification: FEATURES.trainerVerification,
  });
  if (!selectable.ok) {
    throw new StageRuleError(
      "TRAINER_INELIGIBLE",
      selectable.reasons[0] || "Complete verification before republishing."
    );
  }

  const updateFields = { isListed: true, updatedAt: new Date() };
  if (FEATURES.trainerVerification && profile.onboardingStage === "verified") {
    updateFields.onboardingStage = "listed";
  }

  const result = await db.collection("trainerProfiles").findOneAndUpdate(
    { userId, listingStatus: "approved" },
    { $set: updateFields },
    { returnDocument: "after" }
  );

  return result;
}

export async function getPendingListingRequests() {
  const db = await getDb();
  return db
    .collection("trainerProfiles")
    .find({ listingStatus: "pending" })
    .sort({ listingRequestedAt: 1 })
    .toArray();
}

export async function reviewListingRequest(userId, decision, adminId, adminNote = "") {
  const db = await getDb();
  const profile = await getTrainerProfile(userId);
  if (!profile || profile.listingStatus !== "pending") return null;

  if (decision === "approved") {
    const selectable = checkTrainerSelectable(profile, {
      requireListed: false,
      enforceVerification: FEATURES.trainerVerification,
    });
    if (!selectable.ok) {
      throw new StageRuleError(
        "TRAINER_INELIGIBLE",
        selectable.reasons.join(" ") || "Trainer is not eligible to be listed."
      );
    }
  }

  const updateFields = {
    listingStatus: decision,
    isListed: decision === "approved",
    listingAdminNote: adminNote,
    listingReviewedAt: new Date(),
    listingReviewedBy: adminId,
    updatedAt: new Date(),
  };

  if (FEATURES.trainerVerification) {
    if (decision === "approved") {
      updateFields.onboardingStage = "listed";
    } else if (profile.onboardingStage === "listing_requested") {
      updateFields.onboardingStage = "verified";
    }
  }

  const result = await db.collection("trainerProfiles").findOneAndUpdate(
    { userId, listingStatus: "pending" },
    { $set: updateFields },
    { returnDocument: "after" }
  );

  if (result) {
    await notifyListingDecision({
      profile: result,
      approved: decision === "approved",
      adminNote,
    });
  }

  return result;
}

export async function countPendingListingRequests() {
  const db = await getDb();
  return db.collection("trainerProfiles").countDocuments({ listingStatus: "pending" });
}

export async function reapplyToGym(userId) {
  const db = await getDb();

  const result = await db.collection("trainerProfiles").findOneAndUpdate(
    { userId, gymStatus: "rejected" },
    { $set: { gymStatus: "pending", updatedAt: new Date() } },
    { returnDocument: "after" }
  );

  return result;
}

export function trainerOwnsProfile(userId, profileUserId) {
  return String(userId) === String(profileUserId);
}

/* -----------------------------------------------------
   PHASE 4: TRAINER ONBOARDING, VERIFICATION & COMPLIANCE
------------------------------------------------------ */

export async function saveTrainerAadhaarVerification(
  userId,
  { zipBuffer, filename, contentType, shareCode, fullName = "", dob = "" },
  { blobPut } = {}
) {
  const profile = await getTrainerProfile(userId);
  const nameToCompare = String(fullName || profile?.name || "").trim();
  const dobToCompare = String(dob || profile?.dob || "").trim();

  if (!nameToCompare) {
    throw new TrainerProfileRuleError("INVALID_INPUT", "Please enter your full name matching Aadhaar.");
  }
  if (!dobToCompare) {
    throw new TrainerProfileRuleError("INVALID_INPUT", "Please enter your date of birth matching Aadhaar.");
  }

  // Validate upload format & verify Aadhaar ZIP/XML BEFORE uploading blobs so invalid attempts do not leave orphan files
  const zipCheck = validatePrivateUpload({
    filename: filename || "aadhaar.zip",
    contentType: contentType || "application/zip",
    buffer: zipBuffer,
    category: "aadhaar",
  });
  if (!zipCheck.ok) {
    throw new TrainerProfileRuleError("INVALID_UPLOAD", zipCheck.error);
  }

  const extracted = await verifyAndExtractAadhaarOffline({
    zipBuffer,
    shareCode,
    formName: nameToCompare,
    formDob: dobToCompare,
  });

  const uploadOpts = blobPut ? { blobPut } : undefined;
  const uploadedZip = await uploadPrivateFile(
    {
      buffer: zipBuffer,
      filename: filename || "aadhaar.zip",
      contentType: contentType || "application/zip",
      category: "aadhaar",
      folder: "trainer-aadhaar",
      ownerId: userId,
      ownerType: "trainer",
      ownerUserId: userId,
      kind: "trainer_aadhaar_zip",
      uploadedBy: userId,
    },
    uploadOpts
  );

  let aadhaarPhotoFileId = profile?.verification?.aadhaarPhotoFileId || null;
  if (extracted.photoBuffer) {
    const uploadedPhoto = await uploadPrivateFile(
      {
        buffer: extracted.photoBuffer,
        filename: `aadhaar-photo.${extracted.photoExt || "jpg"}`,
        contentType: extracted.photoMime || "image/jpeg",
        category: "aadhaar_photo",
        folder: "trainer-aadhaar-photos",
        ownerId: userId,
        ownerType: "trainer",
        ownerUserId: userId,
        kind: "trainer_aadhaar_photo",
        uploadedBy: userId,
      },
      uploadOpts
    );
    aadhaarPhotoFileId = uploadedPhoto.fileId;
  }

  const now = new Date();
  const db = await getDb();
  const updated = await db.collection("trainerProfiles").findOneAndUpdate(
    { userId },
    {
      $set: {
        userId,
        name: profile?.name || nameToCompare,
        dob: dobToCompare,
        gender: profile?.gender || extracted.gender || "",
        "verification.aadhaarVerified": true,
        "verification.aadhaarLast4": extracted.aadhaarLast4,
        "verification.aadhaarName": extracted.name,
        "verification.aadhaarDob": extracted.dob,
        "verification.aadhaarGender": extracted.gender,
        "verification.aadhaarAddress": extracted.address,
        "verification.aadhaarPinCode": extracted.pinCode,
        "verification.aadhaarSignatureStatus": extracted.verification?.signatureStatus || "verified",
        "verification.aadhaarZipFileId": uploadedZip.fileId,
        "verification.aadhaarPhotoFileId": aadhaarPhotoFileId,
        "verification.aadhaarVerifiedAt": now,
        "verification.aadhaarRejectedReason": "",
        "verification.detailsMismatchFlagged": false,
        updatedAt: now,
      },
      $setOnInsert: {
        onboardingStage: "onboarding",
        isListed: false,
        strikes: [],
        remindersSent: [],
        createdAt: now,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  await writeAuditLog({
    actor: { id: userId, role: "trainer", name: nameToCompare },
    action: "trainer.aadhaar_verified",
    targetType: "trainerProfile",
    targetId: userId,
    meta: { aadhaarMasked: maskAadhaarLast4(extracted.aadhaarLast4), signatureStatus: extracted.verification?.signatureStatus },
  });

  return updated;
}

export async function saveTrainerSelfieUpload(
  userId,
  { buffer, filename, contentType },
  { blobPut } = {}
) {
  const uploadOpts = blobPut ? { blobPut } : undefined;
  const uploaded = await uploadPrivateFile(
    {
      buffer,
      filename: filename || "selfie.jpg",
      contentType: contentType || "image/jpeg",
      category: "selfie",
      folder: "trainer-selfies",
      ownerId: userId,
      ownerType: "trainer",
      ownerUserId: userId,
      kind: "trainer_selfie",
      uploadedBy: userId,
    },
    uploadOpts
  );

  const now = new Date();
  const db = await getDb();
  const updated = await db.collection("trainerProfiles").findOneAndUpdate(
    { userId },
    {
      $set: {
        "verification.selfieFileId": uploaded.fileId,
        "verification.selfieUploadedAt": now,
        "verification.selfieStatus": "pending",
        "verification.selfieRejectedReason": "",
        updatedAt: now,
      },
      $setOnInsert: {
        userId,
        onboardingStage: "onboarding",
        isListed: false,
        strikes: [],
        remindersSent: [],
        createdAt: now,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  await writeAuditLog({
    actor: { id: userId, role: "trainer" },
    action: "trainer.selfie_uploaded",
    targetType: "trainerProfile",
    targetId: userId,
    meta: { fileId: uploaded.fileId },
  });

  return updated;
}

export async function saveTrainerCertificateUploads(userId, files = [], { blobPut } = {}) {
  if (!files.length) {
    throw new TrainerProfileRuleError("NO_FILES", "Please choose at least one certificate file.");
  }
  const profile = await getTrainerProfile(userId);
  const existingIds = profile?.verification?.certificateFileIds || [];
  if (existingIds.length + files.length > 5) {
    throw new TrainerProfileRuleError("TOO_MANY_FILES", "Maximum 5 certificate files allowed.");
  }

  const uploadOpts = blobPut ? { blobPut } : undefined;
  const newIds = [];
  for (const file of files) {
    const uploaded = await uploadPrivateFile(
      {
        buffer: file.buffer,
        filename: file.filename || "certificate.pdf",
        contentType: file.contentType || "application/pdf",
        category: "certificate",
        folder: "trainer-certificates",
        ownerId: userId,
        ownerType: "trainer",
        ownerUserId: userId,
        kind: "trainer_certificate",
        uploadedBy: userId,
      },
      uploadOpts
    );
    newIds.push(uploaded.fileId);
  }

  const now = new Date();
  const db = await getDb();
  const updated = await db.collection("trainerProfiles").findOneAndUpdate(
    { userId },
    {
      $set: {
        "verification.certificateFileIds": [...existingIds, ...newIds],
        updatedAt: now,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  return updated;
}

export async function submitTrainerOnboarding(userId, { consentAccepted }) {
  if (!consentAccepted) {
    throw new TrainerProfileRuleError("CONSENT_REQUIRED", "Please accept the onboarding consent.");
  }

  const profile = await getTrainerProfile(userId);
  if (!profile) {
    throw new TrainerProfileRuleError("NOT_FOUND", "Complete your trainer profile first.");
  }

  const v = profile.verification || {};
  if (!v.aadhaarVerified) {
    throw new TrainerProfileRuleError("AADHAAR_REQUIRED", "Please verify your Aadhaar offline e-KYC first.");
  }
  if (!v.selfieFileId) {
    throw new TrainerProfileRuleError("SELFIE_REQUIRED", "Please upload your live selfie before submitting.");
  }

  const now = new Date();
  const db = await getDb();
  const updated = await db.collection("trainerProfiles").findOneAndUpdate(
    { userId },
    {
      $set: {
        onboardingStage: "onboarding_submitted",
        onboardingSubmittedAt: now,
        consentAt: profile.consentAt || now,
        consentVersion: TRAINER_CONSENT_VERSION,
        updatedAt: now,
      },
    },
    { returnDocument: "after" }
  );

  await writeAuditLog({
    actor: { id: userId, role: "trainer", name: profile.name || "" },
    action: "trainer.onboarding_submitted",
    targetType: "trainerProfile",
    targetId: userId,
  });

  await notifyTrainerOnboardingSubmitted({ profile: updated });
  return updated;
}

export async function saveTrainerPoliceUpload(
  userId,
  { buffer, filename, contentType },
  { blobPut } = {}
) {
  const uploadOpts = blobPut ? { blobPut } : undefined;
  const uploaded = await uploadPrivateFile(
    {
      buffer,
      filename: filename || "police-clearance.pdf",
      contentType: contentType || "application/pdf",
      category: "police",
      folder: "trainer-police",
      ownerId: userId,
      ownerType: "trainer",
      ownerUserId: userId,
      kind: "trainer_police",
      uploadedBy: userId,
    },
    uploadOpts
  );

  const now = new Date();
  const db = await getDb();
  const updated = await db.collection("trainerProfiles").findOneAndUpdate(
    { userId },
    {
      $set: {
        "verification.policeFileId": uploaded.fileId,
        "verification.policeUploadedAt": now,
        "verification.policeStatus": "pending",
        "verification.policeRejectedReason": "",
        updatedAt: now,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  await writeAuditLog({
    actor: { id: userId, role: "trainer", name: updated?.name || "" },
    action: "trainer.police_uploaded",
    targetType: "trainerProfile",
    targetId: userId,
    meta: { fileId: uploaded.fileId },
  });

  if (updated) {
    await notifyTrainerPoliceUploaded({ profile: updated });
  }

  return updated;
}

export async function reviewTrainerVerification(
  userId,
  { target, decision, reason = "", mismatch = false, admin }
) {
  const db = await getDb();
  const profile = await getTrainerProfile(userId);
  if (!profile) {
    throw new TrainerProfileRuleError("NOT_FOUND", "Trainer profile not found.");
  }

  const now = new Date();
  const v = profile.verification || {};

  if (target === "identity" || target === "selfie") {
    if (decision === "approved") {
      if (!v.aadhaarVerified || !v.selfieFileId) {
        throw new TrainerProfileRuleError(
          "MISSING_DOCS",
          "Aadhaar verification and selfie upload are required before identity approval."
        );
      }
      const nextVerifiedAt = v.verifiedAt || now;
      const nextPoliceDueAt = v.policeDueAt || addDays(nextVerifiedAt, POLICE_WINDOW_DAYS);
      const selfieExpiresAt = addMonths(now, DOCUMENT_VALIDITY_MONTHS);
      const nextStage = ["listed", "listing_requested"].includes(profile.onboardingStage)
        ? profile.onboardingStage
        : "verified";

      const updated = await db.collection("trainerProfiles").findOneAndUpdate(
        { userId },
        {
          $set: {
            onboardingStage: nextStage,
            "verification.verifiedAt": nextVerifiedAt,
            "verification.policeDueAt": nextPoliceDueAt,
            "verification.selfieStatus": "approved",
            "verification.selfieApprovedAt": now,
            "verification.selfieExpiresAt": selfieExpiresAt,
            "verification.selfieReviewedBy": admin.id,
            "verification.selfieRejectedReason": "",
            "verification.detailsMismatchFlagged": false,
            updatedAt: now,
          },
        },
        { returnDocument: "after" }
      );

      await writeAuditLog({
        actor: admin,
        action: "trainer.identity_approved",
        targetType: "trainerProfile",
        targetId: userId,
        meta: { selfieExpiresAt },
      });

      await notifyTrainerIdentityReviewed({ profile: updated, approved: true });
      return updated;
    }

    if (decision === "rejected") {
      const cleanReason = String(reason || "").trim() || "Identity or selfie verification rejected.";
      let nextProfile = {
        ...profile,
        onboardingStage: "onboarding",
        isListed: false,
        verification: {
          ...v,
          selfieStatus: "rejected",
          selfieApprovedAt: null,
          selfieExpiresAt: null,
          selfieRejectedReason: cleanReason,
          detailsMismatchFlagged: Boolean(mismatch),
        },
        updatedAt: now,
      };

      if (mismatch) {
        const strike = buildStrike({
          type: "details_mismatch",
          reason: cleanReason,
          actor: admin,
          now,
        });
        nextProfile = applyStrikeToProfile(nextProfile, strike, { now }).profile;
      }

      const updated = await db.collection("trainerProfiles").findOneAndUpdate(
        { userId },
        {
          $set: {
            onboardingStage: nextProfile.onboardingStage,
            isListed: false,
            verification: nextProfile.verification,
            strikes: nextProfile.strikes || [],
            updatedAt: now,
          },
        },
        { returnDocument: "after" }
      );

      await writeAuditLog({
        actor: admin,
        action: "trainer.identity_rejected",
        targetType: "trainerProfile",
        targetId: userId,
        reason: cleanReason,
        meta: { mismatch },
      });

      await notifyTrainerIdentityReviewed({ profile: updated, approved: false, reason: cleanReason });
      return updated;
    }
  }

  if (target === "police") {
    if (decision === "approved") {
      if (!v.policeFileId) {
        throw new TrainerProfileRuleError("MISSING_DOCS", "No police clearance document uploaded.");
      }
      const policeExpiresAt = addMonths(now, DOCUMENT_VALIDITY_MONTHS);
      const updated = await db.collection("trainerProfiles").findOneAndUpdate(
        { userId },
        {
          $set: {
            "verification.policeStatus": "approved",
            "verification.policeApprovedAt": now,
            "verification.policeExpiresAt": policeExpiresAt,
            "verification.policeReviewedBy": admin.id,
            "verification.policeRejectedReason": "",
            updatedAt: now,
          },
        },
        { returnDocument: "after" }
      );

      await writeAuditLog({
        actor: admin,
        action: "trainer.police_approved",
        targetType: "trainerProfile",
        targetId: userId,
        meta: { policeExpiresAt },
      });

      await notifyTrainerPoliceReviewed({ profile: updated, approved: true });
      return updated;
    }

    if (decision === "rejected") {
      const cleanReason = String(reason || "").trim() || "Police clearance document rejected.";
      const wasListed = Boolean(profile.isListed);
      const updated = await db.collection("trainerProfiles").findOneAndUpdate(
        { userId },
        {
          $set: {
            isListed: false,
            onboardingStage:
              profile.onboardingStage === "listed" ? "verified" : profile.onboardingStage,
            "verification.policeStatus": "rejected",
            "verification.policeApprovedAt": null,
            "verification.policeExpiresAt": null,
            "verification.policeRejectedReason": cleanReason,
            updatedAt: now,
          },
        },
        { returnDocument: "after" }
      );

      await writeAuditLog({
        actor: admin,
        action: "trainer.police_rejected",
        targetType: "trainerProfile",
        targetId: userId,
        reason: cleanReason,
      });

      if (wasListed) {
        const work = await getTrainerActiveWorkSummary(userId);
        await notifyTrainerDelistedWithActiveWork({ profile: updated, reason: cleanReason, ...work });
      }
      await notifyTrainerPoliceReviewed({ profile: updated, approved: false, reason: cleanReason });
      return updated;
    }
  }

  if (target === "suspend") {
    const cleanReason = String(reason || "").trim() || "Suspended by administrator.";
    const updated = await db.collection("trainerProfiles").findOneAndUpdate(
      { userId },
      {
        $set: {
          isListed: false,
          onboardingStage: "suspended",
          suspendedAt: now,
          suspendedReason: cleanReason,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );
    await writeAuditLog({
      actor: admin,
      action: "trainer.suspended",
      targetType: "trainerProfile",
      targetId: userId,
      reason: cleanReason,
    });
    const work = await getTrainerActiveWorkSummary(userId);
    await notifyTrainerDelistedWithActiveWork({ profile: updated, reason: cleanReason, ...work });
    return updated;
  }

  if (target === "reinstate") {
    const nextStage = v.verifiedAt ? "verified" : "onboarding";
    const updated = await db.collection("trainerProfiles").findOneAndUpdate(
      { userId },
      {
        $set: {
          onboardingStage: nextStage,
          suspendedAt: null,
          suspendedReason: "",
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );
    await writeAuditLog({
      actor: admin,
      action: "trainer.reinstated",
      targetType: "trainerProfile",
      targetId: userId,
      reason: String(reason || "Reinstated by admin"),
    });
    return updated;
  }

  throw new TrainerProfileRuleError("INVALID_ACTION", "Unsupported verification action.");
}

export async function addTrainerStrike(userId, { type, reason, actor }) {
  const db = await getDb();
  const profile = await getTrainerProfile(userId);
  if (!profile) {
    throw new TrainerProfileRuleError("NOT_FOUND", "Trainer profile not found.");
  }

  const now = new Date();
  const strike = buildStrike({ type, reason, actor, now });
  const { profile: next, autoDelisted } = applyStrikeToProfile(profile, strike, { now });

  const updated = await db.collection("trainerProfiles").findOneAndUpdate(
    { userId },
    {
      $set: {
        strikes: next.strikes,
        verification: next.verification,
        onboardingStage: next.onboardingStage,
        isListed: next.isListed,
        suspendedAt: next.suspendedAt || null,
        suspendedReason: next.suspendedReason || "",
        listingStatus: next.listingStatus ?? profile.listingStatus,
        listingAdminNote: next.listingAdminNote ?? profile.listingAdminNote,
        updatedAt: now,
      },
    },
    { returnDocument: "after" }
  );

  await writeAuditLog({
    actor,
    action: "trainer.strike_added",
    targetType: "trainerProfile",
    targetId: userId,
    reason: strike.reason,
    meta: { strikeId: strike.strikeId, type: strike.type, autoDelisted },
  });

  await notifyTrainerStrikeChanged({ profile: updated, action: "added", strike });
  if (autoDelisted) {
    const work = await getTrainerActiveWorkSummary(userId);
    await notifyTrainerDelistedWithActiveWork({ profile: updated, reason: strike.reason, ...work });
  }

  return updated;
}

export async function removeTrainerStrike(userId, strikeId, { note, actor }) {
  const db = await getDb();
  const profile = await getTrainerProfile(userId);
  if (!profile) {
    throw new TrainerProfileRuleError("NOT_FOUND", "Trainer profile not found.");
  }

  const now = new Date();
  const next = removeStrikeFromProfile(profile, strikeId, { note, actor, now });

  const updated = await db.collection("trainerProfiles").findOneAndUpdate(
    { userId },
    {
      $set: {
        strikes: next.strikes,
        updatedAt: now,
      },
    },
    { returnDocument: "after" }
  );

  await writeAuditLog({
    actor,
    action: "trainer.strike_removed",
    targetType: "trainerProfile",
    targetId: userId,
    reason: note,
    meta: { strikeId },
  });

  await notifyTrainerStrikeChanged({ profile: updated, action: "removed", note });
  return updated;
}

export async function runTrainerComplianceCron({ now = new Date() } = {}) {
  const db = await getDb();
  const col = db.collection("trainerProfiles");
  const [profiles, complianceSettings] = await Promise.all([
    col.find({ onboardingStage: { $exists: true } }).toArray(),
    getComplianceSettings().catch(() => ({ expiryIsStrike: false })),
  ]);

  const stats = {
    scanned: profiles.length,
    policeRemindersSent: 0,
    policeOverdueSuspended: 0,
    expiryRemindersSent: 0,
    expiredDelisted: 0,
  };

  for (const profile of profiles) {
    const evaluation = evaluateTrainerCompliance(profile, now, {
      expiryIsStrike: Boolean(complianceSettings?.expiryIsStrike),
    });

    const hasUpdates =
      evaluation.newReminders.length > 0 ||
      evaluation.shouldStrikePoliceOverdue ||
      evaluation.shouldDelistExpired;

    if (!hasUpdates) continue;

    let working = { ...profile };
    const mergedReminders = Array.from(
      new Set([...(working.remindersSent || []), ...evaluation.newReminders])
    );
    working.remindersSent = mergedReminders;

    let delistReason = "";
    let shouldNotifyDelistedWork = false;

    if (evaluation.shouldStrikePoliceOverdue) {
      const strike = buildStrike({
        type: "police_overdue",
        reason: "30-day police clearance verification deadline exceeded.",
        actor: { id: "system-cron", name: "Compliance Cron" },
        now,
      });
      const res = applyStrikeToProfile(working, strike, { now });
      working = res.profile;
      stats.policeOverdueSuspended += 1;
      if (res.autoDelisted) {
        delistReason = strike.reason;
        shouldNotifyDelistedWork = true;
      }

      await writeAuditLog({
        actor: { id: "system-cron", role: "system", name: "Compliance Cron" },
        action: "trainer.police_overdue_suspended",
        targetType: "trainerProfile",
        targetId: profile.userId,
        reason: strike.reason,
        meta: { strikeId: strike.strikeId },
      });
      await notifyTrainerStrikeChanged({ profile: working, action: "added", strike });
    }

    if (evaluation.shouldDelistExpired) {
      const wasListed = Boolean(working.isListed);
      working.isListed = false;
      if (["listed", "listing_requested"].includes(working.onboardingStage)) {
        working.onboardingStage = "verified";
      }
      if (wasListed) {
        stats.expiredDelisted += 1;
        delistReason = delistReason || "Verification document expired after 6 months.";
        shouldNotifyDelistedWork = true;
        await writeAuditLog({
          actor: { id: "system-cron", role: "system", name: "Compliance Cron" },
          action: "trainer.document_expired_delisted",
          targetType: "trainerProfile",
          targetId: profile.userId,
          reason: delistReason,
        });
      }
    }

    await col.updateOne(
      { userId: profile.userId },
      {
        $set: {
          remindersSent: working.remindersSent,
          strikes: working.strikes || [],
          isListed: Boolean(working.isListed),
          onboardingStage: working.onboardingStage || profile.onboardingStage,
          suspendedAt: working.suspendedAt || null,
          suspendedReason: working.suspendedReason || "",
          listingStatus: working.listingStatus ?? profile.listingStatus,
          listingAdminNote: working.listingAdminNote ?? profile.listingAdminNote,
          updatedAt: now,
        },
      }
    );

    for (const alert of evaluation.alerts) {
      if (alert.kind === "police_countdown") stats.policeRemindersSent += 1;
      if (alert.kind === "expiry_reminder") stats.expiryRemindersSent += 1;
      await notifyTrainerComplianceReminder({ profile: working, alert });
    }

    if (shouldNotifyDelistedWork) {
      const work = await getTrainerActiveWorkSummary(profile.userId);
      await notifyTrainerDelistedWithActiveWork({
        profile: working,
        reason: delistReason,
        ...work,
      });
    }
  }

  return stats;
}

export async function listComplianceTrainers() {
  const db = await getDb();
  const profiles = await db
    .collection("trainerProfiles")
    .find({})
    .sort({ updatedAt: -1 })
    .toArray();
  return profiles.map((p) => sanitizeTrainerProfileForRole(p, "admin"));
}
