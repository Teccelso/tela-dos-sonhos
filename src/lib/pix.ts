import { brandUpperName } from "./brand";
import type { PaymentSettings } from "./types";

function bytes(value: string) {
  return new TextEncoder().encode(value).length;
}
function tlv(id: string, value: string) {
  return id + String(bytes(value)).padStart(2, "0") + value;
}
function clean(value: string, max: number) {
  const normalized = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9 ]/g, " ").trim().toUpperCase();
  return Array.from(normalized).slice(0, max).join("") || brandUpperName();
}
function crc16(value: string) {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(value)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    crc &= 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function buildPixPayload(settings: PaymentSettings, amount?: number, reference?: string) {
  const key = settings.pix_key.trim();
  if (!key) return "";
  const merchant = tlv("00", "BR.GOV.BCB.PIX") + tlv("01", key);
  const account = tlv("26", merchant);
  const value = Number.isFinite(amount) && (amount ?? 0) > 0 ? tlv("54", (amount as number).toFixed(2)) : "";
  const txid = (reference || "***").replace(/[^a-zA-Z0-9]/g, "").slice(0, 25) || "***";
  const additional = tlv("62", tlv("05", txid));
  const payload = "000201" + "010211" + account + "52040000" + "5303986" + value + "5802BR" +
    tlv("59", clean(settings.beneficiary_name || brandUpperName(), 25)) +
    tlv("60", clean(settings.beneficiary_city || "SAO PAULO", 15)) + additional + "6304";
  return payload + crc16(payload);
}

export function pixQrImageUrl(payload: string, size = 220) {
  return payload ? `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&format=png&data=${encodeURIComponent(payload)}` : "";
}
