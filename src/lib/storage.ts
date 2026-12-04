// src/lib/storage.ts

import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let client: S3Client | null = null;

function getConfig() {
  const bucket = process.env.R2_BUCKET_NAME;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const endpoint =
    process.env.R2_ENDPOINT ??
    (process.env.R2_ACCOUNT_ID
      ? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
      : undefined);
  if (!bucket || !accessKeyId || !secretAccessKey || !endpoint) {
    throw new Error("Document storage is not configured");
  }
  return { bucket, accessKeyId, secretAccessKey, endpoint };
}

function getClient() {
  if (client) return client;
  const c = getConfig();
  client = new S3Client({
    region: "auto",
    endpoint: c.endpoint,
    credentials: {
      accessKeyId: c.accessKeyId,
      secretAccessKey: c.secretAccessKey,
    },
    // Cloudflare R2 does not support the newer default checksum behaviour
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

export async function putObject(
  key: string,
  body: Uint8Array,
  contentType: string,
) {
  await getClient().send(
    new PutObjectCommand({
      Bucket: getConfig().bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );
}

export async function deleteObject(key: string) {
  await getClient().send(
    new DeleteObjectCommand({ Bucket: getConfig().bucket, Key: key }),
  );
}

/** A link that stops working after 60 seconds. */
export async function signedDownloadUrl(
  key: string,
  fileName: string,
  mime: string,
) {
  return getSignedUrl(
    getClient(),
    new GetObjectCommand({
      Bucket: getConfig().bucket,
      Key: key,
      ResponseContentType: mime,
      ResponseContentDisposition: `inline; filename="${fileName}"`,
    }),
    { expiresIn: 60 },
  );
}
