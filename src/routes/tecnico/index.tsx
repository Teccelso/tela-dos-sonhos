import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CalendarDays, CheckCircle2, Clock3, Eye, Plus, MapPin, Navigation, Phone, Play, Wrench, Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useStore } from "@/lib/store";
import { mapsUrl } from "@/lib/billing";
import { deleteAgendaItems, fetchAssignedTechnicianTickets, saveLinkTicket } from "@/lib/supabase";
import { PRIORITY_LABEL, type Ticket } from "@/lib/types";
import { TicketPreviewDialog } from "@/components/app/ticket-preview-dialog";
import { StatusBadge } from "@/components/app/badges";

export const Route = createFileRoute("/tecnico/")({ component: TechnicianHome });
type Filter = "todos" | "agendamentos" | "pendentes" | "andamento" | "concluidos";
const toLocalDateTime = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function TechnicianHome() {
  const session = useStore((s) => s.session);
  const technicians = useStore((s) => s.technicians);
  const tickets = useStore((s) => s.tickets);
  const updateTicket = useStore((s) => s.updateTicket);
  const upsertTicket = useStore((s) => s.upsertTicket);
  const login = useStore((s) => s.login);
  const [filter, setFilter] = useState<Filter>("todos");
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [closingTicket, setClosingTicket] = useState<Ticket | null>(null);
  const [previewTicket, setPreviewTicket] = useState<Ticket | null>(null);
  const technician = session?.role === "tecnico" ? (technicians.find((t) => t.id === session.technicianId) ?? { id: session.technicianId, name: session.technicianName ?? "Técnico", email: session.technicianEmail, phone: "" }) : undefined;
  const technicianId = session?.role === "tecnico" ? session.technicianId : undefined;

  useEffect(() => {
    if (session?.role !== "tecnico") return;
    let active = true;
    const load = (initial: boolean) => {
      if (initial) setLoadingTickets(true);
      return fetchAssignedTechnicianTickets(session.technicianEmail ?? technician?.email ?? "", session.technicianId).then((items) => {
        if (!active) return;
        // O retorno do Supabase já respeita o escopo de empresa via RLS.
        // Remove também dados antigos do armazenamento local que não estejam mais autorizados.
        const remoteIds = new Set(items.map((item) => item.id));
        useStore.getState().tickets
          .filter((ticket) => ticket.technicianId === session.technicianId && !remoteIds.has(ticket.id))
          .forEach((ticket) => useStore.getState().deleteTicket(ticket.id));
        items.forEach((item) => {
          // Uma resposta de consulta iniciada antes da finalização não pode reabrir
          // um chamado que já foi concluído neste aparelho.
          const current = useStore.getState().tickets.find((ticket) => ticket.id === item.id);
          if (current?.status === "finalizado" && item.status !== "finalizado") {
            const serverId = item.serverId ?? current.serverId;
            upsertTicket({ ...item, ...current, ...(serverId ? { serverId } : {}) });
            return;
          }
          upsertTicket(item);
        });
      }).catch((error) => {
        if (active) {
          // Em caso de falha de autorização ou consulta, não exibe dados antigos do cache local.
          useStore.getState().tickets
            .filter((ticket) => ticket.technicianId === session.technicianId)
            .forEach((ticket) => useStore.getState().deleteTicket(ticket.id));
          if (initial) toast.error(error instanceof Error ? error.message : "Não foi possível carregar sua fila.");
        }
      }).finally(() => { if (active && initial) setLoadingTickets(false); });
    };
    void load(true);
    // Novos chamados atribuídos aparecem sem precisar recarregar a página.
    const timer = window.setInterval(() => void load(false), 15_000);
    // Atualiza na hora quando o técnico volta para a aba ou reabre o app.
    const onVisible = () => { if (document.visibilityState === "visible") void load(false); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", onVisible); };
  }, [session, upsertTicket]);
  const assigned = useMemo(() => (loadingTickets ? [] : tickets)
    .filter((ticket) => ticket.technicianId === technicianId)
    .filter((ticket) => filter === "todos"
      ? (ticket.status === "aberto" || ticket.status === "agendamento" || ticket.status === "deslocamento" || ticket.status === "atendimento" || ticket.status === "aguardando_cliente" || ticket.status === "aguardando_peca" || ticket.status === "resolvido" || ticket.status === "ausente")
      : (filter === "agendamentos" && ticket.status === "agendamento")
      || (filter === "pendentes" && ticket.status === "aberto")
      || (filter === "andamento" && (ticket.status === "deslocamento" || ticket.status === "atendimento" || ticket.status === "aguardando_cliente" || ticket.status === "aguardando_peca"))
      || (filter === "concluidos" && (ticket.status === "resolvido" || ticket.status === "finalizado" || ticket.status === "aprovacao" || ticket.status === "fechado")))
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()), [tickets, technicianId, filter, loadingTickets]);

  const mine = loadingTickets ? [] : tickets.filter((ticket) => ticket.technicianId === technicianId);
  const pending = mine.filter((ticket) => ticket.status === "aberto" || ticket.status === "agendamento").length;
  const active = mine.filter((ticket) => ticket.status === "deslocamento" || ticket.status === "atendimento" || ticket.status === "aguardando_cliente" || ticket.status === "aguardando_peca").length;
  const done = mine.filter((ticket) => ticket.status === "resolvido" || ticket.status === "finalizado" || ticket.status === "aprovacao" || ticket.status === "fechado").length;

  const advance = (ticket: Ticket) => {
    const now = new Date().toISOString();
    if (ticket.status === "aberto" || ticket.status === "agendamento") {
      const updated = { ...ticket, status: "deslocamento" as const, startTravelAt: now };
      updateTicket(ticket.id, updated);
      void saveLinkTicket(updated).then(() => deleteAgendaItems([updated.id])).catch((error) => toast.error("Status atualizado neste aparelho, mas não sincronizou ou não saiu da agenda: " + (error instanceof Error ? error.message : "verifique a conexão.")));
      toast.success("Deslocamento iniciado. O administrador já pode acompanhar o status.");
    } else if (ticket.status === "deslocamento") {
      const updated = { ...ticket, status: "atendimento" as const, arrivedAt: now, hoursAuto: true };
      updateTicket(ticket.id, updated);
      void saveLinkTicket(updated).catch((error) => toast.error("Status atualizado neste aparelho, mas não sincronizou: " + (error instanceof Error ? error.message : "verifique a conexão.")));
      toast.success("Atendimento iniciado.");
    } else if (ticket.status === "aguardando_cliente" || ticket.status === "aguardando_peca") {
      const updated = { ...ticket, status: "atendimento" as const };
      void saveLinkTicket(updated).then((saved) => {
        updateTicket(ticket.id, { ...updated, ...saved });
        toast.success("Atendimento retomado.");
      }).catch((error) => toast.error("Não foi possível retomar o atendimento: " + (error instanceof Error ? error.message : "verifique a conexão.")));
    } else if (ticket.status === "atendimento") {
      setClosingTicket(ticket);
    } else if (ticket.status === "resolvido") {
      const updated = { ...ticket, status: "finalizado" as const };
      void saveLinkTicket(updated).then((saved) => {
        updateTicket(ticket.id, { ...updated, ...saved });
        void deleteAgendaItems([ticket.id]);
        setFilter("concluidos");
        toast.success("Chamado encerrado definitivamente.");
      }).catch((error) => toast.error("Não foi possível encerrar o chamado: " + (error instanceof Error ? error.message : "verifique a conexão.")));
    }
  };

  const setQuickStatus = (ticket: Ticket, status: "ausente" | "aguardando_cliente" | "aguardando_peca") => {
    const updated = { ...ticket, status };
    void saveLinkTicket(updated).then((saved) => {
      updateTicket(ticket.id, { ...updated, ...saved });
      toast.success(status === "ausente" ? "Chamado marcado como Ausente." : status === "aguardando_cliente" ? "Chamado aguardando retorno do cliente." : "Chamado aguardando peça ou material.");
    }).catch((error) => toast.error("Não foi possível atualizar o status: " + (error instanceof Error ? error.message : "verifique a conexão.")));
  };

  const actionLabel = (status: Ticket["status"]) =>
    status === "aberto" || status === "agendamento" ? "Iniciar deslocamento"
    : status === "deslocamento" ? "Cheguei ao local"
    : status === "atendimento" ? "Registrar solução"
    : status === "aguardando_cliente" || status === "aguardando_peca" ? "Retomar atendimento"
    : status === "resolvido" ? "Confirmar encerramento" : "";
  const actionIcon = (status: Ticket["status"]) =>
    status === "aberto" || status === "agendamento" ? Navigation
    : status === "deslocamento" ? Play : CheckCircle2;

  if (!technician) return <div className="mx-auto max-w-xl rounded-2xl border bg-card p-8 text-center"><h1 className="text-xl font-semibold">Técnico não encontrado</h1><p className="mt-2 text-sm text-muted-foreground">Peça ao administrador para verificar seu cadastro.</p><Button className="mt-5" variant="outline" onClick={() => { login(null); window.location.href = "/"; }}>Voltar ao login</Button></div>;

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-sm text-muted-foreground">Área do técnico</p><h1 className="mt-1 text-2xl font-bold">Olá, {technician.name.split(" ")[0]}!</h1><p className="mt-1 text-sm text-muted-foreground">Aqui estão os chamados atribuídos a você.</p><p className="mt-2 text-xs text-muted-foreground">Você pode atualizar somente o status do chamado. Os demais dados ficam protegidos para edição administrativa.</p></div>
      </section>
      <section className="grid gap-3 sm:grid-cols-3">
        <Summary icon={Clock3} label="Aguardando início" value={pending} tone="text-amber-600 bg-amber-500/10" />
        <Summary icon={Wrench} label="Em andamento" value={active} tone="text-blue-600 bg-blue-500/10" />
        <Summary icon={CheckCircle2} label="Concluídos" value={done} tone="text-emerald-600 bg-emerald-500/10" />
      </section>
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="text-lg font-semibold">Minha fila</h2><p className="text-sm text-muted-foreground">Atualize cada etapa do atendimento diretamente pelo chamado.</p></div>
          <div className="flex flex-wrap gap-2">{([{id:"todos",label:"Todos"},{id:"agendamentos",label:"Agendamentos"},{id:"pendentes",label:"Pendentes"},{id:"andamento",label:"Em andamento"},{id:"concluidos",label:"Concluídos"}] as {id:Filter;label:string}[]).map((item) => <Button key={item.id} size="sm" variant={filter === item.id ? "default" : "outline"} onClick={() => setFilter(item.id)}>{item.label}</Button>)}</div>
        </div>
        {loadingTickets ? <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Carregando seus chamados...</CardContent></Card> : assigned.length === 0 ? <Card><CardContent className="grid place-items-center py-12 text-center"><CheckCircle2 className="size-10 text-muted-foreground" /><p className="mt-3 font-medium">Nenhum chamado nesta lista</p><p className="mt-1 text-sm text-muted-foreground">Quando um chamado for atribuído a você, ele aparecerá aqui.</p></CardContent></Card> : <div className="grid gap-4 xl:grid-cols-2">{assigned.map((ticket) => {
          const ActionIcon = actionIcon(ticket.status);
          const canAdvance = ticket.status === "aberto" || ticket.status === "agendamento" || ticket.status === "deslocamento" || ticket.status === "atendimento" || ticket.status === "aguardando_cliente" || ticket.status === "aguardando_peca" || ticket.status === "resolvido";
          return <Card key={ticket.id} className="overflow-hidden">
            <CardHeader className="space-y-3 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold text-primary">{ticket.id}</span><div className="flex flex-wrap gap-2"><Badge variant={ticket.priority === "critica" || ticket.priority === "alta" ? "destructive" : "secondary"}>{PRIORITY_LABEL[ticket.priority]}</Badge><StatusBadge s={ticket.status} /></div></div>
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
                {!["fechado", "finalizado", "resolvido", "aprovacao"].includes(ticket.status) && <>
                  <Button type="button" size="sm" variant="outline" className="border-slate-500 bg-slate-700 text-white hover:bg-slate-800 hover:text-white" onClick={() => setClosingTicket(ticket)}>Fechar</Button>
                  <Button type="button" size="sm" variant="outline" className="border-rose-500 bg-rose-500/10 text-rose-700 hover:bg-rose-500 hover:text-white dark:text-rose-300" onClick={() => setQuickStatus(ticket, "ausente")}>Ausente</Button>
                  <Button type="button" size="sm" variant="outline" className="border-orange-500 bg-orange-500/10 text-orange-700 hover:bg-orange-500 hover:text-white dark:text-orange-300" onClick={() => setQuickStatus(ticket, "aguardando_cliente")}>Pendente cliente</Button>
                  <Button type="button" size="sm" variant="outline" className="border-fuchsia-500 bg-fuchsia-500/10 text-fuchsia-700 hover:bg-fuchsia-500 hover:text-white dark:text-fuchsia-300" onClick={() => setQuickStatus(ticket, "aguardando_peca")}>Aguardando peças</Button>
                </>}
                <Button variant="outline" onClick={() => setPreviewTicket(ticket)}><Eye className="mr-2 size-4" /> Prévia</Button>
                <Button variant="outline" asChild><a href={mapsUrl(ticket)} target="_blank" rel="noreferrer"><MapPin className="mr-2 size-4" /> Abrir rota</a></Button>
              </div>
            </CardContent>
          </Card>;
        })}</div>}
      </section>
      <TicketPreviewDialog ticket={previewTicket} onClose={() => setPreviewTicket(null)} />
      <TicketCloseDialog ticket={closingTicket} technicianName={technician.name} onClose={() => setClosingTicket(null)} onConfirm={(ticket, data) => {
        const completedTicket: Ticket = { ...ticket, ...data, status: "fechado", finishedAt: new Date().toISOString(), hoursAuto: true };
        // Só fecha o formulário e troca a fila depois que o Supabase confirmar
        // a gravação. Assim, uma falha de rede não deixa a tela aparentando sucesso.
        void (async () => {
          try {
            const savedTicket = await saveLinkTicket(completedTicket);
            updateTicket(ticket.id, { ...completedTicket, ...savedTicket, status: "fechado" });
            try {
              await deleteAgendaItems([completedTicket.id]);
            } catch (error) {
              toast.error("Chamado concluído, mas não foi possível limpar o agendamento: " + (error instanceof Error ? error.message : "verifique a conexão."));
            }
            setClosingTicket(null);
            setPreviewTicket(null);
            setFilter("concluidos");
            toast.success("Chamado fechado com assinaturas e relatório salvos.");
          } catch (error) {
            toast.error("Não foi possível finalizar/sincronizar o chamado: " + (error instanceof Error ? error.message : "verifique a conexão."));
          }
        })();
      }} />
    </div>
  );
}

