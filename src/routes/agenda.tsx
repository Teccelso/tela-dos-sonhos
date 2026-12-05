import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Bell, RefreshCw, Clock3, MapPin, UserRound, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { db, deleteAgendaItems, fetchAssignedTechnicianTickets, fetchLinkTickets, getSession } from "@/lib/supabase";
import { useStore } from "@/lib/store";
import { AdminShell } from "@/components/app/admin-shell";
import { TechnicianShell } from "@/components/app/technician-shell";
import { TicketDialog } from "@/components/app/ticket-dialog";

export const Route = createFileRoute("/agenda")({ component: AgendaPage });
type AgendaItem = { id: string; ticket_ref: string; title: string; client: string; location: string; technician_name: string; technician_email: string; scheduled_at: string; reminder_minutes_before: number | null; remind_at: string | null; notified_at: string | null };
const leadOptions = [{ value: "1440", label: "1 dia antes" }, { value: "240", label: "4 horas antes" }, { value: "120", label: "2 horas antes" }, { value: "60", label: "1 hora antes" }, { value: "30", label: "30 minutos antes" }, { value: "15", label: "15 minutos antes" }];
function AgendaPage() {
  const currentSession = useStore((s) => s.session);
  const sessionRole = currentSession?.role;
  const [rows, setRows] = useState<AgendaItem[]>([]);
  const [leads, setLeads] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [ticketDialogOpen, setTicketDialogOpen] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const auth = await getSession();
      if (!auth) throw new Error("Entre novamente para consultar a agenda.");
      setUserEmail((auth.user.email || "").toLowerCase());
      const saved = await db<AgendaItem[]>("ticket_agenda_items", "?select=id,ticket_ref,title,client,location,technician_name,technician_email,scheduled_at,reminder_minutes_before,remind_at,notified_at&order=scheduled_at.asc");
      const isTechnician = sessionRole === "tecnico";
      const currentTickets = isTechnician
        ? await fetchAssignedTechnicianTickets((auth.user.email || "").toLowerCase(), currentSession?.role === "tecnico" ? currentSession.technicianId : "")
        : await fetchLinkTickets();
      const activeRefs = new Set(currentTickets.filter((ticket) => ticket.status === "agendamento").map((ticket) => ticket.id));
      const staleRows = (saved ?? []).filter((item) => !activeRefs.has(item.ticket_ref));
      const validRows = (saved ?? []).filter((item) => activeRefs.has(item.ticket_ref));
      setRows(validRows);
      // A limpeza definitiva é feita pelo administrador; o técnico apenas deixa de ver registros inválidos.
      if (!isTechnician && staleRows.length) {
        void deleteAgendaItems(staleRows.map((item) => item.ticket_ref)).catch(() => {
          toast.error("Há registros antigos na agenda que não puderam ser removidos do Supabase.");
        });
      }
    } catch (error) { if (!silent) toast.error(error instanceof Error ? error.message : "Não foi possível carregar a agenda."); }
    finally { if (!silent) setLoading(false); }
  };
  useEffect(() => {
    void load();
    // Chamados excluídos ou criados no painel aparecem/somem da agenda sem recarregar a página.
    const timer = window.setInterval(() => void load(true), 15_000);
    const onVisible = () => { if (document.visibilityState === "visible") void load(true); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", onVisible); };
  }, []);
  const visible = useMemo(() => rows.filter((r) => (r.scheduled_at || "").slice(0, 7) === month), [rows, month]);
  const scheduleReminder = async (item: AgendaItem) => {
    const minutes = Number(leads[item.id] || "60");
    const remindAt = new Date(new Date(item.scheduled_at).getTime() - minutes * 60_000);
    if (remindAt.getTime() <= Date.now()) { toast.error("O horário do lembrete já passou. Escolha outro prazo ou ajuste o agendamento."); return; }
    try {
      await db("ticket_agenda_items", "?id=eq." + item.id, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ reminder_minutes_before: minutes, remind_at: remindAt.toISOString(), notified_at: null, updated_at: new Date().toISOString() }) });
      toast.success("Lembrete salvo para " + item.technician_name + ".");
      await load();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível salvar o lembrete."); }
  };
  useEffect(() => {
    if (!userEmail) return;
    let active = true;
    const check = async () => {
      try {
        const now = Date.now();
        const due = rows.filter((item) => item.technician_email.toLowerCase() === userEmail && item.remind_at && !item.notified_at && new Date(item.remind_at).getTime() <= now);
        for (const item of due) {
          if (!active) return;
          if ("Notification" in window && Notification.permission === "granted") new Notification("Lembrete de chamado · " + item.ticket_ref, { body: (item.title || item.client || "Atendimento agendado") + " · " + new Date(item.scheduled_at).toLocaleString("pt-BR") });
          else toast.info("Lembrete: " + (item.title || item.client || item.ticket_ref) + " · " + new Date(item.scheduled_at).toLocaleString("pt-BR"));
          await db("ticket_agenda_items", "?id=eq." + item.id, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ notified_at: new Date().toISOString() }) });
        }
        if (due.length) await load();
      } catch { /* A checagem não deve interromper a agenda. */ }
    };
    void check();
    const timer = window.setInterval(() => void check(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [userEmail, rows]);
  const askPermission = async () => {
    if (!("Notification" in window)) { toast.error("Este navegador não oferece notificações."); return; }
    const result = await Notification.requestPermission();
    toast[result === "granted" ? "success" : "info"](result === "granted" ? "Notificações ativadas neste dispositivo." : "Permissão de notificações não concedida.");
  };
  if (!sessionRole) return <div className="p-8 text-center">Faça login para acessar a agenda.</div>;
  const content = <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-muted-foreground">Planejamento operacional</p><h1 className="text-2xl font-bold">Agenda de chamados</h1><p className="text-sm text-muted-foreground">Os chamados aparecem conforme o técnico e a data definidos no formulário.</p></div><div className="flex flex-wrap gap-2">{sessionRole === "adm" && <Button onClick={() => setTicketDialogOpen(true)}><Plus className="mr-2 size-4"/>Abrir chamado</Button>}<Button variant="outline" onClick={askPermission}><Bell className="mr-2 size-4"/>Ativar avisos</Button><Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 size-4"/>Atualizar</Button></div></div>
    <Card><CardContent className="flex flex-wrap items-center gap-3 p-4"><CalendarDays className="size-5 text-primary"/><label className="text-sm font-medium" htmlFor="agenda-month">Mês</label><input id="agenda-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="rounded-md border bg-background px-3 py-2 text-sm"/><Badge variant="secondary">{visible.length} agendamento(s)</Badge></CardContent></Card>
    {loading ? <p className="py-12 text-center text-muted-foreground">Carregando agenda...</p> : visible.length === 0 ? <Card><CardContent className="py-12 text-center"><CalendarDays className="mx-auto mb-3 size-10 text-muted-foreground"/><p className="font-medium">Nenhum chamado agendado neste mês</p><p className="mt-1 text-sm text-muted-foreground">Cadastre ou edite um chamado e informe data, horário e técnico atribuído.</p></CardContent></Card> : <div className="grid gap-3 md:grid-cols-2">{visible.map((item) => <Card key={item.id}><CardHeader className="pb-3"><div className="flex items-start justify-between gap-3"><div><CardTitle className="text-base">{item.title || item.client || "Chamado"}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{item.ticket_ref} · {item.client}</p></div><Badge>{new Date(item.scheduled_at).toLocaleDateString("pt-BR")}</Badge></div></CardHeader><CardContent className="space-y-3"><p className="flex items-center gap-2 text-sm"><Clock3 className="size-4 text-muted-foreground"/>{new Date(item.scheduled_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</p><p className="flex items-center gap-2 text-sm"><UserRound className="size-4 text-muted-foreground"/>{item.technician_name}</p><p className="flex items-center gap-2 text-sm"><MapPin className="size-4 text-muted-foreground"/>{item.location || "Local não informado"}</p>{item.remind_at && <p className="text-xs text-muted-foreground">{item.notified_at ? "Lembrete já enviado neste dispositivo." : "Lembrete configurado para " + new Date(item.remind_at).toLocaleString("pt-BR")}</p>}<div className="flex flex-wrap gap-2"><div className="min-w-[170px] flex-1"><Select value={leads[item.id] || String(item.reminder_minutes_before || 60)} onValueChange={(v) => setLeads((old) => ({ ...old, [item.id]: v }))}><SelectTrigger><SelectValue placeholder="Antecedência"/></SelectTrigger><SelectContent>{leadOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select></div><Button onClick={() => void scheduleReminder(item)}><Bell className="mr-2 size-4"/>Salvar lembrete</Button></div></CardContent></Card>)}</div>}
    <p className="text-xs text-muted-foreground">Os lembretes ficam salvos no Supabase e sincronizam entre dispositivos. O aviso do navegador é exibido quando o técnico está com o painel aberto; para notificar com o sistema fechado, será necessário configurar envio em segundo plano.</p>
  </main>;
  return sessionRole === "adm" ? <><AdminShell title="Agenda">{content}</AdminShell><TicketDialog open={ticketDialogOpen} defaultStatus="agendamento" onOpenChange={(open) => { setTicketDialogOpen(open); if (!open) void load(true); }} /></> : <TechnicianShell title="Agenda">{content}</TechnicianShell>;
}
