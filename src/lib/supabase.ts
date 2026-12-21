import type { PaymentSettings, Technician, Ticket } from "./types";

const SUPABASE_URL = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) || "https://uwpubdzruggjwkddsdxp.supabase.co";
const SUPABASE_KEY = (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) || "sb_publishable_K6Qdj4AVOAUoZ6W5uhiweg_u9b8bNXP";
const STORAGE_KEY = "tecos-supabase-session";

export type AuthSession = { access_token: string; refresh_token: string; expires_at?: number; user: { id: string; email?: string } };
type ApiError = { error?: string; message?: string; msg?: string; error_description?: string };

function config() {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error("Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY no ambiente do TecOS.");
  return { url: SUPABASE_URL.endsWith("/") ? SUPABASE_URL.slice(0, -1) : SUPABASE_URL, key: SUPABASE_KEY };
}
function readSession(): AuthSession | null {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as AuthSession | null; } catch { return null; }
}
function saveSession(session: AuthSession | null) {
  if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  else localStorage.removeItem(STORAGE_KEY);
}
async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const { url, key } = config();
  const response = await fetch(`${url}${path}`, {
    ...init,
    headers: { apikey: key, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
  });
  const body = await response.text();
  let data: unknown = null;
  if (body) {
    try {
      data = JSON.parse(body) as unknown;
    } catch {
      data = { message: body };
    }
  }
  if (!response.ok) {
    const apiError = data && typeof data === "object" ? data as ApiError : {};
    const detail = apiError.error || apiError.message || apiError.msg || apiError.error_description;
    throw new Error(detail || `Falha no Supabase (${response.status}).`);
  }
  return data as T;
}
export async function signIn(email: string, password: string) {
  const data = await request<AuthSession>("/auth/v1/token?grant_type=password", { method: "POST", body: JSON.stringify({ email, password }) });
  saveSession(data);
  return data;
}
let refreshInFlight: Promise<AuthSession | null> | null = null;

function withExpiry(session: AuthSession): AuthSession {
  if (session.expires_at) return session;
  const expiresIn = Number((session as AuthSession & { expires_in?: number }).expires_in || 3600);
  return { ...session, expires_at: Math.floor(Date.now() / 1000) + expiresIn };
}

