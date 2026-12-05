import fs from "fs";
import path from "path";
import { DOMParser } from "@xmldom/xmldom";
import { SignedXml } from "xml-crypto";
import { configure, Uint8ArrayReader, TextWriter, ZipReader } from "@zip.js/zip.js";
import { parseCustomerDob, normalizeLatinText } from "./customerId.js";
import { FEATURES } from "./features.js";

configure({ useWebWorkers: false });

const MAX_XML_BYTES = 5 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 10;
const MAX_AGE_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

let cachedCertPem = null;

export function getBundledUidaiCertPem() {
  if (cachedCertPem) return cachedCertPem;
  const certPath = path.join(process.cwd(), "src", "lib", "certs", "uidai_offline_publickey_2026.cer");
  cachedCertPem = fs.readFileSync(certPath, "utf8");
  return cachedCertPem;
}

export class AadhaarVerificationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "AadhaarVerificationError";
    this.code = code;
  }
}

/**
 * Unlocks a password-protected Aadhaar Paperless Offline e-KYC ZIP and returns the XML string.
 */
export async function extractXmlFromAadhaarZip(zipBuffer, shareCode) {
  const code = String(shareCode || "").trim();
  if (!code || code.length < 4 || code.length > 16) {
    throw new AadhaarVerificationError("INVALID_SHARE_CODE", "Please enter your 4-character Aadhaar share code.");
  }

  const bytes = zipBuffer instanceof Uint8Array ? zipBuffer : new Uint8Array(zipBuffer);
  if (!bytes || bytes.byteLength === 0) {
    throw new AadhaarVerificationError("EMPTY_ZIP", "The uploaded ZIP file is empty.");
  }

  const reader = new ZipReader(new Uint8ArrayReader(bytes));
  try {
    const entries = await reader.getEntries();
    if (!entries || entries.length === 0) {
      throw new AadhaarVerificationError("INVALID_ZIP", "The uploaded ZIP archive is empty.");
    }
    if (entries.length > MAX_ZIP_ENTRIES) {
      throw new AadhaarVerificationError("INVALID_ZIP", "Invalid Aadhaar offline ZIP archive.");
    }

    const xmlEntry = entries.find((e) => !e.directory && e.filename.toLowerCase().endsWith(".xml"));
    if (!xmlEntry) {
      throw new AadhaarVerificationError("MISSING_XML", "No Aadhaar XML file was found inside the ZIP archive.");
    }
    if (xmlEntry.uncompressedSize > MAX_XML_BYTES) {
      throw new AadhaarVerificationError("XML_TOO_LARGE", "The Aadhaar XML file exceeds the maximum allowed size.");
    }

    let xmlText;
    try {
      xmlText = await xmlEntry.getData(new TextWriter(), { password: code });
    } catch {
      throw new AadhaarVerificationError(
        "WRONG_SHARE_CODE",
        "Could not open the Aadhaar ZIP file. Please check your share code."
      );
    }

    if (!xmlText || Buffer.byteLength(xmlText, "utf8") > MAX_XML_BYTES) {
      throw new AadhaarVerificationError("INVALID_XML", "The Aadhaar XML content is invalid.");
    }

    return xmlText;
  } finally {
    await reader.close().catch(() => {});
  }
}

/**
 * Parses UIDAI OfflinePaperlessKyc `referenceId`:
 * first 4 digits = last 4 digits of Aadhaar; followed by generation timestamp YYYYMMDDHHmmssSSS (IST).
 */
