import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { AdminShell } from "@/components/app/admin-shell";
import { TicketDialog } from "@/components/app/ticket-dialog";
import { TicketTable } from "@/components/app/ticket-table";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import type { Ticket } from "@/lib/types";

export const Route = createFileRoute("/admin/chamados")({ head: pageHead("Chamados", "Gerencie todos os chamados e ordens de serviço."), component: Chamados });

function Chamados() {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Ticket | undefined>();

  return (
    <AdminShell title="Chamados" actions={<div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => { setEdit(undefined); setOpen(true); }}><Plus className="size-4" /> Novo chamado</Button></div>}>
      <TicketTable onEdit={(t) => { setEdit(t); setOpen(true); }} />
      <TicketDialog open={open} onOpenChange={setOpen} ticket={edit} />
    </AdminShell>
  );
}
