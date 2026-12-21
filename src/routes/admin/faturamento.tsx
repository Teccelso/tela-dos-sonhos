import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { AdminShell } from "@/components/app/admin-shell";
import { PaymentBadge } from "@/components/app/badges";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { brl, totals } from "@/lib/billing";
import { useStore } from "@/lib/store";
import { PAYMENT_LABEL, type PaymentStatus } from "@/lib/types";

export const Route = createFileRoute("/admin/faturamento")({ head: pageHead("Faturamento", "Acompanhe o que foi faturado, recebido e o que ainda está em aberto."), component: Faturamento });

type Filter = "todos" | PaymentStatus;
const FILTERS: { value: Filter; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "pendente", label: PAYMENT_LABEL.pendente },
  { value: "faturado", label: PAYMENT_LABEL.faturado },
  { value: "pago", label: PAYMENT_LABEL.pago },
  { value: "cancelado", label: PAYMENT_LABEL.cancelado },
];

const localDayKey = (date = new Date()) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const pct = (part: number, whole: number) => (whole > 0 ? Math.min(100, Math.max(0, (part / whole) * 100)) : 0);

function Faturamento() {
  const tickets = useStore((s) => s.tickets);
  const pricing = useStore((s) => s.pricing);
  const companies = useStore((s) => s.companies);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<Filter>("todos");
  const [hideValues, setHideValues] = useState(false);
  const money = (value: number) => (hideValues ? "••••••" : brl(value));

  const companyById = useMemo(() => new Map(companies.map((company) => [company.id, company])), [companies]);

  // Subempresas são consolidadas na empresa principal, igual ao Fechamento.
  const rowsAll = useMemo(() => tickets.map((ticket) => {
    const linked = ticket.subCompanyId ? companyById.get(ticket.subCompanyId) : companyById.get(ticket.companyId || "");
    const companyId = String(linked?.parentId || ticket.companyId || ticket.companyName || ticket.client || "");
    const companyName = companyById.get(companyId)?.name || ticket.companyName || ticket.client || "Empresa não identificada";
    return {
      ticket,
      companyId,
      companyName,
      amount: totals(ticket, pricing).total,
      status: (ticket.paymentStatus ?? "pendente") as PaymentStatus,
      day: (ticket.createdAt || "").slice(0, 10),
    };
  }), [tickets, pricing, companyById]);

  const companyOptions = useMemo(() => {
    const options = new Map<string, string>();
    rowsAll.forEach((row) => { if (row.companyId) options.set(row.companyId, row.companyName); });
    return [...options.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  }, [rowsAll]);

  const rows = useMemo(() => rowsAll.filter((row) => {
    if (row.status === "sem_cobranca") return false;
    if (startDate && (!row.day || row.day < startDate)) return false;
    if (endDate && (!row.day || row.day > endDate)) return false;
    if (companyFilter && row.companyId !== companyFilter) return false;
    return true;
  }), [rowsAll, startDate, endDate, companyFilter]);

  const summary = useMemo(() => {
    const today = localDayKey();
    const acc = { billable: 0, paid: 0, invoiced: 0, pending: 0, cancelled: 0, overdue: 0, count: 0 };
    rows.forEach(({ ticket, amount, status }) => {
      if (status === "cancelado") { acc.cancelled += amount; return; }
      acc.billable += amount;
      acc.count += 1;
      if (status === "pago") acc.paid += amount;
      else {
        if (status === "faturado") acc.invoiced += amount; else acc.pending += amount;
        if (ticket.paymentDueDate && ticket.paymentDueDate.slice(0, 10) < today) acc.overdue += amount;
      }
    });
    return acc;
  }, [rows]);

  const byMonth = useMemo(() => {
    const grouped = new Map<string, { count: number; total: number; paid: number; invoiced: number; pending: number }>();
    rows.forEach(({ amount, status, day }) => {
      if (status === "cancelado") return;
      const key = day ? day.slice(0, 7) : "sem-data";
      const current = grouped.get(key) ?? { count: 0, total: 0, paid: 0, invoiced: 0, pending: 0 };
      current.count += 1;
      current.total += amount;
      if (status === "pago") current.paid += amount;
      else if (status === "faturado") current.invoiced += amount;
      else current.pending += amount;
      grouped.set(key, current);
    });
    return [...grouped.entries()].map(([key, value]) => ({ key, ...value })).sort((a, b) => b.key.localeCompare(a.key));
  }, [rows]);
  const maxMonthTotal = byMonth.reduce((max, month) => Math.max(max, month.total), 0);
  const monthLabel = (key: string) => (key === "sem-data" ? "Sem data" : new Date(key + "-01T12:00:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" }));

  const byCompany = useMemo(() => {
    const grouped = new Map<string, { name: string; count: number; total: number; paid: number; open: number }>();
    rows.forEach(({ companyId, companyName, amount, status }) => {
      if (status === "cancelado") return;
      const current = grouped.get(companyId) ?? { name: companyName, count: 0, total: 0, paid: 0, open: 0 };
      current.count += 1;
      current.total += amount;
      if (status === "pago") current.paid += amount; else current.open += amount;
      grouped.set(companyId, current);
    });
    return [...grouped.entries()].map(([id, value]) => ({ id, ...value })).sort((a, b) => b.total - a.total);
  }, [rows]);

  const listed = useMemo(
    () => rows.filter((row) => statusFilter === "todos" || row.status === statusFilter).sort((a, b) => (b.ticket.createdAt || "").localeCompare(a.ticket.createdAt || "")),
    [rows, statusFilter],
  );
  const countByStatus = (value: Filter) => (value === "todos" ? rows.length : rows.filter((row) => row.status === value).length);
  const todayKey = localDayKey();

  return (
    <AdminShell title="Faturamento" actions={<Button size="sm" variant="outline" onClick={() => setHideValues((value) => !value)}>{hideValues ? <Eye className="mr-2 size-4" /> : <EyeOff className="mr-2 size-4" />}{hideValues ? "Mostrar valores" : "Ocultar valores"}</Button>}>
      <div className="space-y-5">
        <section className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="mb-3">
            <h2 className="font-semibold">Filtros</h2>
            <p className="text-sm text-muted-foreground">Escolha o período e a empresa. A situação do pagamento é alterada na tela de Fechamento.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1.5 text-sm"><span className="font-medium">Data inicial</span><Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
            <label className="space-y-1.5 text-sm"><span className="font-medium">Data final</span><Input type="date" min={startDate || undefined} value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
            <label className="space-y-1.5 text-sm"><span className="font-medium">Empresa</span><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={companyFilter} onChange={(event) => setCompanyFilter(event.target.value)}><option value="">Todas as empresas</option>{companyOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">{rows.length} chamado(s) faturável(is) de {tickets.length} no período</span>
            <Button size="sm" variant="ghost" onClick={() => { setStartDate(""); setEndDate(""); setCompanyFilter(""); }}>Limpar filtros</Button>
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Faturamento total</p><p className="mt-1 text-xl font-bold">{money(summary.billable)}</p><p className="mt-1 text-xs text-muted-foreground">{summary.count} chamado(s), sem cancelados</p></div>
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Recebido (pago)</p><p className="mt-1 text-xl font-bold text-emerald-600">{money(summary.paid)}</p><p className="mt-1 text-xs text-muted-foreground">{pct(summary.paid, summary.billable).toFixed(0)}% do total</p></div>
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Faturado a receber</p><p className="mt-1 text-xl font-bold text-sky-600">{money(summary.invoiced)}</p><p className="mt-1 text-xs text-muted-foreground">Fatura emitida, ainda não paga</p></div>
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Pendente de faturar</p><p className="mt-1 text-xl font-bold text-amber-600">{money(summary.pending)}</p><p className="mt-1 text-xs text-muted-foreground">Ainda sem fatura</p></div>
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Vencido</p><p className="mt-1 text-xl font-bold text-red-600">{money(summary.overdue)}</p><p className="mt-1 text-xs text-muted-foreground">Cancelado: {money(summary.cancelled)}</p></div>
        </section>

        <section className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="mb-2 flex items-center justify-between gap-2 text-sm"><h2 className="font-semibold">Quanto já foi recebido</h2><span className="text-muted-foreground">{pct(summary.paid, summary.billable).toFixed(0)}%</span></div>
          <div className="flex h-3 overflow-hidden rounded-full bg-muted" role="img" aria-label="Proporção recebido, faturado e pendente">
            <div className="bg-emerald-500" style={{ width: `${pct(summary.paid, summary.billable)}%` }} />
            <div className="bg-sky-500" style={{ width: `${pct(summary.invoiced, summary.billable)}%` }} />
            <div className="bg-amber-500" style={{ width: `${pct(summary.pending, summary.billable)}%` }} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-emerald-500" />Pago</span>
            <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-sky-500" />Faturado</span>
            <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-amber-500" />Pendente</span>
          </div>
        </section>

        <section className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="mb-3"><h2 className="font-semibold">Faturamento por mês</h2><p className="text-sm text-muted-foreground">Mês da abertura do chamado. Cancelados não entram.</p></div>
          {byMonth.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nenhum valor para exibir neste período.</p> : <div className="space-y-3">
            {byMonth.map((month) => (
              <div key={month.key}>
                <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium capitalize">{monthLabel(month.key)} <span className="text-xs font-normal text-muted-foreground">· {month.count} chamado(s)</span></span>
                  <span className="font-semibold tabular-nums">{money(month.total)}</span>
                </div>
                <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" style={{ width: `${Math.max(4, pct(month.total, maxMonthTotal))}%` }}>
                  <div className="bg-emerald-500" style={{ width: `${pct(month.paid, month.total)}%` }} />
                  <div className="bg-sky-500" style={{ width: `${pct(month.invoiced, month.total)}%` }} />
                  <div className="bg-amber-500" style={{ width: `${pct(month.pending, month.total)}%` }} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Pago {money(month.paid)} · Faturado {money(month.invoiced)} · Pendente {money(month.pending)}</p>
              </div>
            ))}
          </div>}
        </section>

        <section className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="mb-3"><h2 className="font-semibold">Faturamento por empresa</h2><p className="text-sm text-muted-foreground">Subempresas somadas na empresa principal.</p></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 pr-3 font-medium">Empresa</th><th className="px-3 py-2 text-right font-medium">Chamados</th><th className="px-3 py-2 text-right font-medium">Total</th><th className="px-3 py-2 text-right font-medium">Recebido</th><th className="py-2 pl-3 text-right font-medium">Em aberto</th></tr></thead>
              <tbody>
                {byCompany.map((company) => <tr key={company.id} className="border-b last:border-0"><td className="py-3 pr-3 font-medium">{company.name}</td><td className="px-3 py-3 text-right tabular-nums">{company.count}</td><td className="px-3 py-3 text-right font-semibold tabular-nums">{money(company.total)}</td><td className="px-3 py-3 text-right text-emerald-600 tabular-nums">{money(company.paid)}</td><td className="py-3 pl-3 text-right text-amber-600 tabular-nums">{money(company.open)}</td></tr>)}
                {byCompany.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">Nenhum valor para exibir neste período.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="mb-3"><h2 className="font-semibold">Faturas e chamados</h2><p className="text-sm text-muted-foreground">Filtre pela situação do pagamento.</p></div>
          <div className="mb-3 flex flex-wrap gap-2">
            {FILTERS.map((filter) => <Button key={filter.value} size="sm" variant={statusFilter === filter.value ? "default" : "outline"} onClick={() => setStatusFilter(filter.value)}>{filter.label} ({countByStatus(filter.value)})</Button>)}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 pr-3 font-medium">OS</th><th className="px-3 py-2 font-medium">Empresa</th><th className="px-3 py-2 font-medium">Abertura</th><th className="px-3 py-2 font-medium">Vencimento</th><th className="px-3 py-2 font-medium">Situação</th><th className="py-2 pl-3 text-right font-medium">Valor</th></tr></thead>
              <tbody>
                {listed.map(({ ticket, companyName, amount, status }) => {
                  const due = ticket.paymentDueDate?.slice(0, 10);
                  const late = Boolean(due) && due! < todayKey && (status === "pendente" || status === "faturado");
                  return <tr key={ticket.id} className="border-b last:border-0">
                    <td className="py-3 pr-3 font-semibold text-primary">{ticket.id}</td>
                    <td className="px-3 py-3">{companyName}</td>
                    <td className="px-3 py-3 text-muted-foreground">{ticket.createdAt ? new Date(ticket.createdAt).toLocaleDateString("pt-BR") : "—"}</td>
                    <td className={`px-3 py-3 ${late ? "font-medium text-red-600" : "text-muted-foreground"}`}>{due ? new Date(due + "T12:00:00").toLocaleDateString("pt-BR") : "—"}{late ? " · vencido" : ""}</td>
                    <td className="px-3 py-3"><PaymentBadge p={status} /></td>
                    <td className={`py-3 pl-3 text-right font-semibold tabular-nums ${status === "cancelado" ? "text-muted-foreground line-through" : ""}`}>{money(amount)}</td>
                  </tr>;
                })}
                {listed.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">Nenhum chamado nesta situação.</td></tr>}
              </tbody>
              {listed.length > 0 && <tfoot><tr className="border-t font-semibold"><td colSpan={5} className="py-3 pr-3">Total listado{statusFilter === "todos" ? " (cancelados não somam)" : ""}</td><td className="py-3 pl-3 text-right tabular-nums">{money(listed.reduce((sum, row) => sum + (row.status === "cancelado" ? 0 : row.amount), 0))}</td></tr></tfoot>}
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
