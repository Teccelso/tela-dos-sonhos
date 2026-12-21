import { useCallback, useEffect, useState } from "react";
import { Activity, Clock3, Send } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { db } from "@/lib/supabase";
import { STATUS_LABEL, type Ticket } from "@/lib/types";

type TicketLog = {
  id: string;
  ticket_code: string;
  actor_name: string;
  event_type: "note" | "status" | "created";
  message: string;
  old_status: string | null;
  new_status: string | null;
  created_at: string;
};

export function TicketActivity({ ticket }: { ticket: Ticket }) {
  const [logs, setLogs] = useState<TicketLog[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadLogs = useCallback(async () => {
    if (!ticket.serverId) return;
    setLoading(true);
    try {
      const rows = await db<TicketLog[]>(
        "linkinnova_ticket_logs",
        "?select=id,ticket_code,actor_name,event_type,message,old_status,new_status,created_at&ticket_id=eq." +
          encodeURIComponent(ticket.serverId) +
          "&order=created_at.asc",
      );
      setLogs(rows);
    } catch (error) {
      toast.error("Não foi possível carregar o histórico: " + (error instanceof Error ? error.message : "verifique sua conexão."));
    } finally {
      setLoading(false);
    }
  }, [ticket.serverId]);

  useEffect(() => { void loadLogs(); }, [loadLogs]);

  const addLog = async () => {
    const trimmed = message.trim();
    if (!ticket.serverId) {
      toast.error("Salve e sincronize o chamado antes de adicionar registros.");
      return;
    }
    if (trimmed.length < 3) {
      toast.error("Escreva uma observação com pelo menos 3 caracteres.");
      return;
    }
    if (trimmed.length > 4000) {
      toast.error("O registro deve ter no máximo 4.000 caracteres.");
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      await db("linkinnova_ticket_logs", "", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          ticket_id: ticket.serverId,
          ticket_code: ticket.id,
          event_type: "note",
          message: trimmed,
        }),
      });
      setMessage("");
      await loadLogs();
      toast.success("Registro adicionado ao histórico do chamado.");
    } catch (error) {
      toast.error("Não foi possível salvar o registro: " + (error instanceof Error ? error.message : "verifique sua conexão."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4 rounded-xl border p-4">
      <div className="flex items-center gap-2">
        <Activity className="size-5 text-primary" />
        <div>
          <h3 className="font-semibold">Histórico e logs</h3>
          <p className="text-xs text-muted-foreground">Registros permanentes de andamento, alterações de status e observações.</p>
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando histórico...</p>
        ) : logs.length ? (
          <ol className="space-y-3">
            {logs.map((log) => (
              <li key={log.id} className="relative flex gap-3">
                <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-muted">
                  {log.event_type === "note" ? <Activity className="size-4" /> : <Clock3 className="size-4" />}
                </span>
                <div className="min-w-0 flex-1 rounded-lg bg-muted/35 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{log.actor_name}</span>
                    <span className="text-xs text-muted-foreground">{new Date(log.created_at).toLocaleString("pt-BR")}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{log.event_type === "note" ? "Observação" : log.event_type === "created" ? "Abertura" : "Alteração de status"}</Badge>
                    {log.old_status && log.new_status && <span className="text-xs text-muted-foreground">{STATUS_LABEL[log.old_status as keyof typeof STATUS_LABEL] ?? log.old_status} → {STATUS_LABEL[log.new_status as keyof typeof STATUS_LABEL] ?? log.new_status}</span>}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm">{log.message}</p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
            Ainda não há registros. A abertura e as próximas alterações de status serão registradas automaticamente.
          </p>
        )}
      </div>

      <div className="space-y-2 border-t pt-3">
        <label className="text-sm font-medium" htmlFor={"ticket-log-" + ticket.id}>Adicionar observação ao histórico</label>
        <Textarea
          id={"ticket-log-" + ticket.id}
          rows={3}
          maxLength={4000}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Descreva o que foi realizado, testes, pendências, contato com o cliente ou outras informações..."
          disabled={!ticket.serverId || saving}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{message.length}/4.000 caracteres · O registro não poderá ser editado ou apagado.</span>
          <Button size="sm" onClick={() => void addLog()} disabled={!ticket.serverId || saving || message.trim().length < 3}>
            <Send className="mr-2 size-4" />{saving ? "Salvando..." : "Adicionar registro"}
          </Button>
        </div>
      </div>
    </section>
  );
}
