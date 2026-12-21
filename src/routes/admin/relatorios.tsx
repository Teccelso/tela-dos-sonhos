import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Ban, CalendarDays, ChevronLeft, ChevronRight, Eye, EyeOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/app/admin-shell";
import { PaymentBadge } from "@/components/app/badges";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { brl, totals } from "@/lib/billing";
import { useStore } from "@/lib/store";
import { deleteAgendaItems, deleteLinkTicket, saveLinkTicket } from "@/lib/supabase";
import { PAYMENT_LABEL, type PaymentStatus, type Ticket } from "@/lib/types";

export const Route = createFileRoute("/admin/relatorios")({ head: pageHead("Fechamento", "Consulte chamados por período, empresa e número da OS."), component: Relatorios });

function Relatorios() {
  const tickets = useStore((s) => s.tickets);
  const pricing = useStore((s) => s.pricing);
  const companies = useStore((s) => s.companies);
  const update = useStore((s) => s.updateTicket);
  const del = useStore((s) => s.deleteTicket);
  const [selected, setSelected] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [ticketFilter, setTicketFilter] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [hideValues, setHideValues] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedPaymentDay, setSelectedPaymentDay] = useState(() => new Date().toISOString().slice(0, 10));
  const displayMoney = (value: number) => hideValues ? "••••••" : brl(value);
  const reportPrintRef = useRef<HTMLDivElement>(null);
  const previewPrintRef = useRef<HTMLDivElement>(null);

  const printReport = (element: HTMLDivElement | null) => {
    if (!element) return;
    const printWindow = window.open("", "_blank", "width=1100,height=800");
    if (!printWindow) return;
    printWindow.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" /><title>Relatório financeiro - Link Innova</title><style>
      @page { size: A4 landscape; margin: 12mm; }
      * { box-sizing: border-box; } body { margin: 0; padding: 24px; color: #171717; font: 12px Arial, sans-serif; }
      h1,h2,h3,p { margin-top: 0; } h1 { font-size: 22px; margin-bottom: 6px; } h2 { font-size: 16px; margin: 18px 0 8px; }
      .text-muted-foreground { color: #555 !important; } .text-emerald-600 { color: #087443 !important; } .text-amber-600 { color: #9a5b00 !important; } .text-primary { color: #174ea6 !important; }
      .grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 10px; } .rounded-xl,.rounded-lg { border: 1px solid #ddd; border-radius: 7px; }
      .p-4,.p-3 { padding: 10px; } .mt-1 { margin-top: 4px; } .mb-2 { margin-bottom: 8px; } .mb-3 { margin-bottom: 12px; } .mt-2 { margin-top: 8px; }
      .text-xl { font-size: 19px; } .text-lg { font-size: 16px; } .text-sm { font-size: 12px; } .text-xs { font-size: 10px; } .font-bold,.font-semibold { font-weight: 700; }
      table { width: 100%; border-collapse: collapse; font-size: 11px; } th,td { padding: 7px 6px; border-bottom: 1px solid #ddd; text-align: left; } th.text-right,td.text-right { text-align: right; }
      .flex { display: flex; } .flex-wrap { flex-wrap: wrap; } .items-center { align-items: center; } .justify-between { justify-content: space-between; } .gap-2 { gap: 8px; } .gap-3 { gap: 12px; }
      .space-y-5 > * + * { margin-top: 16px; } .space-y-3 > * + * { margin-top: 12px; } .border-b { border-bottom: 1px solid #ddd; } .border-t { border-top: 1px solid #ddd; }
      .break-inside-avoid { break-inside: avoid; } .overflow-x-auto { overflow: visible; } select,button { display: none !important; }
      @media print { body { padding: 0; } }
    </style></head><body>${element.innerHTML}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.onload = () => { printWindow.print(); printWindow.close(); };
  };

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
    if (ticket.paymentStatus === "cancelado" || ticket.paymentStatus === "sem_cobranca") return acc;
    const value = totals(ticket, pricing);
    acc.total += value.total;
    acc.paid += ticket.paymentStatus === "pago" ? value.total : 0;
    acc.pending += ticket.paymentStatus !== "pago" ? value.total : 0;
    return acc;
  }, { total: 0, paid: 0, pending: 0 }), [filteredTickets, pricing]);

  const companyFinancials = useMemo(() => {
    const grouped = new Map<string, { name: string; tickets: number; total: number; paid: number; pending: number }>();
    filteredTickets.forEach((ticket) => {
      if (ticket.paymentStatus === "cancelado" || ticket.paymentStatus === "sem_cobranca") return;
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

  const paymentTickets = useMemo(() => tickets.filter((ticket) => Boolean(ticket.paymentDueDate) && ticket.paymentStatus !== "sem_cobranca"), [tickets]);
  const unscheduledPayments = useMemo(() => tickets.filter((ticket) => !ticket.paymentDueDate && ticket.paymentStatus !== "pago" && ticket.paymentStatus !== "cancelado" && ticket.paymentStatus !== "sem_cobranca"), [tickets]);
  const paymentEvents = useMemo(() => {
    const grouped = new Map<string, typeof paymentTickets>();
    paymentTickets.forEach((ticket) => {
      const day = ticket.paymentDueDate!.slice(0, 10);
      grouped.set(day, [...(grouped.get(day) ?? []), ticket]);
    });
    return grouped;
  }, [paymentTickets]);
  const calendarCells = useMemo(() => {
    const first = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
    const mondayOffset = (first.getDay() + 6) % 7;
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - mondayOffset);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
      const key = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
      return { date, key, inMonth: date.getMonth() === calendarMonth.getMonth() };
    });
  }, [calendarMonth]);
  const paymentAlert = (ticket: (typeof paymentTickets)[number]) => {
    if (ticket.paymentStatus === "pago") return "pago";
    if (ticket.paymentStatus === "cancelado") return "cancelado";
    const due = new Date(ticket.paymentDueDate!.slice(0, 10) + "T23:59:59");
    if (due.getTime() < Date.now()) return "vencido";
    if (due.getTime() - Date.now() <= 7 * 86400000) return "proximo";
    return "pendente";
  };
  const selectedDayPayments = paymentEvents.get(selectedPaymentDay) ?? [];
  const monthLabel = calendarMonth.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  const selectedRows = filteredTickets.filter((ticket) => selected.includes(ticket.id));
  const allVisibleSelected = filteredTickets.length > 0 && filteredTickets.every((ticket) => selected.includes(ticket.id));

  const removeTickets = async (items: typeof tickets) => {
    if (!items.length || deleting) return;
    const firstItem = items[0];
    if (!firstItem) return;
    if (!confirm(items.length === 1 ? `Excluir definitivamente o chamado ${firstItem.id}?` : `Excluir definitivamente os ${items.length} chamados selecionados?`)) return;
    setDeleting(true);
    try {
      for (const ticket of items) {
        if (!ticket.serverId) throw new Error(`O chamado ${ticket.id} ainda não está sincronizado. Atualize a lista e tente novamente.`);
        await deleteLinkTicket(ticket.serverId);
      }
      await deleteAgendaItems(items.map((ticket) => ticket.id));
      items.forEach((ticket) => del(ticket.id));
      setSelected((current) => current.filter((id) => !items.some((ticket) => ticket.id === id)));
      toast.success(items.length === 1 ? "Chamado excluído do sistema." : `${items.length} chamados excluídos do sistema.`);
    } catch (error) {
      toast.error("Não foi possível concluir a exclusão: " + (error instanceof Error ? error.message : "verifique a conexão."), { duration: 10000 });
    } finally {
      setDeleting(false);
    }
  };

  // Aplica a alteração na tela na hora e grava no Supabase. Sem gravar, a sincronização
  // automática (a cada 15 s) devolvia o chamado ao valor antigo. Se a gravação falhar,
  // o valor anterior é restaurado e o erro é mostrado.
  const savePaymentChange = async (items: Ticket[], patch: Partial<Pick<Ticket, "paymentStatus" | "paymentDueDate">>) => {
    if (!items.length) return true;
    const previous = new Map(items.map((ticket) => [ticket.id, { paymentStatus: ticket.paymentStatus, paymentDueDate: ticket.paymentDueDate }]));
    items.forEach((ticket) => update(ticket.id, patch));
    const results = await Promise.allSettled(items.map((ticket) => saveLinkTicket({ ...ticket, ...patch })));
    const failed: string[] = [];
    let firstError = "";
    results.forEach((result, index) => {
      const ticket = items[index];
      if (!ticket) return;
      if (result.status === "fulfilled") {
        if (result.value.serverId && result.value.serverId !== ticket.serverId) update(ticket.id, { serverId: result.value.serverId });
        return;
      }
      failed.push(ticket.id);
      if (!firstError) firstError = result.reason instanceof Error ? result.reason.message : "verifique a conexão.";
      const old = previous.get(ticket.id);
      if (old) update(ticket.id, old);
    });
    if (failed.length) {
      toast.error(`Não foi possível salvar ${failed.join(", ")}: ${firstError}`, { duration: 10000 });
      return false;
    }
    return true;
  };

  const changePaymentStatus = async (ticket: Ticket, status: PaymentStatus) => {
    if (status === ticket.paymentStatus) return;
    if (await savePaymentChange([ticket], { paymentStatus: status })) toast.success(`${ticket.id}: situação alterada para ${PAYMENT_LABEL[status]}.`);
  };

  const cancelInvoices = async (items: typeof tickets) => {
    const targets = items.filter((ticket) => ticket.paymentStatus !== "cancelado" && ticket.paymentStatus !== "sem_cobranca");
    const firstTarget = targets[0];
    if (!firstTarget) { toast.info("Nenhuma fatura para cancelar na seleção."); return; }
    const paid = targets.filter((ticket) => ticket.paymentStatus === "pago").length;
    const message = targets.length === 1 ? `Cancelar a fatura do chamado ${firstTarget.id}?` : `Cancelar a fatura dos ${targets.length} chamados selecionados?`;
    if (!confirm(paid ? `${message}\n\nAtenção: ${paid} já está(ão) marcado(s) como PAGO.` : message)) return;
    if (await savePaymentChange(targets, { paymentStatus: "cancelado" })) toast.success(targets.length === 1 ? "Fatura cancelada." : `${targets.length} faturas canceladas.`);
  };

  const clearFilters = () => {
    setStartDate("");
    setEndDate("");
    setCompanyFilter("");
    setTicketFilter("");
  };

  return (
    <AdminShell title="Fechamento e Relatórios" actions={<div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setHideValues((value) => !value)}>{hideValues ? <Eye className="mr-2 size-4" /> : <EyeOff className="mr-2 size-4" />}{hideValues ? "Mostrar valores" : "Ocultar valores"}</Button><Button size="sm" variant="outline" onClick={() => setPreviewOpen(true)}>Prévia do relatório</Button><Button size="sm" onClick={() => printReport(reportPrintRef.current)}>Imprimir / PDF</Button></div>}>
      <div ref={reportPrintRef} className="space-y-5">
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

        <section className="rounded-xl border bg-card p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2"><CalendarDays className="size-5 text-primary" /><h2 className="font-semibold">Calendário de pagamentos</h2></div>
              <p className="mt-1 text-xs text-muted-foreground">Vencimentos dos chamados, com alertas por cor.</p>
            </div>
            <div className="flex items-center gap-1">
              <Button size="icon" variant="outline" className="size-8" aria-label="Mês anterior" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft className="size-4" /></Button>
              <span className="min-w-32 text-center text-sm font-semibold capitalize">{monthLabel}</span>
              <Button size="icon" variant="outline" className="size-8" aria-label="Próximo mês" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight className="size-4" /></Button>
              <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => { const today = new Date(); setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setSelectedPaymentDay([today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-")); }}>Hoje</Button>
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(250px,300px)_minmax(0,1fr)]">
            <div className="rounded-lg border bg-muted/10 p-2.5">
              <div className="mb-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-red-500" />Vencido</span>
                <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-amber-500" />Próximo</span>
                <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-emerald-500" />Pago</span>
                <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-slate-400" />Pendente</span>
              </div>
              <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-muted-foreground">
                {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((day) => <div key={day} className="py-1">{day}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map(({ date, key, inMonth }) => {
                  const events = paymentEvents.get(key) ?? [];
                  const hasOverdue = events.some((ticket) => paymentAlert(ticket) === "vencido");
                  const hasSoon = events.some((ticket) => paymentAlert(ticket) === "proximo");
                  const hasPaid = events.length > 0 && events.every((ticket) => paymentAlert(ticket) === "pago");
                  const dotColor = hasOverdue ? "bg-red-500" : hasSoon ? "bg-amber-500" : hasPaid ? "bg-emerald-500" : events.length ? "bg-slate-400" : "";
                  return <button key={key} type="button" aria-label={`${date.toLocaleDateString("pt-BR")} · ${events.length} pagamento(s)`} onClick={() => setSelectedPaymentDay(key)} className={`relative flex h-9 flex-col items-center justify-center rounded-md border text-xs transition-colors hover:bg-muted ${selectedPaymentDay === key ? "border-primary bg-primary/10 font-bold ring-1 ring-primary" : "border-transparent"} ${inMonth ? "text-foreground" : "text-muted-foreground/35"}`}>
                    <span>{date.getDate()}</span>
                    {dotColor && <span className={`absolute bottom-1 size-1 rounded-full ${dotColor}`} />}
                    {events.length > 1 && <span className="absolute right-0.5 top-0 text-[8px] text-muted-foreground">{events.length}</span>}
                  </button>;
                })}
              </div>
              <p className="mt-2 text-center text-[10px] text-muted-foreground">{paymentTickets.length} vencimento(s) agendado(s)</p>
            </div>
            <div className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Detalhamento · {new Date(selectedPaymentDay + "T12:00:00").toLocaleDateString("pt-BR")}</h3>
                <span className="text-xs text-muted-foreground">{selectedDayPayments.length} pagamento(s)</span>
              </div>
              {selectedDayPayments.length === 0 ? <p className="rounded-lg border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">Nenhum pagamento agendado para este dia. Selecione outra data no calendário.</p> : <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {selectedDayPayments.map((ticket) => {
                  const alert = paymentAlert(ticket);
                  const color = alert === "cancelado" ? "border-border bg-muted/30 opacity-70" : alert === "pago" ? "border-emerald-500/40 bg-emerald-500/5" : alert === "vencido" ? "border-red-500/40 bg-red-500/5" : alert === "proximo" ? "border-amber-500/40 bg-amber-500/5" : "border-border bg-background";
                  return <div key={ticket.id} className={`rounded-lg border p-3 ${color}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div><p className="text-sm font-semibold">{ticket.id} · {ticket.companyName || ticket.client}</p><p className="text-[11px] text-muted-foreground">{alert === "cancelado" ? "Fatura cancelada" : alert === "pago" ? "Pagamento realizado" : alert === "vencido" ? "Pagamento vencido" : alert === "proximo" ? "Vencimento próximo" : "Pagamento pendente"}</p></div>
                      <span className="text-sm font-bold">{displayMoney(totals(ticket, pricing).total)}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-2 text-[11px] text-muted-foreground">Vencimento<Input aria-label={`Alterar vencimento ${ticket.id}`} type="date" className="h-8 w-36 text-xs" value={ticket.paymentDueDate ?? ""} onChange={(event) => void savePaymentChange([ticket], { paymentDueDate: event.target.value || undefined })} /></label>
                      <select aria-label={`Situação do pagamento ${ticket.id}`} className="h-8 rounded-md border bg-background px-2 text-xs" value={ticket.paymentStatus ?? "pendente"} onChange={(event) => void changePaymentStatus(ticket, event.target.value as PaymentStatus)}><option value="pendente">Pendente</option><option value="faturado">Faturado</option><option value="pago">Pago</option><option value="cancelado">Cancelado</option></select>
                    </div>
                  </div>;
                })}
              </div>}
              {unscheduledPayments.length > 0 && <details className="rounded-lg border p-3">
                <summary className="cursor-pointer text-sm font-semibold">Agendar pagamento sem data <span className="text-xs font-normal text-muted-foreground">({unscheduledPayments.length})</span></summary>
                <div className="mt-3 max-h-48 space-y-2 overflow-y-auto">
                  {unscheduledPayments.map((ticket) => <div key={ticket.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
                    <div><p className="text-xs font-medium">{ticket.id} · {ticket.companyName || ticket.client}</p><p className="text-[11px] text-muted-foreground">{displayMoney(totals(ticket, pricing).total)}</p></div>
                    <Input aria-label={`Agendar vencimento de pagamento ${ticket.id}`} type="date" className="h-8 w-36 text-xs" onChange={(event) => { if (event.target.value) void savePaymentChange([ticket], { paymentDueDate: event.target.value }); }} />
                  </div>)}
                </div>
              </details>}
            </div>
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">Amarelo: vence em até 7 dias · Vermelho: vencido · Verde: pago. A agenda exibe somente vencimentos de pagamento, nunca agendamentos de serviço.</p>
        </section>

        <section className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Total do período</p><p className="mt-1 text-xl font-bold">{displayMoney(summary.total)}</p></div>
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Total recebido</p><p className="mt-1 text-xl font-bold text-emerald-600">{displayMoney(summary.paid)}</p></div>
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Em aberto / faturado</p><p className="mt-1 text-xl font-bold text-amber-600">{displayMoney(summary.pending)}</p></div>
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
                {companyFinancials.map((company) => <tr key={company.id} className="border-b last:border-0"><td className="py-3 pr-3 font-medium">{company.name}</td><td className="px-3 py-3 text-right tabular-nums">{company.tickets}</td><td className="px-3 py-3 text-right font-semibold tabular-nums">{displayMoney(company.total)}</td><td className="px-3 py-3 text-right text-emerald-600 tabular-nums">{displayMoney(company.paid)}</td><td className="py-3 pl-3 text-right text-amber-600 tabular-nums">{displayMoney(company.pending)}</td></tr>)}
                {companyFinancials.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">Nenhum valor para consolidar neste período.</td></tr>}
              </tbody>
              {companyFinancials.length > 0 && <tfoot><tr className="border-t font-semibold"><td className="py-3 pr-3">Total geral</td><td className="px-3 py-3 text-right tabular-nums">{companyFinancials.reduce((sum, item) => sum + item.tickets, 0)}</td><td className="px-3 py-3 text-right tabular-nums">{displayMoney(companyFinancials.reduce((sum, item) => sum + item.total, 0))}</td><td className="px-3 py-3 text-right text-emerald-600 tabular-nums">{displayMoney(companyFinancials.reduce((sum, item) => sum + item.paid, 0))}</td><td className="py-3 pl-3 text-right text-amber-600 tabular-nums">{displayMoney(companyFinancials.reduce((sum, item) => sum + item.pending, 0))}</td></tr></tfoot>}
            </table>
          </div>
        </section>

        <div className="space-y-3">
          <h2 className="font-semibold">Detalhamento dos chamados</h2>
          <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3">
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={allVisibleSelected} disabled={filteredTickets.length === 0} onCheckedChange={(checked) => setSelected((current) => checked ? Array.from(new Set([...current, ...filteredTickets.map((ticket) => ticket.id)])) : current.filter((id) => !filteredTickets.some((ticket) => ticket.id === id)))} aria-label="Selecionar todos os chamados visíveis" />Selecionar todos ({selectedRows.length} marcado(s))</label>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={selectedRows.length === 0} onClick={() => void cancelInvoices(selectedRows)}><Ban className="mr-2 size-4" />Cancelar fatura ({selectedRows.length})</Button>
              <Button size="sm" variant="destructive" disabled={selectedRows.length === 0 || deleting} onClick={() => void removeTickets(selectedRows)}><Trash2 className="mr-2 size-4" />{deleting ? "Excluindo..." : `Excluir selecionados (${selectedRows.length})`}</Button>
            </div>
          </div>
          {filteredTickets.map((t) => {
            const x = totals(t, pricing);
            return (
              <div key={t.id} className="break-inside-avoid rounded-xl border bg-card p-4 text-sm">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Checkbox className="no-print" checked={selected.includes(t.id)} onCheckedChange={(checked) => setSelected((current) => checked ? [...current, t.id] : current.filter((id) => id !== t.id))} aria-label={`Selecionar ${t.id}`} />
                  <span className="font-semibold text-primary">{t.id}</span>
                  <span className="flex-1 font-medium">{t.companyName || t.client}</span>
                  <PaymentBadge p={t.paymentStatus} />
                  <Button size="sm" variant="outline" className="no-print h-8" disabled={t.paymentStatus === "cancelado" || t.paymentStatus === "sem_cobranca"} onClick={() => void cancelInvoices([t])}><Ban className="mr-1 size-3.5" />Cancelar fatura</Button>
                  <Button size="icon" variant="ghost" className="no-print size-8" disabled={deleting} aria-label={`Excluir ${t.id}`} onClick={() => void removeTickets([t])}><Trash2 className="size-4" /></Button>
                  {t.paymentStatus !== "sem_cobranca" && <select aria-label={`Situação do pagamento ${t.id}`} className="no-print rounded-md border bg-background px-2 py-1" value={t.paymentStatus ?? "pendente"} onChange={(event) => void changePaymentStatus(t, event.target.value as PaymentStatus)}>
                    <option value="pendente">Pendente</option><option value="faturado">Faturado</option><option value="pago">Pago</option><option value="cancelado">Cancelado</option>
                  </select>}
                </div>
                <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>Data: {t.createdAt ? new Date(t.createdAt).toLocaleDateString("pt-BR") : "—"}</span>
                  {t.companyName && <span>Empresa: {t.companyName}</span>}
                  {t.priceTableName && <span>Tabela: {t.priceTableName}</span>}
                </div>
                {t.paymentStatus === "sem_cobranca" ? <p className="rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground">Registro de abertura sem cobrança. Este chamado não compõe os valores financeiros.</p> : <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
                  <span>Mão de obra ({t.billingMode === "diaria" ? `${x.qty} diária(s)` : `${x.qty} h`}): <b>{displayMoney(x.labor)}</b></span>
                  <span>Preços da tabela: <b>{displayMoney(x.services)}</b></span>
                  <span>Materiais: <b>{displayMoney(x.materials)}</b></span>
                  <span>Pedágios: <b>{displayMoney(x.tolls)}</b></span>
                  <span>Estacionamentos: <b>{displayMoney(x.parkings)}</b></span>
                  <span>Total: <b className="text-primary">{displayMoney(x.total)}</b></span>
                </div>}
              </div>
            );
          })}
          {filteredTickets.length === 0 && <div className="rounded-xl border border-dashed p-10 text-center"><p className="font-medium">Nenhum chamado encontrado</p><p className="mt-1 text-sm text-muted-foreground">Altere os filtros ou limpe a pesquisa para visualizar os chamados.</p></div>}
        </div>
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-5xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Prévia do relatório financeiro</DialogTitle>
            <DialogDescription>Confira o fechamento antes de imprimir ou salvar em PDF. A prévia respeita os filtros e a opção de ocultar valores.</DialogDescription>
          </DialogHeader>
          <div ref={previewPrintRef} className="space-y-5 rounded-lg border bg-background p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
              <div><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Link Innova • TecOS</p><h2 className="mt-1 text-xl font-bold">Relatório financeiro por empresa</h2><p className="mt-1 text-sm text-muted-foreground">Período: {startDate ? new Date(startDate + "T12:00:00").toLocaleDateString("pt-BR") : "Início não informado"} até {endDate ? new Date(endDate + "T12:00:00").toLocaleDateString("pt-BR") : "Data atual"}</p></div>
              <div className="text-sm text-muted-foreground">{filteredTickets.length} chamado(s)</div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Total geral</p><p className="mt-1 text-lg font-bold">{displayMoney(summary.total)}</p></div>
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Recebido</p><p className="mt-1 text-lg font-bold text-emerald-600">{displayMoney(summary.paid)}</p></div>
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Em aberto / faturado</p><p className="mt-1 text-lg font-bold text-amber-600">{displayMoney(summary.pending)}</p></div>
            </div>
            <div>
              <h3 className="mb-2 font-semibold">Consolidado por empresa principal</h3>
              <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 pr-2">Empresa</th><th className="px-2 py-2 text-right">Chamados</th><th className="px-2 py-2 text-right">Total</th><th className="px-2 py-2 text-right">Recebido</th><th className="py-2 pl-2 text-right">Em aberto</th></tr></thead><tbody>{companyFinancials.map((company) => <tr key={company.id} className="border-b"><td className="py-2 pr-2 font-medium">{company.name}</td><td className="px-2 py-2 text-right">{company.tickets}</td><td className="px-2 py-2 text-right font-semibold">{displayMoney(company.total)}</td><td className="px-2 py-2 text-right text-emerald-600">{displayMoney(company.paid)}</td><td className="py-2 pl-2 text-right text-amber-600">{displayMoney(company.pending)}</td></tr>)}</tbody></table></div>
              {companyFinancials.length === 0 && <p className="py-5 text-center text-sm text-muted-foreground">Nenhum dado para exibir com os filtros atuais.</p>}
            </div>
            <div className="border-t pt-4">
              <h3 className="mb-3 font-semibold">Detalhamento financeiro por chamado</h3>
              <div className="space-y-4">
                {filteredTickets.filter((ticket) => ticket.paymentStatus !== "sem_cobranca").map((ticket) => {
                  const value = totals(ticket, pricing);
                  const hasDetails = ticket.materials.length > 0 || (ticket.priceItems?.length ?? 0) > 0 || ticket.tolls.length > 0 || ticket.parkings.length > 0;
                  return <section key={ticket.id} className="break-inside-avoid rounded-lg border p-3">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                      <div><p className="font-semibold">{ticket.id} · {ticket.companyName || ticket.client}</p><p className="text-xs text-muted-foreground">Pagamento: {PAYMENT_LABEL[ticket.paymentStatus ?? "pendente"]}{ticket.paymentDueDate ? ` · Vencimento: ${new Date(ticket.paymentDueDate + "T12:00:00").toLocaleDateString("pt-BR")}` : ""}</p></div>
                      <p className="font-bold">{displayMoney(value.total)}</p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Serviços e mão de obra</p>
                        <div className="space-y-1 text-sm">
                          {value.labor > 0 && <div className="flex justify-between gap-2"><span>Mão de obra ({ticket.billingMode === "diaria" ? `${value.qty} diária(s)` : `${value.qty} hora(s)`})</span><b>{displayMoney(value.labor)}</b></div>}
                          {(ticket.priceItems ?? []).map((item) => <div key={item.id} className="flex justify-between gap-2"><span>{item.name} · {item.qty} un.</span><b>{displayMoney(item.qty * item.unit + (item.additionalHourRate == null ? 0 : Math.max(0, item.qty - (item.includedHours ?? 1)) * item.additionalHourRate))}</b></div>)}
                          {value.labor === 0 && (ticket.priceItems?.length ?? 0) === 0 && <p className="text-xs text-muted-foreground">Sem mão de obra ou serviço lançado.</p>}
                        </div>
                      </div>
                      <div>
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Materiais</p>
                        {ticket.materials.length > 0 ? <div className="space-y-1 text-sm">{ticket.materials.map((item) => <div key={item.id} className="flex justify-between gap-2"><span>{item.name} · {item.qty} × {displayMoney(item.unit)}</span><b>{displayMoney(item.qty * item.unit)}</b></div>)}</div> : <p className="text-xs text-muted-foreground">Nenhum material lançado.</p>}
                      </div>
                      <div>
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pedágios</p>
                        {ticket.tolls.length > 0 ? <div className="space-y-1 text-sm">{ticket.tolls.map((item) => <div key={item.id} className="flex justify-between gap-2"><span>{item.desc || "Pedágio"}</span><b>{displayMoney(item.value)}</b></div>)}</div> : <p className="text-xs text-muted-foreground">Nenhum pedágio lançado.</p>}
                      </div>
                      <div>
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estacionamento</p>
                        {ticket.parkings.length > 0 ? <div className="space-y-1 text-sm">{ticket.parkings.map((item) => <div key={item.id} className="flex justify-between gap-2"><span>{item.desc || "Estacionamento"}</span><b>{displayMoney(item.value)}</b></div>)}</div> : <p className="text-xs text-muted-foreground">Nenhum estacionamento lançado.</p>}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap justify-end gap-x-4 gap-y-1 border-t pt-2 text-xs">
                      <span>Materiais: <b>{displayMoney(value.materials)}</b></span><span>Pedágios: <b>{displayMoney(value.tolls)}</b></span><span>Estacionamento: <b>{displayMoney(value.parkings)}</b></span><span className="text-sm font-bold">Total: {displayMoney(value.total)}</span>
                    </div>
                    {!hasDetails && <p className="mt-2 text-xs text-muted-foreground">Este chamado não possui materiais, pedágios ou estacionamentos discriminados.</p>}
                  </section>;
                })}
                {filteredTickets.length === 0 && <p className="py-5 text-center text-sm text-muted-foreground">Nenhum chamado para detalhar.</p>}
              </div>
            </div>
            <div className="border-t pt-3 text-xs text-muted-foreground">Relatório gerado em {new Date().toLocaleString("pt-BR")} • Subempresas consolidadas na empresa principal.</div>
          </div>
          <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={() => setPreviewOpen(false)}>Fechar prévia</Button><Button onClick={() => printReport(previewPrintRef.current)}>Imprimir / Salvar PDF</Button></div>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
