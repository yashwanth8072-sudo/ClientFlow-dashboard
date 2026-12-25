import fs from 'node:fs';
import path from 'node:path';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { StorageProvider } from '@prisma/client';
import { config } from '../config.js';
import type { Readable } from 'node:stream';

export interface StoredFileResult {
  storageKey: string;
  storageUrl: string;
  storageProvider: StorageProvider;
}

let s3Client: S3Client | null = null;

function getS3Client(): S3Client {
  if (!s3Client) {
    if (!config.s3.bucket || !config.s3.accessKeyId || !config.s3.secretAccessKey) {
      throw new Error(
        'S3 storage is configured (STORAGE_PROVIDER=s3) but S3_BUCKET / S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY are missing.'
      );
    }
    s3Client = new S3Client({
      region: config.s3.region,
      endpoint: config.s3.endpoint || undefined,
      forcePathStyle: Boolean(config.s3.endpoint),
      credentials: {
        accessKeyId: config.s3.accessKeyId,
        secretAccessKey: config.s3.secretAccessKey,
      },
    });
  }
  return s3Client;
}

function ensureLocalDir() {
  fs.mkdirSync(config.uploadDir, { recursive: true });
}

export function safeLocalPath(storageKey: string): string {
  const base = path.basename(storageKey);
  const full = path.resolve(config.uploadDir, base);
  if (!full.startsWith(config.uploadDir + path.sep)) {
    throw new Error('Invalid storage key');
  }
  return full;
}

export async function saveUploadedFile(
  buffer: Buffer,
  storageKey: string,
  mimeType: string
): Promise<StoredFileResult> {
  if (config.storageProvider === 's3') {
    const client = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: config.s3.bucket,
        Key: storageKey,
        Body: buffer,
        ContentType: mimeType,
      })
    );
    const storageUrl = config.s3.publicBaseUrl
      ? `${config.s3.publicBaseUrl.replace(/\/$/, '')}/${storageKey}`
      : `/api/documents/download/${storageKey}`;
    return {
      storageKey,
      storageUrl,
      storageProvider: StorageProvider.S3,
    };
  }

  ensureLocalDir();
  const fullPath = safeLocalPath(storageKey);
  await fs.promises.writeFile(fullPath, buffer);
  return {
    storageKey,
    storageUrl: `/api/documents/file/${storageKey}`,
    storageProvider: StorageProvider.LOCAL,
  };
}

export async function deleteStoredFile(
  storageKey: string,
  provider: StorageProvider
): Promise<void> {
  if (provider === StorageProvider.S3) {
    const client = getS3Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: config.s3.bucket,
        Key: storageKey,
      })
    );
    return;
  }

  const fullPath = safeLocalPath(storageKey);
  try {
    await fs.promises.unlink(fullPath);
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') throw err;
  }
}

export async function readStoredFileStream(
  storageKey: string,
  provider: StorageProvider
): Promise<Readable | fs.ReadStream> {
  if (provider === StorageProvider.S3) {
    const client = getS3Client();
    const res = await client.send(
      new GetObjectCommand({
        Bucket: config.s3.bucket,
        Key: storageKey,
      })
    );
    if (!res.Body) throw new Error('File body empty in object storage');
    return res.Body as Readable;
  }

  const fullPath = safeLocalPath(storageKey);
  if (!fs.existsSync(fullPath)) {
    const err = new Error('Stored file not found on disk') as Error & { status?: number };
    err.status = 404;
    throw err;
  }
  return fs.createReadStream(fullPath);
}
