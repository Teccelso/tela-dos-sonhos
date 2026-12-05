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

export async function fetchAssignedTechnicianTickets(userId: string) {
  const rows = await db<Array<{
    id: string; number: number; title: string; description: string | null; status: string;
    priority: string | null; location: string | null; requester_name: string | null;
    service_date: string | null; service_time: string | null; created_at: string;
    closed_at: string | null; payment_status: string | null; resolution: string | null;
    days: number | null; daily_rate: number | null; expense_amount: number | null;
    parking_amount: number | null; toll_amount: number | null;
  }>>("tickets", `?select=id,number,title,description,status,priority,location,requester_name,service_date,service_time,created_at,closed_at,payment_status,resolution,days,daily_rate,expense_amount,parking_amount,toll_amount&assigned_technician_id=eq.${encodeURIComponent(userId)}&order=created_at.desc`);
  return rows.map((row) => {
    const scheduledAt = row.service_date ? new Date(`${row.service_date}T${row.service_time || "09:00:00"}`).toISOString() : row.created_at;
    const status = row.status === "concluido" ? "finalizado" as const : row.status === "em_deslocamento" ? "deslocamento" as const : row.status === "em_atendimento" ? "atendimento" as const : "aberto" as const;
    const priority = (["baixa", "media", "alta", "critica"].includes(row.priority || "") ? row.priority : "media") as "baixa" | "media" | "alta" | "critica";
    const paymentStatus = (["pendente", "faturado", "pago"].includes(row.payment_status || "") ? row.payment_status : "pendente") as "pendente" | "faturado" | "pago";
    return {
      id: `OS-${row.number}`, serverId: row.id, client: row.requester_name || "Cliente",
      contact: row.requester_name || "", phone: "", address: row.location || "",
      description: row.description || row.title, technicianId: userId, priority, status,
      billingMode: "diaria" as const, days: row.days || 1, hours: 0, hoursAuto: true,
      scheduledAt, createdAt: row.created_at, finishedAt: row.closed_at || undefined,
      materials: [], tolls: row.toll_amount ? [{ id: "db-toll", desc: "Pedágio", value: Number(row.toll_amount) }] : [],
      parkings: row.parking_amount ? [{ id: "db-parking", desc: "Estacionamento", value: Number(row.parking_amount) }] : [],
      paymentStatus, closureNotes: row.resolution || undefined,
    };
  });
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
