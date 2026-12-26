import crypto from "crypto";
import { config } from "@/config";

const ALGO = "aes-256-gcm";
const KEY = crypto
  .createHash("sha256")
  .update(config.jwtSecret || "fallback-key")
  .digest();

export function encryptSecret(plainText?: string): string | undefined {
  if (!plainText) return undefined;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, KEY, iv);
  const encrypted = Buffer.concat([
    cipher.update(plainText, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(cipherText?: string): string | undefined {
  if (!cipherText) return undefined;
  const parts = cipherText.split(":");
  if (parts.length !== 3) return undefined;
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    ALGO,
    KEY,
    Buffer.from(ivHex, "hex"),
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function maskSecret(cipherText?: string): string {
  return cipherText ? "••••••••••••" : "";
}
