import { getDb } from "@/lib/db";
import { writeAuditLog } from "@/lib/models/auditLog";

const plain = (doc) => (doc ? JSON.parse(JSON.stringify(doc)) : null);

export const DEFAULT_PAYOUT_SETTINGS = {
  model: "flat_per_session",
  flatRatePaise: 0,
  percent: 0,
  monthlyAmountPaise: 0,
  earningKinds: {
    demo: false,
    intro: false,
    "package-session": true,
  },
  trainerOverrides: {},
};

export const DEFAULT_COMPLIANCE_SETTINGS = {
  expiryIsStrike: false,
};

let indexesReady = false;

async function getCol() {
  const db = await getDb();
  const col = db.collection("settings");

  if (!indexesReady) {
    indexesReady = true;
    try {
      await col.createIndex({ key: 1 }, { unique: true });
    } catch (error) {
      console.error("Settings index creation failed:", error);
    }
  }

  return col;
}

export async function getSetting(key, fallback = null) {
  const col = await getCol();
  const doc = await col.findOne({ key });
  if (!doc) return fallback ? structuredClone(fallback) : null;
  return plain(doc.value);
}

export async function upsertSetting(key, value, { actor, action = "setting.updated" } = {}) {
  const col = await getCol();
  const now = new Date();

  await col.updateOne(
    { key },
    {
      $set: {
        key,
        value,
        updatedAt: now,
        updatedBy: actor?.id || "system",
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true }
  );

  if (actor) {
    await writeAuditLog({
      actor,
      action,
      targetType: "setting",
      targetId: key,
      meta: { key },
    });
  }

  return plain(value);
}

export async function getPayoutSettings() {
  const saved = await getSetting("payout", null);
  if (!saved) return structuredClone(DEFAULT_PAYOUT_SETTINGS);
  return {
    ...DEFAULT_PAYOUT_SETTINGS,
    ...saved,
    earningKinds: {
      ...DEFAULT_PAYOUT_SETTINGS.earningKinds,
      ...(saved.earningKinds || {}),
    },
    trainerOverrides: saved.trainerOverrides || {},
  };
}

export async function getComplianceSettings() {
  const saved = await getSetting("compliance", null);
  return {
    ...DEFAULT_COMPLIANCE_SETTINGS,
    ...(saved || {}),
  };
}