async function refreshSession(session: AuthSession): Promise<AuthSession | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const refreshed = await request<AuthSession>("/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        body: JSON.stringify({ refresh_token: session.refresh_token }),
      });
      const next = withExpiry({ ...refreshed, user: refreshed.user?.id ? refreshed.user : session.user });
      saveSession(next);
      return next;
    } catch (error) {
      // Uma falha de rede/indisponibilidade temporária não deve apagar a sessão.
      // Mantemos o refresh token para tentar novamente na próxima operação.
      console.warn("Não foi possível renovar a sessão agora; ela será renovada novamente na próxima tentativa.", error);
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function getSession() {
  let session = readSession();
  if (!session) return null;

  session = withExpiry(session);
  if (session.expires_at && session.expires_at * 1000 < Date.now() + 120_000) {
    const refreshed = await refreshSession(session);
    if (refreshed) session = refreshed;
    // Não removemos a sessão em caso de falha transitória. O próximo acesso
    // tentará renovar o token novamente, sem exigir novo login.
  }

  if (!session.user?.id) {
    try {
      const user = await request<{ id: string; email?: string }>("/auth/v1/user", {}, session.access_token);
      session = { ...session, user };
      saveSession(session);
    } catch {
      // Não limpar credenciais persistidas por falha temporária de validação.
      return session;
    }
  }
  return session;
}
export async function getTechnicianAccess(session: AuthSession) {
  const userId = session.user.id;
  const [types, profiles, settings] = await Promise.all([
    request<Array<{ account_type: string }>>(`/rest/v1/user_account_types?select=account_type&user_id=eq.${encodeURIComponent(userId)}&limit=1`, {}, session.access_token),
    request<Array<{ full_name: string | null; email: string | null; phone: string | null }>>(`/rest/v1/profiles?select=full_name,email,phone&id=eq.${encodeURIComponent(userId)}&limit=1`, {}, session.access_token),
    request<Array<{ blocked: boolean; removed_at: string | null; visible_pages: string[] | null }>>(`/rest/v1/user_access_settings?select=blocked,removed_at,visible_pages&user_id=eq.${encodeURIComponent(userId)}&limit=1`, {}, session.access_token),
  ]);
  if (types[0]?.account_type !== "tecnico") return null;
  const access = settings[0];
  if (access?.blocked || access?.removed_at) throw new Error("Acesso do técnico bloqueado. Procure o administrador.");
  const profile = profiles[0];
  return { id: userId, name: profile?.full_name || session.user.email?.split("@")[0] || "Técnico", email: profile?.email || session.user.email || "", phone: profile?.phone || "" };
}
export async function isMaster(session: AuthSession) {
  try {
    const rows = await request<{ user_id: string }[]>(`/rest/v1/master_admins?select=user_id&user_id=eq.${encodeURIComponent(session.user.id)}&limit=1`, {}, session.access_token);
    return rows.some((row) => row.user_id === session.user.id);
  } catch {
    // Falha ao consultar a lista Master não deve impedir a verificação
    // independente da conta de técnico; getTechnicianAccess valida o tipo.
    return false;
  }
}
/**
 * Carrega os técnicos reais (contas do tipo "tecnico") do Supabase.
 * A lista local do navegador só tem os técnicos criados naquele aparelho,
 * então sem isso o administrador não consegue atribuir chamados a quem
 * realmente tem acesso. Requer sessão de administrador Master.
 */
export async function fetchTechnicians(): Promise<Technician[]> {
  const types = await db<Array<{ user_id: string }>>("user_account_types", "?select=user_id&account_type=eq.tecnico");
  if (!types.length) return [];
  const ids = types.map((row) => encodeURIComponent(row.user_id)).join(",");
  const profiles = await db<Array<{ id: string; full_name: string | null; email: string | null; phone: string | null; avatar_url: string | null }>>("profiles", `?select=id,full_name,email,phone,avatar_url&id=in.(${ids})`);
  const hidden = new Set<string>();
  const settings = await db<Array<{ user_id: string; blocked: boolean; removed_at: string | null }>>("user_access_settings", `?select=user_id,blocked,removed_at&user_id=in.(${ids})`);
  settings.forEach((row) => { if (row.blocked || row.removed_at) hidden.add(row.user_id); });
  return profiles
    .filter((profile) => !hidden.has(profile.id))
    .map((profile) => {
      const email = (profile.email ?? "").trim().toLowerCase();
      return { id: profile.id, name: profile.full_name?.trim() || email.split("@")[0] || "Técnico", phone: profile.phone ?? "", ...(email ? { email } : {}), ...(profile.avatar_url ? { avatarUrl: profile.avatar_url } : {}) };
    });
}

/**
 * Exclui o técnico de forma persistente. O registro de autenticação é preservado
 * para manter o histórico, mas o acesso fica bloqueado e marcado como removido.
 */
/**
 * Remove o técnico da lista de ativos e bloqueia seu acesso.
 * Mantém a conta e os chamados antigos para preservar o histórico.
 */
export async function deleteTechnicianAccount(userId: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    throw new Error("ID de técnico inválido.");
  }
  const removedAt = new Date().toISOString();
  await db(
    "user_access_settings",
    "?on_conflict=user_id",
    {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ user_id: userId, blocked: true, removed_at: removedAt }),
    },
  );
}
export async function provisionTechnician(input: {
  fullName: string;
  email: string;
  password: string;
}) {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão expirou. Entre novamente como Administrador Master.");
  return request<{ ok: true; userId: string; email: string; confirmationSent: false }>(
    "/functions/v1/provision-technician",
    {
      method: "POST",
      body: JSON.stringify({
        ...input,
        allCompanies: true,
        visiblePages: ["chamados"],
        mobileTicketFields: ["ticket", "opened_at", "status"],
      }),
    },
    session.access_token,
  );
}

/**
 * Centraliza os chamados do Link Innova no Supabase.
 * O payload mantém todos os campos específicos do formulário sem alterar
 * a tabela tickets usada por outros módulos/sistemas deste projeto.
 */

