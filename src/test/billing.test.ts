import { describe, expect, it } from "vitest";
import { laborCost } from "@/lib/billing";

const p = { dailyRate: 800, hourRate: 100, minHours: 2, overtimeAfter: 8, overtimePct: 50 };

describe("mão de obra", () => {
  it("diária = quantidade × valor da diária", () => expect(laborCost("diaria", 3, p)).toBe(2400));
  it("por hora respeita a hora mínima", () => expect(laborCost("hora", 1, p)).toBe(200));
  it("por hora aplica adicional de hora extra acima do limite", () => expect(laborCost("hora", 10, p)).toBe(800 + 300));
});
