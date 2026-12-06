import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, List, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/app/admin-shell";
import { TicketDialog } from "@/components/app/ticket-dialog";
import { TicketTable } from "@/components/app/ticket-table";
import { PaymentCalendar } from "@/components/app/payment-calendar";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { deleteAgendaItems, deleteLinkTickets } from "@/lib/supabase";
import type { Ticket } from "@/lib/types";

export const Route = createFileRoute("/admin/chamados")({ head: pageHead("Chamados", "Gerencie todos os chamados e ordens de serviço."), component: Chamados });

function Chamados() {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Ticket | undefined>();
  const [calendarView, setCalendarView] = useState(false);
  const tickets = useStore((s) => s.tickets);
  const clearTickets = useStore((s) => s.clearTickets);

  const handleClearQueue = () => {
    if (tickets.length === 0) {
      toast.info("A fila já está vazia.");
      return;
    }
    const confirmed = window.confirm(`Isso excluirá permanentemente os ${tickets.length} chamados e ordens de serviço deste navegador. Técnicos, materiais e tabelas de preços serão preservados. Deseja continuar?`);
    if (!confirmed) return;
    const refs = tickets.map((ticket) => ticket.id);
    clearTickets();
    toast.success("Fila de chamados limpa. Os cadastros e tabelas foram preservados.");
    void Promise.all([deleteAgendaItems(refs), deleteLinkTickets()]).catch((error) => toast.error("A fila foi limpa neste dispositivo, mas não foi removida integralmente do Supabase: " + (error instanceof Error ? error.message : "verifique a conexão.")));
  };

  return (
    <AdminShell title="Chamados" actions={<div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setCalendarView((value) => !value)}>{calendarView ? <List className="size-4" /> : <CalendarDays className="size-4" />}{calendarView ? "Ver lista" : "Calendário de pagamentos"}</Button><Button size="sm" variant="destructive" onClick={handleClearQueue}><Trash2 className="size-4" /> Limpar fila</Button><Button size="sm" onClick={() => { setEdit(undefined); setOpen(true); }}><Plus className="size-4" /> Novo chamado</Button></div>}>
      {calendarView ? <PaymentCalendar tickets={tickets} onSelect={(selected) => { setEdit(selected); setOpen(true); }} /> : <TicketTable onEdit={(t) => { setEdit(t); setOpen(true); }} />}
      <TicketDialog open={open} onOpenChange={setOpen} ticket={edit} />
    </AdminShell>
  );
}
