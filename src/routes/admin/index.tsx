import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BellRing, CalendarClock, CheckCircle2, ClipboardList, DollarSign, Eye, EyeOff, Timer } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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
  const technicians = useStore((s) => s.technicians);
  const [chartType, setChartType] = useState<"bar" | "line" | "area" | "pie">("bar");
  const [chartMetric, setChartMetric] = useState<"tickets" | "revenue">("tickets");
  const [hideValues, setHideValues] = useState(false);
  const displayMoney = (value: number) => hideValues ? "••••••" : brl(value);
  const now = new Date();
  const chartData = useMemo(() => Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    const monthTickets = tickets.filter((ticket) => {
      const created = ticket.createdAt ? new Date(ticket.createdAt) : null;
      return created && !Number.isNaN(created.getTime()) && created.getMonth() === date.getMonth() && created.getFullYear() === date.getFullYear();
    });
    return {
      month: date.toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""),
      tickets: monthTickets.length,
      revenue: monthTickets.reduce((sum, ticket) => sum + totals(ticket, pricing).total, 0),
      open: monthTickets.filter((ticket) => ticket.status === "aberto").length,
      scheduled: monthTickets.filter((ticket) => ticket.status === "agendamento").length,
      inProgress: monthTickets.filter((ticket) => ["deslocamento", "atendimento", "aprovacao"].includes(ticket.status)).length,
      finished: monthTickets.filter((ticket) => ticket.status === "finalizado").length,
    };
  }), [tickets, pricing, now.getMonth(), now.getFullYear()]);
  const statusData = useMemo(() => [
    { name: "Abertos", value: tickets.filter((ticket) => ticket.status === "aberto").length },
    { name: "Agendados", value: tickets.filter((ticket) => ticket.status === "agendamento").length },
    { name: "Em andamento", value: tickets.filter((ticket) => ["deslocamento", "atendimento", "aprovacao"].includes(ticket.status)).length },
    { name: "Finalizados", value: tickets.filter((ticket) => ticket.status === "finalizado").length },
  ].filter((item) => item.value > 0), [tickets]);
  const technicianPerformance = useMemo(() => {
    const grouped = new Map<string, { name: string; total: number; finished: number; active: number }>();
    tickets.forEach((ticket) => {
      const id = ticket.technicianId || "unassigned";
      const registered = technicians.find((technician) => technician.id === id);
      const current = grouped.get(id) ?? { name: registered?.name || (id === "unassigned" ? "Sem técnico" : `Técnico ${id.slice(0, 6)}`), total: 0, finished: 0, active: 0 };
      current.total += 1;
      if (ticket.status === "finalizado") current.finished += 1;
      if (["deslocamento", "atendimento", "aprovacao"].includes(ticket.status)) current.active += 1;
      grouped.set(id, current);
    });
    return [...grouped.values()].sort((a, b) => b.finished - a.finished || b.total - a.total).slice(0, 6);
  }, [tickets, technicians]);
  const chartColors = ["var(--chart-1)", "var(--chart-3)", "var(--chart-5)", "var(--chart-2)"];
  const statusSeries = [{ key: "open", name: "Abertos", color: chartColors[0] }, { key: "scheduled", name: "Agendados", color: chartColors[1] }, { key: "inProgress", name: "Em andamento", color: chartColors[2] }, { key: "finished", name: "Finalizados", color: chartColors[3] }];
  const scheduledTickets = tickets.filter((ticket) => ticket.status === "agendamento").sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const upcomingTickets = scheduledTickets.filter((ticket) => new Date(ticket.scheduledAt).getTime() >= now.getTime());
  const overdueTickets = scheduledTickets.filter((ticket) => new Date(ticket.scheduledAt).getTime() < now.getTime());
  const doneMonth = tickets.filter((t) => t.status === "finalizado" && t.finishedAt && new Date(t.finishedAt).getMonth() === now.getMonth() && new Date(t.finishedAt).getFullYear() === now.getFullYear()).length;
  const billing = tickets.filter((t) => t.status === "finalizado" || t.status === "aprovacao").reduce((s, t) => s + totals(t, pricing).total, 0);
  const cards = [
    { label: "Total de Chamados", value: tickets.length, icon: ClipboardList, cls: "bg-info/15 text-info" },
    { label: "Em Atendimento", value: tickets.filter((t) => t.status === "atendimento" || t.status === "deslocamento").length, icon: Timer, cls: "bg-warning/15 text-warning" },
    { label: "Concluídos no Mês", value: doneMonth, icon: CheckCircle2, cls: "bg-success/15 text-success" },
    { label: "Valor Total de Cobranças", value: displayMoney(billing), icon: DollarSign, iconName: "money", cls: "bg-primary/15 text-primary" },
  ];
  return (
    <AdminShell title="Dashboard">
      <section className="mb-6 overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-card via-card to-primary/[0.07] p-5 shadow-lg shadow-black/5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-primary"><span className="size-2 rounded-full bg-success" /> Central de monitoramento</div><h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Visão geral da operação</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Indicadores e desempenho em tempo real dos chamados e da equipe.</p></div><Button size="sm" variant="outline" onClick={() => setHideValues((value) => !value)}>{hideValues ? <Eye className="mr-2 size-4" /> : <EyeOff className="mr-2 size-4" />}{hideValues ? "Mostrar informações" : "Ocultar informações"}</Button></div></section>
      <div className={hideValues ? "select-none blur-md" : ""} aria-hidden={hideValues}>
      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="group rounded-2xl border border-border/80 bg-card/90 p-5 shadow-md shadow-black/[0.04] transition duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lg hover:shadow-primary/[0.06]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">{c.label}</span>
              <span className={`grid size-11 place-items-center rounded-xl ${c.cls} ring-1 ring-current/10`}><c.icon className="size-4" /></span>
            </div>
            <div className="mt-3 text-3xl font-bold tracking-tight tabular-nums">{c.value}</div>
          </div>
        ))}
      </div>
      <div className="mt-6 grid grid-cols-1 items-stretch gap-4 xl:grid-cols-2">
        <section className="min-w-0 rounded-2xl border border-border/80 bg-card/90 p-4 shadow-md shadow-black/[0.04] transition-colors sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="text-sm font-semibold sm:text-base">Chamados por período</h2><p className="text-xs text-muted-foreground">Evolução dos últimos seis meses.</p></div>
            <div className="flex flex-wrap gap-2">
              <label className="sr-only" htmlFor="dashboard-chart-metric">Indicador do gráfico</label>
              <select id="dashboard-chart-metric" className="h-8 max-w-[145px] rounded-md border border-input bg-background px-2 text-xs" value={chartMetric} onChange={(event) => setChartMetric(event.target.value as "tickets" | "revenue")}><option value="tickets">Quantidade</option><option value="revenue">Valor</option></select>
              <label className="sr-only" htmlFor="dashboard-chart-type">Tipo de gráfico</label>
              <select id="dashboard-chart-type" className="h-8 rounded-md border border-input bg-background px-2 text-xs" value={chartType} onChange={(event) => setChartType(event.target.value as typeof chartType)}><option value="bar">Colunas</option><option value="line">Linhas</option><option value="area">Área</option><option value="pie">Pizza</option></select>
            </div>
          </div>
          <div className="h-[220px] w-full sm:h-[245px]">
            {chartType === "pie" ? (
              statusData.length > 0 ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="48%" outerRadius={72} label={({ name, value }) => name + ": " + value}>{statusData.map((entry, index) => <Cell key={entry.name} fill={chartColors[index % chartColors.length]} />)}</Pie><Tooltip contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--popover-foreground)" }} labelStyle={{ color: "var(--popover-foreground)" }} formatter={(value) => [value, "Chamados"]} /><Legend wrapperStyle={{ fontSize: 11 }} /></PieChart></ResponsiveContainer> : <div className="grid h-full place-items-center text-xs text-muted-foreground">Ainda não há chamados para exibir.</div>
            ) : <ResponsiveContainer width="100%" height="100%">
              {chartType === "bar" ? <BarChart data={chartData} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" tickLine={false} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} /><YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} allowDecimals={false} tickFormatter={(value) => chartMetric === "revenue" && hideValues ? "•••" : chartMetric === "revenue" ? String(value) : value} /><Tooltip formatter={(value, name) => chartMetric === "revenue" ? displayMoney(Number(value)) : [value, name]} /><Legend wrapperStyle={{ fontSize: 10 }} />{chartMetric === "revenue" ? <Bar dataKey="revenue" name="Valor" fill="var(--primary)" radius={[4, 4, 0, 0]} /> : statusSeries.map((series) => <Bar key={series.key} dataKey={series.key} name={series.name} stackId="status" fill={series.color} />)}</BarChart>
                : chartType === "line" ? <LineChart data={chartData} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" tickLine={false} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} /><YAxis tickLine={false} axisLine={false} allowDecimals={false} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} /><Tooltip formatter={(value, name) => chartMetric === "revenue" ? brl(Number(value)) : [value, name]} /><Legend wrapperStyle={{ fontSize: 10 }} />{chartMetric === "revenue" ? <Line type="monotone" dataKey="revenue" name="Valor" stroke="var(--primary)" strokeWidth={2} dot={{ r: 3 }} /> : statusSeries.map((series) => <Line key={series.key} type="monotone" dataKey={series.key} name={series.name} stroke={series.color} strokeWidth={2} dot={{ r: 2 }} />)}</LineChart>
                : <AreaChart data={chartData} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" tickLine={false} tick={{ fontSize: 10 }} /><YAxis tickLine={false} axisLine={false} allowDecimals={false} tick={{ fontSize: 10 }} /><Tooltip formatter={(value, name) => chartMetric === "revenue" ? brl(Number(value)) : [value, name]} /><Legend wrapperStyle={{ fontSize: 10 }} />{chartMetric === "revenue" ? <Area type="monotone" dataKey="revenue" name="Valor" stroke="var(--primary)" fill="hsl(var(--primary) / 0.18)" strokeWidth={2} /> : statusSeries.map((series) => <Area key={series.key} type="monotone" dataKey={series.key} name={series.name} stackId="status" stroke={series.color} fill={series.color} fillOpacity={0.2} strokeWidth={1.5} />)}</AreaChart>}
            </ResponsiveContainer>}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">{chartType === "pie" ? "Distribuição atual por status." : "Dados agrupados pela data de criação."}</p>
        </section>
        <section className="min-w-0 rounded-2xl border border-border/80 bg-card/90 p-4 shadow-md shadow-black/[0.04] sm:p-5">
          <div className="mb-3"><h2 className="text-sm font-semibold sm:text-base">Desempenho dos técnicos</h2><p className="text-xs text-muted-foreground">Chamados atribuídos, concluídos e em andamento.</p></div>
          <div className="h-[220px] w-full sm:h-[245px]">
            {technicianPerformance.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={technicianPerformance} layout="vertical" margin={{ top: 4, right: 8, left: 4, bottom: 4 }}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} /><XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} /><YAxis type="category" dataKey="name" width={82} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} /><Tooltip formatter={(value, name) => [value, name]} /><Legend wrapperStyle={{ fontSize: 10 }} /><Bar dataKey="finished" name="Concluídos" fill="var(--chart-2)" radius={[0, 4, 4, 0]} /><Bar dataKey="active" name="Em andamento" fill="var(--chart-5)" radius={[0, 4, 4, 0]} /><Bar dataKey="total" name="Total atribuídos" fill="var(--chart-1)" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer> : <div className="grid h-full place-items-center text-center text-xs text-muted-foreground">Nenhum chamado atribuído a técnicos ainda.</div>}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">Ranking dos seis técnicos com maior volume de chamados.</p>
        </section>
      </div>
      <section className="mt-6 rounded-2xl border border-border/80 bg-card/90 p-5 shadow-md shadow-black/[0.04] sm:p-6" aria-label="Notificações de agendamento">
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
      </div>
    </AdminShell>
  );
}
