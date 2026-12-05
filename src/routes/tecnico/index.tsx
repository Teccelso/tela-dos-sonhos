import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CalendarDays, CheckCircle2, Clock3, LogOut, MapPin, Navigation, Phone, Play, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useStore } from "@/lib/store";
import { mapsUrl } from "@/lib/billing";
import { PRIORITY_LABEL, STATUS_LABEL, type Ticket } from "@/lib/types";

export const Route = createFileRoute("/tecnico/")({ component: TechnicianHome });

type Filter = "todos" | "pendentes" | "andamento" | "concluidos";

function TechnicianHome() {
  const session = useStore((s) => s.session);
  const technicians = useStore((s) => s.technicians);
  const tickets = useStore((s) => s.tickets);
  const updateTicket = useStore((s) => s.updateTicket);
  const login = useStore((s) => s.login);
  const [filter, setFilter] = useState<Filter>("todos");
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
      updateTicket(ticket.id, { status: "finalizado", finishedAt: now, hoursAuto: true });
      toast.success("Chamado finalizado com sucesso.");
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
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button className="flex-1" disabled={!canAdvance} onClick={() => advance(ticket)}>{canAdvance && <ActionIcon className="mr-2 size-4" />}{canAdvance ? actionLabel(ticket.status) : "Etapa concluída"}</Button>
                <Button variant="outline" asChild><a href={mapsUrl(ticket)} target="_blank" rel="noreferrer"><MapPin className="mr-2 size-4" /> Abrir rota</a></Button>
              </div>
            </CardContent>
          </Card>;
        })}</div>}
      </section>
    </div>
  );
}

function Summary({ icon: Icon, label, value, tone }: { icon: typeof Clock3; label: string; value: number; tone: string }) {
  return <div className="flex items-center gap-3 rounded-xl border bg-card p-4"><span className={"grid size-11 place-items-center rounded-xl " + tone}><Icon className="size-5" /></span><div><p className="text-2xl font-bold tabular-nums">{value}</p><p className="text-xs text-muted-foreground">{label}</p></div></div>;
}
