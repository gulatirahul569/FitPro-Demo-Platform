import { getDb } from "@/lib/db";
import { ObjectId } from "mongodb";
import { randomBytes, createHash } from "crypto";
import bcrypt from "bcryptjs";
import {
  applyStageTransition,
  checkCanReapply,
  StageRuleError,
} from "@/lib/trainerStageRules";
import { uploadPrivateFile } from "@/lib/privateStorage";
import { writeAuditLog } from "@/lib/models/auditLog";
import { getCountry, isValidPhone, normalizePhone, toE164 } from "@/lib/phone";
import {
  notifyTrainerApplicationVerify,
  notifyTrainerEmailVerified,
  notifyNewTrainerApplication,
  notifyApplicantShortlisted,
  notifyApplicantInterviewScheduled,
  notifyApplicantRejected,
  notifyTrainerInvited,
} from "@/lib/notifications";

export const TRAINER_APP_CONSENT_VERSION = "trainer-apply-v1";
export const TRAINER_APP_CONSENT_TEXT =
  "I consent to KP WELLORA collecting and verifying my application details, resume, and certification documents for trainer recruitment and onboarding.";

const EMAIL_VERIFY_TTL_MS = 48 * 60 * 60 * 1000;
const INVITE_TOKEN_TTL_MS = 72 * 60 * 60 * 1000;

const plain = (doc) => (doc ? JSON.parse(JSON.stringify(doc)) : null);

let indexesReady = false;

async function getCol() {
  const db = await getDb();
  const col = db.collection("trainerApplications");

  if (!indexesReady) {
    indexesReady = true;
    try {
      await col.createIndex({ email: 1, createdAt: -1 });
      await col.createIndex({ stage: 1, createdAt: -1 });
      await col.createIndex({ emailVerifyTokenHash: 1 }, { sparse: true });
      await col.createIndex({ applicationId: 1 }, { sparse: true });
    } catch (error) {
      console.error("Trainer application index creation failed:", error);
    }
  }

  return col;
}

export function hashToken(rawToken) {
  return createHash("sha256").update(String(rawToken || "")).digest("hex");
}

function generateApplicationId() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const rand = randomBytes(3).toString("hex").toUpperCase();
  return `TA-${yy}${mm}${dd}-${rand}`;
}

export async function getApplicationByUserId(userId) {
  if (!userId) return null;
  const col = await getCol();
  const uidStr = String(userId);
  const ors = [{ userId: uidStr }, { linkedUserId: uidStr }];
  if (ObjectId.isValid(uidStr)) {
    ors.push({ userId: new ObjectId(uidStr) });
  }
  return plain(await col.findOne({ $or: ors }, { sort: { createdAt: -1 } }));
}

export async function getTrainerApplicationById(id) {
  if (!id) return null;
  const col = await getCol();
  if (ObjectId.isValid(id)) {
    const byObj = await col.findOne({ _id: new ObjectId(id) });
    if (byObj) return plain(byObj);
  }
  return plain(await col.findOne({ applicationId: String(id) }));
}

export async function listTrainerApplications({ stage = "" } = {}) {
  const col = await getCol();
  // Show verified public applications + all legacy applications that have no `stage` field.
  const filter = {
    $or: [{ emailVerifiedAt: { $ne: null } }, { stage: { $exists: false } }],
  };
  if (stage) {
    if (stage === "applied") {
      filter.$and = [{ $or: [{ stage: "applied" }, { stage: { $exists: false }, status: "pending" }] }];
    } else if (stage === "rejected") {
      filter.$and = [{ $or: [{ stage: "rejected" }, { status: "rejected" }] }];
    } else {
      filter.stage = stage;
    }
  }
  return plain(await col.find(filter).sort({ createdAt: -1 }).limit(200).toArray());
}

/**
 * Public trainer application submission (no login required).
 */
