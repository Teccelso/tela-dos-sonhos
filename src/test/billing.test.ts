import { describe, expect, it } from "vitest";
import { laborCost, priceItemTotal } from "@/lib/billing";

const p = { dailyRate: 800, hourRate: 100, minHours: 2, overtimeAfter: 8, overtimePct: 50 };

describe("mão de obra", () => {
  it("diária = quantidade × valor da diária", () => expect(laborCost("diaria", 3, p)).toBe(2400));
  it("por hora respeita a hora mínima", () => expect(laborCost("hora", 1, p)).toBe(200));
  it("por hora aplica adicional de hora extra acima do limite", () => expect(laborCost("hora", 10, p)).toBe(800 + 300));
});

describe("preços por hora com valor inicial e hora adicional", () => {
  it("cobra o valor fixo inicial quando as horas estão incluídas", () => expect(priceItemTotal({ qty: 1, unit: 180, additionalHourRate: 70, includedHours: 1 })).toBe(180));
  it("soma o valor fixo por cada hora acima das horas incluídas", () => expect(priceItemTotal({ qty: 4, unit: 180, additionalHourRate: 70, includedHours: 1 })).toBe(390));
  it("mantém o cálculo antigo para preços fixos", () => expect(priceItemTotal({ qty: 3, unit: 50 })).toBe(150));
});