export async function fetchPaymentSettings(): Promise<PaymentSettings | null> {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão expirou. Entre novamente.");
  if (!(await isMaster(session))) throw new Error("Somente o Administrador Master pode acessar os dados de recebimento.");
  const rows = await db<PaymentSettings[]>(
    "linkinnova_payment_settings",
    `?select=pix_key,pix_key_type,beneficiary_name,beneficiary_city,bank_name,bank_branch,bank_account,bank_account_type,document_number&user_id=eq.${encodeURIComponent(session.user.id)}&limit=1`,
  );
  return rows[0] ?? null;
}

export async function savePaymentSettings(settings: PaymentSettings) {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão expirou. Entre novamente.");
  if (!(await isMaster(session))) throw new Error("Somente o Administrador Master pode alterar os dados de recebimento.");
  await db(
    "linkinnova_payment_settings",
    "?on_conflict=user_id",
    {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ ...settings, user_id: session.user.id, updated_at: new Date().toISOString() }),
    },
  );
}

export async function fetchLinkTickets(): Promise<Ticket[]> {
  const rows = await db<Array<{ id: string; payload: Ticket }>>(
    "linkinnova_tickets",
    "?select=id,payload&order=updated_at.desc",
  );
  return rows.map((row) => ({ ...row.payload, serverId: row.id }));
}

export async function fetchAssignedTechnicianTickets(_technicianEmail: string, technicianId: string): Promise<Ticket[]> {
  const rows = await db<Array<{ id: string; payload: Ticket }>>(
    "linkinnova_tickets",
    `?select=id,payload&assigned_technician_id=eq.${encodeURIComponent(technicianId)}&order=updated_at.desc`,
  );
  return rows.map((row) => ({ ...row.payload, serverId: row.id }));
}

/** Campos do chamado que o técnico pode alterar; espelha a regra do trigger no Supabase
 *  (supabase/migrations/20261205235617_restrict_linkinnova_technician_ticket_updates.sql). */
const TECHNICIAN_EDITABLE_KEYS = [
  "status", "startTravelAt", "arrivedAt", "hoursAuto", "finishedAt", "signedBy", "signerDocument",
  "closureNotes", "signatureDataUrl", "technicianSignedBy", "technicianSignatureDataUrl", "tolls", "parkings",
] as const;

export async function saveLinkTicket(ticket: Ticket): Promise<Ticket> {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão expirou. Entre novamente.");
  const master = await isMaster(session);
  const assignedId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ticket.technicianId)
    ? ticket.technicianId
    : null;
  if (!master && assignedId !== session.user.id) {
    throw new Error("Você só pode atualizar chamados atribuídos à sua própria conta de técnico.");
  }
  const payload = { ...ticket };
  delete payload.serverId;
  const updatedAt = new Date().toISOString();

  if (master) {
    if (ticket.serverId) {
      await db(
        "linkinnova_tickets",
        `?id=eq.${encodeURIComponent(ticket.serverId)}`,
        {
          method: "PATCH",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ payload, assigned_technician_id: assignedId, updated_at: updatedAt }),
        },
      );
      return ticket;
    }
    const inserted = await db<Array<{ id: string }>>(
      "linkinnova_tickets",
      "",
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          ticket_code: ticket.id,
          payload,
          created_by: session.user.id,
          assigned_technician_id: assignedId,
        }),
      },
    );
    if (!inserted[0]?.id) throw new Error("O Supabase não confirmou a gravação do chamado.");
    return { ...ticket, serverId: inserted[0].id };
  }

  if (!ticket.serverId) throw new Error("Este chamado ainda não foi sincronizado pelo administrador.");
  // O banco só deixa o técnico alterar o andamento e os dados de conclusão; qualquer outra
  // diferença (pagamento, vencimento, valores) é recusada com erro 403. A cópia local do técnico
  // pode estar desatualizada em relação ao que o administrador mudou, então parte-se sempre da
  // versão atual do servidor e só os campos permitidos são aplicados por cima.
  const scope = `id=eq.${encodeURIComponent(ticket.serverId)}&assigned_technician_id=eq.${encodeURIComponent(session.user.id)}`;
  const currentRows = await db<Array<{ payload: Record<string, unknown> }>>("linkinnova_tickets", `?select=payload&${scope}&limit=1`);
  const serverPayload = currentRows[0]?.payload;
  if (!serverPayload) throw new Error("Este chamado não está mais disponível para a sua conta. Atualize a lista.");
  const technicianPayload: Record<string, unknown> = { ...serverPayload };
  const source = ticket as unknown as Record<string, unknown>;
  for (const key of TECHNICIAN_EDITABLE_KEYS) {
    if (source[key] !== undefined) technicianPayload[key] = source[key];
  }
  const updatedRows = await db<Array<{ id: string }>>(
    "linkinnova_tickets",
    `?${scope}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ payload: technicianPayload, updated_at: updatedAt }),
    },
  );
  if (!updatedRows[0]?.id) {
    throw new Error("O Supabase não confirmou a atualização. Verifique se seu acesso continua ativo e se a alteração está autorizada.");
  }
  return { ...(technicianPayload as unknown as Ticket), serverId: ticket.serverId };
}

export async function deleteLinkTicket(serverId: string) {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão expirou. Entre novamente.");
  if (!(await isMaster(session))) throw new Error("Somente o administrador Master pode excluir chamados.");
  if (!serverId) throw new Error("Este chamado ainda não está sincronizado com o Supabase.");
  await db("linkinnova_tickets", `?id=eq.${encodeURIComponent(serverId)}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
}

