import { getDb } from "@/lib/db";
import { FEATURES } from "@/lib/features";
import { randomBytes } from "crypto";
import {
  buildCustomerLookupKey,
  hashCustomerLookupKey,
  parseCustomerDob,
  serializeCustomerForRole,
} from "@/lib/customerId";
import { evaluateCustomerMatch, hasApprovedTrainerHistory, hasRefundedHistory, namesMatch, phonesMatch } from "@/lib/customerMatching";
import { verifyAndExtractAadhaarOffline, AadhaarVerificationError } from "@/lib/aadhaarOffline";
import { uploadPrivateFile } from "@/lib/privateStorage";
import { writeAuditLog } from "@/lib/models/auditLog";
import { getCountry, isValidPhone, normalizePhone, toE164 } from "@/lib/phone";
import {
  markLeadOnboardingComplete,
  getLeadByLeadId,
} from "@/lib/models/lead";
import { notifyOnboardingCompleted } from "@/lib/notifications";

export const CUSTOMER_CONSENT_VERSION = FEATURES.customerAadhaarKyc
  ? "customer-onboarding-v1"
  : "customer-onboarding-v2";
export const CUSTOMER_CONSENT_TEXT = FEATURES.customerAadhaarKyc
  ? "I consent to KP WELLORA collecting my personal details, fitness goal, health/injury notes, emergency contact, and Aadhaar offline e-KYC data (name, DOB, gender, address, photo, and last 4 digits) solely to verify identity, deliver safe personal training, and maintain package records. Sensitive documents are stored privately and kept only as long as needed for service and legal compliance."
  : "I consent to KP WELLORA collecting my personal details, date of birth, fitness goal, health/injury notes and emergency contact solely to deliver safe personal training and maintain package records. My data is stored privately and kept only as long as needed for service and legal compliance.";

const plain = (doc) => (doc ? JSON.parse(JSON.stringify(doc)) : null);

let indexesReady = false;

async function getCol() {
  const db = await getDb();
  const col = db.collection("customers");

  if (!indexesReady) {
    indexesReady = true;
    try {
      await col.createIndex({ customerId: 1 }, { unique: true });
      await col.createIndex({ lookupKeyHash: 1 }); // non-unique index; duplicates handled in code
      await col.createIndex({ userId: 1 }, { sparse: true });
      await col.createIndex({ phone: 1 });
      await col.createIndex({ email: 1 });
      await col.createIndex({ leadIds: 1 });
    } catch (error) {
      console.error("Customer index creation failed:", error);
    }
  }

  return col;
}

function generateCustomerId() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const rand = randomBytes(3).toString("hex").toUpperCase();
  return `CUST-${yy}${mm}${dd}-${rand}`;
}

function getCustomerKeySecret() {
  const secret = process.env.CUSTOMER_KEY_SECRET;
  if (!secret) {
    throw new Error("CUSTOMER_KEY_SECRET_MISSING");
  }
  return secret;
}

export async function getCustomerById(customerId) {
  if (!customerId) return null;
  const col = await getCol();
  return plain(await col.findOne({ customerId }));
}

export async function linkEnrollmentToCustomer(customerId, enrollmentId) {
  if (!customerId || !enrollmentId) return;
  const col = await getCol();
  await col.updateOne(
    { customerId },
    { $addToSet: { enrollmentIds: enrollmentId }, $set: { updatedAt: new Date() } }
  );
}

/**
 * Validates onboarding inputs, verifies the Aadhaar offline ZIP + share code,
 * stores the private file(s), computes the frozen HMAC lookup key hash,
 * runs customer matching, and updates the lead + customer records.
 */
