const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse(405, { ok: false, error: "Método não permitido." });

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return jsonResponse(401, { ok: false, error: "Autenticação obrigatória." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKeysRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  let publishableKey: string | undefined;
  if (publishableKeysRaw) {
    try { publishableKey = (JSON.parse(publishableKeysRaw) as Record<string, string>).default; } catch { /* usa a chave legada abaixo */ }
  }
  publishableKey = publishableKey ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !publishableKey) {
    return jsonResponse(500, { ok: false, error: "Configuração segura do Supabase incompleta." });
  }

  try {
    const authResponse = await fetch(supabaseUrl + "/auth/v1/user", {
      headers: { apikey: publishableKey, Authorization: authorization },
    });
    if (!authResponse.ok) return jsonResponse(401, { ok: false, error: "Sessão inválida ou expirada." });

    const user = await authResponse.json() as { id?: string };
    if (!user.id) return jsonResponse(401, { ok: false, error: "Não foi possível identificar o usuário." });

    const masterUrl = supabaseUrl + "/rest/v1/master_admins?select=user_id&user_id=eq."
      + encodeURIComponent(user.id) + "&limit=1";
    const masterResponse = await fetch(masterUrl, {
      headers: { apikey: serviceRoleKey, Authorization: "Bearer " + serviceRoleKey },
    });
    if (!masterResponse.ok) return jsonResponse(500, { ok: false, error: "Não foi possível validar a permissão de Administrador Master." });
    const masterRows = await masterResponse.json() as Array<{ user_id: string }>;
    if (!masterRows.some((row) => row.user_id === user.id)) {
      return jsonResponse(403, { ok: false, error: "Somente o Administrador Master pode consultar a integração fiscal." });
    }

    const input = await request.json().catch(() => ({})) as { action?: string };
    if (input.action !== "municipal-parameters") return jsonResponse(400, { ok: false, error: "Operação não reconhecida." });

    const municipalityCode = "3550308";
    const upstreamUrl = "https://adn.producaorestrita.nfse.gov.br/parametrizacao/"
      + municipalityCode + "/convenio";
    const upstream = await fetch(upstreamUrl, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(12000),
    });
    const rawBody = await upstream.text();
    if (!upstream.ok) {
      return jsonResponse(502, {
        ok: false,
        error: "A API de parâmetros municipais da NFS-e Nacional não respondeu com sucesso.",
        upstreamStatus: upstream.status,
      });
    }

    let parameters: unknown;
    try {
      parameters = JSON.parse(rawBody);
    } catch {
      return jsonResponse(502, { ok: false, error: "A API municipal retornou uma resposta fora do formato JSON esperado." });
    }

    return jsonResponse(200, {
      ok: true,
      environment: "homologacao",
      municipalityCode,
      source: upstreamUrl,
      checkedAt: new Date().toISOString(),
      parameters,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha inesperada na consulta.";
    return jsonResponse(502, { ok: false, error: message });
  }
});