export async function deleteLinkTickets() {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão expirou. Entre novamente.");
  if (!(await isMaster(session))) throw new Error("Somente o administrador Master pode limpar a fila.");
  await db("linkinnova_tickets", "?id=not.is.null", { method: "DELETE", headers: { Prefer: "return=minimal" } });
}

/**
 * Remove da agenda (ticket_agenda_items) os chamados excluídos pelo administrador,
 * para que o painel do técnico deixe de exibi-los na próxima atualização.
 */
export async function deleteAgendaItems(ticketRefs: string[]) {
  if (!ticketRefs.length) return;
  const refs = ticketRefs.map((ref) => `"${ref.replace(/"/g, "")}"`).map(encodeURIComponent).join(",");
  await db("ticket_agenda_items", `?ticket_ref=in.(${refs})`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
}

export async function signOut() {
  const session = readSession();
  if (session) { try { await request("/auth/v1/logout", { method: "POST" }, session.access_token); } catch { /* local logout must still complete */ } }
  saveSession(null);
}
export async function db<T>(table: string, query: string, init: RequestInit = {}) {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão não está disponível. Entre novamente.");
  try {
    return await request<T>(`/rest/v1/${table}${query}`, init, session.access_token);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const tokenExpired = /jwt|token.*(expired|invalid)|expired.*token|401/i.test(message);
    if (!tokenExpired) throw error;
    const refreshed = await refreshSession(session);
    if (!refreshed) throw error;
    return request<T>(`/rest/v1/${table}${query}`, init, refreshed.access_token);
  }
}
export function hasSupabaseConfig() { return Boolean(SUPABASE_URL && SUPABASE_KEY); }

export async function sendPasswordReset(email: string, redirectTo: string) {
  return request<void>(`/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`, { method: "POST", body: JSON.stringify({ email }) });
}
export async function updatePassword(password: string) {
  const session = await getSession();
  if (!session) throw new Error("Link de redefinição inválido ou expirado. Solicite um novo e-mail.");
  await request("/auth/v1/user", { method: "PUT", body: JSON.stringify({ password }) }, session.access_token);
  saveSession(null);
}
export function restoreRecoverySessionFromUrl() {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");
  if (!access_token || !refresh_token || params.get("type") !== "recovery") return false;
  const expiresIn = Number(params.get("expires_in") || 3600);
  const expiresAt = Number(params.get("expires_at") || Math.floor(Date.now() / 1000) + expiresIn);
  saveSession({ access_token, refresh_token, expires_at: expiresAt, user: { id: "", email: "" } });
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  return true;
}


export async function fetchProfileAvatar(userId: string): Promise<string | null> {
  const rows = await db<Array<{ avatar_url: string | null }>>(
    "profiles",
    `?select=avatar_url&id=eq.${encodeURIComponent(userId)}&limit=1`,
  );
  return rows[0]?.avatar_url ?? null;
}

export async function uploadProfilePhoto(file: File): Promise<string> {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão expirou. Entre novamente.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Use uma imagem JPG, PNG ou WebP.");
  }
  if (file.size > 5 * 1024 * 1024) throw new Error("A foto deve ter no máximo 5 MB.");
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${session.user.id}/avatar-${Date.now()}.${extension}`;
  const { url, key } = config();
  const response = await fetch(`${url}/storage/v1/object/profile-photos/${path}`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": file.type,
      "x-upsert": "true",
    },
    body: file,
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || "Não foi possível enviar sua foto.");
  }
  const publicUrl = `${url}/storage/v1/object/public/profile-photos/${path}`;
  await db("profiles", `?id=eq.${encodeURIComponent(session.user.id)}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ avatar_url: publicUrl }),
  });
  return publicUrl;
}

