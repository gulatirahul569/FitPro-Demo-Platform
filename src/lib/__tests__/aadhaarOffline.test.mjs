import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { SignedXml } from "xml-crypto";
import { configure, Uint8ArrayWriter, TextReader, ZipWriter } from "@zip.js/zip.js";
import {
  verifyAndExtractAadhaarOffline,
  AadhaarVerificationError,
} from "../aadhaarOffline.js";

configure({ useWebWorkers: false });

// Generate an ephemeral self-signed X.509 certificate + keypair for test XMLDSig signing
function createTestCertAndKey() {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  // Build minimal self-signed cert via openssl if available, else test signature via publicCert raw PEM
  // xml-crypto verifies using RSA public key or X509 cert PEM!
  const privatePem = privateKey.export({ type: "pkcs8", format: "pem" });
  const publicPem = publicKey.export({ type: "spki", format: "pem" });
  return { privatePem, publicPem };
}

function formatRefTimestamp(date) {
  const ist = new Date(date.getTime() + 330 * 60 * 1000);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  const hh = String(ist.getUTCHours()).padStart(2, "0");
  const mm = String(ist.getUTCMinutes()).padStart(2, "0");
  const ss = String(ist.getUTCSeconds()).padStart(2, "0");
  return `${y}${m}${d}${hh}${mm}${ss}000`;
}

function signAadhaarXml({ name = "Rahul Gupta", dob = "09-02-1990", last4 = "4558", generatedAt, privatePem }) {
  const refId = `${last4}${formatRefTimestamp(generatedAt)}`;
  const rawXml =
    `<OfflinePaperlessKyc referenceId="${refId}">` +
    `<UidData>` +
    `<Poi name="${name}" dob="${dob}" gender="M" />` +
    `<Poa house="12" street="MG Road" dist="Panipat" state="Haryana" pc="132103" country="India" />` +
    `<Pht></Pht>` +
    `</UidData>` +
    `</OfflinePaperlessKyc>`;

  const sig = new SignedXml({
    privateKey: privatePem,
    signatureAlgorithm: "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256",
    canonicalizationAlgorithm: "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
  });
  sig.addReference({
    xpath: "/*",
    transforms: [
      "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
      "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
    ],
    digestAlgorithm: "http://www.w3.org/2001/04/xmlenc#sha256",
    isEmptyUri: true,
  });
  sig.computeSignature(rawXml);
  return sig.getSignedXml();
}

async function zipXml(xml, password) {
  const writer = new Uint8ArrayWriter();
  const zipWriter = new ZipWriter(writer, { password });
  await zipWriter.add("offlineaadhaar.xml", new TextReader(xml));
  await zipWriter.close();
  return Buffer.from(await writer.getData());
}

test("verifyAndExtractAadhaarOffline decrypts zip, verifies signature, extracts fields, and compares name/dob", async () => {
  const { privatePem, publicPem } = createTestCertAndKey();
  const now = new Date("2026-12-03T10:00:00Z");
  const generatedAt = new Date("2026-11-20T10:00:00Z");

  const signedXml = signAadhaarXml({ generatedAt, privatePem });
  const zipBuffer = await zipXml(signedXml, "1234");

  const result = await verifyAndExtractAadhaarOffline({
    zipBuffer,
    shareCode: "1234",
    formName: "  RAHUL GUPTA ",
    formDob: "1990-02-09",
    checkSignature: true,
    certPem: publicPem,
    now,
  });

  assert.equal(result.verification, "signature_verified");
  assert.equal(result.aadhaarLast4, "4558");
  assert.equal(result.dob, "1990-02-09");
  assert.equal(result.pinCode, "132103");
});

test("verifyAndExtractAadhaarOffline rejects wrong share code, tampered XML, expired file (>90d), and name/dob mismatch", async () => {
  const { privatePem, publicPem } = createTestCertAndKey();
  const now = new Date("2026-12-03T10:00:00Z");
  const recent = new Date("2026-11-20T10:00:00Z");

  const signedXml = signAadhaarXml({ generatedAt: recent, privatePem });
  const zipBuffer = await zipXml(signedXml, "1234");

  // Wrong share code
  await assert.rejects(
    () => verifyAndExtractAadhaarOffline({ zipBuffer, shareCode: "9999", formName: "Rahul Gupta", formDob: "1990-02-09", certPem: publicPem, now }),
    (e) => e instanceof AadhaarVerificationError && e.code === "WRONG_SHARE_CODE"
  );

  // Tampered XML
  const tamperedXml = signedXml.replace('name="Rahul Gupta"', 'name="Other Person"');
  const tamperedZip = await zipXml(tamperedXml, "1234");
  await assert.rejects(
    () => verifyAndExtractAadhaarOffline({ zipBuffer: tamperedZip, shareCode: "1234", formName: "Other Person", formDob: "1990-02-09", checkSignature: true, certPem: publicPem, now }),
    (e) => e instanceof AadhaarVerificationError && e.code === "SIGNATURE_INVALID"
  );

  // Name mismatch
  await assert.rejects(
    () => verifyAndExtractAadhaarOffline({ zipBuffer, shareCode: "1234", formName: "Wrong Name", formDob: "1990-02-09", certPem: publicPem, now }),
    (e) => e instanceof AadhaarVerificationError && e.code === "NAME_MISMATCH"
  );

  // DOB mismatch
  await assert.rejects(
    () => verifyAndExtractAadhaarOffline({ zipBuffer, shareCode: "1234", formName: "Rahul Gupta", formDob: "1991-02-09", certPem: publicPem, now }),
    (e) => e instanceof AadhaarVerificationError && e.code === "DOB_MISMATCH"
  );

  // Older than 90 days
  const oldDate = new Date("2026-08-01T10:00:00Z");
  const oldXml = signAadhaarXml({ generatedAt: oldDate, privatePem });
  const oldZip = await zipXml(oldXml, "1234");
  await assert.rejects(
    () => verifyAndExtractAadhaarOffline({ zipBuffer: oldZip, shareCode: "1234", formName: "Rahul Gupta", formDob: "1990-02-09", certPem: publicPem, now }),
    (e) => e instanceof AadhaarVerificationError && e.code === "EXPIRED_AADHAAR_FILE"
  );

  // Manual fallback when checkSignature is false
  const manualRes = await verifyAndExtractAadhaarOffline({
    zipBuffer,
    shareCode: "1234",
    formName: "Rahul Gupta",
    formDob: "1990-02-09",
    checkSignature: false,
    now,
  });
  assert.equal(manualRes.verification, "manual");
});