export function parseUidaiReferenceId(referenceId, now = new Date()) {
  const ref = String(referenceId || "").trim();
  const match = ref.match(/^(\d{4})(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?(\d{3})?$/);
  if (!match) {
    throw new AadhaarVerificationError("INVALID_REFERENCE_ID", "The Aadhaar file has an invalid reference ID.");
  }

  const aadhaarLast4 = match[1];
  const yyyy = match[2];
  const mm = match[3];
  const dd = match[4];
  const hh = match[5] || "00";
  const min = match[6] || "00";
  const ss = match[7] || "00";

  const generatedAt = new Date(`${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}+05:30`);
  if (Number.isNaN(generatedAt.getTime())) {
    throw new AadhaarVerificationError("INVALID_TIMESTAMP", "The Aadhaar file has an invalid generation timestamp.");
  }

  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  if (generatedAt.getTime() - nowMs > DAY_MS) {
    throw new AadhaarVerificationError("FUTURE_FILE", "The Aadhaar file generation timestamp is invalid.");
  }

  if (nowMs - generatedAt.getTime() > MAX_AGE_DAYS * DAY_MS) {
    throw new AadhaarVerificationError(
      "EXPIRED_AADHAAR_FILE",
      "Your Aadhaar offline file is older than 90 days. Please download a fresh file from myAadhaar."
    );
  }

  return { aadhaarLast4, generatedAt };
}

function parseSafeXmlDoc(xmlString) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xmlString)) {
    throw new AadhaarVerificationError("UNSAFE_XML", "The Aadhaar XML contains disallowed declarations.");
  }

  let parseError = false;
  const doc = new DOMParser({
    onError: () => {
      parseError = true;
    },
  }).parseFromString(xmlString, "text/xml");

  if (parseError || !doc?.documentElement || doc.documentElement.tagName !== "OfflinePaperlessKyc") {
    throw new AadhaarVerificationError("INVALID_XML", "This file does not look like a valid Aadhaar Offline e-KYC XML.");
  }

  return doc;
}

/**
 * Verifies UIDAI XML digital signature against our bundled UIDAI public certificate
 * (never trusting a certificate embedded inside XML KeyInfo).
 */
export function verifyAadhaarXmlSignature(
  xmlString,
  { checkSignature = FEATURES.aadhaarSignatureCheck, certPem = null } = {}
) {
  const doc = parseSafeXmlDoc(xmlString);

  if (!checkSignature) {
    return { verification: "manual", doc };
  }

  const signatureNodes = doc.getElementsByTagNameNS("http://www.w3.org/2000/09/xmldsig#", "Signature");
  const signatureNode = signatureNodes?.[0];
  if (!signatureNode) {
    throw new AadhaarVerificationError("SIGNATURE_MISSING", "Aadhaar digital signature is missing.");
  }

  const publicCert = certPem || getBundledUidaiCertPem();
  const sig = new SignedXml({
    publicCert,
    // Security: always ignore any X509Certificate inside the untrusted XML KeyInfo.
    getCertFromKeyInfo: () => null,
  });

  sig.loadSignature(signatureNode);

  let valid = false;
  try {
    valid = sig.checkSignature(xmlString);
  } catch {
    valid = false;
  }

  if (!valid) {
    throw new AadhaarVerificationError(
      "SIGNATURE_INVALID",
      "Aadhaar digital signature verification failed. Please upload an unmodified file from myAadhaar."
    );
  }

  const refs = sig.getReferences?.() || [];
  const coversWholeDoc = refs.some((r) => r.uri === "" || r.uri === "#");
  if (!coversWholeDoc) {
    throw new AadhaarVerificationError("SIGNATURE_INVALID", "Aadhaar digital signature scope is invalid.");
  }

  return { verification: "signature_verified", doc };
}

function formatPoaAddress(poaEl) {
  if (!poaEl) return { address: "", pinCode: "" };
  const attrs = ["careof", "house", "street", "landmark", "loc", "vtc", "subdist", "dist", "state", "pc", "country"];
  const parts = attrs
    .map((a) => String(poaEl.getAttribute(a) || "").trim())
    .filter(Boolean);
  const pinCode = String(poaEl.getAttribute("pc") || "").trim();
  return { address: parts.join(", "), pinCode };
}

