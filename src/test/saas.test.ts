import { describe, expect, it } from "vitest";
import { isUuid, subscriptionAllowsWrites, trialDaysLeft, unwrapOne } from "@/lib/saas";

const now = new Date("2026-12-05T12:00:00Z");

describe("licença (SaaS)", () => {
  it("teste dentro do prazo e assinatura ativa ou em atraso podem gravar", () => {
    expect(subscriptionAllowsWrites({ planId: "trial", status: "trial", trialEndsAt: "2026-12-10T00:00:00Z" }, now)).toBe(true);
    expect(subscriptionAllowsWrites({ planId: "pro", status: "active" }, now)).toBe(true);
    expect(subscriptionAllowsWrites({ planId: "pro", status: "past_due" }, now)).toBe(true);
  });
  it("teste vencido, suspensa, cancelada ou sem licença só leem", () => {
    expect(subscriptionAllowsWrites({ planId: "trial", status: "trial", trialEndsAt: "2026-12-01T00:00:00Z" }, now)).toBe(false);
    expect(subscriptionAllowsWrites({ planId: "pro", status: "suspended" }, now)).toBe(false);
    expect(subscriptionAllowsWrites({ planId: "pro", status: "canceled" }, now)).toBe(false);
    expect(subscriptionAllowsWrites(null, now)).toBe(false);
  });
  it("conta os dias restantes do teste", () => {
    expect(trialDaysLeft({ planId: "trial", status: "trial", trialEndsAt: "2026-12-08T12:00:00Z" }, now)).toBe(3);
    expect(trialDaysLeft({ planId: "trial", status: "trial", trialEndsAt: "2026-12-01T00:00:00Z" }, now)).toBe(0);
    expect(trialDaysLeft({ planId: "pro", status: "active" }, now)).toBeNull();
  });
});

describe("utilitários SaaS", () => {
  it("valida UUIDs e rejeita ids locais", () => {
    expect(isUuid("3f2b8c1e-9d4a-4b7e-8a1c-0e5d6f7a8b9c")).toBe(true);
    expect(isUuid("k3j9x2ab")).toBe(false);
    expect(isUuid("a=1&b=2")).toBe(false);
    expect(isUuid(undefined)).toBe(false);
  });
  it("aceita objeto ou lista nas relações do PostgREST", () => {
    expect(unwrapOne({ a: 1 })).toEqual({ a: 1 });
    expect(unwrapOne([{ a: 1 }])).toEqual({ a: 1 });
    expect(unwrapOne([])).toBeNull();
    expect(unwrapOne(null)).toBeNull();
  });
});