function TicketCloseDialog({ ticket, technicianName, onClose, onConfirm }: {
  ticket: Ticket | null;
  technicianName: string;
  onClose: () => void;
  onConfirm: (ticket: Ticket, data: {
    signedBy: string; signerDocument?: string; closureNotes: string; signatureDataUrl: string;
    technicianSignedBy: string; technicianSignatureDataUrl: string; arrivedAt?: string;
    tolls: Ticket["tolls"]; parkings: Ticket["parkings"];
  }) => void;
}) {
  const clientCanvasRef = useRef<HTMLCanvasElement>(null);
  const technicianCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<"client" | "technician" | null>(null);
  const [signedBy, setSignedBy] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [arrivedAt, setArrivedAt] = useState("");
  const [technicianSignedBy, setTechnicianSignedBy] = useState(technicianName);
  const [hasClientSignature, setHasClientSignature] = useState(false);
  const [hasTechnicianSignature, setHasTechnicianSignature] = useState(false);
  const [tolls, setTolls] = useState<Ticket["tolls"]>([]);
  const [parkings, setParkings] = useState<Ticket["parkings"]>([]);
  const [tollDescription, setTollDescription] = useState("");
  const [tollValue, setTollValue] = useState("");
  const [parkingDescription, setParkingDescription] = useState("");
  const [parkingValue, setParkingValue] = useState("");

  useEffect(() => {
    if (!ticket) return;
    setSignedBy(ticket.signedBy ?? ticket.contact ?? "");
    setDocumentNumber(ticket.signerDocument ?? "");
    setNotes(ticket.closureNotes ?? "");
    setArrivedAt(toLocalDateTime(ticket.arrivedAt));
    setTechnicianSignedBy(ticket.technicianSignedBy ?? technicianName);
    setTolls(ticket.tolls ?? []);
    setParkings(ticket.parkings ?? []);
    setHasClientSignature(false);
    setHasTechnicianSignature(false);
    const setupCanvas = (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      canvas.width = Math.max(1, Math.floor(rect.width * ratio));
      canvas.height = Math.floor(150 * ratio);
      const ctx = canvas.getContext("2d");
      if (ctx) { ctx.scale(ratio, ratio); ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#172554"; }
    };
    setupCanvas(clientCanvasRef.current);
    setupCanvas(technicianCanvasRef.current);
  }, [ticket, technicianName]);

  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const startDrawing = (kind: "client" | "technician", event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    const ctx = event.currentTarget.getContext("2d");
    if (!ctx) return;
    drawing.current = kind;
    event.currentTarget.setPointerCapture(event.pointerId);
    const p = point(event);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };
  const draw = (kind: "client" | "technician", event: React.PointerEvent<HTMLCanvasElement>) => {
    if (drawing.current !== kind) return;
    event.preventDefault();
    const ctx = event.currentTarget.getContext("2d");
    if (!ctx) return;
    const p = point(event);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    if (kind === "client") setHasClientSignature(true);
    else setHasTechnicianSignature(true);
  };
  const clearSignature = (kind: "client" | "technician") => {
    const canvas = kind === "client" ? clientCanvasRef.current : technicianCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (kind === "client") setHasClientSignature(false);
    else setHasTechnicianSignature(false);
  };
  const addExpense = (kind: "toll" | "parking") => {
    const desc = kind === "toll" ? tollDescription.trim() : parkingDescription.trim();
    const value = Number(kind === "toll" ? tollValue : parkingValue);
    if (!desc || !Number.isFinite(value) || value <= 0) { toast.error("Informe a descrição e um valor válido para a despesa."); return; }
    const item = { id: (kind === "toll" ? "TOLL-" : "PARK-") + Math.random().toString(36).slice(2, 9), desc, value };
    if (kind === "toll") { setTolls((current) => [...current, item]); setTollDescription(""); setTollValue(""); }
    else { setParkings((current) => [...current, item]); setParkingDescription(""); setParkingValue(""); }
  };
  const submit = () => {
    if (!ticket) return;
    if (!technicianSignedBy.trim()) { toast.error("Informe o nome do técnico."); return; }
    if (!signedBy.trim()) { toast.error("Informe o nome do cliente ou responsável."); return; }
    if (!notes.trim()) { toast.error("Descreva a solução aplicada antes de marcar o chamado como Resolvido."); return; }
    if (!hasTechnicianSignature) { toast.error("A assinatura do técnico é obrigatória."); return; }
    if (!hasClientSignature) { toast.error("A assinatura do cliente é obrigatória."); return; }
    const clientCanvas = clientCanvasRef.current;
    const technicianCanvas = technicianCanvasRef.current;
    if (!clientCanvas || !technicianCanvas) return;
    const closure = {
      signedBy: signedBy.trim(),
      closureNotes: notes.trim(),
      signatureDataUrl: clientCanvas.toDataURL("image/png"),
      technicianSignedBy: technicianSignedBy.trim(),
      technicianSignatureDataUrl: technicianCanvas.toDataURL("image/png"),
      tolls,
      parkings,
      ...(documentNumber.trim() ? { signerDocument: documentNumber.trim() } : {}),
      ...(arrivedAt ? { arrivedAt: new Date(arrivedAt).toISOString() } : {}),
    };
    onConfirm(ticket, closure);
  };

  return <Dialog open={!!ticket} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-3xl">
      <DialogHeader><DialogTitle>Formulário de atendimento · {ticket?.id}</DialogTitle></DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-muted/40 p-3 text-sm"><p className="font-semibold">{ticket?.client}</p><p className="text-muted-foreground">{ticket?.description}</p><p className="mt-1 text-xs text-muted-foreground">{ticket?.address}</p></div>
        <section className="space-y-3 rounded-xl border p-4 sm:col-span-2">
          <h3 className="font-semibold">Horários do atendimento</h3>
          <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label htmlFor="ticket-arrived-at">Hora de início</Label><Input id="ticket-arrived-at" type="datetime-local" value={arrivedAt} onChange={(event) => setArrivedAt(event.target.value)} /></div><div className="space-y-1.5"><Label>Hora de finalização</Label><Input readOnly value={new Date().toLocaleString("pt-BR")} /></div></div>
          <p className="text-xs text-muted-foreground">Você pode ajustar a data e o horário real em que o atendimento começou. A alteração será salva junto com a finalização do chamado.</p>
        </section>
        <section className="space-y-3 rounded-xl border p-4 sm:col-span-2">
          <h3 className="font-semibold">Relatório do serviço executado</h3>
          <div className="space-y-1.5"><Label htmlFor="closure-notes">Descrição do atendimento / solução aplicada</Label><Textarea id="closure-notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Descreva o que foi feito, peças substituídas, testes e orientações ao cliente..." /></div>
        </section>
        <section className="space-y-3 rounded-xl border p-4">
          <h3 className="font-semibold">Despesas do atendimento</h3>
          <div className="space-y-2">
            <p className="text-sm font-medium">Pedágios</p>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_140px_auto]"><Input value={tollDescription} onChange={(e) => setTollDescription(e.target.value)} placeholder="Ex.: Pedágio Rodovia..." /><Input type="number" min="0.01" step="0.01" value={tollValue} onChange={(e) => setTollValue(e.target.value)} placeholder="Valor R$" /><Button type="button" variant="outline" onClick={() => addExpense("toll")}><Plus className="mr-1 size-4" /> Adicionar</Button></div>
            {tolls.map((item) => <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm"><span>{item.desc}</span><span className="flex items-center gap-2 font-medium">{item.value.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}<Button type="button" size="icon" variant="ghost" aria-label="Remover pedágio" onClick={() => setTolls((current) => current.filter((entry) => entry.id !== item.id))}><Eraser className="size-4" /></Button></span></div>)}
          </div>
          <div className="space-y-2 border-t pt-3">
            <p className="text-sm font-medium">Estacionamento</p>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_140px_auto]"><Input value={parkingDescription} onChange={(e) => setParkingDescription(e.target.value)} placeholder="Ex.: Estacionamento..." /><Input type="number" min="0.01" step="0.01" value={parkingValue} onChange={(e) => setParkingValue(e.target.value)} placeholder="Valor R$" /><Button type="button" variant="outline" onClick={() => addExpense("parking")}><Plus className="mr-1 size-4" /> Adicionar</Button></div>
            {parkings.map((item) => <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm"><span>{item.desc}</span><span className="flex items-center gap-2 font-medium">{item.value.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}<Button type="button" size="icon" variant="ghost" aria-label="Remover estacionamento" onClick={() => setParkings((current) => current.filter((entry) => entry.id !== item.id))}><Eraser className="size-4" /></Button></span></div>)}
          </div>
        </section>
        <section className="space-y-3 rounded-xl border p-4 sm:col-span-2">
          <h3 className="font-semibold">Assinaturas de conclusão</h3>
          <div className="space-y-2">
            <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label htmlFor="technician-signer">Nome do técnico *</Label><Input id="technician-signer" value={technicianSignedBy} onChange={(e) => setTechnicianSignedBy(e.target.value)} /></div><div className="space-y-1.5"><Label htmlFor="client-signer">Nome do cliente / responsável *</Label><Input id="client-signer" value={signedBy} onChange={(e) => setSignedBy(e.target.value)} placeholder="Nome completo" /></div><div className="space-y-1.5 sm:col-span-2"><Label htmlFor="signer-document">CPF ou documento do cliente (opcional)</Label><Input id="signer-document" value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} placeholder="Documento do responsável" /></div></div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2"><div><Label>Assinatura do técnico *</Label><p className="text-xs text-muted-foreground">O técnico assina com o dedo ou mouse.</p></div><Button type="button" size="sm" variant="outline" onClick={() => clearSignature("technician")}><Eraser className="mr-2 size-4" /> Limpar</Button></div>
            <div className="overflow-hidden rounded-xl border bg-white"><canvas ref={technicianCanvasRef} className="block h-[150px] w-full touch-none cursor-crosshair" onPointerDown={(e) => startDrawing("technician", e)} onPointerMove={(e) => draw("technician", e)} onPointerUp={() => { drawing.current = null; }} onPointerCancel={() => { drawing.current = null; }} aria-label="Assinatura do técnico" /></div>
            <p className="text-xs text-muted-foreground">{hasTechnicianSignature ? "Assinatura do técnico capturada." : "Assinatura obrigatória."}</p>
          </div>
          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center justify-between gap-2"><div><Label>Assinatura do cliente *</Label><p className="text-xs text-muted-foreground">O cliente confirma o serviço realizado.</p></div><Button type="button" size="sm" variant="outline" onClick={() => clearSignature("client")}><Eraser className="mr-2 size-4" /> Limpar</Button></div>
            <div className="overflow-hidden rounded-xl border bg-white"><canvas ref={clientCanvasRef} className="block h-[150px] w-full touch-none cursor-crosshair" onPointerDown={(e) => startDrawing("client", e)} onPointerMove={(e) => draw("client", e)} onPointerUp={() => { drawing.current = null; }} onPointerCancel={() => { drawing.current = null; }} aria-label="Assinatura do cliente" /></div>
            <p className="text-xs text-muted-foreground">{hasClientSignature ? "Assinatura do cliente capturada." : "Assinatura obrigatória."}</p>
          </div>
        </section>
      </div>
      <DialogFooter><Button variant="outline" onClick={onClose}>Cancelar</Button><Button onClick={submit}><CheckCircle2 className="mr-2 size-4" /> Salvar solução e marcar como Resolvido</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}

function Summary({ icon: Icon, label, value, tone }: { icon: typeof Clock3; label: string; value: number; tone: string }) {
  return <div className="flex items-center gap-3 rounded-xl border bg-card p-4"><span className={"grid size-11 place-items-center rounded-xl " + tone}><Icon className="size-5" /></span><div><p className="text-2xl font-bold tabular-nums">{value}</p><p className="text-xs text-muted-foreground">{label}</p></div></div>;
}