export async function createPublicApplication(
  { data, resumeFile, certFiles = [], baseUrl = "http://localhost:3000" },
  { blobPut } = {}
) {
  const clean = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const name = clean(data.name, 120);
  const email = clean(data.email, 150).toLowerCase();
  const gender = clean(data.gender, 30);
  const city = clean(data.city, 100);
  const specialization = clean(data.specialization, 100);
  const experience = Number(data.experience);
  const bio = clean(data.bio, 1500);
  const certificationText = clean(data.certification, 500);
  const consent = data.consent === true || data.consent === "true" || data.consent === "on";

  const phoneCountry = getCountry(clean(data.phoneCountry || "IN", 4)).iso;
  const rawPhone = clean(data.phone, 30);
  const phone = normalizePhone(rawPhone, phoneCountry);
  const phoneE164 = isValidPhone(rawPhone, phoneCountry) ? toE164(rawPhone, phoneCountry) : "";

  if (name.length < 2) throw new StageRuleError("INVALID_INPUT", "Please enter your full name.");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new StageRuleError("INVALID_INPUT", "Please enter a valid email address.");
  }
  if (!isValidPhone(rawPhone, phoneCountry)) {
    throw new StageRuleError("INVALID_INPUT", "Please enter a valid mobile number.");
  }
  if (!gender) throw new StageRuleError("INVALID_INPUT", "Please select your gender.");
  if (!city) throw new StageRuleError("INVALID_INPUT", "Please enter your city.");
  if (!specialization) throw new StageRuleError("INVALID_INPUT", "Please select your specialization.");
  if (!Number.isFinite(experience) || experience < 0 || experience > 70) {
    throw new StageRuleError("INVALID_INPUT", "Please enter valid years of experience.");
  }
  if (bio.length < 10) {
    throw new StageRuleError("INVALID_INPUT", "Please share a short bio (at least 10 characters).");
  }
  if (!consent) {
    throw new StageRuleError("CONSENT_REQUIRED", "Please accept the consent checkbox to submit.");
  }
  if (!resumeFile?.buffer || resumeFile.buffer.length === 0) {
    throw new StageRuleError("RESUME_REQUIRED", "Please upload your resume as a PDF.");
  }
  if (certFiles.length > 5) {
    throw new StageRuleError("TOO_MANY_FILES", "You can upload up to 5 certification files.");
  }

  const col = await getCol();
  const existingApps = plain(await col.find({ email }).sort({ createdAt: -1 }).toArray()) || [];
  const reapplyCheck = checkCanReapply(existingApps);
  if (!reapplyCheck.ok) {
    throw new StageRuleError(reapplyCheck.code, reapplyCheck.message);
  }

  const applicationId = generateApplicationId();
  const uploadOpts = blobPut ? { blobPut } : undefined;

  const uploadedResume = await uploadPrivateFile(
    {
      buffer: resumeFile.buffer,
      filename: resumeFile.filename || "resume.pdf",
      contentType: resumeFile.contentType || "application/pdf",
      category: "resume",
      folder: "trainer-resumes",
      ownerId: applicationId,
      ownerType: "application",
      kind: "trainer_resume",
      uploadedBy: email,
    },
    uploadOpts
  );

  const uploadedCertIds = [];
  for (const cert of certFiles) {
    const uploaded = await uploadPrivateFile(
      {
        buffer: cert.buffer,
        filename: cert.filename || "certificate.pdf",
        contentType: cert.contentType || "application/pdf",
        category: "certificate",
        folder: "trainer-certificates",
        ownerId: applicationId,
        ownerType: "application",
        kind: "trainer_certificate",
        uploadedBy: email,
      },
      uploadOpts
    );
    uploadedCertIds.push(uploaded.fileId);
  }

  const rawToken = randomBytes(32).toString("hex");
  const emailVerifyTokenHash = hashToken(rawToken);
  const now = new Date();
  const emailVerifyExpiresAt = new Date(now.getTime() + EMAIL_VERIFY_TTL_MS);

  const doc = {
    applicationId,
    name,
    email,
    phone,
    phoneE164,
    phoneCountry,
    gender,
    city,
    specialization,
    experience,
    certification: certificationText,
    bio,
    stage: "applied",
    status: "pending",
    emailVerifiedAt: null,
    emailVerifyTokenHash,
    emailVerifyExpiresAt,
    files: {
      resumeFileId: uploadedResume.fileId,
      certificationFileIds: uploadedCertIds,
    },
    interview: null,
    decision: null,
    consentAt: now,
    consentVersion: TRAINER_APP_CONSENT_VERSION,
    history: [
      {
        from: null,
        to: "applied",
        action: "submitted",
        at: now,
        by: email,
        byName: name,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  await col.insertOne(doc);

  const verifyUrl = `${String(baseUrl).replace(/\/+$/, "")}/become-trainer/verify?token=${encodeURIComponent(rawToken)}`;
  await notifyTrainerApplicationVerify({ application: doc, verifyUrl });

  return { applicationId, email };
}

export async function verifyTrainerApplicationEmail(rawToken) {
  if (!rawToken || typeof rawToken !== "string") {
    return { ok: false, status: 400, error: "Invalid verification link." };
  }

  const col = await getCol();
  const tokenHash = hashToken(rawToken);
  const app = await col.findOne({ emailVerifyTokenHash: tokenHash });

  if (!app) {
    return { ok: false, status: 404, error: "This verification link is invalid or already used." };
  }

  const now = new Date();
  if (app.emailVerifyExpiresAt && new Date(app.emailVerifyExpiresAt).getTime() <= now.getTime()) {
    return { ok: false, status: 410, error: "This verification link has expired." };
  }

  const updated = await col.findOneAndUpdate(
    { _id: app._id },
    {
      $set: {
        emailVerifiedAt: now,
        updatedAt: now,
      },
      $unset: {
        emailVerifyTokenHash: "",
        emailVerifyExpiresAt: "",
      },
      $push: {
        history: {
          from: app.stage || "applied",
          to: app.stage || "applied",
          action: "email-verified",
          at: now,
          by: app.email,
          byName: app.name,
        },
      },
    },
    { returnDocument: "after" }
  );

  const plainApp = plain(updated);
  await notifyTrainerEmailVerified({ application: plainApp });
  await notifyNewTrainerApplication({ application: plainApp });

  return { ok: true, application: plainApp };
}

function getEffectiveStage(app) {
  if (app.stage) return app.stage;
  if (app.status === "approved") return "listed";
  if (app.status === "rejected") return "rejected";
  return "applied";
}

function buildScorecard(raw = {}) {
  const clamp = (v) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 1 || n > 5) return null;
    return Math.round(n);
  };
  return {
    communication: clamp(raw.communication),
    technical: clamp(raw.technical),
    professionalism: clamp(raw.professionalism),
  };
}

