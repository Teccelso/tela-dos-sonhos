import { Eye, Pencil, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PriorityBadge, StatusBadge } from "./badges";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { deleteAgendaItems } from "@/lib/supabase";
import { PRIORITY_LABEL, STATUS_LABEL, type Ticket } from "@/lib/types";
import { TicketPreviewDialog } from "./ticket-preview-dialog";

export function TicketTable({ onEdit, limit }: { onEdit?: (t: Ticket) => void; limit?: number }) {
  const tickets = useStore((s) => s.tickets);
  const techs = useStore((s) => s.technicians);
  const del = useStore((s) => s.deleteTicket);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("todos");
  const [prio, setPrio] = useState("todas");
  const [preview, setPreview] = useState<Ticket | null>(null);

  const rows = useMemo(() => {
    const s = q.toLowerCase();
    const r = tickets.filter((t) => (status === "todos" || t.status === status) && (prio === "todas" || t.priority === prio) && (!s || `${t.id} ${t.client} ${t.description} ${t.contact}`.toLowerCase().includes(s)));
    return limit ? r.slice(0, limit) : r;
  }, [tickets, q, status, prio, limit]);

  const techName = (id: string) => techs.find((t) => t.id === id)?.name ?? "—";

  return (
    <div className="rounded-xl border bg-card">
      <div className="flex flex-col gap-2 border-b p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input placeholder="Buscar chamado, cliente..." className="pl-8" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex gap-2 sm:ml-auto">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-full sm:w-48" aria-label="Filtrar status"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="todos">Todos os status</SelectItem>{Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={prio} onValueChange={setPrio}>
            <SelectTrigger className="w-full sm:w-40" aria-label="Filtrar prioridade"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="todas">Todas prioridades</SelectItem>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>OS</TableHead><TableHead>Cliente</TableHead><TableHead className="hidden md:table-cell">Problema</TableHead>
            <TableHead>Prioridade</TableHead><TableHead>Status</TableHead><TableHead>Pagamento</TableHead><TableHead className="hidden lg:table-cell">Técnico</TableHead>
            <TableHead className="hidden lg:table-cell">Cobrança</TableHead><TableHead className="text-right">Prévia{onEdit ? " / Ações" : ""}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((t) => (
            <TableRow key={t.id}>
              <TableCell className="font-medium text-primary">{t.id}</TableCell>
              <TableCell>{t.client}</TableCell>
              <TableCell className="hidden max-w-xs truncate text-muted-foreground md:table-cell">{t.description}</TableCell>
              <TableCell><PriorityBadge p={t.priority} /></TableCell>
              <TableCell><StatusBadge s={t.status} /></TableCell>\n              <TableCell><span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-1 text-xs font-semibold ${t.paymentStatus === "pago" ? "border-green-600 bg-green-600 text-white" : t.paymentDueDate && new Date(t.paymentDueDate + "T23:59:59").getTime() < Date.now() ? "border-red-500 bg-red-500/10 text-red-600" : t.paymentDueDate && new Date(t.paymentDueDate + "T00:00:00").getTime() - Date.now() <= 7 * 86400000 ? "border-amber-500 bg-amber-500/10 text-amber-700" : "border-border bg-muted text-muted-foreground"}`}>{t.paymentStatus === "pago" ? "Pago" : t.paymentDueDate && new Date(t.paymentDueDate + "T23:59:59").getTime() < Date.now() ? "Vencido" : t.paymentDueDate && new Date(t.paymentDueDate + "T00:00:00").getTime() - Date.now() <= 7 * 86400000 ? "Próximo" : t.paymentStatus === "faturado" ? "Faturado" : "Pendente"}</span>{t.paymentDueDate && <p className="mt-1 text-xs text-muted-foreground">{new Date(t.paymentDueDate + "T00:00:00").toLocaleDateString("pt-BR")}</p>}</TableCell>
              <TableCell className="hidden lg:table-cell">{techName(t.technicianId)}</TableCell>
              <TableCell className="hidden lg:table-cell">{t.billingMode === "diaria" ? "Diária" : "Por Hora"}</TableCell>
              <TableCell className="text-right whitespace-nowrap">
                <Button variant="ghost" size="icon" aria-label={`Visualizar ${t.id}`} onClick={() => setPreview(t)}><Eye className="size-4" /></Button>
                {onEdit && <><Button variant="ghost" size="icon" aria-label={`Editar ${t.id}`} onClick={() => onEdit(t)}><Pencil className="size-4" /></Button><Button variant="ghost" size="icon" aria-label={`Excluir ${t.id}`} onClick={() => { if (!confirm(`Excluir ${t.id}?`)) return; del(t.id); void deleteAgendaItems([t.id]).catch((error) => toast.error("Chamado excluído aqui, mas não foi removido do painel do técnico: " + (error instanceof Error ? error.message : "verifique a conexão."))); }}><Trash2 className="size-4" /></Button></>}
              </TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && <TableRow><TableCell colSpan={9} className="py-10 text-center text-muted-foreground">Nenhum chamado encontrado.</TableCell></TableRow>}
        </TableBody>
      </Table>
      <TicketPreviewDialog ticket={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
