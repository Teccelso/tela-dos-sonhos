import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CalendarDays, CheckCircle2, Clock3, Eye, LogOut, MapPin, Navigation, Phone, Play, Wrench, PenLine, Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useStore } from "@/lib/store";
import { mapsUrl } from "@/lib/billing";
import { PRIORITY_LABEL, STATUS_LABEL, type Ticket } from "@/lib/types";
import { TicketPreviewDialog } from "@/components/app/ticket-preview-dialog";

export const Route = createFileRoute("/tecnico/")({ component: TechnicianHome });
type Filter = "todos" | "pendentes" | "andamento" | "concluidos";

function TechnicianHome() {
  const session = useStore((s) => s.session);
  const technicians = useStore((s) => s.technicians);
  const tickets = useStore((s) => s.tickets);
  const updateTicket = useStore((s) => s.updateTicket);
  const login = useStore((s) => s.login);
  const [filter, setFilter] = useState<Filter>("todos");
  const [closingTicket, setClosingTicket] = useState<Ticket | null>(null);
  const [previewTicket, setPreviewTicket] = useState<Ticket | null>(null);
  const technician = session?.role === "tecnico" ? technicians.find((t) => t.id === session.technicianId) : undefined;
  const assigned = useMemo(() => tickets
    .filter((ticket) => ticket.technicianId === session?.technicianId)
    .filter((ticket) => filter === "todos"
      || (filter === "pendentes" && ticket.status === "aberto")
      || (filter === "andamento" && (ticket.status === "deslocamento" || ticket.status === "atendimento"))
      || (filter === "concluidos" && (ticket.status === "finalizado" || ticket.status === "aprovacao")))
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()), [tickets, session, filter]);

  const mine = tickets.filter((ticket) => ticket.technicianId === session?.technicianId);
  const pending = mine.filter((ticket) => ticket.status === "aberto").length;
  const active = mine.filter((ticket) => ticket.status === "deslocamento" || ticket.status === "atendimento").length;
  const done = mine.filter((ticket) => ticket.status === "finalizado" || ticket.status === "aprovacao").length;

  const advance = (ticket: Ticket) => {
    const now = new Date().toISOString();
    if (ticket.status === "aberto") {
      updateTicket(ticket.id, { status: "deslocamento", startTravelAt: now });
      toast.success("Deslocamento iniciado. O administrador já pode acompanhar o status.");
    } else if (ticket.status === "deslocamento") {
      updateTicket(ticket.id, { status: "atendimento", arrivedAt: now, hoursAuto: true });
      toast.success("Atendimento iniciado.");
    } else if (ticket.status === "atendimento") {
      setClosingTicket(ticket);
    }
  };

  const actionLabel = (status: Ticket["status"]) => status === "aberto" ? "Iniciar deslocamento" : status === "deslocamento" ? "Cheguei ao local" : status === "atendimento" ? "Finalizar chamado" : "";
  const actionIcon = (status: Ticket["status"]) => status === "aberto" ? Navigation : status === "deslocamento" ? Play : CheckCircle2;

  if (!technician) return <div className="mx-auto max-w-xl rounded-2xl border bg-card p-8 text-center"><h1 className="text-xl font-semibold">Técnico não encontrado</h1><p className="mt-2 text-sm text-muted-foreground">Peça ao administrador para verificar seu cadastro.</p><Button className="mt-5" variant="outline" onClick={() => { login(null); window.location.href = "/"; }}>Voltar ao login</Button></div>;

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-sm text-muted-foreground">Área do técnico</p><h1 className="mt-1 text-2xl font-bold">Olá, {technician.name.split(" ")[0]}!</h1><p className="mt-1 text-sm text-muted-foreground">Aqui estão os chamados atribuídos a você.</p></div>
        <Button variant="outline" onClick={() => { login(null); window.location.href = "/"; }}><LogOut className="mr-2 size-4" /> Sair</Button>
      </section>
      <section className="grid gap-3 sm:grid-cols-3">
        <Summary icon={Clock3} label="Aguardando início" value={pending} tone="text-amber-600 bg-amber-500/10" />
        <Summary icon={Wrench} label="Em andamento" value={active} tone="text-blue-600 bg-blue-500/10" />
        <Summary icon={CheckCircle2} label="Concluídos" value={done} tone="text-emerald-600 bg-emerald-500/10" />
      </section>
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="text-lg font-semibold">Minha fila</h2><p className="text-sm text-muted-foreground">Atualize cada etapa do atendimento diretamente pelo chamado.</p></div>
          <div className="flex flex-wrap gap-2">{([{id:"todos",label:"Todos"},{id:"pendentes",label:"Pendentes"},{id:"andamento",label:"Em andamento"},{id:"concluidos",label:"Concluídos"}] as {id:Filter;label:string}[]).map((item) => <Button key={item.id} size="sm" variant={filter === item.id ? "default" : "outline"} onClick={() => setFilter(item.id)}>{item.label}</Button>)}</div>
        </div>
        {assigned.length === 0 ? <Card><CardContent className="grid place-items-center py-12 text-center"><CheckCircle2 className="size-10 text-muted-foreground" /><p className="mt-3 font-medium">Nenhum chamado nesta lista</p><p className="mt-1 text-sm text-muted-foreground">Quando um chamado for atribuído a você, ele aparecerá aqui.</p></CardContent></Card> : <div className="grid gap-4 xl:grid-cols-2">{assigned.map((ticket) => {
          const ActionIcon = actionIcon(ticket.status);
          const canAdvance = ticket.status === "aberto" || ticket.status === "deslocamento" || ticket.status === "atendimento";
          return <Card key={ticket.id} className="overflow-hidden">
            <CardHeader className="space-y-3 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold text-primary">{ticket.id}</span><div className="flex flex-wrap gap-2"><Badge variant={ticket.priority === "critica" || ticket.priority === "alta" ? "destructive" : "secondary"}>{PRIORITY_LABEL[ticket.priority]}</Badge><Badge variant="outline">{STATUS_LABEL[ticket.status]}</Badge></div></div>
              <CardTitle className="text-lg">{ticket.client}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{ticket.description}</p>
              <div className="grid gap-2 rounded-xl bg-muted/40 p-3 text-sm">
                <p className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><span>{ticket.address}</span></p>
                <p className="flex items-center gap-2"><Phone className="size-4 text-muted-foreground" /><a className="underline underline-offset-2" href={"tel:" + ticket.phone}>{ticket.phone}</a><span className="text-muted-foreground">· {ticket.contact}</span></p>
                <p className="flex items-center gap-2"><CalendarDays className="size-4 text-muted-foreground" />{new Date(ticket.scheduledAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p>
              </div>
              {ticket.status === "finalizado" && ticket.signedBy && <div className="rounded-lg border bg-emerald-500/5 p-3 text-sm"><p className="font-medium text-emerald-700 dark:text-emerald-400">Assinado por {ticket.signedBy}</p><p className="text-xs text-muted-foreground">{ticket.finishedAt ? new Date(ticket.finishedAt).toLocaleString("pt-BR") : ""}</p></div>}
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button className="flex-1" disabled={!canAdvance} onClick={() => advance(ticket)}>{canAdvance && <ActionIcon className="mr-2 size-4" />}{canAdvance ? actionLabel(ticket.status) : "Etapa concluída"}</Button>
                <Button variant="outline" onClick={() => setPreviewTicket(ticket)}><Eye className="mr-2 size-4" /> Prévia</Button>
                <Button variant="outline" asChild><a href={mapsUrl(ticket)} target="_blank" rel="noreferrer"><MapPin className="mr-2 size-4" /> Abrir rota</a></Button>
              </div>
            </CardContent>
          </Card>;
        })}</div>}
      </section>
      <TicketPreviewDialog ticket={previewTicket} onClose={() => setPreviewTicket(null)} />
      <TicketCloseDialog ticket={closingTicket} onClose={() => setClosingTicket(null)} onConfirm={(ticket, data) => {
        updateTicket(ticket.id, { status: "finalizado", finishedAt: new Date().toISOString(), hoursAuto: true, ...data });
        setClosingTicket(null);
        toast.success("Chamado finalizado e assinatura registrada.");
      }} />
    </div>
  );
}

