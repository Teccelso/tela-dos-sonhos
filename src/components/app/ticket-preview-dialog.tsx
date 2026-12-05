import { CalendarDays, MapPin, Phone, UserRound } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { brl, totals } from "@/lib/billing";
import { useStore } from "@/lib/store";
import { PRIORITY_LABEL, STATUS_LABEL, type Ticket } from "@/lib/types";

export function TicketPreviewDialog({ ticket, onClose }: { ticket: Ticket | null; onClose: () => void }) {
  const pricing = useStore((s) => s.pricing);
  const technicians = useStore((s) => s.technicians);
  if (!ticket) return null;
  const total = totals(ticket, pricing);
  const technician = technicians.find((item) => item.id === ticket.technicianId)?.name ?? "Não atribuído";
  const date = (value?: string) => value ? new Date(value).toLocaleString("pt-BR") : "—";
  return (
    <Dialog open={!!ticket} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{ticket.id}</Badge><Badge variant={ticket.priority === "critica" || ticket.priority === "alta" ? "destructive" : "secondary"}>{PRIORITY_LABEL[ticket.priority]}</Badge><Badge>{STATUS_LABEL[ticket.status]}</Badge></div>
          <DialogTitle className="pt-2 text-xl">Prévia do chamado</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <section className="space-y-2 rounded-xl border p-4">
            <h3 className="font-semibold text-base">{ticket.client}</h3><p className="whitespace-pre-wrap text-muted-foreground">{ticket.description}</p>
            <div className="grid gap-2 border-t pt-3 sm:grid-cols-2">
              <p className="flex gap-2"><UserRound className="size-4 shrink-0 text-muted-foreground" />{ticket.contact}</p><p className="flex gap-2"><Phone className="size-4 shrink-0 text-muted-foreground" />{ticket.phone}</p>
              <p className="flex gap-2 sm:col-span-2"><MapPin className="size-4 shrink-0 text-muted-foreground" />{ticket.address}</p>
              <p className="flex gap-2"><CalendarDays className="size-4 shrink-0 text-muted-foreground" />Agendado: {date(ticket.scheduledAt)}</p><p>Técnico: <b>{technician}</b></p>
            </div>
          </section>
          <section className="space-y-2 rounded-xl border p-4">
            <h3 className="font-semibold">Serviços e tabela de preços</h3>{ticket.priceTableName && <p className="text-xs text-muted-foreground">Tabela: {ticket.priceTableName}</p>}
            {(ticket.priceItems ?? []).length ? (ticket.priceItems ?? []).map((item) => <div key={item.id} className="flex justify-between gap-3"><span>{item.name} · {item.qty} × {brl(item.unit)}</span><b>{brl(item.qty * item.unit)}</b></div>) : <p className="text-muted-foreground">Nenhum preço adicional selecionado.</p>}
            <div className="border-t pt-2"><div className="flex justify-between"><span>Mão de obra</span><b>{brl(total.labor)}</b></div><div className="flex justify-between"><span>Materiais</span><b>{brl(total.materials)}</b></div><div className="flex justify-between"><span>Pedágios</span><b>{brl(total.tolls)}</b></div><div className="flex justify-between"><span>Estacionamentos</span><b>{brl(total.parkings)}</b></div><div className="mt-2 flex justify-between border-t pt-2 text-base font-bold"><span>Total</span><span className="text-primary">{brl(total.total)}</span></div></div>
          </section>
          {(ticket.materials.length > 0 || ticket.tolls.length > 0 || ticket.parkings.length > 0) && <section className="space-y-2 rounded-xl border p-4"><h3 className="font-semibold">Itens e despesas</h3>{ticket.materials.map((item) => <p key={item.id} className="flex justify-between"><span>{item.name} · {item.qty} × {brl(item.unit)}</span><b>{brl(item.qty * item.unit)}</b></p>)}{ticket.tolls.map((item) => <p key={item.id} className="flex justify-between"><span>Pedágio: {item.desc}</span><b>{brl(item.value)}</b></p>)}{ticket.parkings.map((item) => <p key={item.id} className="flex justify-between"><span>Estacionamento: {item.desc}</span><b>{brl(item.value)}</b></p>)}</section>}
          {(ticket.closureNotes || ticket.signedBy || ticket.signatureDataUrl || ticket.technicianSignatureDataUrl) && <section className="space-y-3 rounded-xl border p-4"><h3 className="font-semibold">Conclusão do atendimento</h3>{ticket.closureNotes && <p className="whitespace-pre-wrap">{ticket.closureNotes}</p>}{ticket.technicianSignedBy && <p>Técnico: <b>{ticket.technicianSignedBy}</b></p>}{ticket.signedBy && <p>Cliente / responsável: <b>{ticket.signedBy}</b>{ticket.signerDocument ? " · " + ticket.signerDocument : ""}</p>}<div className="grid gap-3 sm:grid-cols-2">{ticket.technicianSignatureDataUrl && <div><p className="mb-1 text-xs font-medium">Assinatura do técnico</p><div className="rounded-lg border bg-white p-2"><img src={ticket.technicianSignatureDataUrl} alt="Assinatura do técnico" className="max-h-28 max-w-full object-contain" /></div></div>}{ticket.signatureDataUrl && <div><p className="mb-1 text-xs font-medium">Assinatura do cliente</p><div className="rounded-lg border bg-white p-2"><img src={ticket.signatureDataUrl} alt="Assinatura do cliente" className="max-h-28 max-w-full object-contain" /></div></div>}</div><p className="text-xs text-muted-foreground">Finalizado em: {date(ticket.finishedAt)}</p></section>}
          <p className="text-xs text-muted-foreground">Criado em {date(ticket.createdAt)} · Cobrança: {ticket.paymentStatus}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
