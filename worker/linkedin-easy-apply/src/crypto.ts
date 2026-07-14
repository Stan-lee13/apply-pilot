// AES-256-GCM encrypt/decrypt helpers for the LinkedIn session cookie.
// Key is a 32-byte (64-char hex) value held only by the worker.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const KEY_HEX = process.env.COOKIE_ENCRYPTION_KEY || "";
if (KEY_HEX.length !== 64) {
  console.warn("[crypto] COOKIE_ENCRYPTION_KEY missing or not 64 hex chars — encryption will fail at runtime.");
}
const KEY = KEY_HEX.length === 64 ? Buffer.from(KEY_HEX, "hex") : null;

export function encrypt(plaintext: string): string {
  if (!KEY) throw new Error("COOKIE_ENCRYPTION_KEY not configured");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", KEY, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Format: base64(iv).base64(tag).base64(ciphertext)
  return `${iv.toString("base64")}.${tag.toString("base64")}.${ct.toString("base64")}`;
}

export function decrypt(payload: string): string {
  if (!KEY) throw new Error("COOKIE_ENCRYPTION_KEY not configured");
  const parts = payload.split(".");
  if (parts.length !== 3) throw new Error("invalid ciphertext format");
  const iv = Buffer.from(parts[0], "base64");
  const tag = Buffer.from(parts[1], "base64");
  const ct = Buffer.from(parts[2], "base64");
  const decipher = createDecipheriv("aes-256-gcm", KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}
