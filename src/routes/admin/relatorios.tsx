import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AdminShell } from "@/components/app/admin-shell";
import { PaymentBadge } from "@/components/app/badges";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { brl, totals } from "@/lib/billing";
import { useStore } from "@/lib/store";
import type { PaymentStatus } from "@/lib/types";

export const Route = createFileRoute("/admin/relatorios")({ head: pageHead("Fechamento", "Consulte chamados por período, empresa e número da OS."), component: Relatorios });

function Relatorios() {
  const tickets = useStore((s) => s.tickets);
  const pricing = useStore((s) => s.pricing);
  const companies = useStore((s) => s.companies);
  const update = useStore((s) => s.updateTicket);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [ticketFilter, setTicketFilter] = useState("");

  const companyById = useMemo(() => new Map(companies.map((company) => [company.id, company])), [companies]);

  const companyOptions = useMemo(() => {
    const options = new Map<string, string>();
    companies.filter((company) => !company.parentId).forEach((company) => options.set(company.id, company.name));
    tickets.filter((ticket) => !ticket.subCompanyId && (!ticket.companyId || !companyById.get(ticket.companyId)?.parentId)).forEach((ticket) => {
      const key = ticket.companyId || ticket.companyName || ticket.client;
      const name = ticket.companyName || ticket.client;
      if (key && name && !options.has(key)) options.set(key, name);
    });
    return [...options.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  }, [companies, tickets, companyById]);

  const getParentCompanyId = (ticket: (typeof tickets)[number]) => {
    const linkedCompany = ticket.subCompanyId ? companyById.get(ticket.subCompanyId) : companyById.get(ticket.companyId || "");
    return linkedCompany?.parentId || ticket.companyId || ticket.companyName || ticket.client;
  };

  const getParentCompanyName = (ticket: (typeof tickets)[number]) => {
    const parentId = getParentCompanyId(ticket);
    return companyById.get(String(parentId))?.name || ticket.companyName || ticket.client || "Empresa não identificada";
  };

  const filteredTickets = useMemo(() => tickets.filter((ticket) => {
    const ticketDate = (ticket.createdAt || "").slice(0, 10);
    if (startDate && (!ticketDate || ticketDate < startDate)) return false;
    if (endDate && (!ticketDate || ticketDate > endDate)) return false;
    if (companyFilter && getParentCompanyId(ticket) !== companyFilter) return false;
    if (ticketFilter.trim() && !ticket.id.toLocaleLowerCase("pt-BR").includes(ticketFilter.trim().toLocaleLowerCase("pt-BR"))) return false;
    return true;
  }), [tickets, startDate, endDate, companyFilter, ticketFilter, companyById]);

  const summary = useMemo(() => filteredTickets.reduce((acc, ticket) => {
    const value = totals(ticket, pricing);
    acc.total += value.total;
    acc.paid += ticket.paymentStatus === "pago" ? value.total : 0;
    acc.pending += ticket.paymentStatus !== "pago" ? value.total : 0;
    return acc;
  }, { total: 0, paid: 0, pending: 0 }), [filteredTickets, pricing]);

  const companyFinancials = useMemo(() => {
    const grouped = new Map<string, { name: string; tickets: number; total: number; paid: number; pending: number }>();
    filteredTickets.forEach((ticket) => {
      const key = String(getParentCompanyId(ticket));
      const current = grouped.get(key) || { name: getParentCompanyName(ticket), tickets: 0, total: 0, paid: 0, pending: 0 };
      const amount = totals(ticket, pricing).total;
      current.tickets += 1;
      current.total += amount;
      if (ticket.paymentStatus === "pago") current.paid += amount;
      else current.pending += amount;
      grouped.set(key, current);
    });
    return [...grouped.entries()].map(([id, value]) => ({ id, ...value })).sort((a, b) => b.total - a.total);
  }, [filteredTickets, pricing, companyById]);

  const clearFilters = () => {
    setStartDate("");
    setEndDate("");
    setCompanyFilter("");
    setTicketFilter("");
  };

  return (
    <AdminShell title="Fechamento e Relatórios" actions={<Button size="sm" variant="outline" onClick={() => window.print()}>Imprimir / PDF</Button>}>
      <div className="space-y-5">
        <section className="no-print rounded-xl border bg-card p-4 shadow-sm">
          <div className="mb-3">
            <h2 className="font-semibold">Pesquisar chamados</h2>
            <p className="text-sm text-muted-foreground">Filtre o fechamento por período, empresa ou número do chamado.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="space-y-1.5 text-sm"><span className="font-medium">Data inicial</span><Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
            <label className="space-y-1.5 text-sm"><span className="font-medium">Data final</span><Input type="date" min={startDate || undefined} value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
            <label className="space-y-1.5 text-sm"><span className="font-medium">Empresa</span><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={companyFilter} onChange={(event) => setCompanyFilter(event.target.value)}><option value="">Todas as empresas</option>{companyOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
            <label className="space-y-1.5 text-sm"><span className="font-medium">Número do chamado</span><Input placeholder="Ex.: OS-1025" value={ticketFilter} onChange={(event) => setTicketFilter(event.target.value)} /></label>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">{filteredTickets.length} de {tickets.length} chamado(s) encontrado(s)</span>
            <Button size="sm" variant="ghost" onClick={clearFilters}>Limpar filtros</Button>
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Total do período</p><p className="mt-1 text-xl font-bold">{brl(summary.total)}</p></div>
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Total recebido</p><p className="mt-1 text-xl font-bold text-emerald-600">{brl(summary.paid)}</p></div>
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Em aberto / faturado</p><p className="mt-1 text-xl font-bold text-amber-600">{brl(summary.pending)}</p></div>
        </section>

        <section className="break-inside-avoid rounded-xl border bg-card p-4 shadow-sm">
          <div className="mb-3">
            <h2 className="font-semibold">Resumo financeiro por empresa</h2>
            <p className="text-sm text-muted-foreground">Valores consolidados por empresa principal, incluindo chamados vinculados às subempresas.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 pr-3 font-medium">Empresa</th><th className="py-2 px-3 text-right font-medium">Chamados</th><th className="py-2 px-3 text-right font-medium">Total</th><th className="py-2 px-3 text-right font-medium">Recebido</th><th className="py-2 pl-3 text-right font-medium">Em aberto</th></tr></thead>
              <tbody>
                {companyFinancials.map((company) => <tr key={company.id} className="border-b last:border-0"><td className="py-3 pr-3 font-medium">{company.name}</td><td className="px-3 py-3 text-right tabular-nums">{company.tickets}</td><td className="px-3 py-3 text-right font-semibold tabular-nums">{brl(company.total)}</td><td className="px-3 py-3 text-right text-emerald-600 tabular-nums">{brl(company.paid)}</td><td className="py-3 pl-3 text-right text-amber-600 tabular-nums">{brl(company.pending)}</td></tr>)}
                {companyFinancials.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">Nenhum valor para consolidar neste período.</td></tr>}
              </tbody>
              {companyFinancials.length > 0 && <tfoot><tr className="border-t font-semibold"><td className="py-3 pr-3">Total geral</td><td className="px-3 py-3 text-right tabular-nums">{companyFinancials.reduce((sum, item) => sum + item.tickets, 0)}</td><td className="px-3 py-3 text-right tabular-nums">{brl(companyFinancials.reduce((sum, item) => sum + item.total, 0))}</td><td className="px-3 py-3 text-right text-emerald-600 tabular-nums">{brl(companyFinancials.reduce((sum, item) => sum + item.paid, 0))}</td><td className="py-3 pl-3 text-right text-amber-600 tabular-nums">{brl(companyFinancials.reduce((sum, item) => sum + item.pending, 0))}</td></tr></tfoot>}
            </table>
          </div>
        </section>

        <div className="space-y-3">
          <h2 className="font-semibold">Detalhamento dos chamados</h2>
          {filteredTickets.map((t) => {
            const x = totals(t, pricing);
            return (
              <div key={t.id} className="break-inside-avoid rounded-xl border bg-card p-4 text-sm">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-primary">{t.id}</span>
                  <span className="flex-1 font-medium">{t.companyName || t.client}</span>
                  <PaymentBadge p={t.paymentStatus} />
                  <select className="no-print rounded-md border bg-background px-2 py-1" value={t.paymentStatus} onChange={(event) => update(t.id, { paymentStatus: event.target.value as PaymentStatus })}>
                    <option value="pendente">Pendente</option><option value="faturado">Faturado</option><option value="pago">Pago</option>
                  </select>
                </div>
                <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>Data: {t.createdAt ? new Date(t.createdAt).toLocaleDateString("pt-BR") : "—"}</span>
                  {t.companyName && <span>Empresa: {t.companyName}</span>}
                  {t.priceTableName && <span>Tabela: {t.priceTableName}</span>}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
                  <span>Mão de obra ({t.billingMode === "diaria" ? `${x.qty} diária(s)` : `${x.qty} h`}): <b>{brl(x.labor)}</b></span>
                  <span>Preços da tabela: <b>{brl(x.services)}</b></span>
                  <span>Materiais: <b>{brl(x.materials)}</b></span>
                  <span>Pedágios: <b>{brl(x.tolls)}</b></span>
                  <span>Estacionamentos: <b>{brl(x.parkings)}</b></span>
                  <span>Total: <b className="text-primary">{brl(x.total)}</b></span>
                </div>
              </div>
            );
          })}
          {filteredTickets.length === 0 && <div className="rounded-xl border border-dashed p-10 text-center"><p className="font-medium">Nenhum chamado encontrado</p><p className="mt-1 text-sm text-muted-foreground">Altere os filtros ou limpe a pesquisa para visualizar os chamados.</p></div>}
        </div>
      </div>
    </AdminShell>
  );
}
