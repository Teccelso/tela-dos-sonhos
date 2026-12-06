import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Ticket } from "@/lib/types";

const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function paymentTone(ticket: Ticket, date: string) {
  if (ticket.paymentStatus === "pago") return "border-green-600/40 bg-green-600/10 text-green-700 dark:text-green-400";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${date}T00:00:00`);
  const days = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (days < 0) return "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-400";
  if (days <= 7) return "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300";
  return "border-primary/20 bg-primary/5 text-foreground";
}

function paymentLabel(ticket: Ticket, date: string) {
  if (ticket.paymentStatus === "pago") return "Pago";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${date}T00:00:00`);
  const days = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (days < 0) return "Vencido";
  if (days <= 7) return "Próximo";
  return ticket.paymentStatus === "faturado" ? "Faturado" : "Pendente";
}

export function PaymentCalendar({ tickets, onSelect }: { tickets: Ticket[]; onSelect: (ticket: Ticket) => void }) {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const cells = useMemo(() => Array.from({ length: cellCount }, (_, index) => index - firstWeekday + 1), [cellCount, firstWeekday]);
  const byDate = useMemo(() => {
    const grouped = new Map<string, Ticket[]>();
    tickets.forEach((ticket) => {
      if (!ticket.paymentDueDate) return;
      const items = grouped.get(ticket.paymentDueDate) ?? [];
      items.push(ticket);
      grouped.set(ticket.paymentDueDate, items);
    });
    return grouped;
  }, [tickets]);

  const monthTickets = tickets.filter((ticket) => ticket.paymentDueDate?.startsWith(`${year}-${String(monthIndex + 1).padStart(2, "0")}-`));
  const unpaid = monthTickets.filter((ticket) => ticket.paymentStatus !== "pago").length;
  const paid = monthTickets.length - unpaid;

  return (
    <section className="space-y-4 rounded-xl border bg-card p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><CalendarDays className="size-5" /></span>
          <div><h2 className="font-semibold">Calendário de pagamentos</h2><p className="text-xs text-muted-foreground">Selecione um chamado para editar o vencimento ou confirmar o pagamento.</p></div>
        </div>
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" aria-label="Mês anterior" onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}><ChevronLeft className="size-4" /></Button>
          <p className="min-w-36 text-center text-sm font-semibold capitalize">{month.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</p>
          <Button size="icon" variant="outline" aria-label="Próximo mês" onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}><ChevronRight className="size-4" /></Button>
          <Button size="sm" variant="ghost" onClick={() => { const now = new Date(); setMonth(new Date(now.getFullYear(), now.getMonth(), 1)); }}>Hoje</Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-red-700 dark:text-red-400">Vencido</span>
        <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-amber-800 dark:text-amber-300">Vence em até 7 dias</span>
        <span className="rounded-full border border-primary/20 bg-primary/5 px-2.5 py-1">Pendente / faturado</span>
        <span className="rounded-full border border-green-600/40 bg-green-600/10 px-2.5 py-1 text-green-700 dark:text-green-400">Pago</span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="rounded-lg border bg-muted/30 p-3"><p className="text-xs text-muted-foreground">Vencimentos no mês</p><p className="mt-1 text-2xl font-semibold tabular-nums">{monthTickets.length}</p></div>
        <div className="rounded-lg border bg-muted/30 p-3"><p className="text-xs text-muted-foreground">Pendentes</p><p className="mt-1 text-2xl font-semibold tabular-nums">{unpaid}</p></div>
        <div className="col-span-2 rounded-lg border bg-muted/30 p-3 sm:col-span-1"><p className="text-xs text-muted-foreground">Pagos</p><p className="mt-1 text-2xl font-semibold tabular-nums text-green-700 dark:text-green-400">{paid}</p></div>
      </div>

      <div className="grid grid-cols-7 overflow-hidden rounded-lg border">
        {weekdays.map((day) => <div key={day} className="border-b bg-muted/60 py-2 text-center text-[11px] font-semibold text-muted-foreground sm:text-xs">{day}</div>)}
        {cells.map((day, index) => {
          const inMonth = day >= 1 && day <= daysInMonth;
          const date = inMonth ? dateKey(year, monthIndex, day) : "";
          const items = date ? byDate.get(date) ?? [] : [];
          const today = inMonth && date === dateKey(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
          return <div key={index} className={`min-h-24 min-w-0 border-b border-r p-1 sm:min-h-32 sm:p-2 ${inMonth ? "bg-background" : "bg-muted/20"} ${today ? "ring-1 ring-inset ring-primary" : ""}`}>
            {inMonth && <div className={`mb-1 text-xs font-semibold ${today ? "text-primary" : "text-muted-foreground"}`}>{day}</div>}
            <div className="space-y-1">
              {items.slice(0, 3).map((ticket) => <button key={ticket.id} type="button" onClick={() => onSelect(ticket)} title={`${ticket.id} · ${ticket.client} · ${paymentLabel(ticket, date)}`} className={`block w-full truncate rounded-md border px-1.5 py-1 text-left text-[10px] font-semibold leading-tight transition-opacity hover:opacity-75 sm:text-xs ${paymentTone(ticket, date)}`}>
                <span className="block truncate">{ticket.id}</span><span className="hidden truncate font-normal sm:block">{ticket.client}</span>
              </button>)}
              {items.length > 3 && <p className="px-1 text-[10px] text-muted-foreground">+{items.length - 3} chamado(s)</p>}
            </div>
          </div>;
        })}
      </div>
      {monthTickets.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">Nenhum chamado com pagamento previsto neste mês. Defina a data no detalhamento do chamado para incluí-lo no calendário.</p>}
      <p className="text-xs text-muted-foreground">Os dados vêm dos vencimentos cadastrados nos próprios chamados. Ao clicar em um item, você pode alterar a data e marcar o pagamento como pago.</p>
    </section>
  );
}
