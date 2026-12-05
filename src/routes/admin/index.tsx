import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { BellRing, CalendarClock, CheckCircle2, ClipboardList, DollarSign, Timer } from "lucide-react";
import { AdminShell } from "@/components/app/admin-shell";
import { CompaniesPage } from "@/components/app/companies-page";
import { TicketTable } from "@/components/app/ticket-table";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import { brl, totals } from "@/lib/billing";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/admin/")({ head: pageHead("Dashboard", "Visão geral de chamados e cobranças."), component: Dashboard });

function Dashboard() {
  const hash = useRouterState({ select: (r) => r.location.hash });
  if (hash.replace(/^#/, "") === "empresas") return <CompaniesPage />;
  const tickets = useStore((s) => s.tickets);
  const pricing = useStore((s) => s.pricing);
  const now = new Date();
  const scheduledTickets = tickets.filter((ticket) => ticket.status === "agendamento").sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const upcomingTickets = scheduledTickets.filter((ticket) => new Date(ticket.scheduledAt).getTime() >= now.getTime());
  const overdueTickets = scheduledTickets.filter((ticket) => new Date(ticket.scheduledAt).getTime() < now.getTime());
  const doneMonth = tickets.filter((t) => t.status === "finalizado" && t.finishedAt && new Date(t.finishedAt).getMonth() === now.getMonth() && new Date(t.finishedAt).getFullYear() === now.getFullYear()).length;
  const billing = tickets.filter((t) => t.status === "finalizado" || t.status === "aprovacao").reduce((s, t) => s + totals(t, pricing).total, 0);
  const cards = [
    { label: "Total de Chamados", value: tickets.length, icon: ClipboardList, cls: "bg-info/15 text-info" },
    { label: "Em Atendimento", value: tickets.filter((t) => t.status === "atendimento" || t.status === "deslocamento").length, icon: Timer, cls: "bg-warning/15 text-warning" },
    { label: "Concluídos no Mês", value: doneMonth, icon: CheckCircle2, cls: "bg-success/15 text-success" },
    { label: "Valor Total de Cobranças", value: brl(billing), icon: DollarSign, cls: "bg-primary/15 text-primary" },
  ];
  return (
    <AdminShell title="Dashboard">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">{c.label}</span>
              <span className={`grid size-9 place-items-center rounded-lg ${c.cls}`}><c.icon className="size-4" /></span>
            </div>
            <div className="mt-2 text-2xl font-bold">{c.value}</div>
          </div>
        ))}
      </div>
      <section className="mt-6 rounded-xl border bg-card p-4 sm:p-5" aria-label="Notificações de agendamento">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="relative grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <BellRing className="size-5" />
              {(scheduledTickets.length > 0) && <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-5 text-destructive-foreground">{scheduledTickets.length}</span>}
            </span>
            <div><h2 className="font-semibold">Notificações da agenda</h2><p className="text-sm text-muted-foreground">{scheduledTickets.length === 0 ? "Nenhum chamado aguardando agendamento." : `${scheduledTickets.length} chamado(s) com status Agendamento.`}</p></div>
          </div>
          <Button asChild variant="outline" size="sm"><Link to="/agenda"><CalendarClock className="mr-2 size-4" />Abrir calendário</Link></Button>
        </div>
        {scheduledTickets.length > 0 && <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {overdueTickets.slice(0, 3).map((ticket) => <div key={ticket.id} className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
            <BellRing className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{ticket.id} · {ticket.client}</p><p className="text-xs text-destructive">Agendamento vencido · {new Date(ticket.scheduledAt).toLocaleString("pt-BR")}</p><p className="mt-1 text-xs text-muted-foreground">{ticket.companyName || "Sem empresa vinculada"}</p></div>
          </div>)}
          {upcomingTickets.slice(0, Math.max(0, 5 - Math.min(overdueTickets.length, 3))).map((ticket) => <div key={ticket.id} className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-primary" />
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{ticket.id} · {ticket.client}</p><p className="text-xs text-muted-foreground">{new Date(ticket.scheduledAt).toLocaleString("pt-BR")}</p><p className="mt-1 text-xs text-muted-foreground">{ticket.companyName || "Sem empresa vinculada"}</p></div>
          </div>)}
        </div>}
      </section>
      <div className="mb-3 mt-6 flex items-center justify-between">
        <h2 className="font-semibold">Chamados recentes</h2>
        <Button asChild variant="outline" size="sm"><Link to="/admin/chamados">Ver todos</Link></Button>
      </div>
      <TicketTable limit={6} />
    </AdminShell>
  );
}
