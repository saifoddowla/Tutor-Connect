import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { SERVER_ENV } from '../../question-studio/server/config/env';

const VAULT_DIR = path.resolve(process.cwd(), './data/tutor-connect/private-docs');
const MAX_DOC_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);

function ensureVaultDir(): void {
  if (!fs.existsSync(VAULT_DIR)) {
    fs.mkdirSync(VAULT_DIR, { recursive: true, mode: 0o700 });
  }
}

function deriveVaultKey(): Buffer {
  return crypto.createHash('sha256').update(`jb-tc-vault:${SERVER_ENV.authSecret}`).digest();
}

export interface StoredVaultBlob {
  storageRef: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}

export function saveEncryptedDocPayload(
  docId: string,
  dataUrlOrBase64: string,
  declaredMime?: string
): StoredVaultBlob {
  ensureVaultDir();

  let mimeType = (declaredMime || '').trim().toLowerCase();
  let base64Body = String(dataUrlOrBase64 || '').trim();

  const dataUrlMatch = base64Body.match(/^data:([^;]+);base64,(.+)$/i);
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1].toLowerCase();
    base64Body = dataUrlMatch[2];
  }

  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new Error('নিরাপত্তা নীতি: শুধুমাত্র JPG, PNG অথবা PDF নথি (সর্বোচ্চ ২ MB) গ্রহণযোগ্য।');
  }

  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_DOC_BYTES) {
    throw new Error('নথির আকার অবশ্যই ১ বাইট থেকে সর্বোচ্চ ২ MB এর মধ্যে হতে হবে।');
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveVaultKey(), iv);
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const envelope = Buffer.concat([iv, authTag, encrypted]);
  const storageRef = `${docId.replace(/[^a-zA-Z0-9_-]/g, '')}.enc`;
  const targetPath = path.join(VAULT_DIR, storageRef);
  const tmpPath = `${targetPath}.tmp`;

  const fd = fs.openSync(tmpPath, 'w', 0o600);
  try {
    fs.writeSync(fd, envelope);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmpPath, targetPath);

  return {
    storageRef,
    mimeType,
    sizeBytes: buffer.length,
    sha256,
  };
}

export function readDecryptedDocPayload(storageRef: string): Buffer | null {
  if (!storageRef || storageRef.includes('..') || storageRef.includes('/') || storageRef.includes('\\')) {
    return null;
  }
  const targetPath = path.join(VAULT_DIR, storageRef);
  if (!fs.existsSync(targetPath)) return null;

  const envelope = fs.readFileSync(targetPath);
  if (envelope.length < 28) return null;

  const iv = envelope.subarray(0, 12);
  const authTag = envelope.subarray(12, 28);
  const ciphertext = envelope.subarray(28);

  const decipher = crypto.createDecipheriv('aes-256-gcm', deriveVaultKey(), iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function deleteVaultDocPayload(storageRef?: string): boolean {
  if (!storageRef || storageRef.includes('..') || storageRef.includes('/') || storageRef.includes('\\')) {
    return false;
  }
  const targetPath = path.join(VAULT_DIR, storageRef);
  if (!fs.existsSync(targetPath)) return false;
  fs.unlinkSync(targetPath);
  return true;
}

export function listVaultStorageStats(): { fileCount: number; totalBytes: number } {
  ensureVaultDir();
  const entries = fs.readdirSync(VAULT_DIR).filter((name) => name.endsWith('.enc'));
  let totalBytes = 0;
  for (const name of entries) {
    try {
      totalBytes += fs.statSync(path.join(VAULT_DIR, name)).size;
    } catch {
      // ignore
    }
  }
  return { fileCount: entries.length, totalBytes };
}
