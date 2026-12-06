import { db, getSession } from "./supabase";
import type { Company, MaterialCatalogItem, PaymentSettings, Pricing, Ticket } from "./types";

/**
 * Camada de dados multiempresa (SaaS) do TecOS.
 *
 * Usa somente as tabelas novas `tecos_*` (ver docs/saas/001_tecos_multiempresa_aditivo.sql).
 * Não altera nem substitui nada do fluxo atual da Link Innova em `supabase.ts`.
 */

export type OrgRole = "owner" | "admin" | "tecnico";
export type SubscriptionStatus = "trial" | "active" | "past_due" | "suspended" | "canceled";

export interface Organization { id: string; name: string; document: string; email: string; phone: string; logoUrl?: string }
export interface Subscription { planId: string; status: SubscriptionStatus; trialEndsAt?: string | null; currentPeriodEnd?: string | null }
export interface OrgAccess { organization: Organization; role: OrgRole; subscription: Subscription | null }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isUuid = (value: string | undefined | null): value is string => Boolean(value && UUID.test(value));

function assertUuid(value: string, label: string) {
  if (!isUuid(value)) throw new Error(`${label} inválido.`);
  return value;
}

/** O PostgREST devolve objeto ou lista conforme a relação; aceita os dois. */
export function unwrapOne<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

/** A licença permite gravar? Teste válido, ativa ou em atraso gravam; suspensa/cancelada só lê. */
export function subscriptionAllowsWrites(sub: Subscription | null | undefined, now = new Date()): boolean {
  if (!sub) return false;
  if (sub.status === "active" || sub.status === "past_due") return true;
  if (sub.status === "trial") return !sub.trialEndsAt || new Date(sub.trialEndsAt).getTime() > now.getTime();
  return false;
}

