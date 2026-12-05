import type { Technician } from "./types";

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || "https://uwpubdzruggjwkddsdxp.supabase.co";
const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || "sb_publishable_K6Qdj4AVOAUoZ6W5uhiweg_u9b8bNXP";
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
export async function getSession() {
  let session = readSession();
  if (!session) return null;
  if (session.expires_at && session.expires_at * 1000 < Date.now() + 30_000) {
    try {
      const refreshed = await request<AuthSession>("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: JSON.stringify({ refresh_token: session.refresh_token }) });
      saveSession(refreshed);
      session = refreshed;
    } catch { saveSession(null); return null; }
  }
  try {
    const user = await request<{ id: string; email?: string }>("/auth/v1/user", {}, session.access_token);
    return { ...session, user };
  } catch { saveSession(null); return null; }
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
  const profiles = await db<Array<{ id: string; full_name: string | null; email: string | null; phone: string | null }>>("profiles", `?select=id,full_name,email,phone&id=in.(${ids})`);
  const hidden = new Set<string>();
  try {
    const settings = await db<Array<{ user_id: string; blocked: boolean; removed_at: string | null }>>("user_access_settings", `?select=user_id,blocked,removed_at&user_id=in.(${ids})`);
    settings.forEach((row) => { if (row.blocked || row.removed_at) hidden.add(row.user_id); });
  } catch { /* sem acesso às configurações: mantém o técnico na lista */ }
  return profiles
    .filter((profile) => !hidden.has(profile.id))
    .map((profile) => {
      const email = (profile.email ?? "").trim().toLowerCase();
      return { id: profile.id, name: profile.full_name?.trim() || email.split("@")[0] || "Técnico", phone: profile.phone ?? "", ...(email ? { email } : {}) };
    });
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

export async function fetchAssignedTechnicianTickets(technicianEmail: string, technicianId: string) {
  const email = technicianEmail.trim().toLowerCase();
  if (!email) throw new Error("O e-mail do técnico não está disponível nesta sessão.");
  // O formulário administrativo grava a atribuição em ticket_agenda_items.
  // Consultar tickets/assigned_technician_id fazia a fila ficar vazia, pois
  // esses chamados locais ainda não são inseridos na tabela tickets.
  const rows = await db<Array<{
    ticket_ref: string; title: string; client: string; location: string;
    technician_name: string; technician_email: string; scheduled_at: string;
    created_at: string;
  }>>("ticket_agenda_items", `?select=ticket_ref,title,client,location,technician_name,technician_email,scheduled_at,created_at&technician_email=eq.${encodeURIComponent(email)}&order=scheduled_at.asc`);
  return rows.map((row) => ({
    id: row.ticket_ref,
    client: row.client || "Cliente",
    contact: "",
    phone: "",
    address: row.location || "",
    description: row.title || "Chamado atribuído",
    technicianId,
    priority: "media" as const,
    status: "aberto" as const,
    billingMode: "hora" as const,
    days: 1,
    hours: 0,
    hoursAuto: false,
    scheduledAt: row.scheduled_at,
    createdAt: row.created_at,
    materials: [],
    tolls: [],
    parkings: [],
    paymentStatus: "pendente" as const,
  }));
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
  if (!session) throw new Error("Sua sessão expirou. Entre novamente.");
  return request<T>(`/rest/v1/${table}${query}`, init, session.access_token);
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
