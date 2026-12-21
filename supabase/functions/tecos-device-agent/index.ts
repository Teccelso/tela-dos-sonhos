import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

async function sha256(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function randomToken(bytes = 32) {
  const data = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...data)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
function cleanText(value: unknown, max: number, fallback = "") {
  return typeof value === "string" ? value.trim().slice(0, max) : fallback;
}
async function authenticatedUser(req: Request) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const client = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  return { user: data.user, client };
}
async function canManageCompany(userId: string, companyId: string) {
  const [{ data: master }, { data: member }, { data: technician }] = await Promise.all([
    admin.from("master_admins").select("user_id").eq("user_id", userId).maybeSingle(),
    admin.from("company_members").select("user_id").eq("user_id", userId).eq("company_id", companyId).maybeSingle(),
    admin.from("user_account_types").select("account_type").eq("user_id", userId).eq("account_type", "tecnico").maybeSingle(),
  ]);
  if (technician) return false;
  if (master) return true;
  return Boolean(member);
}
async function createPairingCode(req: Request, body: Record<string, unknown>) {
  const auth = await authenticatedUser(req);
  if (!auth) return json({ error: "Sessão inválida. Entre novamente." }, 401);
  const companyId = cleanText(body.companyId, 64);
  if (!/^[0-9a-f-]{36}$/i.test(companyId) || !(await canManageCompany(auth.user.id, companyId))) {
    return json({ error: "Você não tem permissão para parear equipamentos nesta empresa." }, 403);
  }
  const code = randomToken(24);
  const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
  const { error } = await admin.from("device_pairing_codes").insert({
    company_id: companyId, code_hash: await sha256(code), created_by: auth.user.id, expires_at: expiresAt,
  });
  if (error) return json({ error: "Não foi possível gerar o código de pareamento." }, 500);
  return json({ code, expiresAt });
}
async function pairDevice(body: Record<string, unknown>) {
  const code = cleanText(body.code, 128);
  const deviceName = cleanText(body.deviceName, 120);
  const osVersion = cleanText(body.osVersion, 80);
  const agentVersion = cleanText(body.agentVersion, 40, "1.0.0");
  const platform = cleanText(body.platform, 20, "windows");
  if (code.length < 20 || !deviceName || !osVersion || !["windows", "android", "ios"].includes(platform)) {
    return json({ error: "Dados de pareamento inválidos." }, 400);
  }
  const hash = await sha256(code);
  const { data: pending, error: lookupError } = await admin.from("device_pairing_codes")
    .select("id,company_id").eq("code_hash", hash).is("consumed_at", null)
    .gt("expires_at", new Date().toISOString()).maybeSingle();
  if (lookupError || !pending) return json({ error: "Código inválido, expirado ou já utilizado." }, 401);

  // Conditional UPDATE makes the one-time code single-use even when two agents race.
  const { data: consumed, error: consumeError } = await admin.from("device_pairing_codes")
    .update({ consumed_at: new Date().toISOString() }).eq("id", pending.id).is("consumed_at", null)
    .gt("expires_at", new Date().toISOString()).select("id").maybeSingle();
  if (consumeError || !consumed) return json({ error: "Este código já foi utilizado ou expirou." }, 409);

  const deviceToken = randomToken(32);
  const inventory = body.inventory && typeof body.inventory === "object" ? body.inventory as Record<string, unknown> : {};
  const { data: device, error } = await admin.from("managed_devices").insert({
    company_id: pending.company_id, device_name: deviceName, platform, os_version: osVersion,
    agent_version: agentVersion, manufacturer: cleanText(body.manufacturer, 100) || null,
    model: cleanText(body.model, 100) || null, credential_hash: await sha256(deviceToken),
    enrollment_method: "agent", status: "active", paired_at: new Date().toISOString(),
    last_seen_at: new Date().toISOString(),
  }).select("id").single();
  if (error || !device) return json({ error: "Não foi possível registrar o equipamento." }, 500);
  if (Object.keys(inventory).length) {
    await admin.from("device_inventory_snapshots").insert({
      company_id: pending.company_id, device_id: device.id, inventory,
      collected_at: new Date().toISOString(),
    });
  }
  return json({ deviceId: device.id, deviceToken, paired: true });
}
async function receiveInventory(req: Request, body: Record<string, unknown>) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") || "";
  if (token.length < 32) return json({ error: "Credencial do agente ausente." }, 401);
  const hash = await sha256(token);
  const { data: device, error } = await admin.from("managed_devices")
    .select("id,company_id,status").eq("credential_hash", hash).eq("status", "active").maybeSingle();
  if (error || !device) return json({ error: "Agente não autorizado ou revogado." }, 401);
  const inventory = body.inventory;
  if (!inventory || typeof inventory !== "object" || Array.isArray(inventory) || JSON.stringify(inventory).length > 65_536) {
    return json({ error: "Inventário inválido ou maior que 64 KB." }, 400);
  }
  const root = inventory as Record<string, unknown>;
  const deviceInfo = (root.device && typeof root.device === "object" ? root.device : {}) as Record<string, unknown>;
  const osInfo = (root.operatingSystem && typeof root.operatingSystem === "object" ? root.operatingSystem : {}) as Record<string, unknown>;
  const hardware = (root.hardware && typeof root.hardware === "object" ? root.hardware : {}) as Record<string, unknown>;
  const updates = {
    last_seen_at: new Date().toISOString(),
    device_name: cleanText(deviceInfo.computerName, 120, "Equipamento Windows"),
    os_version: [cleanText(osInfo.caption, 40), cleanText(osInfo.version, 30)].filter(Boolean).join(" ").slice(0, 80) || "Windows",
    agent_version: cleanText((root.agent as Record<string, unknown> | undefined)?.version, 40, "1.0.0"),
    manufacturer: cleanText(deviceInfo.manufacturer, 100) || null,
    model: cleanText(deviceInfo.model, 100) || null,
  };
  const { error: updateError } = await admin.from("managed_devices").update(updates).eq("id", device.id);
  if (updateError) return json({ error: "Falha ao atualizar o dispositivo." }, 500);
  const collectedAt = cleanText(root.collectedAtUtc, 40);
  const { error: snapshotError } = await admin.from("device_inventory_snapshots").insert({
    company_id: device.company_id, device_id: device.id, inventory,
    collected_at: Number.isNaN(Date.parse(collectedAt)) ? new Date().toISOString() : new Date(collectedAt).toISOString(),
  });
  if (snapshotError) return json({ error: "Dispositivo atualizado, mas não foi possível salvar o inventário." }, 500);
  return json({ ok: true, deviceId: device.id, receivedAt: updates.last_seen_at });
}
async function revokeDevice(req: Request, body: Record<string, unknown>) {
  const auth = await authenticatedUser(req);
  if (!auth) return json({ error: "Sessão inválida. Entre novamente." }, 401);
  const deviceId = cleanText(body.deviceId, 64);
  if (!/^[0-9a-f-]{36}$/i.test(deviceId)) return json({ error: "Equipamento inválido." }, 400);
  const { data: device } = await admin.from("managed_devices").select("id,company_id").eq("id", deviceId).maybeSingle();
  if (!device || !(await canManageCompany(auth.user.id, device.company_id))) return json({ error: "Sem permissão para revogar este equipamento." }, 403);
  const { error } = await admin.from("managed_devices").update({
    status: "revoked", revoked_at: new Date().toISOString(), revoked_by: auth.user.id,
  }).eq("id", deviceId);
  if (error) return json({ error: "Não foi possível revogar o equipamento." }, 500);
  return json({ ok: true, revoked: true });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  try {
    const body = await req.json() as Record<string, unknown>;
    const action = cleanText(body.action, 30);
    if (action === "create-code") return await createPairingCode(req, body);
    if (action === "pair") return await pairDevice(body);
    if (action === "inventory") return await receiveInventory(req, body);
    if (action === "revoke") return await revokeDevice(req, body);
    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    console.error("tecos-device-agent:", error);
    return json({ error: "Erro interno ao processar o agente." }, 500);
  }
});