function TicketCloseDialog({ ticket, onClose, onConfirm }: {
  ticket: Ticket | null;
  onClose: () => void;
  onConfirm: (ticket: Ticket, data: { signedBy: string; signerDocument?: string; closureNotes: string; signatureDataUrl: string }) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [signedBy, setSignedBy] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [hasSignature, setHasSignature] = useState(false);

  useEffect(() => {
    if (!ticket) return;
    setSignedBy(ticket.signedBy ?? "");
    setDocumentNumber(ticket.signerDocument ?? "");
    setNotes(ticket.closureNotes ?? "");
    setHasSignature(false);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = Math.max(1, Math.floor(rect.width * ratio));
    canvas.height = Math.floor(180 * ratio);
    const ctx = canvas.getContext("2d");
    if (ctx) { ctx.scale(ratio, ratio); ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#172554"; }
  }, [ticket]);

  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const startDrawing = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    drawing.current = true;
    canvas?.setPointerCapture(event.pointerId);
    const p = point(event);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };
  const draw = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    event.preventDefault();
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const p = point(event);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    setHasSignature(true);
  };
  const stopDrawing = () => { drawing.current = false; };
  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };
  const submit = () => {
    if (!ticket) return;
    if (!signedBy.trim()) { toast.error("Informe o nome de quem está assinando."); return; }
    if (!hasSignature) { toast.error("Solicite a assinatura no campo indicado."); return; }
    const canvas = canvasRef.current;
    if (!canvas) return;
    onConfirm(ticket, { signedBy: signedBy.trim(), signerDocument: documentNumber.trim() || undefined, closureNotes: notes.trim(), signatureDataUrl: canvas.toDataURL("image/png") });
  };

  return <Dialog open={!!ticket} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader><DialogTitle>Finalizar chamado {ticket?.id}</DialogTitle></DialogHeader>
      <div className="space-y-4">
        <div className="rounded-xl bg-muted/40 p-3 text-sm"><p className="font-semibold">{ticket?.client}</p><p className="text-muted-foreground">{ticket?.description}</p></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5"><Label htmlFor="signer-name">Nome do responsável *</Label><Input id="signer-name" value={signedBy} onChange={(e) => setSignedBy(e.target.value)} placeholder="Nome completo de quem recebeu o serviço" /></div>
          <div className="space-y-1.5"><Label htmlFor="signer-document">CPF ou documento (opcional)</Label><Input id="signer-document" value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} placeholder="Documento do responsável" /></div>
        </div>
        <div className="space-y-1.5"><Label htmlFor="closure-notes">Relato da conclusão / serviço executado</Label><Textarea id="closure-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Descreva o que foi realizado, testes e orientações ao cliente..." /></div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2"><div><Label>Assinatura do responsável *</Label><p className="text-xs text-muted-foreground">Assine com o dedo na tela ou com o mouse.</p></div><Button type="button" size="sm" variant="outline" onClick={clearSignature}><Eraser className="mr-2 size-4" /> Limpar</Button></div>
          <div className="overflow-hidden rounded-xl border bg-white">
            <canvas ref={canvasRef} className="block h-[180px] w-full touch-none cursor-crosshair" onPointerDown={startDrawing} onPointerMove={draw} onPointerUp={stopDrawing} onPointerCancel={stopDrawing} onPointerLeave={stopDrawing} aria-label="Campo para assinatura do responsável" />
          </div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><PenLine className="size-3.5" />{hasSignature ? "Assinatura capturada. Você pode limpar e assinar novamente." : "A assinatura é obrigatória para concluir o chamado."}</p>
        </div>
      </div>
      <DialogFooter><Button variant="outline" onClick={onClose}>Cancelar</Button><Button onClick={submit}><CheckCircle2 className="mr-2 size-4" /> Confirmar e fechar chamado</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}

function Summary({ icon: Icon, label, value, tone }: { icon: typeof Clock3; label: string; value: number; tone: string }) {
  return <div className="flex items-center gap-3 rounded-xl border bg-card p-4"><span className={"grid size-11 place-items-center rounded-xl " + tone}><Icon className="size-5" /></span><div><p className="text-2xl font-bold tabular-nums">{value}</p><p className="text-xs text-muted-foreground">{label}</p></div></div>;
}