export async function processCustomerOnboarding(
  {
    lead,
    formData,
    aadhaarZipBuffer,
    shareCode,
    actor = null,
    filledBy = "customer",
    now = new Date(),
  },
  { blobPut, aadhaarKyc = FEATURES.customerAadhaarKyc } = {}
) {
  if (!lead) throw new Error("LEAD_NOT_FOUND");

  const clean = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const fullName = clean(formData.fullName, 120);
  const email = clean(formData.email || lead.email, 150).toLowerCase();
  const address = clean(formData.address || lead.address, 300);
  const pinCode = clean(formData.pinCode || lead.pinCode, 12);
  const dobRaw = clean(formData.dob, 20);
  const gender = clean(formData.gender, 30);
  const goal = clean(formData.goal || lead.goal, 80);
  const healthNotes = clean(formData.healthNotes, 1000);
  const emergencyName = clean(formData.emergencyContactName, 120);
  const emergencyPhoneRaw = clean(formData.emergencyContactPhone, 30);
  const consent = formData.consent === true || formData.consent === "true";

  const phoneCountry = getCountry(clean(formData.phoneCountry || lead.phoneCountry || "IN", 4)).iso;
  const rawPhone = clean(formData.phone || lead.phoneE164 || lead.phone, 30);
  const phone = normalizePhone(rawPhone, phoneCountry);
  const phoneE164 = isValidPhone(rawPhone, phoneCountry) ? toE164(rawPhone, phoneCountry) : lead.phoneE164 || "";

  if (fullName.length < 2) throw new AadhaarVerificationError("INVALID_INPUT", "Please enter your full name.");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AadhaarVerificationError("INVALID_INPUT", "Please enter a valid email address.");
  }
  if (!address || address.length < 5) {
    throw new AadhaarVerificationError("INVALID_INPUT", "Please enter your complete address.");
  }
  if (!/^\d{6}$/.test(pinCode)) {
    throw new AadhaarVerificationError("INVALID_INPUT", "Please enter a valid 6-digit PIN code.");
  }
  const parsedDob = parseCustomerDob(dobRaw);
  if (!parsedDob) {
    throw new AadhaarVerificationError("INVALID_INPUT", "Please enter a valid date of birth.");
  }
  if (!gender) {
    throw new AadhaarVerificationError("INVALID_INPUT", "Please select your gender.");
  }
  if (!goal) {
    throw new AadhaarVerificationError("INVALID_INPUT", "Please select your fitness goal.");
  }
  if (!emergencyName || emergencyPhoneRaw.replace(/\D/g, "").length < 8) {
    throw new AadhaarVerificationError("INVALID_INPUT", "Please provide an emergency contact name and phone number.");
  }
  if (!consent) {
    throw new AadhaarVerificationError("CONSENT_REQUIRED", "Please accept the data consent checkbox to continue.");
  }
  if (aadhaarKyc && (!aadhaarZipBuffer || aadhaarZipBuffer.length === 0)) {
    throw new AadhaarVerificationError("AADHAAR_REQUIRED", "Please upload your Aadhaar Offline e-KYC ZIP file.");
  }

  // Verify Aadhaar ZIP & signature, extract fields, and check name + DOB match
  // Without KYC we rely on what the customer typed.
  const aadhaar = aadhaarKyc
    ? await verifyAndExtractAadhaarOffline({
        zipBuffer: aadhaarZipBuffer,
        shareCode,
        formName: fullName,
        formDob: parsedDob.iso,
        now,
      })
    : { name: fullName, dob: parsedDob.iso, aadhaarLast4: "", gender, verification: null, photoBuffer: null };

  // Compute hidden Customer ID hash (from verified Aadhaar name, DOB, and last 4)
  const lookupKeyHash = aadhaarKyc
    ? hashCustomerLookupKey(
        buildCustomerLookupKey({ dob: aadhaar.dob, aadhaarLast4: aadhaar.aadhaarLast4, name: aadhaar.name }),
        getCustomerKeySecret()
      )
    : null;

  const db = await getDb();
  const col = await getCol();

  // Check if a logged-in user or email matches a user account
  let linkedUserId = actor?.role === "user" ? String(actor.id) : null;
  if (!linkedUserId) {
    const userDoc = await db.collection("users").findOne(
      { email },
      { projection: { _id: 1 } }
    );
    if (userDoc?._id) linkedUserId = userDoc._id.toString();
  }

  // Find existing customers with same lookupKeyHash
  // Without KYC: same DOB plus same phone or name. Only a phone AND name match
  // links automatically; anything else goes to admin review.
  const existingCustomers = aadhaarKyc
    ? plain(await col.find({ lookupKeyHash }).toArray()) || []
    : (plain(await col.find({ dob: aadhaar.dob }).toArray()) || []).filter(
        (c) => phonesMatch(c.phoneE164 || c.phone, phoneE164 || phone) || namesMatch(c.fullName, fullName)
      );
  const enrollmentsByCustomerId = {};

  for (const c of existingCustomers) {
    const enrs = await db
      .collection("enrollments")
      .find({ $or: [{ leadId: { $in: c.leadIds || [] } }, { enrollmentId: { $in: c.enrollmentIds || [] } }] })
      .toArray();
    enrollmentsByCustomerId[c.customerId] = plain(enrs) || [];
  }

  const matchResult = evaluateCustomerMatch({
    existingCustomers,
    enrollmentsByCustomerId,
    formName: fullName,
    formPhone: phoneE164 || phone,
  });

  const ownerTargetId =
    matchResult.matchedCustomer?.customerId ||
    (matchResult.matchStatus === "possible" ? `DRAFT-${lead.leadId}` : generateCustomerId());

  const uploadOpts = blobPut ? { blobPut } : undefined;
  const uploadedZip = !aadhaarKyc ? null : await uploadPrivateFile(
    {
      buffer: aadhaarZipBuffer,
      filename: "aadhaar.zip",
      contentType: "application/zip",
      category: "aadhaar",
      folder: "customer-aadhaar",
      ownerId: ownerTargetId,
      ownerType: "customer",
      ownerUserId: linkedUserId,
      kind: "customer_aadhaar_zip",
      uploadedBy: actor?.id || filledBy,
    },
    uploadOpts
  );

  let uploadedPhoto = null;
  if (aadhaar.photoBuffer) {
    uploadedPhoto = await uploadPrivateFile(
      {
        buffer: aadhaar.photoBuffer,
        filename: `photo.${aadhaar.photoExt || "jpg"}`,
        contentType: aadhaar.photoMime || "image/jpeg",
        category: "aadhaar_photo",
        folder: "customer-aadhaar-photos",
        ownerId: ownerTargetId,
        ownerType: "customer",
        ownerUserId: linkedUserId,
        kind: "customer_aadhaar_photo",
        uploadedBy: actor?.id || filledBy,
      },
      uploadOpts
    );
  }

  const emergencyContact = {
    name: emergencyName,
    phone: emergencyPhoneRaw,
  };

  let customer = null;
  let onboardingDraft = null;
  let possibleMatchCustomerIds = [];

  if (matchResult.matchStatus === "possible") {
    possibleMatchCustomerIds = matchResult.possibleMatches.map((c) => c.customerId);
    onboardingDraft = {
      userId: linkedUserId,
      fullName,
      phone,
      phoneE164,
      email,
      address,
      pinCode,
      dob: aadhaar.dob,
      aadhaarLast4: aadhaar.aadhaarLast4,
      gender: gender || aadhaar.gender,
      goal,
      healthNotes,
      emergencyContact,
      consentAt: now,
      consentVersion: CUSTOMER_CONSENT_VERSION,
      verification: aadhaar.verification,
      aadhaarFileId: uploadedZip?.fileId || null,
      aadhaarPhotoFileId: uploadedPhoto?.fileId || null,
      lookupKeyHash,
      submittedAt: now,
    };
  } else if (matchResult.matchedCustomer) {
    const existing = matchResult.matchedCustomer;
    const updated = await col.findOneAndUpdate(
      { customerId: existing.customerId },
      {
        $set: {
          fullName,
          phone,
          phoneE164,
          email,
          address,
          pinCode,
          gender: gender || existing.gender,
          goal,
          healthNotes,
          emergencyContact,
          consentAt: now,
          consentVersion: CUSTOMER_CONSENT_VERSION,
          verification: aadhaar.verification || existing.verification || null,
          aadhaarFileId: uploadedZip?.fileId || existing.aadhaarFileId || null,
          aadhaarPhotoFileId: uploadedPhoto?.fileId || existing.aadhaarPhotoFileId || null,
          onboardingStatus: "complete",
          refundedFlag: matchResult.refundedBefore || existing.refundedFlag || false,
          ...(linkedUserId && !existing.userId ? { userId: linkedUserId } : {}),
          updatedAt: now,
        },
        $addToSet: {
          leadIds: lead.leadId,
        },
      },
      { returnDocument: "after" }
    );
    customer = plain(updated);
  } else {
    const doc = {
      customerId: ownerTargetId,
      userId: linkedUserId,
      fullName,
      phone,
      phoneE164,
      email,
      address,
      pinCode,
      dob: aadhaar.dob,
      aadhaarLast4: aadhaar.aadhaarLast4,
      gender: gender || aadhaar.gender,
      goal,
      healthNotes,
      emergencyContact,
      consentAt: now,
      consentVersion: CUSTOMER_CONSENT_VERSION,
      verification: aadhaar.verification,
      aadhaarFileId: uploadedZip?.fileId || null,
      aadhaarPhotoFileId: uploadedPhoto?.fileId || null,
      lookupKeyHash,
      onboardingStatus: "complete",
      refundedFlag: false,
      leadIds: [lead.leadId],
      enrollmentIds: lead.enrollmentId ? [lead.enrollmentId] : [],
      history: [{ action: "created", at: now, by: actor?.name || filledBy }],
      createdAt: now,
      updatedAt: now,
    };
    await col.insertOne(doc);
    customer = plain(doc);
  }

  const updatedLead = await markLeadOnboardingComplete(lead.leadId, {
    customerId: customer?.customerId || null,
    matchStatus: matchResult.matchStatus,
    customerType: matchResult.customerType,
    startMode: lead.packageType === "main" ? matchResult.startMode : null,
    filledBy,
    by: actor?.id || filledBy,
    byName: actor?.name || (filledBy === "customer" ? "Customer" : "Sales"),
    onboardingDraft,
    possibleMatchCustomerIds,
  });

  if (filledBy !== "customer" && actor) {
    await writeAuditLog({
      actor,
      action: "customer.onboarding_filled_on_behalf",
      targetType: "lead",
      targetId: lead.leadId,
      meta: {
        customerId: customer?.customerId || null,
        matchStatus: matchResult.matchStatus,
      },
    });
  }

  await notifyOnboardingCompleted({
    lead: updatedLead || lead,
    isPossibleMatch: matchResult.matchStatus === "possible",
  });

  return {
    customer: serializeCustomerForRole(customer, actor?.role || "customer"),
    lead: updatedLead,
    matchStatus: matchResult.matchStatus,
    isPossibleMatch: matchResult.matchStatus === "possible",
  };
}

