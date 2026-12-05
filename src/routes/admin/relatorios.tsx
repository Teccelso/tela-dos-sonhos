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

  const companyOptions = useMemo(() => {
    const options = new Map<string, string>();
    companies.filter((company) => !company.parentId).forEach((company) => options.set(company.id, company.name));
    tickets.forEach((ticket) => {
      const key = ticket.companyId || ticket.companyName || ticket.client;
      const name = ticket.companyName || ticket.client;
      if (key && name && !options.has(key)) options.set(key, name);
    });
    return [...options.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  }, [companies, tickets]);

  const filteredTickets = useMemo(() => tickets.filter((ticket) => {
    const ticketDate = (ticket.createdAt || "").slice(0, 10);
    if (startDate && (!ticketDate || ticketDate < startDate)) return false;
    if (endDate && (!ticketDate || ticketDate > endDate)) return false;
    if (companyFilter && (ticket.companyId || ticket.companyName || ticket.client) !== companyFilter) return false;
    if (ticketFilter.trim() && !ticket.id.toLocaleLowerCase("pt-BR").includes(ticketFilter.trim().toLocaleLowerCase("pt-BR"))) return false;
    return true;
  }), [tickets, startDate, endDate, companyFilter, ticketFilter]);

  const summary = useMemo(() => filteredTickets.reduce((acc, ticket) => {
    const value = totals(ticket, pricing);
    acc.total += value.total;
    acc.paid += ticket.paymentStatus === "pago" ? value.total : 0;
    acc.pending += ticket.paymentStatus !== "pago" ? value.total : 0;
    return acc;
  }, { total: 0, paid: 0, pending: 0 }), [filteredTickets, pricing]);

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

        <div className="space-y-3">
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
