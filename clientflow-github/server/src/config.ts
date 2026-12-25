import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const rawOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export const config = {
  env: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 4000),
  allowedOrigins: rawOrigins,
  jwtSecret:
    process.env.JWT_SECRET ||
    'dev-only-clientflow-basixera-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  allowSelfRegistration:
    String(process.env.ALLOW_SELF_REGISTRATION || 'false').toLowerCase() === 'true',
  storageProvider: (process.env.STORAGE_PROVIDER || 'local').toLowerCase() as
    | 'local'
    | 's3',
  maxUploadBytes: Number(process.env.MAX_UPLOAD_MB || 10) * 1024 * 1024,
  uploadDir: path.resolve(process.cwd(), 'uploads'),
  s3: {
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION || 'auto',
    bucket: process.env.S3_BUCKET,
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    publicBaseUrl: process.env.S3_PUBLIC_BASE_URL,
  },
  useEmbeddedPg:
    String(process.env.USE_EMBEDDED_PG || 'false').toLowerCase() === 'true',
  embeddedPgPort: Number(process.env.EMBEDDED_PG_PORT || 54329),
};

if (config.isProd && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production.');
}