/**
 * Admin-only lookup by DOB + Aadhaar last 4 + Name.
 * Always writes an audit log and never reveals which field missed.
 */
export async function lookupCustomersByKey({ dob, aadhaarLast4, name }, actor) {
  await writeAuditLog({
    actor,
    action: "customer.lookup",
    targetType: "customer",
    targetId: "lookup",
  });

  let lookupKey;
  try {
    lookupKey = buildCustomerLookupKey({ dob, aadhaarLast4, name });
  } catch {
    return [];
  }

  const lookupKeyHash = hashCustomerLookupKey(lookupKey, getCustomerKeySecret());
  const col = await getCol();
  const docs = await col.find({ lookupKeyHash }).sort({ createdAt: -1 }).toArray();
  return plain(docs).map((c) => serializeCustomerForRole(c, "admin"));
}

export async function getCustomerTimeline(customerId, actor = null) {
  const customer = await getCustomerById(customerId);
  if (!customer) return null;

  if (actor) {
    await writeAuditLog({
      actor,
      action: "customer.viewed",
      targetType: "customer",
      targetId: customerId,
    });
  }

  const db = await getDb();
  const [leads, enrollments, bookings, audits] = await Promise.all([
    db
      .collection("leads")
      .find({ $or: [{ customerId }, { leadId: { $in: customer.leadIds || [] } }] })
      .sort({ createdAt: -1 })
      .toArray(),
    db
      .collection("enrollments")
      .find({
        $or: [
          { leadId: { $in: customer.leadIds || [] } },
          { enrollmentId: { $in: customer.enrollmentIds || [] } },
        ],
      })
      .sort({ createdAt: -1 })
      .toArray(),
    db
      .collection("demoBookings")
      .find({ leadId: { $in: customer.leadIds || [] } })
      .sort({ date: -1, time: -1 })
      .toArray(),
    db
      .collection("auditLogs")
      .find({ targetType: "customer", targetId: customerId })
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray(),
  ]);

  return {
    customer: serializeCustomerForRole(customer, "admin"),
    leads: plain(leads),
    enrollments: plain(enrollments),
    bookings: plain(bookings),
    audits: plain(audits),
  };
}