export function extractAadhaarFieldsFromDoc(doc, now = new Date()) {
  const root = doc.documentElement;
  const referenceId = root.getAttribute("referenceId");
  const { aadhaarLast4, generatedAt } = parseUidaiReferenceId(referenceId, now);

  const poi = doc.getElementsByTagName("Poi")?.[0];
  if (!poi) {
    throw new AadhaarVerificationError("MISSING_POI", "Identity details are missing from the Aadhaar file.");
  }

  const name = String(poi.getAttribute("name") || "").trim();
  const rawDob = String(poi.getAttribute("dob") || "").trim();
  const gender = String(poi.getAttribute("gender") || "").trim().toLowerCase();

  const parsedDob = parseCustomerDob(rawDob);
  if (!name || !parsedDob) {
    throw new AadhaarVerificationError("INVALID_DEMOGRAPHICS", "Name or date of birth is missing in the Aadhaar file.");
  }

  const poa = doc.getElementsByTagName("Poa")?.[0];
  const { address, pinCode } = formatPoaAddress(poa);

  const phtEl = doc.getElementsByTagName("Pht")?.[0];
  const photoBase64 = String(phtEl?.textContent || "").replace(/\s+/g, "");
  let photoBuffer = null;
  let photoMime = null;
  let photoExt = null;
  if (photoBase64) {
    const buf = Buffer.from(photoBase64, "base64");
    if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      photoBuffer = buf;
      photoMime = "image/jpeg";
      photoExt = "jpg";
    } else if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      photoBuffer = buf;
      photoMime = "image/png";
      photoExt = "png";
    }
  }

  return {
    aadhaarLast4,
    generatedAt,
    name,
    dob: parsedDob.iso,
    gender: gender === "m" ? "male" : gender === "f" ? "female" : gender || "",
    address,
    pinCode,
    photoBuffer,
    photoMime,
    photoExt,
  };
}

/**
 * Compares entered form name and DOB with the verified Aadhaar file.
 */
export function compareFormWithAadhaar({ formName, formDob, xmlName, xmlDob }) {
  const normFormName = normalizeLatinText(formName);
  const normXmlName = normalizeLatinText(xmlName);
  if (!normFormName || normFormName !== normXmlName) {
    return {
      ok: false,
      code: "NAME_MISMATCH",
      message: "The full name you entered does not match the name on your Aadhaar offline file.",
    };
  }

  const parsedFormDob = parseCustomerDob(formDob);
  const parsedXmlDob = parseCustomerDob(xmlDob);
  if (!parsedFormDob || !parsedXmlDob || parsedFormDob.iso !== parsedXmlDob.iso) {
    return {
      ok: false,
      code: "DOB_MISMATCH",
      message: "The date of birth you entered does not match your Aadhaar offline file.",
    };
  }

  return { ok: true };
}

/**
 * Full verification pipeline:
 * 1. Decrypts ZIP using share code
 * 2. Verifies UIDAI XML digital signature (or marks manual when aadhaarSignatureCheck is off)
 * 3. Checks 90-day freshness and extracts minimal fields
 * 4. Compares entered name + DOB against the verified file
 */
export async function verifyAndExtractAadhaarOffline({
  zipBuffer,
  shareCode,
  formName,
  formDob,
  checkSignature = FEATURES.aadhaarSignatureCheck,
  certPem = null,
  now = new Date(),
}) {
  const xmlString = await extractXmlFromAadhaarZip(zipBuffer, shareCode);
  const { verification, doc } = verifyAadhaarXmlSignature(xmlString, { checkSignature, certPem });
  const extracted = extractAadhaarFieldsFromDoc(doc, now);

  const cmp = compareFormWithAadhaar({
    formName,
    formDob,
    xmlName: extracted.name,
    xmlDob: extracted.dob,
  });

  if (!cmp.ok) {
    throw new AadhaarVerificationError(cmp.code, cmp.message);
  }

  return {
    verification,
    ...extracted,
  };
}