/** Dias restantes do período de teste (0 se encerrado; null se não está em teste). */
export function trialDaysLeft(sub: Subscription | null | undefined, now = new Date()): number | null {
  if (!sub || sub.status !== "trial" || !sub.trialEndsAt) return null;
  const ms = new Date(sub.trialEndsAt).getTime() - now.getTime();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

type MemberRow = {
  role: OrgRole;
  blocked: boolean;
  organization: {
    id: string; name: string; document: string; email: string; phone: string; logo_url: string | null;
    subscription: { plan_id: string; status: SubscriptionStatus; trial_ends_at: string | null; current_period_end: string | null }
      | Array<{ plan_id: string; status: SubscriptionStatus; trial_ends_at: string | null; current_period_end: string | null }>
      | null;
  } | null;
};

/** Empresa (e papel) do usuário logado. Retorna null se ele ainda não pertence a nenhuma empresa. */
export async function fetchMyOrgAccess(): Promise<OrgAccess | null> {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão expirou. Entre novamente.");
  const rows = await db<MemberRow[]>(
    "tecos_org_members",
    `?select=role,blocked,organization:tecos_organizations(id,name,document,email,phone,logo_url,subscription:tecos_subscriptions(plan_id,status,trial_ends_at,current_period_end))&user_id=eq.${encodeURIComponent(session.user.id)}&limit=1`,
  );
  const row = rows[0];
  if (!row?.organization) return null;
  if (row.blocked) throw new Error("Seu acesso a esta empresa está bloqueado. Procure o administrador.");
  const o = row.organization;
  const sub = unwrapOne(o.subscription);
  return {
    role: row.role,
    organization: { id: o.id, name: o.name, document: o.document, email: o.email, phone: o.phone, ...(o.logo_url ? { logoUrl: o.logo_url } : {}) },
    subscription: sub ? { planId: sub.plan_id, status: sub.status, trialEndsAt: sub.trial_ends_at, currentPeriodEnd: sub.current_period_end } : null,
  };
}

/** Cria a empresa do usuário logado (ele vira dono) com 14 dias de teste. */
export async function createOrganization(input: { name: string; document?: string; email?: string; phone?: string }): Promise<string> {
  return db<string>("rpc/tecos_create_organization", "", {
    method: "POST",
    body: JSON.stringify({ _name: input.name, _document: input.document ?? "", _email: input.email ?? "", _phone: input.phone ?? "" }),
  });
}

export async function updateOrganization(orgId: string, patch: Partial<Pick<Organization, "name" | "document" | "email" | "phone">> & { logoUrl?: string | null }) {
  assertUuid(orgId, "ID da empresa");
  const body: Record<string, unknown> = {};
  if (patch.name !== undefined) body.name = patch.name;
  if (patch.document !== undefined) body.document = patch.document;
  if (patch.email !== undefined) body.email = patch.email;
  if (patch.phone !== undefined) body.phone = patch.phone;
  if (patch.logoUrl !== undefined) body.logo_url = patch.logoUrl;
  await db("tecos_organizations", `?id=eq.${orgId}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(body) });
}

/** Próximo número de OS da empresa, sequenciado no servidor (sem conflito entre empresas). */
export async function nextTicketCode(orgId: string): Promise<string> {
  return db<string>("rpc/tecos_next_ticket_code", "", { method: "POST", body: JSON.stringify({ _org: assertUuid(orgId, "ID da empresa") }) });
}

/* ------------------------------- Chamados ------------------------------- */

export async function fetchOrgTickets(orgId: string): Promise<Ticket[]> {
  assertUuid(orgId, "ID da empresa");
  const rows = await db<Array<{ id: string; payload: Ticket }>>(
    "tecos_org_tickets",
    `?select=id,payload&organization_id=eq.${orgId}&order=updated_at.desc`,
  );
  return rows.map((row) => ({ ...row.payload, serverId: row.id }));
}

/**
 * Dono/admin grava tudo (inclusive a atribuição); o técnico só atualiza o conteúdo
 * do chamado atribuído a ele (as regras do banco impedem qualquer outra coisa).
 */
export async function saveOrgTicket(orgId: string, ticket: Ticket, role: OrgRole): Promise<Ticket> {
  assertUuid(orgId, "ID da empresa");
  const session = await getSession();
  if (!session) throw new Error("Sua sessão expirou. Entre novamente.");
  const payload = { ...ticket };
  delete payload.serverId;
  const assignedId = isUuid(ticket.technicianId) ? ticket.technicianId : null;

  if (ticket.serverId) {
    assertUuid(ticket.serverId, "ID do chamado");
    const body = role === "tecnico" ? { payload } : { payload, assigned_technician_id: assignedId };
    const updated = await db<Array<{ id: string }>>(
      "tecos_org_tickets",
      `?id=eq.${ticket.serverId}&organization_id=eq.${orgId}`,
      { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(body) },
    );
    if (!updated[0]?.id) throw new Error("A atualização não foi confirmada. Verifique sua licença e se o chamado ainda está atribuído a você.");
    return ticket;
  }

  if (role === "tecnico") throw new Error("Somente o administrador cria chamados.");
  const inserted = await db<Array<{ id: string }>>("tecos_org_tickets", "", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ organization_id: orgId, ticket_code: ticket.id, payload, created_by: session.user.id, assigned_technician_id: assignedId }),
  });
  if (!inserted[0]?.id) throw new Error("O servidor não confirmou a gravação do chamado.");
  return { ...ticket, serverId: inserted[0].id };
}

export async function deleteOrgTicket(orgId: string, serverId: string) {
  assertUuid(orgId, "ID da empresa");
  assertUuid(serverId, "ID do chamado");
  await db("tecos_org_tickets", `?id=eq.${serverId}&organization_id=eq.${orgId}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
}

/* ----------------------- Clientes e catálogo de materiais ----------------------- */

async function fetchPayloadRows<T extends { id: string }>(table: string, orgId: string): Promise<T[]> {
  assertUuid(orgId, "ID da empresa");
  const rows = await db<Array<{ id: string; payload: Omit<T, "id"> }>>(table, `?select=id,payload&organization_id=eq.${orgId}&order=created_at.asc`);
  return rows.map((row) => ({ ...row.payload, id: row.id }) as T);
}

/** Cria (id local ainda não é UUID) ou atualiza (id UUID do servidor) e devolve o item com o id do servidor. */
async function savePayloadRow<T extends { id: string }>(table: string, orgId: string, item: T): Promise<T> {
  assertUuid(orgId, "ID da empresa");
  const { id, ...payload } = item;
  if (isUuid(id)) {
    await db(table, `?id=eq.${id}&organization_id=eq.${orgId}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ payload }) });
    return item;
  }
  const inserted = await db<Array<{ id: string }>>(table, "", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ organization_id: orgId, payload }),
  });
  if (!inserted[0]?.id) throw new Error("O servidor não confirmou a gravação.");
  return { ...item, id: inserted[0].id };
}

async function deletePayloadRow(table: string, orgId: string, id: string) {
  assertUuid(orgId, "ID da empresa");
  assertUuid(id, "ID do registro");
  await db(table, `?id=eq.${id}&organization_id=eq.${orgId}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
}

export const fetchOrgClients = (orgId: string) => fetchPayloadRows<Company>("tecos_org_clients", orgId);
export const saveOrgClient = (orgId: string, company: Company) => savePayloadRow("tecos_org_clients", orgId, company);
export const deleteOrgClient = (orgId: string, id: string) => deletePayloadRow("tecos_org_clients", orgId, id);

export const fetchOrgMaterials = (orgId: string) => fetchPayloadRows<MaterialCatalogItem>("tecos_org_materials", orgId);
export const saveOrgMaterial = (orgId: string, item: MaterialCatalogItem) => savePayloadRow("tecos_org_materials", orgId, item);
export const deleteOrgMaterial = (orgId: string, id: string) => deletePayloadRow("tecos_org_materials", orgId, id);

/* ------------------------------ Preços e pagamento ------------------------------ */

/** Preços da empresa, ou null enquanto ela ainda não configurou nada. */
export async function fetchOrgPricing(orgId: string): Promise<Pricing | null> {
  assertUuid(orgId, "ID da empresa");
  const rows = await db<Array<{ pricing: Partial<Pricing> }>>("tecos_org_settings", `?select=pricing&organization_id=eq.${orgId}&limit=1`);
  const pricing = rows[0]?.pricing;
  return pricing && Object.keys(pricing).length > 0 ? (pricing as Pricing) : null;
}

export async function saveOrgPricing(orgId: string, pricing: Pricing) {
  assertUuid(orgId, "ID da empresa");
  await db("tecos_org_settings", `?organization_id=eq.${orgId}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ pricing }) });
}

const PAYMENT_COLUMNS = "pix_key,pix_key_type,beneficiary_name,beneficiary_city,bank_name,bank_branch,bank_account,bank_account_type,document_number";

export async function fetchOrgPaymentSettings(orgId: string): Promise<PaymentSettings | null> {
  assertUuid(orgId, "ID da empresa");
  const rows = await db<PaymentSettings[]>("tecos_org_payment_settings", `?select=${PAYMENT_COLUMNS}&organization_id=eq.${orgId}&limit=1`);
  return rows[0] ?? null;
}

export async function saveOrgPaymentSettings(orgId: string, settings: PaymentSettings) {
  assertUuid(orgId, "ID da empresa");
  await db("tecos_org_payment_settings", `?organization_id=eq.${orgId}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(settings) });
}