export async function listPossibleMatches() {
  const db = await getDb();
  const col = await getCol();

  const leads = plain(
    await db
      .collection("leads")
      .find({ matchStatus: "possible" })
      .sort({ updatedAt: -1 })
      .toArray()
  );

  const items = [];
  for (const lead of leads) {
    const candidateIds = lead.possibleMatchCustomerIds || [];
    const candidates = candidateIds.length
      ? plain(await col.find({ customerId: { $in: candidateIds } }).toArray())
      : [];

    const candidatesWithHistory = [];
    for (const c of candidates) {
      const enrs = plain(
        await db
          .collection("enrollments")
          .find({ leadId: { $in: c.leadIds || [] } })
          .toArray()
      );
      candidatesWithHistory.push({
        ...serializeCustomerForRole(c, "admin"),
        hasApprovedTrainer: hasApprovedTrainerHistory(enrs),
        hasRefunded: hasRefundedHistory(enrs),
        enrollmentCount: enrs.length,
      });
    }

    items.push({
      leadId: lead.leadId,
      leadName: lead.name,
      leadPhone: lead.phoneE164 || lead.phone,
      leadEmail: lead.email,
      packageName: lead.packageName,
      draft: lead.onboardingDraft || null,
      candidates: candidatesWithHistory,
      updatedAt: lead.updatedAt,
    });
  }

  return items;
}