export async function removeProfilePhoto(): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão expirou. Entre novamente.");
  const current = await fetchProfileAvatar(session.user.id);
  if (current) {
    const marker = "/storage/v1/object/public/profile-photos/";
    const index = current.indexOf(marker);
    if (index >= 0) {
      const path = current.slice(index + marker.length);
      const { url, key } = config();
      await fetch(`${url}/storage/v1/object/profile-photos/${path}`, {
        method: "DELETE",
        headers: { apikey: key, Authorization: `Bearer ${session.access_token}` },
      });
    }
  }
  await db("profiles", `?id=eq.${encodeURIComponent(session.user.id)}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ avatar_url: null }),
  });
}


export type NfseSettings = {
  legal_name: string;
  cnpj: string;
  municipal_registration: string;
  city: string;
  state: string;
  tax_regime: "simples_nacional";
  national_service_code: string;
  municipal_service_code: string;
  service_description: string;
  iss_rate: number | null;
  environment: "homologacao" | "producao";
  provider: "nao_configurado" | "emissor_nacional" | "provedor_api";
};

export type NfseDocument = {
  id: string;
  ticket_code: string;
  recipient_name: string;
  recipient_document: string;
  service_description: string;
  amount: number;
  status: "rascunho" | "aguardando_configuracao" | "enviando" | "autorizada" | "rejeitada" | "cancelamento_solicitado" | "cancelada";
  invoice_number: string | null;
  verification_code: string | null;
  pdf_url: string | null;
  error_message: string | null;
  created_at: string;
};

export async function fetchNfseSettings(): Promise<NfseSettings | null> {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão não está disponível. Entre novamente.");
  if (!(await isMaster(session))) throw new Error("Somente o Administrador Master pode acessar a configuração fiscal.");
  const rows = await db<NfseSettings[]>(
    "linkinnova_nfse_settings",
    "?select=legal_name,cnpj,municipal_registration,city,state,tax_regime,national_service_code,municipal_service_code,service_description,iss_rate,environment,provider&user_id=eq." + encodeURIComponent(session.user.id) + "&limit=1",
  );
  return rows[0] ?? null;
}

export async function saveNfseSettings(settings: NfseSettings): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão não está disponível. Entre novamente.");
  if (!(await isMaster(session))) throw new Error("Somente o Administrador Master pode alterar a configuração fiscal.");
  await db("linkinnova_nfse_settings", "?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ ...settings, user_id: session.user.id, updated_at: new Date().toISOString() }),
  });
}

const NFSE_CERTIFICATE_BUCKET = "nfse-certificates";
const NFSE_CERTIFICATE_PFX = "certificado-a1.pfx";
const NFSE_CERTIFICATE_CER = "certificado-a1.cer";

async function nfseCertificateContext(fileName: string) {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão não está disponível. Entre novamente.");
  if (!(await isMaster(session))) throw new Error("Somente o Administrador Master pode gerenciar o certificado fiscal.");
  const { url, key } = config();
  return { session, url, key, objectPath: session.user.id + "/" + fileName };
}

export async function fetchNfseCertificateStatus(): Promise<{ pfx: boolean; cer: boolean }> {
  const { session, url, key } = await nfseCertificateContext(NFSE_CERTIFICATE_PFX);
  const response = await fetch(url + "/storage/v1/object/list/" + NFSE_CERTIFICATE_BUCKET, {
    method: "POST",
    headers: { apikey: key, Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
    body: JSON.stringify({ prefix: session.user.id, limit: 100, offset: 0 }),
  });
  if (!response.ok) { const detail = await response.text(); throw new Error(detail || "Não foi possível verificar os certificados armazenados."); }
  const files = await response.json() as Array<{ name?: string }>;
  return { pfx: files.some((file) => file.name === NFSE_CERTIFICATE_PFX), cer: files.some((file) => file.name === NFSE_CERTIFICATE_CER) };
}

export async function uploadNfseCertificate(file: File): Promise<void> {
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) throw new Error("O certificado deve ter até 5 MB.");
  const isCer = /\.cer$/i.test(file.name);
  if (!isCer && !/\.(pfx|p12)$/i.test(file.name)) throw new Error("Use um arquivo .PFX, .P12 ou .CER.");
  const fileName = isCer ? NFSE_CERTIFICATE_CER : NFSE_CERTIFICATE_PFX;
  const { session, url, key, objectPath } = await nfseCertificateContext(fileName);
  const contentType = isCer ? "application/pkix-cert" : "application/x-pkcs12";
  const response = await fetch(url + "/storage/v1/object/" + NFSE_CERTIFICATE_BUCKET + "/" + objectPath, {
    method: "POST",
    headers: { apikey: key, Authorization: "Bearer " + session.access_token, "Content-Type": contentType, "x-upsert": "true" },
    body: file,
  });
  if (!response.ok) { const detail = await response.text(); throw new Error(detail || "O armazenamento recusou o certificado."); }
}

export async function downloadNfseCertificate(kind: "pfx" | "cer" = "pfx"): Promise<void> {
  const fileName = kind === "cer" ? NFSE_CERTIFICATE_CER : NFSE_CERTIFICATE_PFX;
  const { session, url, key, objectPath } = await nfseCertificateContext(fileName);
  const response = await fetch(url + "/storage/v1/object/" + NFSE_CERTIFICATE_BUCKET + "/" + objectPath, {
    headers: { apikey: key, Authorization: "Bearer " + session.access_token },
  });
  if (!response.ok) { const detail = await response.text(); throw new Error(detail || "Não foi possível baixar o certificado."); }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function fetchNfseDocuments(): Promise<NfseDocument[]> {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão não está disponível. Entre novamente.");
  if (!(await isMaster(session))) throw new Error("Somente o Administrador Master pode consultar as notas fiscais.");
  return db<NfseDocument[]>(
    "linkinnova_nfse_documents",
    "?select=id,ticket_code,recipient_name,recipient_document,service_description,amount,status,invoice_number,verification_code,pdf_url,error_message,created_at&order=created_at.desc&limit=100",
  );
}

/** Cria somente um rascunho local no banco. Não transmite nem autoriza NFS-e. */
export async function createNfseDraft(input: {
  ticket_code: string;
  recipient_name: string;
  recipient_document: string;
  service_description: string;
  amount: number;
}): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão não está disponível. Entre novamente.");
  if (!(await isMaster(session))) throw new Error("Somente o Administrador Master pode preparar notas fiscais.");
  await db("linkinnova_nfse_documents", "", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ ...input, user_id: session.user.id, status: "aguardando_configuracao" }),
  });
}


export type NfseMunicipalParametersResult = {
  ok: true;
  environment: "homologacao";
  municipalityCode: string;
  source: string;
  checkedAt: string;
  parameters: unknown;
};

/** Consulta os parâmetros oficiais do convênio de São Paulo em Produção Restrita. */
export async function fetchNfseMunicipalParameters(): Promise<NfseMunicipalParametersResult> {
  const session = await getSession();
  if (!session) throw new Error("Sua sessão não está disponível. Entre novamente.");
  if (!(await isMaster(session))) throw new Error("Somente o Administrador Master pode consultar os parâmetros fiscais.");
  return request<NfseMunicipalParametersResult>(
    "/functions/v1/nfse-national",
    { method: "POST", body: JSON.stringify({ action: "municipal-parameters" }) },
    session.access_token,
  );
}