export async function updateTrainerApplicationPipeline(id, payload, admin) {
  const col = await getCol();
  const app = await getTrainerApplicationById(id);
  if (!app) throw new StageRuleError("NOT_FOUND", "Application not found.");

  const currentStage = getEffectiveStage(app);
  const now = new Date();
  const action = payload?.action;

  if (action === "shortlist") {
    const next = applyStageTransition({ ...app, stage: currentStage }, "shortlisted", {
      by: admin.id,
      byName: admin.name,
      note: payload.note || "",
      now,
    });
    const updated = await col.findOneAndUpdate(
      { _id: new ObjectId(app._id) },
      {
        $set: { stage: next.stage, updatedAt: now, adminNote: payload.note || app.adminNote || "" },
        $push: { history: next.history[next.history.length - 1] },
      },
      { returnDocument: "after" }
    );
    await writeAuditLog({ actor: admin, action: "application.shortlisted", targetType: "trainerApplication", targetId: app.applicationId || String(app._id) });
    await notifyApplicantShortlisted({ application: plain(updated) });
    return plain(updated);
  }

  if (action === "schedule_interview") {
    const at = String(payload.at || "").trim();
    const mode = String(payload.mode || "").trim();
    const interviewer = String(payload.interviewer || admin.name || "").trim().slice(0, 120);
    if (!at || !["call", "video", "in_person"].includes(mode) || !interviewer) {
      throw new StageRuleError("INVALID_INPUT", "Please provide interview date/time, mode, and interviewer.");
    }
    const next = applyStageTransition({ ...app, stage: currentStage }, "interview_scheduled", {
      by: admin.id,
      byName: admin.name,
      note: `${mode} with ${interviewer} at ${at}`,
      now,
    });
    const interviewObj = {
      at,
      mode,
      interviewer,
      notes: String(payload.notes || app.interview?.notes || "").trim().slice(0, 1000),
      scorecard: app.interview?.scorecard || buildScorecard(),
    };
    const updated = await col.findOneAndUpdate(
      { _id: new ObjectId(app._id) },
      {
        $set: { stage: next.stage, interview: interviewObj, updatedAt: now },
        $push: { history: next.history[next.history.length - 1] },
      },
      { returnDocument: "after" }
    );
    await writeAuditLog({ actor: admin, action: "application.interview_scheduled", targetType: "trainerApplication", targetId: app.applicationId || String(app._id), meta: { mode, interviewer } });
    await notifyApplicantInterviewScheduled({ application: plain(updated) });
    return plain(updated);
  }

  if (action === "save_notes") {
    const notes = String(payload.notes || "").trim().slice(0, 1500);
    const scorecard = buildScorecard(payload.scorecard || {});
    const updated = await col.findOneAndUpdate(
      { _id: new ObjectId(app._id) },
      {
        $set: {
          "interview.notes": notes,
          "interview.scorecard": scorecard,
          adminNote: notes,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );
    return plain(updated);
  }

  if (action === "pass") {
    const next = applyStageTransition({ ...app, stage: currentStage }, "interview_passed", {
      by: admin.id,
      byName: admin.name,
      note: payload.notes || "",
      now,
    });
    const notes = String(payload.notes ?? app.interview?.notes ?? "").trim().slice(0, 1500);
    const scorecard = buildScorecard(payload.scorecard || app.interview?.scorecard || {});
    const decision = {
      outcome: "passed",
      reason: String(payload.reason || "").trim().slice(0, 500),
      at: now,
      by: admin.id,
      byName: admin.name,
    };
    const updated = await col.findOneAndUpdate(
      { _id: new ObjectId(app._id) },
      {
        $set: {
          stage: next.stage,
          "interview.notes": notes,
          "interview.scorecard": scorecard,
          decision,
          updatedAt: now,
        },
        $push: { history: next.history[next.history.length - 1] },
      },
      { returnDocument: "after" }
    );
    await writeAuditLog({ actor: admin, action: "application.interview_passed", targetType: "trainerApplication", targetId: app.applicationId || String(app._id) });
    return plain(updated);
  }

  if (action === "reject" || payload.status === "rejected") {
    const reason = String(payload.reason || payload.adminNote || "").trim().slice(0, 500);
    const next = applyStageTransition({ ...app, stage: currentStage }, "rejected", {
      by: admin.id,
      byName: admin.name,
      reason,
      now,
    });
    const decision = {
      outcome: "rejected",
      reason,
      at: now,
      by: admin.id,
      byName: admin.name,
    };
    const updated = await col.findOneAndUpdate(
      { _id: new ObjectId(app._id) },
      {
        $set: {
          stage: "rejected",
          status: "rejected",
          adminNote: reason,
          rejectedReason: reason,
          rejectedAt: now,
          reviewedAt: now,
          reviewedBy: admin.id,
          decision,
          updatedAt: now,
        },
        $push: { history: next.history[next.history.length - 1] },
      },
      { returnDocument: "after" }
    );
    await writeAuditLog({ actor: admin, action: "application.rejected", targetType: "trainerApplication", targetId: app.applicationId || String(app._id), reason });
    await notifyApplicantRejected({ application: plain(updated), reason });
    return plain(updated);
  }

  throw new StageRuleError("UNKNOWN_ACTION", "Unknown application action.");
}

/**
 * Invites an applicant who passed the interview:
 * - Creates trainer user (with no password) OR asks confirmation to upgrade existing normal user
 * - Creates/updates trainerProfile with onboardingStage: "onboarding"
 * - Generates single-use 72h set-password link
 */
export async function inviteTrainerApplicant(
  id,
  { confirmUpgrade = false, baseUrl = "http://localhost:3000", admin }
) {
  const db = await getDb();
  const col = await getCol();
  const app = await getTrainerApplicationById(id);
  if (!app) throw new StageRuleError("NOT_FOUND", "Application not found.");

  const currentStage = getEffectiveStage(app);
  if (currentStage !== "interview_passed" && currentStage !== "invited") {
    throw new StageRuleError(
      "INVALID_STAGE",
      "Only applicants who passed the interview can be invited."
    );
  }

  const email = String(app.email || "").trim().toLowerCase();
  const existingUser = await db.collection("users").findOne({ email });
  const now = new Date();

  let userId;
  let upgradedExisting = false;

  if (existingUser) {
    if (["admin", "sales", "gym-owner"].includes(existingUser.role)) {
      throw new StageRuleError(
        "CONFLICTING_ROLE",
        `This email already belongs to a ${existingUser.role} account.`
      );
    }

    if (existingUser.role === "user" && !confirmUpgrade) {
      return {
        requiresUpgradeConfirm: true,
        existingUser: {
          id: existingUser._id.toString(),
          name: existingUser.name,
          email: existingUser.email,
          role: existingUser.role,
        },
      };
    }

    userId = existingUser._id.toString();
    upgradedExisting = existingUser.role === "user";

    await db.collection("users").updateOne(
      { _id: existingUser._id },
      { $set: { role: "trainer", updatedAt: now } }
    );
  } else {
    const insertRes = await db.collection("users").insertOne({
      name: app.name,
      email,
      password: "", // set-password link sets initial password
      role: "trainer",
      phone: app.phoneE164 || app.phone || "",
      profileImage: "",
      bio: app.bio || "",
      location: app.city || "",
      createdAt: now,
      updatedAt: now,
    });
    userId = insertRes.insertedId.toString();
  }

  // Generate single-use 72-hour set-password token
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(now.getTime() + INVITE_TOKEN_TTL_MS);

  await db.collection("users").updateOne(
    { _id: new ObjectId(userId) },
    {
      $set: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: expiresAt,
        updatedAt: now,
      },
    }
  );

  // Create or update trainer profile at onboarding stage (never listed yet!)
  const existingProfile = await db.collection("trainerProfiles").findOne({ userId });
  await db.collection("trainerProfiles").updateOne(
    { userId },
    {
      $set: {
        userId,
        applicationId: app.applicationId || String(app._id),
        name: app.name,
        email,
        phone: app.phoneE164 || app.phone || existingProfile?.phone || "",
        gender: app.gender || existingProfile?.gender || "",
        location: app.city || existingProfile?.location || "",
        specialization: app.specialization || existingProfile?.specialization || "",
        experience: existingProfile?.experience || `${app.experience ?? 0} years`,
        certification: app.certification || existingProfile?.certification || "",
        bio: app.bio || existingProfile?.bio || "",
        onboardingStage: "onboarding",
        isListed: false,
        "verification.certificateFileIds":
          app.files?.certificationFileIds || existingProfile?.verification?.certificateFileIds || [],
        "verification.resumeFileId":
          app.files?.resumeFileId || existingProfile?.verification?.resumeFileId || null,
        updatedAt: now,
      },
      $setOnInsert: {
        strikes: [],
        remindersSent: [],
        createdAt: now,
      },
    },
    { upsert: true }
  );

  // Link application's private files to this userId so trainer can view their own uploads
  if (app.applicationId) {
    await db.collection("files").updateMany(
      { ownerId: app.applicationId },
      { $set: { ownerUserId: userId } }
    );
  }

  let updatedApp = app;
  if (currentStage === "interview_passed") {
    const next = applyStageTransition({ ...app, stage: "interview_passed" }, "invited", {
      by: admin.id,
      byName: admin.name,
      note: upgradedExisting ? "Upgraded existing user account and invited" : "Account created and invited",
      now,
    });
    updatedApp = plain(
      await col.findOneAndUpdate(
        { _id: new ObjectId(app._id) },
        {
          $set: {
            stage: "invited",
            linkedUserId: userId,
            invitedAt: now,
            updatedAt: now,
          },
          $push: { history: next.history[next.history.length - 1] },
        },
        { returnDocument: "after" }
      )
    );
  }

  const inviteUrl = `${String(baseUrl).replace(/\/+$/, "")}/set-password?token=${encodeURIComponent(rawToken)}`;

  await writeAuditLog({
    actor: admin,
    action: "application.invited",
    targetType: "trainerApplication",
    targetId: app.applicationId || String(app._id),
    meta: { userId, upgradedExisting },
  });

  await notifyTrainerInvited({
    application: updatedApp,
    userId,
    inviteUrl,
    upgradedExisting,
  });

  return {
    requiresUpgradeConfirm: false,
    application: updatedApp,
    inviteUrl,
    expiresAt,
    userId,
    upgradedExisting,
  };
}

export async function validateSetPasswordToken(rawToken) {
  if (!rawToken || typeof rawToken !== "string") {
    return { valid: false, error: "Invalid link." };
  }
  const db = await getDb();
  const tokenHash = hashToken(rawToken);
  const user = await db.collection("users").findOne({ passwordResetTokenHash: tokenHash });
  if (!user) {
    return { valid: false, error: "This set-password link is invalid or has already been used." };
  }
  if (user.passwordResetExpiresAt && new Date(user.passwordResetExpiresAt).getTime() <= Date.now()) {
    return { valid: false, error: "This set-password link has expired. Ask admin for a new invite." };
  }
  return { valid: true, email: user.email, name: user.name };
}

export async function consumeSetPasswordToken(rawToken, newPassword) {
  if (!rawToken || typeof rawToken !== "string") {
    throw new StageRuleError("INVALID_TOKEN", "Invalid set-password token.");
  }
  if (!newPassword || String(newPassword).length < 8) {
    throw new StageRuleError("WEAK_PASSWORD", "Password must be at least 8 characters long.");
  }

  const db = await getDb();
  const tokenHash = hashToken(rawToken);
  const user = await db.collection("users").findOne({ passwordResetTokenHash: tokenHash });
  if (!user) {
    throw new StageRuleError("INVALID_TOKEN", "This set-password link is invalid or has already been used.");
  }

  const now = new Date();
  if (user.passwordResetExpiresAt && new Date(user.passwordResetExpiresAt).getTime() <= now.getTime()) {
    throw new StageRuleError("EXPIRED_TOKEN", "This set-password link has expired.");
  }

  const hashedPassword = await bcrypt.hash(String(newPassword), 10);

  const res = await db.collection("users").findOneAndUpdate(
    { _id: user._id, passwordResetTokenHash: tokenHash },
    {
      $set: { password: hashedPassword, updatedAt: now },
      $unset: { passwordResetTokenHash: "", passwordResetExpiresAt: "" },
    },
    { returnDocument: "after" }
  );

  if (!res) {
    throw new StageRuleError("INVALID_TOKEN", "This set-password link has already been used.");
  }

  const userId = user._id.toString();
  await db.collection("trainerApplications").updateMany(
    { linkedUserId: userId, stage: "invited" },
    {
      $set: { stage: "onboarding", updatedAt: now },
      $push: {
        history: {
          from: "invited",
          to: "onboarding",
          action: "password-set",
          at: now,
          by: userId,
          byName: user.name,
        },
      },
    }
  );

  await writeAuditLog({
    actor: { id: userId, role: user.role, name: user.name },
    action: "auth.password_set",
    targetType: "user",
    targetId: userId,
  });

  return { ok: true, email: user.email };
}