export async function resolvePossibleMatch(leadId, { action, targetCustomerId = "", actor }) {
  const db = await getDb();
  const col = await getCol();
  const lead = await getLeadByLeadId(leadId);

  if (!lead || lead.matchStatus !== "possible" || !lead.onboardingDraft) {
    throw new Error("MATCH_NOT_FOUND");
  }

  const draft = lead.onboardingDraft;
  const now = new Date();

  if (action === "confirm") {
    if (!targetCustomerId || !(lead.possibleMatchCustomerIds || []).includes(targetCustomerId)) {
      throw new Error("INVALID_CANDIDATE");
    }

    const existing = await getCustomerById(targetCustomerId);
    if (!existing) throw new Error("CUSTOMER_NOT_FOUND");

    const enrs = plain(
      await db
        .collection("enrollments")
        .find({ leadId: { $in: existing.leadIds || [] } })
        .toArray()
    );

    const returning = hasApprovedTrainerHistory(enrs);
    const refundedBefore = hasRefundedHistory(enrs);
    const matchStatus = returning ? "returning" : "new";
    const customerType = returning ? "returning" : "new";
    const startMode = lead.packageType === "main" ? (returning ? "direct" : "trial") : null;

    await col.updateOne(
      { customerId: targetCustomerId },
      {
        $addToSet: { leadIds: leadId },
        $set: {
          aadhaarFileId: draft.aadhaarFileId || existing.aadhaarFileId,
          aadhaarPhotoFileId: draft.aadhaarPhotoFileId || existing.aadhaarPhotoFileId,
          refundedFlag: refundedBefore || existing.refundedFlag || false,
          updatedAt: now,
        },
        $push: {
          history: { action: "match-confirmed", leadId, at: now, by: actor?.name || actor?.id },
        },
      }
    );

    // Re-home uploaded private files from draft to confirmed customer
    await db.collection("files").updateMany(
      { ownerId: `DRAFT-${leadId}` },
      { $set: { ownerId: targetCustomerId, ownerUserId: existing.userId || draft.userId || null } }
    );

    const updatedLead = await markLeadOnboardingComplete(leadId, {
      customerId: targetCustomerId,
      matchStatus,
      customerType,
      startMode,
      filledBy: "admin_match_confirm",
      by: actor?.id,
      byName: actor?.name || "Admin",
      onboardingDraft: null,
      possibleMatchCustomerIds: [],
    });

    await writeAuditLog({
      actor,
      action: "customer.match_confirmed",
      targetType: "customer",
      targetId: targetCustomerId,
      meta: { leadId, matchStatus },
    });

    return { lead: updatedLead, customerId: targetCustomerId, matchStatus };
  }

  if (action === "unlink") {
    const newCustomerId = generateCustomerId();
    const doc = {
      customerId: newCustomerId,
      userId: draft.userId || null,
      fullName: draft.fullName,
      phone: draft.phone,
      phoneE164: draft.phoneE164,
      email: draft.email,
      address: draft.address,
      pinCode: draft.pinCode,
      dob: draft.dob,
      aadhaarLast4: draft.aadhaarLast4,
      gender: draft.gender,
      goal: draft.goal,
      healthNotes: draft.healthNotes,
      emergencyContact: draft.emergencyContact,
      consentAt: draft.consentAt,
      consentVersion: draft.consentVersion,
      verification: draft.verification,
      aadhaarFileId: draft.aadhaarFileId,
      aadhaarPhotoFileId: draft.aadhaarPhotoFileId || null,
      lookupKeyHash: draft.lookupKeyHash,
      onboardingStatus: "complete",
      refundedFlag: false,
      leadIds: [leadId],
      enrollmentIds: lead.enrollmentId ? [lead.enrollmentId] : [],
      history: [{ action: "created-from-unlink", leadId, at: now, by: actor?.name || actor?.id }],
      createdAt: now,
      updatedAt: now,
    };
    await col.insertOne(doc);

    await db.collection("files").updateMany(
      { ownerId: `DRAFT-${leadId}` },
      { $set: { ownerId: newCustomerId, ownerUserId: draft.userId || null } }
    );

    const updatedLead = await markLeadOnboardingComplete(leadId, {
      customerId: newCustomerId,
      matchStatus: "new",
      customerType: "new",
      startMode: lead.packageType === "main" ? "trial" : null,
      filledBy: "admin_match_unlink",
      by: actor?.id,
      byName: actor?.name || "Admin",
      onboardingDraft: null,
      possibleMatchCustomerIds: [],
    });

    await writeAuditLog({
      actor,
      action: "customer.match_unlinked",
      targetType: "customer",
      targetId: newCustomerId,
      meta: { leadId },
    });

    return { lead: updatedLead, customerId: newCustomerId, matchStatus: "new" };
  }

  throw new Error("INVALID_ACTION");
}

export async function overrideCustomerLookupKey(
  customerId,
  { dob, aadhaarLast4, name, reason, actor }
) {
  const cleanReason = String(reason || "").trim().slice(0, 500);
  if (!cleanReason) throw new Error("REASON_REQUIRED");

  const lookupKey = buildCustomerLookupKey({ dob, aadhaarLast4, name });
  const lookupKeyHash = hashCustomerLookupKey(lookupKey, getCustomerKeySecret());

  const col = await getCol();
  const now = new Date();
  const updated = await col.findOneAndUpdate(
    { customerId },
    {
      $set: {
        lookupKeyHash,
        lookupKeyOverrideReason: cleanReason,
        updatedAt: now,
      },
      $push: {
        history: { action: "lookup-key-overridden", reason: cleanReason, at: now, by: actor?.name || actor?.id },
      },
    },
    { returnDocument: "after" }
  );

  if (!updated) return null;

  await writeAuditLog({
    actor,
    action: "customer.lookup_key_overridden",
    targetType: "customer",
    targetId: customerId,
    reason: cleanReason,
  });

  return serializeCustomerForRole(plain(updated), "admin");
}
