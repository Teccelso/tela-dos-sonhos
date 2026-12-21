import { Eye, Pencil, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PriorityBadge, StatusBadge } from "./badges";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { deleteAgendaItems, deleteLinkTicket } from "@/lib/supabase";
import { PAYMENT_LABEL, PRIORITY_LABEL, STATUS_LABEL, type Ticket } from "@/lib/types";
import { TicketPreviewDialog } from "./ticket-preview-dialog";

export function TicketTable({ onEdit, limit }: { onEdit?: (t: Ticket) => void; limit?: number }) {
  const tickets = useStore((s) => s.tickets);
  const session = useStore((s) => s.session);
  const isTechnician = session?.role === "tecnico";
  const techs = useStore((s) => s.technicians);
  const del = useStore((s) => s.deleteTicket);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("todos");
  const [payment, setPayment] = useState("todos");
  const [prio, setPrio] = useState("todas");
  const [selected, setSelected] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [preview, setPreview] = useState<Ticket | null>(null);

  const rows = useMemo(() => {
    const s = q.toLowerCase();
    const r = tickets.filter((t) =>
      (status === "todos" || t.status === status) &&
      (isTechnician || payment === "todos" || (t.paymentStatus ?? "pendente") === payment) &&
      (prio === "todas" || t.priority === prio) &&
      (!s || `${t.id} ${t.client} ${t.description} ${t.contact}`.toLowerCase().includes(s))
    );
    return limit ? r.slice(0, limit) : r;
  }, [tickets, q, status, payment, prio, limit, isTechnician]);

  const techName = (id: string) => techs.find((t) => t.id === id)?.name ?? "—";
  const selectedRows = rows.filter((ticket) => selected.includes(ticket.id));
  const allVisibleSelected = rows.length > 0 && rows.every((ticket) => selected.includes(ticket.id));

  const removeTickets = async (items: Ticket[]) => {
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

  return (
    <div className="rounded-xl border bg-card">
      <div className="flex flex-col gap-3 border-b p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input placeholder="Buscar chamado, cliente..." className="pl-8" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:ml-auto sm:grid-cols-3">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-full sm:w-44" aria-label="Filtrar status do chamado"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="todos">Todos os status</SelectItem>{Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
            {!isTechnician && (            <Select value={payment} onValueChange={setPayment}>
              <SelectTrigger className="w-full sm:w-40" aria-label="Filtrar situação do pagamento"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="todos">Todos pagamentos</SelectItem>{Object.entries(PAYMENT_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>)}
            <Select value={prio} onValueChange={setPrio}>
              <SelectTrigger className="w-full sm:w-36" aria-label="Filtrar prioridade"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="todas">Todas prioridades</SelectItem>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        {onEdit && <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">Marque os chamados pela caixa de seleção para excluir em conjunto.</p>
          <Button variant="destructive" size="sm" disabled={selectedRows.length === 0 || deleting} onClick={() => void removeTickets(selectedRows)}>
            <Trash2 className="mr-2 size-4" /> {deleting ? "Excluindo..." : `Excluir selecionados (${selectedRows.length})`}
          </Button>
        </div>}
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {onEdit && <TableHead className="w-10"><Checkbox checked={allVisibleSelected} onCheckedChange={(checked) => setSelected((current) => checked ? Array.from(new Set([...current, ...rows.map((ticket) => ticket.id)])) : current.filter((id) => !rows.some((ticket) => ticket.id === id)))} aria-label="Selecionar todos os chamados visíveis" /></TableHead>}
              <TableHead>OS</TableHead><TableHead>Cliente / vínculo</TableHead><TableHead className="hidden md:table-cell">Problema</TableHead>
              <TableHead>Prioridade</TableHead><TableHead>Status</TableHead>{!isTechnician && <TableHead>Pagamento</TableHead>}<TableHead className="hidden lg:table-cell">Técnico</TableHead>
              <TableHead className="hidden lg:table-cell">Cobrança</TableHead><TableHead className="text-right">Prévia{onEdit ? " / Ações" : ""}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((t) => (
              <TableRow key={t.id}>
                {onEdit && <TableCell><Checkbox checked={selected.includes(t.id)} onCheckedChange={(checked) => setSelected((current) => checked ? [...current, t.id] : current.filter((id) => id !== t.id))} aria-label={`Selecionar ${t.id} para exclusão`} /></TableCell>}
                <TableCell className="font-medium text-primary">{t.id}</TableCell>
                <TableCell><div>{t.client}</div>{t.parentTicketId ? <p className="mt-1 text-xs text-muted-foreground">Filho de {t.parentTicketId}</p> : tickets.some((child) => child.parentTicketId === t.id) ? <p className="mt-1 text-xs text-primary">Chamado principal · {tickets.filter((child) => child.parentTicketId === t.id).length} filho(s)</p> : null}{t.internalService && <p className="mt-1 text-xs font-medium text-sky-700">Atendimento interno · sem cobrança</p>}</TableCell>
                <TableCell className="hidden max-w-xs truncate text-muted-foreground md:table-cell">{t.description}</TableCell>
                <TableCell><PriorityBadge p={t.priority} /></TableCell>
                <TableCell><StatusBadge s={t.status} /></TableCell>
                {!isTechnician && (                <TableCell>
                  <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-1 text-xs font-semibold ${t.paymentStatus === "pago" ? "border-green-600 bg-green-600 text-white" : t.paymentStatus === "cancelado" ? "border-destructive/40 bg-destructive/10 text-destructive" : t.paymentDueDate && new Date(t.paymentDueDate + "T23:59:59").getTime() < Date.now() ? "border-red-500 bg-red-500/10 text-red-600" : t.paymentDueDate && new Date(t.paymentDueDate + "T00:00:00").getTime() - Date.now() <= 7 * 86400000 ? "border-amber-500 bg-amber-500/10 text-amber-700" : "border-border bg-muted text-muted-foreground"}`}>
                    {t.paymentStatus === "cancelado" ? "Cancelado" : t.paymentStatus === "pago" ? "Pago" : t.paymentDueDate && new Date(t.paymentDueDate + "T23:59:59").getTime() < Date.now() ? "Vencido" : t.paymentDueDate && new Date(t.paymentDueDate + "T00:00:00").getTime() - Date.now() <= 7 * 86400000 ? "Próximo" : PAYMENT_LABEL[t.paymentStatus ?? "pendente"]}
                  </span>
                  {!t.internalService && t.paymentDueDate && <p className="mt-1 text-xs text-muted-foreground">{new Date(t.paymentDueDate + "T00:00:00").toLocaleDateString("pt-BR")}</p>}
                </TableCell>)}
                <TableCell className="hidden lg:table-cell">{techName(t.technicianId)}</TableCell>
                <TableCell className="hidden lg:table-cell">{t.billingMode === "diaria" ? "Diária" : "Por Hora"}</TableCell>
                <TableCell className="whitespace-nowrap text-right">
                  <Button variant="ghost" size="icon" aria-label={`Visualizar ${t.id}`} onClick={() => setPreview(t)}><Eye className="size-4" /></Button>
                  {onEdit && <><Button variant="ghost" size="icon" aria-label={`Editar ${t.id}`} onClick={() => onEdit(t)}><Pencil className="size-4" /></Button><Button variant="ghost" size="icon" aria-label={`Excluir ${t.id}`} disabled={deleting} onClick={() => void removeTickets([t])}><Trash2 className="size-4" /></Button></>}
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <TableRow><TableCell colSpan={(onEdit ? 9 : 8) + (isTechnician ? 0 : 1)} className="py-10 text-center text-muted-foreground">Nenhum chamado encontrado.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <TicketPreviewDialog ticket={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
