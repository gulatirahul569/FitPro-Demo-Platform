import { Readable } from "stream";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let cachedClient = null;
let cachedKey = "";

function missingConfigError(message) {
  const err = new Error(message);
  err.code = "STORAGE_NOT_CONFIGURED";
  return err;
}

function getBaseR2Config() {
  const accountId = String(process.env.R2_ACCOUNT_ID || "").trim();
  const accessKeyId = String(process.env.R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = String(process.env.R2_SECRET_ACCESS_KEY || "").trim();

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw missingConfigError("Cloudflare R2 credentials are not configured.");
  }

  return { accountId, accessKeyId, secretAccessKey };
}

function getPrivateBucketName() {
  const bucket = String(process.env.R2_PRIVATE_BUCKET || "").trim();
  if (!bucket) {
    throw missingConfigError("R2_PRIVATE_BUCKET is not configured.");
  }
  return bucket;
}

function getPublicBucketConfig() {
  const bucket = String(process.env.R2_PUBLIC_BUCKET || "").trim();
  const publicUrl = String(process.env.R2_PUBLIC_URL || "")
    .trim()
    .replace(/\/+$/, "");

  if (!bucket || !publicUrl) {
    throw missingConfigError(
      "R2_PUBLIC_BUCKET and R2_PUBLIC_URL are not configured."
    );
  }

  return { bucket, publicUrl };
}

function getR2Client() {
  const { accountId, accessKeyId, secretAccessKey } = getBaseR2Config();
  const cacheKey = `${accountId}:${accessKeyId}`;

  if (cachedClient && cachedKey === cacheKey) {
    return cachedClient;
  }

  cachedClient = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
    // Prevent default CRC32 checksum query params on browser presigned PUT uploads to R2
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  cachedKey = cacheKey;

  return cachedClient;
}

export function buildPublicR2Url(publicUrl, key) {
  const base = String(publicUrl || "").replace(/\/+$/, "");
  const encodedKey = String(key || "")
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  return `${base}/${encodedKey}`;
}

export async function putPrivateR2Object({
  key,
  body,
  contentType,
  metadata = {},
}) {
  const client = getR2Client();
  const Bucket = getPrivateBucketName();

  await client.send(
    new PutObjectCommand({
      Bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      Metadata: metadata,
    })
  );

  return { key, bucket: Bucket };
}

export async function getPrivateR2ObjectStream(key) {
  const client = getR2Client();
  const Bucket = getPrivateBucketName();

  try {
    const res = await client.send(
      new GetObjectCommand({
        Bucket,
        Key: key,
      })
    );

    if (!res.Body) return null;

    const stream =
      typeof res.Body.transformToWebStream === "function"
        ? res.Body.transformToWebStream()
        : Readable.toWeb(res.Body);

    return {
      stream,
      contentType: res.ContentType || "application/octet-stream",
      size: res.ContentLength,
    };
  } catch (err) {
    const status = err?.$metadata?.httpStatusCode;
    if (err?.name === "NoSuchKey" || err?.Code === "NoSuchKey" || status === 404) {
      return null;
    }
    throw err;
  }
}

export async function deletePrivateR2Object(key) {
  const client = getR2Client();
  const Bucket = getPrivateBucketName();

  await client.send(
    new DeleteObjectCommand({
      Bucket,
      Key: key,
    })
  );
}

export async function privateR2ObjectExists(key) {
  const client = getR2Client();
  const Bucket = getPrivateBucketName();

  try {
    await client.send(
      new HeadObjectCommand({
        Bucket,
        Key: key,
      })
    );
    return true;
  } catch (err) {
    const status = err?.$metadata?.httpStatusCode;
    if (err?.name === "NotFound" || err?.name === "NoSuchKey" || status === 404) {
      return false;
    }
    return false;
  }
}

export async function putPublicR2Object({ key, body, contentType }) {
  const client = getR2Client();
  const { bucket, publicUrl } = getPublicBucketConfig();

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    })
  );

  return {
    key,
    url: buildPublicR2Url(publicUrl, key),
  };
}

export async function createPresignedPublicUploadUrl({
  key,
  contentType,
  expiresInSeconds = 600,
}) {
  const client = getR2Client();
  const { bucket, publicUrl } = getPublicBucketConfig();

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: expiresInSeconds,
  });

  return {
    uploadUrl,
    url: buildPublicR2Url(publicUrl, key),
    key,
    contentType,
  };
}
