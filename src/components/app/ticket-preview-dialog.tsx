import { CalendarDays, Download, MapPin, Phone, UserRound, QrCode } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { autoHours, brl, priceItemTotal, totals } from "@/lib/billing";
import { useStore } from "@/lib/store";
import { PRIORITY_LABEL, STATUS_LABEL, type PaymentSettings, type Ticket } from "@/lib/types";
import { fetchPaymentSettings } from "@/lib/supabase";
import { buildPixPayload, pixQrImageUrl } from "@/lib/pix";

export function TicketPreviewDialog({ ticket, onClose }: { ticket: Ticket | null; onClose: () => void }) {
  const pricing = useStore((s) => s.pricing);
  const session = useStore((s) => s.session);
  const isTechnician = session?.role === "tecnico";
  const technicians = useStore((s) => s.technicians);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings | null>(null);
  useEffect(() => {
    if (!ticket || isTechnician) { setPaymentSettings(null); return; }
    let active = true;
    void fetchPaymentSettings().then((settings) => { if (active) setPaymentSettings(settings); }).catch(() => { if (active) setPaymentSettings(null); });
    return () => { active = false; };
  }, [ticket?.id, isTechnician]);
  if (!ticket) return null;
  const total = totals(ticket, pricing);
  const pixPayload = paymentSettings ? buildPixPayload(paymentSettings, total.total, ticket.id) : "";
  const pixQrUrl = pixQrImageUrl(pixPayload, 220);
  const technician = technicians.find((item) => item.id === ticket.technicianId)?.name ?? "Não atribuído";
  const date = (value?: string) => value ? new Date(value).toLocaleString("pt-BR") : "—";
  const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
  const generatePdf = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      window.alert("Permita pop-ups para gerar o PDF do chamado.");
      return;
    }
    type Item = { name: string; qty: number; unit: number; additionalHourRate?: number; includedHours?: number };
    const dur = (hours: number) => { const m = Math.round(hours * 60); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}min`; };
    const logoUrl = `${window.location.origin}/link-innova-logo.svg`;
    const cell = (label: string, value: string, wide = false) => `<div class="cell${wide ? " wide" : ""}"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value || "—")}</strong></div>`;
    const priceItems = (ticket.priceItems ?? []) as Item[];
    const itemRows = (items: Item[]) => items.map((item) => {
      const hourly = item.additionalHourRate != null;
      const detail = hourly ? `<small>Inicial ${brl(item.unit)} (${item.includedHours ?? 1} h incluída(s)) + ${brl(item.additionalHourRate ?? 0)}/h adicional</small>` : "";
      return `<tr><td>${escapeHtml(item.name)}${detail}</td><td class="num">${item.qty}${hourly ? " h" : ""}</td><td class="num">${hourly ? "—" : brl(item.unit)}</td><td class="num">${brl(priceItemTotal(item))}</td></tr>`;
    }).join("");
    const group = (title: string, items: Item[]) => items.length ? `<tr class="group"><td colspan="4">${title}</td></tr>${itemRows(items)}` : "";
    const itemsTable = priceItems.length || ticket.materials.length
      ? `<table><thead><tr><th>Descrição</th><th class="num">Qtd.</th><th class="num">Valor unit.</th><th class="num">Subtotal</th></tr></thead><tbody>${group("Serviços" + (ticket.priceTableName ? " · " + escapeHtml(ticket.priceTableName) : ""), priceItems)}${group("Materiais", ticket.materials as Item[])}</tbody></table>`
      : '<p class="empty">Nenhum serviço ou material registrado.</p>';
    const expenseRows = (kind: string, items: { desc: string; value: number }[]) => items.map((item) => `<tr><td>${kind}</td><td>${escapeHtml(item.desc)}</td><td class="num">${brl(item.value)}</td></tr>`).join("");
    const expenses = expenseRows("Pedágio", ticket.tolls) + expenseRows("Estacionamento", ticket.parkings);
    const sumRow = (label: string, value: number) => `<tr><td>${label}</td><td class="num">${brl(value)}</td></tr>`;
    const signature = (role: string, name: string | undefined, image: string | undefined, document?: string) => `<div class="sig"><div class="sigbox">${image ? `<img src="${image}" alt="Assinatura">` : '<em>Sem assinatura</em>'}</div><p class="signame">${escapeHtml(name || "—")}</p><p class="muted">${role}${document ? " · Doc.: " + escapeHtml(document) : ""}</p></div>`;
    const worked = ticket.arrivedAt && ticket.finishedAt ? dur(autoHours(ticket)) : "—";
    const paymentSection = paymentSettings && (paymentSettings.pix_key || paymentSettings.bank_name || paymentSettings.bank_account)
      ? `<div class="section"><h2>Dados para pagamento</h2><div class="payment">
          ${pixQrUrl ? `<img src="${pixQrUrl}" alt="QR Code Pix" />` : ""}
          <div><strong>Pix</strong><p>Chave: ${escapeHtml(paymentSettings.pix_key || "—")}</p><p>Beneficiário: ${escapeHtml(paymentSettings.beneficiary_name || "—")}</p>
          ${paymentSettings.bank_name ? `<p>Banco: ${escapeHtml(paymentSettings.bank_name)}</p>` : ""}
          ${paymentSettings.bank_branch ? `<p>Agência: ${escapeHtml(paymentSettings.bank_branch)}</p>` : ""}
          ${paymentSettings.bank_account ? `<p>Conta: ${escapeHtml(paymentSettings.bank_account)} · ${escapeHtml(paymentSettings.bank_account_type)}</p>` : ""}
          ${paymentSettings.document_number ? `<p>CPF/CNPJ: ${escapeHtml(paymentSettings.document_number)}</p>` : ""}
          </div></div></div>` : "";
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>OS ${escapeHtml(ticket.id)} - Relatório de atendimento - ${escapeHtml(ticket.client)}</title>
      <style>
        @page{size:A4;margin:14mm 14mm 16mm}
        *{box-sizing:border-box}
        body{font:12px/1.5 "Helvetica Neue",Arial,sans-serif;color:#1e293b;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
        .header{display:flex;justify-content:space-between;align-items:center;gap:16px;padding-bottom:12px;border-bottom:3px solid #0b3c70}
        .header img{height:52px;width:auto;display:block}
        .doc{text-align:right}.doc .kind{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#64748b}
        .doc .os{font-size:24px;font-weight:700;color:#0b3c70;line-height:1.1}.doc .gen{font-size:10px;color:#64748b;margin-top:2px}
        .title{display:flex;justify-content:space-between;align-items:center;margin:14px 0 4px}
        .title h1{font-size:16px;margin:0;color:#0f172a}
        .pill{display:inline-block;padding:3px 10px;border-radius:999px;background:#e0f2fe;color:#075985;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em}
        h2{font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:#0b3c70;margin:18px 0 8px;padding-bottom:4px;border-bottom:1px solid #cbd5e1}
        .section{break-inside:avoid}
        .grid{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid #cbd5e1;border-radius:6px;overflow:hidden}
        .cell{padding:7px 10px;border-right:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0}
        .cell.wide{grid-column:span 3;border-right:0}
        .cell span{display:block;font-size:9px;text-transform:uppercase;letter-spacing:.07em;color:#64748b}
        .cell strong{display:block;font-weight:600;word-break:break-word}
        .text{border:1px solid #cbd5e1;border-radius:6px;padding:9px 12px;white-space:pre-wrap;min-height:38px}
        table{width:100%;border-collapse:collapse}
        th{background:#0b3c70;color:#fff;font-size:10px;text-transform:uppercase;letter-spacing:.05em;text-align:left;padding:7px 9px}
        td{padding:7px 9px;border-bottom:1px solid #e2e8f0;vertical-align:top}
        tbody tr:nth-child(even) td{background:#f8fafc}
        tr{break-inside:avoid}
        .num{text-align:right;white-space:nowrap}
        tr.group td{background:#e2e8f0!important;font-weight:700;font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#334155}
        td small{display:block;color:#64748b;font-size:10px}
        .empty{color:#64748b;font-style:italic;margin:0}
        .summary{display:flex;justify-content:flex-end;margin-top:12px;break-inside:avoid}
        .summary table{width:290px}.summary td{border-bottom:1px solid #e2e8f0;background:transparent!important}
        .summary tr.total td{background:#0b3c70!important;color:#fff;font-size:14px;font-weight:700;border:0}
        .payment{display:flex;align-items:center;gap:16px;border:1px solid #cbd5e1;border-radius:6px;padding:10px}.payment img{width:130px;height:130px;object-fit:contain}.payment p{margin:3px 0}.sigs{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:6px;break-inside:avoid}
        .sigbox{height:86px;border-bottom:1.5px solid #475569;display:flex;align-items:flex-end;justify-content:center;padding-bottom:4px}
        .sigbox img{max-width:100%;max-height:80px;object-fit:contain}.sigbox em{color:#94a3b8;font-size:10px}
        .signame{margin:6px 0 0;font-weight:700}.muted{color:#64748b;margin:0;font-size:11px}
        .footer{margin-top:22px;padding-top:8px;border-top:1px solid #cbd5e1;display:flex;justify-content:space-between;font-size:10px;color:#64748b}
      </style></head><body>
      <div class="header">
        <img src="${logoUrl}" alt="Link Innova">
        <div class="doc"><div class="kind">Ordem de serviço</div><div class="os">${escapeHtml(ticket.id)}</div><div class="gen">Emitido em ${escapeHtml(new Date().toLocaleString("pt-BR"))}</div></div>
      </div>
      <div class="title"><h1>Relatório de atendimento técnico</h1><span class="pill">${escapeHtml(STATUS_LABEL[ticket.status])}</span></div>

      <div class="section"><h2>Dados do cliente</h2><div class="grid">
        ${cell("Cliente", ticket.client)}${cell("Empresa", ticket.companyName ?? "")}${cell("Unidade / subempresa", ticket.subCompanyName ?? "")}
        ${cell("Contato", ticket.contact)}${cell("Telefone", ticket.phone)}${cell("Prioridade", PRIORITY_LABEL[ticket.priority])}
        ${cell("Endereço do atendimento", ticket.address, true)}
      </div></div>

      <div class="section"><h2>Atendimento</h2><div class="grid">
        ${cell("Técnico responsável", technician)}${cell("Modalidade", ticket.billingMode === "diaria" ? "Diária" : "Por hora")}${cell("Agendado para", date(ticket.scheduledAt))}
        ${cell("Saída / deslocamento", date(ticket.startTravelAt))}${cell("Início do atendimento", date(ticket.arrivedAt))}${cell("Fim do atendimento", date(ticket.finishedAt))}
        ${cell("Tempo de atendimento", worked)}${cell("Chamado aberto em", date(ticket.createdAt))}${!isTechnician ? `${cell("Situação do pagamento", ticket.paymentStatus === "cancelado" ? "Cancelado" : ticket.paymentStatus === "pago" ? "Pago" : ticket.paymentStatus === "faturado" ? "Faturado" : "Pendente")}${cell("Vencimento do pagamento", ticket.internalService ? "Não se aplica · atendimento interno" : ticket.paymentDueDate ? new Date(ticket.paymentDueDate + "T00:00:00").toLocaleDateString("pt-BR") : "Não definido")}` : ""}
      </div></div>

      <div class="section"><h2>Solicitação do cliente</h2><div class="text">${escapeHtml(ticket.description || "—")}</div></div>
      <div class="section"><h2>Serviço executado / solução aplicada</h2><div class="text">${escapeHtml(ticket.closureNotes || "—")}</div></div>

      <div class="section"><h2>Serviços e materiais</h2>${itemsTable}</div>
      ${expenses ? `<div class="section"><h2>Despesas do atendimento</h2><table><thead><tr><th>Tipo</th><th>Descrição</th><th class="num">Valor</th></tr></thead><tbody>${expenses}</tbody></table></div>` : ""}

      <div class="summary"><table><tbody>
        ${total.labor > 0 ? sumRow("Mão de obra", total.labor) : ""}${total.services > 0 ? sumRow("Serviços da tabela", total.services) : ""}${total.materials > 0 ? sumRow("Materiais", total.materials) : ""}
        ${total.tolls > 0 ? sumRow("Pedágios", total.tolls) : ""}${total.parkings > 0 ? sumRow("Estacionamentos", total.parkings) : ""}
        <tr class="total"><td>Total do atendimento</td><td class="num">${brl(total.total)}</td></tr>
      </tbody></table></div>
      ${!isTechnician ? paymentSection : ""}

      <div class="section"><h2>Confirmação do atendimento</h2><div class="sigs">
        ${signature("Técnico responsável", ticket.technicianSignedBy ?? technician, ticket.technicianSignatureDataUrl)}
        ${signature("Cliente / responsável", ticket.signedBy, ticket.signatureDataUrl, ticket.signerDocument)}
      </div></div>

      <div class="footer"><span>Link Innova · Documento gerado pelo TecOS</span><span>OS ${escapeHtml(ticket.id)}${ticket.finishedAt ? " · Finalizado em " + escapeHtml(date(ticket.finishedAt)) : ""}</span></div>
      <script>window.addEventListener("load",function(){setTimeout(function(){window.print();},250);});</script></body></html>`;
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };
  return (
    <Dialog open={!!ticket} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-2rem)] max-w-[min(96vw,80rem)] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{ticket.id}</Badge><Badge variant={ticket.priority === "critica" || ticket.priority === "alta" ? "destructive" : "secondary"}>{PRIORITY_LABEL[ticket.priority]}</Badge><Badge>{STATUS_LABEL[ticket.status]}</Badge></div>
          <DialogTitle className="pt-2 text-xl">Prévia do chamado</DialogTitle>
          {ticket.internalService && <Badge variant="secondary">Atendimento interno · sem cobrança</Badge>}
          {ticket.parentTicketId && <Badge variant="outline">Chamado filho de {ticket.parentTicketId}</Badge>}
          {!ticket.parentTicketId && useStore.getState().tickets.some((item) => item.parentTicketId === ticket.id) && <Badge variant="outline">Chamado principal · {useStore.getState().tickets.filter((item) => item.parentTicketId === ticket.id).length} filho(s)</Badge>}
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
          {paymentSettings && (paymentSettings.pix_key || paymentSettings.bank_name || paymentSettings.bank_account) && <section className="space-y-3 rounded-xl border p-4">
            <div className="flex items-center gap-2"><QrCode className="size-5 text-primary" /><h3 className="font-semibold">Dados para pagamento</h3></div>
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
              {pixQrUrl && <div className="shrink-0 rounded-lg bg-white p-2"><img src={pixQrUrl} alt="QR Code Pix com o valor deste chamado" className="size-36" /></div>}
              <div className="min-w-0 space-y-1 text-sm">
                {paymentSettings.pix_key && <p><b>Chave Pix:</b> {paymentSettings.pix_key}</p>}
                {paymentSettings.beneficiary_name && <p>Beneficiário: <b>{paymentSettings.beneficiary_name}</b></p>}
                {paymentSettings.bank_name && <p>Banco: <b>{paymentSettings.bank_name}</b></p>}
                {paymentSettings.bank_branch && <p>Agência: <b>{paymentSettings.bank_branch}</b></p>}
                {paymentSettings.bank_account && <p>Conta: <b>{paymentSettings.bank_account}</b> ({paymentSettings.bank_account_type})</p>}
                {paymentSettings.document_number && <p>CPF/CNPJ: <b>{paymentSettings.document_number}</b></p>}
                {pixQrUrl && <p className="text-xs text-muted-foreground">QR Code Pix com valor de {brl(total.total)}.</p>}
              </div>
            </div>
          </section>}
          {!isTechnician && (          <section className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${ticket.paymentStatus === "pago" ? "border-green-500/40 bg-green-500/10" : ticket.paymentStatus === "cancelado" ? "border-destructive/40 bg-destructive/10" : ticket.paymentDueDate && new Date(ticket.paymentDueDate + "T23:59:59").getTime() < Date.now() ? "border-red-500/40 bg-red-500/10" : ticket.paymentDueDate && new Date(ticket.paymentDueDate + "T00:00:00").getTime() - Date.now() <= 7 * 86400000 ? "border-amber-500/40 bg-amber-500/10" : "bg-muted/30"}`}><div><h3 className="font-semibold">Pagamento</h3><p className="text-xs text-muted-foreground">{ticket.paymentDueDate ? "Vencimento: " + new Date(ticket.paymentDueDate + "T00:00:00").toLocaleDateString("pt-BR") : "Data de pagamento não definida"}</p></div><Badge className={ticket.paymentStatus === "pago" ? "border-green-600 bg-green-600 text-white" : ticket.paymentStatus === "cancelado" ? "border-destructive bg-destructive text-white" : ticket.paymentDueDate && new Date(ticket.paymentDueDate + "T23:59:59").getTime() < Date.now() ? "border-red-600 bg-red-600 text-white" : ticket.paymentDueDate && new Date(ticket.paymentDueDate + "T00:00:00").getTime() - Date.now() <= 7 * 86400000 ? "border-amber-500 bg-amber-500 text-white" : ""}>{ticket.paymentStatus === "cancelado" ? "Cancelado" : ticket.paymentStatus === "pago" ? "Pago" : ticket.paymentStatus === "faturado" ? "Faturado" : ticket.paymentDueDate && new Date(ticket.paymentDueDate + "T23:59:59").getTime() < Date.now() ? "Vencido" : ticket.paymentDueDate && new Date(ticket.paymentDueDate + "T00:00:00").getTime() - Date.now() <= 7 * 86400000 ? "Próximo do vencimento" : "Pendente"}</Badge></section>)}
          <p className="text-xs text-muted-foreground">Criado em {date(ticket.createdAt)}</p>
          <div className="flex justify-end"><Button onClick={generatePdf}><Download className="mr-2 size-4" /> Gerar PDF do chamado</Button></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
