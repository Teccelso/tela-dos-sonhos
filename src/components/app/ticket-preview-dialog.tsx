import { CalendarDays, Download, MapPin, Phone, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { brl, priceItemTotal, totals } from "@/lib/billing";
import { useStore } from "@/lib/store";
import { PRIORITY_LABEL, STATUS_LABEL, type Ticket } from "@/lib/types";

export function TicketPreviewDialog({ ticket, onClose }: { ticket: Ticket | null; onClose: () => void }) {
  const pricing = useStore((s) => s.pricing);
  const technicians = useStore((s) => s.technicians);
  if (!ticket) return null;
  const total = totals(ticket, pricing);
  const technician = technicians.find((item) => item.id === ticket.technicianId)?.name ?? "Não atribuído";
  const date = (value?: string) => value ? new Date(value).toLocaleString("pt-BR") : "—";
  const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
  const generatePdf = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      window.alert("Permita pop-ups para gerar o PDF do chamado.");
      return;
    }
    const line = (label: string, value: string) => `<p><strong>${label}:</strong> ${escapeHtml(value || "—")}</p>`;
    const list = (items: { name: string; qty: number; unit: number; additionalHourRate?: number; includedHours?: number }[]) => items.length
      ? items.map((item) => `<tr><td>${escapeHtml(item.name)}</td><td>${item.qty}${item.additionalHourRate != null ? " hora(s)" : ""}</td><td>${brl(item.unit)}${item.additionalHourRate != null ? " inicial + " + brl(item.additionalHourRate) + "/h adicional" : ""}</td><td>${brl(priceItemTotal(item))}</td></tr>`).join("")
      : '<tr><td colspan="4">Nenhum item registrado</td></tr>';
    const expenseList = (items: { desc: string; value: number }[]) => items.length
      ? items.map((item) => `<p>${escapeHtml(item.desc)} — ${brl(item.value)}</p>`).join("")
      : "<p>—</p>";
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Chamado ${escapeHtml(ticket.id)}</title>
      <style>
        *{box-sizing:border-box}body{font:14px Arial,sans-serif;color:#172033;margin:32px;line-height:1.45}
        h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:0 0 10px;color:#173b70}
        .muted{color:#64748b}.section{border:1px solid #dbe2ea;border-radius:8px;padding:14px;margin:14px 0;break-inside:avoid}
        .grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 18px}p{margin:4px 0}
        table{width:100%;border-collapse:collapse}th,td{text-align:left;border-bottom:1px solid #e2e8f0;padding:7px}
        .total{font-size:18px;font-weight:bold;text-align:right;margin-top:12px}
        .signatures{display:grid;grid-template-columns:1fr 1fr;gap:24px}.signatures img{max-width:100%;height:90px;object-fit:contain;border-bottom:1px solid #64748b}
        .footer{margin-top:22px;font-size:11px;color:#64748b}
        @media print{body{margin:12mm}.section{break-inside:avoid}}
      </style></head><body>
      <h1>Relatório de atendimento</h1><p class="muted">Ordem de serviço ${escapeHtml(ticket.id)} · Gerado em ${escapeHtml(new Date().toLocaleString("pt-BR"))}</p>
      <div class="section"><h2>Dados do chamado</h2><div class="grid">
        ${line("Cliente", ticket.client)}${line("Empresa", ticket.companyName ?? "")}
        ${line("Unidade / subempresa", ticket.subCompanyName ?? "")}${line("Contato", ticket.contact)}
        ${line("Telefone", ticket.phone)}${line("Endereço", ticket.address)}
        ${line("Técnico responsável", technician)}${line("Status", STATUS_LABEL[ticket.status])}
        ${line("Prioridade", PRIORITY_LABEL[ticket.priority])}${line("Agendado para", date(ticket.scheduledAt))}
        ${line("Início do atendimento", date(ticket.arrivedAt))}${line("Fim do atendimento", date(ticket.finishedAt))}
        ${line("Deslocamento iniciado", date(ticket.startTravelAt))}
      </div><p><strong>Solicitação:</strong> ${escapeHtml(ticket.description)}</p></div>
      <div class="section"><h2>Serviço executado / solução</h2><p style="white-space:pre-wrap">${escapeHtml(ticket.closureNotes ?? "—")}</p></div>
      <div class="section"><h2>Materiais e serviços</h2><table><thead><tr><th>Item</th><th>Qtd.</th><th>Unitário</th><th>Total</th></tr></thead><tbody>
        ${list(ticket.materials)}${list(ticket.priceItems ?? [])}
      </tbody></table><div class="total">Total do atendimento: ${brl(total.total)}</div></div>
      <div class="section"><h2>Despesas — pedágios</h2>${expenseList(ticket.tolls)}<h2>Estacionamentos</h2>${expenseList(ticket.parkings)}</div>
      <div class="section"><h2>Confirmação e assinaturas</h2><div class="signatures">
        <div><p><strong>Técnico:</strong> ${escapeHtml(ticket.technicianSignedBy ?? technician)}</p>${ticket.technicianSignatureDataUrl ? `<img src="${ticket.technicianSignatureDataUrl}" alt="Assinatura do técnico">` : "<p>Sem assinatura</p>"}</div>
        <div><p><strong>Cliente / responsável:</strong> ${escapeHtml(ticket.signedBy ?? "")}</p>${ticket.signerDocument ? line("Documento", ticket.signerDocument) : ""}${ticket.signatureDataUrl ? `<img src="${ticket.signatureDataUrl}" alt="Assinatura do cliente">` : "<p>Sem assinatura</p>"}</div>
      </div></div><p class="footer">Documento gerado pelo TecOS. Use a opção “Salvar como PDF” na janela de impressão.</p>
      <script>window.addEventListener("load",function(){window.print();});</script></body></html>`;
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };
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
              <p>Início do atendimento: <b>{date(ticket.arrivedAt)}</b></p><p>Fim do atendimento: <b>{date(ticket.finishedAt)}</b></p>
            </div>
          </section>
          <section className="space-y-2 rounded-xl border p-4">
            <h3 className="font-semibold">Serviços e tabela de preços</h3>{ticket.priceTableName && <p className="text-xs text-muted-foreground">Tabela: {ticket.priceTableName}</p>}
            {(ticket.priceItems ?? []).length ? (ticket.priceItems ?? []).map((item) => <div key={item.id} className="flex justify-between gap-3"><span>{item.name} · {item.qty} × {brl(item.unit)}</span><b>{brl(priceItemTotal(item))}</b></div>) : <p className="text-muted-foreground">Nenhum preço adicional selecionado.</p>}
            <div className="border-t pt-2">{(ticket.priceItems ?? []).length === 0 && <div className="flex justify-between"><span>Mão de obra</span><b>{brl(total.labor)}</b></div>}{(ticket.priceItems ?? []).length > 0 && <div className="flex justify-between"><span>Serviços da tabela</span><b>{brl(total.services)}</b></div>}<div className="flex justify-between"><span>Materiais</span><b>{brl(total.materials)}</b></div><div className="flex justify-between"><span>Pedágios</span><b>{brl(total.tolls)}</b></div><div className="flex justify-between"><span>Estacionamentos</span><b>{brl(total.parkings)}</b></div><div className="mt-2 flex justify-between border-t pt-2 text-base font-bold"><span>Total</span><span className="text-primary">{brl(total.total)}</span></div></div>
          </section>
          {(ticket.materials.length > 0 || ticket.tolls.length > 0 || ticket.parkings.length > 0) && <section className="space-y-2 rounded-xl border p-4"><h3 className="font-semibold">Itens e despesas</h3>{ticket.materials.map((item) => <p key={item.id} className="flex justify-between"><span>{item.name} · {item.qty} × {brl(item.unit)}</span><b>{brl(item.qty * item.unit)}</b></p>)}{ticket.tolls.map((item) => <p key={item.id} className="flex justify-between"><span>Pedágio: {item.desc}</span><b>{brl(item.value)}</b></p>)}{ticket.parkings.map((item) => <p key={item.id} className="flex justify-between"><span>Estacionamento: {item.desc}</span><b>{brl(item.value)}</b></p>)}</section>}
          {(ticket.closureNotes || ticket.signedBy || ticket.signatureDataUrl || ticket.technicianSignatureDataUrl) && <section className="space-y-3 rounded-xl border p-4"><h3 className="font-semibold">Conclusão do atendimento</h3>{ticket.closureNotes && <p className="whitespace-pre-wrap">{ticket.closureNotes}</p>}{ticket.technicianSignedBy && <p>Técnico: <b>{ticket.technicianSignedBy}</b></p>}{ticket.signedBy && <p>Cliente / responsável: <b>{ticket.signedBy}</b>{ticket.signerDocument ? " · " + ticket.signerDocument : ""}</p>}<div className="grid gap-3 sm:grid-cols-2">{ticket.technicianSignatureDataUrl && <div><p className="mb-1 text-xs font-medium">Assinatura do técnico</p><div className="rounded-lg border bg-white p-2"><img src={ticket.technicianSignatureDataUrl} alt="Assinatura do técnico" className="max-h-28 max-w-full object-contain" /></div></div>}{ticket.signatureDataUrl && <div><p className="mb-1 text-xs font-medium">Assinatura do cliente</p><div className="rounded-lg border bg-white p-2"><img src={ticket.signatureDataUrl} alt="Assinatura do cliente" className="max-h-28 max-w-full object-contain" /></div></div>}</div><p className="text-xs text-muted-foreground">Finalizado em: {date(ticket.finishedAt)}</p></section>}
          <p className="text-xs text-muted-foreground">Criado em {date(ticket.createdAt)} · Cobrança: {ticket.paymentStatus}</p>
          <div className="flex justify-end"><Button onClick={generatePdf}><Download className="mr-2 size-4" /> Gerar PDF do chamado</Button></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
