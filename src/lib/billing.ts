import type { Pricing, Ticket } from "./types";

export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Hours between arrival and finish, rounded to 2 decimals. */
export function autoHours(t: Pick<Ticket, "arrivedAt" | "finishedAt">, now = new Date()): number {
  if (!t.arrivedAt) return 0;
  const end = t.finishedAt ? new Date(t.finishedAt) : now;
  const h = (end.getTime() - new Date(t.arrivedAt).getTime()) / 3_600_000;
  return Math.max(0, Math.round(h * 100) / 100);
}

export function effectiveHours(t: Ticket, now = new Date()): number {
  return t.hoursAuto ? autoHours(t, now) : t.hours;
}

/** Labor: daily = days × daily rate. Hourly = max(hours, minimum) × rate, hours beyond the overtime threshold get the overtime surcharge. */
export function laborCost(mode: Ticket["billingMode"], qty: number, p: Pricing): number {
  if (mode === "diaria") return Math.max(0, qty) * p.dailyRate;
  const h = Math.max(qty, p.minHours);
  const regular = Math.min(h, p.overtimeAfter);
  const extra = Math.max(0, h - p.overtimeAfter);
  return regular * p.hourRate + extra * p.hourRate * (1 + p.overtimePct / 100);
}

export function priceItemTotal(item: { qty: number; unit: number; additionalHourRate?: number; includedHours?: number }): number {
  if (item.additionalHourRate == null) return item.qty * item.unit;
  return item.unit + Math.max(0, item.qty - (item.includedHours ?? 1)) * item.additionalHourRate;
}

export function totals(t: Ticket, p: Pricing, now = new Date()) {
  if (t.noCharge) return { qty: 0, labor: 0, materials: 0, services: 0, tolls: 0, parkings: 0, total: 0 };
  const qty = t.billingMode === "diaria" ? t.days : effectiveHours(t, now);
  const priceItems = t.priceItems ?? [];
  // Quando o chamado usa preços da tabela, o valor da tabela já é a cobrança do serviço:
  // não soma a mão de obra (hora mínima / diária) por cima, senão o preço fixo sai maior que o cadastrado.
  const labor = priceItems.length > 0 ? 0 : laborCost(t.billingMode, qty, p);
  const materials = t.materials.reduce((s, m) => s + m.qty * m.unit, 0);
  const services = priceItems.reduce((s, item) => s + priceItemTotal(item), 0);
  const tolls = t.tolls.reduce((s, e) => s + e.value, 0);
  const parkings = t.parkings.reduce((s, e) => s + e.value, 0);
  return { qty, labor, materials, services, tolls, parkings, total: labor + materials + services + tolls + parkings };
}

export function mapsUrl(t: Pick<Ticket, "address" | "lat" | "lng">) {
  const dest = t.lat != null && t.lng != null ? `${t.lat},${t.lng}` : t.address;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}&travelmode=driving`;
}
export function wazeUrl(t: Pick<Ticket, "address" | "lat" | "lng">) {
  return t.lat != null && t.lng != null
    ? `https://waze.com/ul?ll=${t.lat},${t.lng}&navigate=yes`
    : `https://waze.com/ul?q=${encodeURIComponent(t.address)}&navigate=yes`;
}
