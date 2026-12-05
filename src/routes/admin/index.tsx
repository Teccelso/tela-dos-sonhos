import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { CheckCircle2, ClipboardList, DollarSign, Timer } from "lucide-react";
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
      <div className="mb-3 mt-6 flex items-center justify-between">
        <h2 className="font-semibold">Chamados recentes</h2>
        <Button asChild variant="outline" size="sm"><Link to="/admin/chamados">Ver todos</Link></Button>
      </div>
      <TicketTable limit={6} />
    </AdminShell>
  );
}
