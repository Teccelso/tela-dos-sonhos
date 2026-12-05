import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Bell, RefreshCw, Clock3 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { db, getSession } from "@/lib/supabase";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/agenda")({ component: AgendaPage });
type TicketRow = { id: string; number: number; title: string; description: string | null; service_date: string | null; service_time: string | null; assigned_technician_id: string | null; location: string | null; service_appointments: Array<Record<string, unknown>> | null };
type ReminderRow = { id: string; ticket_id: string; user_id: string; appointment_at: string; minutes_before: number; remind_at: string; notified_at: string | null };
const leadOptions = [{ value: "1440", label: "1 dia antes" }, { value: "240", label: "4 horas antes" }, { value: "120", label: "2 horas antes" }, { value: "60", label: "1 hora antes" }, { value: "30", label: "30 minutos antes" }, { value: "15", label: "15 minutos antes" }];
function dateTime(date?: string | null, time?: string | null) { if (!date) return null; return new Date(date + "T" + (time || "09:00:00")); }
function appointmentsFor(ticket: TicketRow) {
  const source = Array.isArray(ticket.service_appointments) ? ticket.service_appointments : [];
  const entries = source.map((item, index) => {
    const scheduled = typeof item.scheduled_at === "string" ? item.scheduled_at : "";
    const date = (typeof item.date === "string" ? item.date : typeof item.service_date === "string" ? item.service_date : scheduled.slice(0, 10)) || "";
    const time = (typeof item.time === "string" ? item.time : typeof item.service_time === "string" ? item.service_time : scheduled.slice(11, 19)) || "";
    const technicianId = (typeof item.technician_id === "string" ? item.technician_id : typeof item.assigned_technician_id === "string" ? item.assigned_technician_id : ticket.assigned_technician_id) || null;
    return { key: ticket.id + "-" + index, date, time, technicianId };
  }).filter((item) => item.date);
  if (entries.length) return entries;
  return ticket.service_date ? [{ key: ticket.id + "-main", date: ticket.service_date, time: ticket.service_time || "", technicianId: ticket.assigned_technician_id }] : [];
}
function AgendaPage() {
  const sessionRole = useStore((s) => s.session?.role);
  const [rows, setRows] = useState<TicketRow[]>([]);
  const [reminders, setReminders] = useState<ReminderRow[]>([]);
  const [leads, setLeads] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState("");
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const load = async () => {
    setLoading(true);
    try {
      const auth = await getSession();
      if (!auth) throw new Error("Entre novamente para consultar a agenda.");
      setUserId(auth.user.id);
      const [tickets, saved] = await Promise.all([
        db<TicketRow[]>("tickets", "?select=id,number,title,description,service_date,service_time,assigned_technician_id,location,service_appointments&order=service_date.asc"),
        db<ReminderRow[]>("ticket_reminders", "?select=id,ticket_id,user_id,appointment_at,minutes_before,remind_at,notified_at"),
      ]);
      setRows(tickets ?? []);
      setReminders(saved ?? []);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível carregar a agenda."); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const visible = useMemo(() => rows.flatMap((ticket) => appointmentsFor(ticket).map((appointment) => ({ ticket, appointment }))).filter(({ appointment }) => appointment.date.startsWith(month)).sort((a, b) => (a.appointment.date + a.appointment.time).localeCompare(b.appointment.date + b.appointment.time)), [rows, month]);
  const scheduleReminder = async (ticket: TicketRow, appointment: { key: string; date: string; time: string; technicianId: string | null }) => {
    if (!appointment.technicianId) { toast.error("Este agendamento ainda não tem técnico atribuído."); return; }
    const minutes = Number(leads[appointment.key] || "60");
    const when = dateTime(appointment.date, appointment.time);
    if (!when) return;
    const remindAt = new Date(when.getTime() - minutes * 60_000);
    if (remindAt.getTime() <= Date.now()) { toast.error("O horário do lembrete já passou. Escolha outro prazo ou ajuste o agendamento."); return; }
    try {
      await db("ticket_reminders", "?on_conflict=ticket_id,user_id,appointment_at,minutes_before", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=representation" }, body: JSON.stringify({ ticket_id: ticket.id, user_id: appointment.technicianId, appointment_at: when.toISOString(), minutes_before: minutes, remind_at: remindAt.toISOString(), notified_at: null }) });
      toast.success("Lembrete salvo para o técnico atribuído.");
      await load();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível salvar o lembrete."); }
  };
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const check = async () => {
      try {
        const now = new Date().toISOString();
        const due = await db<ReminderRow[]>("ticket_reminders", "?select=id,ticket_id,user_id,minutes_before,remind_at,notified_at&user_id=eq." + userId + "&notified_at=is.null&remind_at=lte." + encodeURIComponent(now));
        if (!active || !due?.length) return;
        for (const item of due) {
          const ticket = rows.find((r) => r.id === item.ticket_id);
          if ("Notification" in window && Notification.permission === "granted") new Notification("Lembrete de chamado", { body: (ticket?.title || "Chamado agendado") + " · " + new Date(item.remind_at).toLocaleString("pt-BR") });
          await db("ticket_reminders", "?id=eq." + item.id, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ notified_at: new Date().toISOString() }) });
        }
        await load();
      } catch { /* A checagem não deve interromper a agenda. */ }
    };
    void check();
    const timer = window.setInterval(() => void check(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [userId, rows.length]);
  const askPermission = async () => {
    if (!("Notification" in window)) { toast.error("Este navegador não oferece notificações."); return; }
    const result = await Notification.requestPermission();
    toast[result === "granted" ? "success" : "info"](result === "granted" ? "Notificações ativadas neste dispositivo." : "Permissão de notificações não concedida.");
  };
  if (!sessionRole) return <div className="p-8 text-center">Faça login para acessar a agenda.</div>;
  return <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-muted-foreground">Planejamento operacional</p><h1 className="text-2xl font-bold">Agenda de chamados</h1><p className="text-sm text-muted-foreground">Agendamentos registrados no Supabase e lembretes do técnico responsável.</p></div><div className="flex gap-2"><Button variant="outline" onClick={askPermission}><Bell className="mr-2 size-4"/>Ativar avisos</Button><Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 size-4"/>Atualizar</Button></div></div>
    <Card><CardContent className="flex flex-wrap items-center gap-3 p-4"><CalendarDays className="size-5 text-primary"/><label className="text-sm font-medium" htmlFor="agenda-month">Mês</label><input id="agenda-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="rounded-md border bg-background px-3 py-2 text-sm"/><Badge variant="secondary">{visible.length} agendamento(s)</Badge></CardContent></Card>
    {loading ? <p className="py-12 text-center text-muted-foreground">Carregando agenda...</p> : visible.length === 0 ? <Card><CardContent className="py-12 text-center"><CalendarDays className="mx-auto mb-3 size-10 text-muted-foreground"/><p className="font-medium">Nenhum chamado agendado neste mês</p><p className="mt-1 text-sm text-muted-foreground">Quando houver uma data de serviço no chamado, ele aparecerá aqui.</p></CardContent></Card> : <div className="grid gap-3 md:grid-cols-2">{visible.map((entry) => {
      const { appointment } = entry;
      const { ticket } = entry;
      const when = dateTime(appointment.date, appointment.time);
      const ticketReminders = reminders.filter((r) => r.ticket_id === ticket.id && new Date(r.appointment_at).getTime() === when?.getTime());
      return <Card key={appointment.key}><CardHeader className="pb-3"><div className="flex items-start justify-between gap-3"><div><CardTitle className="text-base">{ticket.title || "Chamado #" + ticket.number}</CardTitle><p className="mt-1 text-xs text-muted-foreground">OS #{ticket.number} · Técnico {appointment.technicianId ? appointment.technicianId.slice(0, 8) : "não atribuído"}</p></div><Badge>{when?.toLocaleDateString("pt-BR")}</Badge></div></CardHeader><CardContent className="space-y-3"><p className="flex items-center gap-2 text-sm"><Clock3 className="size-4 text-muted-foreground"/>{when?.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) || "Horário não informado"} · {ticket.location || "Local não informado"}</p>{ticketReminders.length > 0 && <p className="text-xs text-muted-foreground">{ticketReminders.length} lembrete(s) configurado(s)</p>}<div className="flex flex-wrap gap-2"><div className="min-w-[170px] flex-1"><Select value={leads[appointment.key] || "60"} onValueChange={(v) => setLeads((old) => ({ ...old, [appointment.key]: v }))}><SelectTrigger><SelectValue placeholder="Antecedência"/></SelectTrigger><SelectContent>{leadOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select></div><Button onClick={() => void scheduleReminder(ticket, appointment)} disabled={!appointment.technicianId}><Bell className="mr-2 size-4"/>Salvar lembrete</Button></div></CardContent></Card>;
    })}</div>}
    <p className="text-xs text-muted-foreground">Os avisos do navegador são verificados enquanto a agenda está aberta neste dispositivo. Para notificações com o sistema fechado, será necessário configurar um serviço de envio em segundo plano.</p>
  </main>;
}
