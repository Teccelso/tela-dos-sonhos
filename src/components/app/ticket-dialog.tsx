import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { nextTicketId, useStore } from "@/lib/store";
import { PRIORITY_LABEL, STATUS_LABEL, type Priority, type Status, type Ticket } from "@/lib/types";

const schema = z.object({
  client: z.string().trim().min(1, "Informe o cliente").max(120),
  contact: z.string().trim().min(1, "Informe o contato").max(100),
  phone: z.string().trim().min(8, "Telefone inválido").max(30),
  address: z.string().trim().min(5, "Informe o endereço").max(250),
  description: z.string().trim().min(1, "Descreva o problema").max(1000),
});

type Form = { client: string; contact: string; phone: string; address: string; lat: string; lng: string; description: string; technicianId: string; priority: Priority; status: Status; billingMode: Ticket["billingMode"] };

const empty = (techId: string): Form => ({ client: "", contact: "", phone: "", address: "", lat: "", lng: "", description: "", technicianId: techId, priority: "media", status: "aberto", billingMode: "hora" });

export function TicketDialog({ open, onOpenChange, ticket }: { open: boolean; onOpenChange: (o: boolean) => void; ticket?: Ticket | undefined }) {
  const techs = useStore((s) => s.technicians);
  const tickets = useStore((s) => s.tickets);
  const upsert = useStore((s) => s.upsertTicket);
  const [f, setF] = useState<Form>(empty(techs[0]?.id ?? ""));

  useEffect(() => {
    if (!open) return;
    setF(ticket ? { ...ticket, lat: ticket.lat?.toString() ?? "", lng: ticket.lng?.toString() ?? "" } : empty(techs[0]?.id ?? ""));
  }, [open, ticket, techs]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));

  const save = () => {
    const r = schema.safeParse(f);
    if (!r.success) { toast.error(r.error.issues[0]?.message ?? "Dados inválidos"); return; }
    const lat = f.lat ? Number(f.lat) : undefined;
    const lng = f.lng ? Number(f.lng) : undefined;
    const now = new Date().toISOString();
    const base: Ticket = ticket ?? { id: nextTicketId(tickets), days: 1, hours: 0, hoursAuto: false, scheduledAt: now, createdAt: now, materials: [], tolls: [], parkings: [], paymentStatus: "pendente", ...r.data, technicianId: f.technicianId, priority: f.priority, status: f.status, billingMode: f.billingMode, client: "", contact: "", phone: "", address: "", description: "" };
    const { lat: _a, lng: _b, ...rest } = base;
    const next: Ticket = { ...rest, ...r.data, technicianId: f.technicianId, priority: f.priority, status: f.status, billingMode: f.billingMode };
    if (lat != null && !Number.isNaN(lat)) next.lat = lat;
    if (lng != null && !Number.isNaN(lng)) next.lng = lng;
    upsert(next);
    toast.success(ticket ? "Chamado atualizado" : `Chamado ${next.id} criado`);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>{ticket ? `Editar ${ticket.id}` : "Novo chamado"}</DialogTitle></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Cliente"><Input value={f.client} onChange={(e) => set("client", e.target.value)} /></Field>
          <Field label="Contato"><Input value={f.contact} onChange={(e) => set("contact", e.target.value)} /></Field>
          <Field label="Telefone"><Input value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
          <Field label="Técnico atribuído">
            <Select value={f.technicianId} onValueChange={(v) => set("technicianId", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{techs.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <div className="sm:col-span-2"><Field label="Endereço completo"><Input value={f.address} onChange={(e) => set("address", e.target.value)} /></Field></div>
          <Field label="Latitude (opcional)"><Input inputMode="decimal" value={f.lat} onChange={(e) => set("lat", e.target.value)} /></Field>
          <Field label="Longitude (opcional)"><Input inputMode="decimal" value={f.lng} onChange={(e) => set("lng", e.target.value)} /></Field>
          <Field label="Prioridade">
            <Select value={f.priority} onValueChange={(v) => set("priority", v as Priority)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Status">
            <Select value={f.status} onValueChange={(v) => set("status", v as Status)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Modalidade de cobrança">
            <Select value={f.billingMode} onValueChange={(v) => set("billingMode", v as Ticket["billingMode"])}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="hora">Por Hora</SelectItem><SelectItem value="diaria">Diária</SelectItem></SelectContent>
            </Select>
          </Field>
          <div className="sm:col-span-2"><Field label="Descrição do problema"><Textarea rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} /></Field></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={save}>Salvar chamado</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>;
}
