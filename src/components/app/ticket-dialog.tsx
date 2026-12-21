import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { nextTicketId, useStore } from "@/lib/store";
import { PRIORITY_LABEL, STATUS_LABEL, type Material, type Priority, type Status, type Ticket } from "@/lib/types";
import { brl, priceItemTotal } from "@/lib/billing";
import { db, deleteAgendaItems, fetchLinkTickets, fetchTechnicians, getSession, saveLinkTicket } from "@/lib/supabase";

const schema = z.object({
  client: z.string().trim().min(1, "Informe o cliente").max(120),
  contact: z.string().trim().min(1, "Informe o contato").max(100),
  phone: z.string().trim().min(8, "Telefone inválido").max(30),
  address: z.string().trim().min(5, "Informe o endereço").max(250),
  description: z.string().trim().min(1, "Descreva o problema").max(1000),
  scheduledAt: z.string().min(1, "Informe a data e o horário do agendamento"),
});

type Form = { client: string; companyId: string; subCompanyId: string; contact: string; phone: string; address: string; description: string; technicianId: string; priority: Priority; status: Status; billingMode: Ticket["billingMode"]; scheduledAt: string; paymentDueDate: string; paymentStatus: Ticket["paymentStatus"]; internalService: boolean; parentTicketId: string };

const toLocalDateTime = (value?: string) => { const date = value ? new Date(value) : new Date(); return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
// Lê a lista atual direto do store para o formulário não reiniciar quando os técnicos forem atualizados.
const defaultTechnicianId = () => { const all = useStore.getState().technicians; return (all.find((t) => t.email) ?? all[0])?.id ?? ""; };
const empty = (techId: string): Form => ({ client: "", companyId: "", subCompanyId: "", contact: "", phone: "", address: "", description: "", technicianId: techId, priority: "media", status: "aberto", billingMode: "hora", scheduledAt: toLocalDateTime(), paymentDueDate: "", paymentStatus: "pendente", internalService: false, parentTicketId: "" });

export function TicketDialog({ open, onOpenChange, ticket, defaultStatus }: { open: boolean; onOpenChange: (o: boolean) => void; ticket?: Ticket | undefined; defaultStatus?: Status }) {
  const techs = useStore((s) => s.technicians);
  const session = useStore((s) => s.session);
  const isTechnician = session?.role === "tecnico";
  const upsertTechnician = useStore((s) => s.upsertTechnician);
  const companies = useStore((s) => s.companies);
  const upsertCompany = useStore((s) => s.upsertCompany);
  const tickets = useStore((s) => s.tickets);
  const catalog = useStore((s) => s.materialsCatalog);
  const pricing = useStore((s) => s.pricing);
  const priceTables = pricing.priceTables ?? [];
  const [ticketMaterials, setTicketMaterials] = useState<Material[]>([]);
  const [ticketPriceItems, setTicketPriceItems] = useState<Material[]>([]);
  const [ticketTolls, setTicketTolls] = useState<Ticket["tolls"]>([]);
  const [ticketParkings, setTicketParkings] = useState<Ticket["parkings"]>([]);
  const [tollDesc, setTollDesc] = useState("");
  const [tollValue, setTollValue] = useState("");
  const [parkingDesc, setParkingDesc] = useState("");
  const [parkingValue, setParkingValue] = useState("");
  const [selectedPriceTableId, setSelectedPriceTableId] = useState("");
  const [selectedPriceId, setSelectedPriceId] = useState("");
  const [priceQty, setPriceQty] = useState("1");
  const [selectedMaterialId, setSelectedMaterialId] = useState("");
  const [materialQty, setMaterialQty] = useState("1");
  const upsert = useStore((s) => s.upsertTicket);
  const [f, setF] = useState<Form>({ ...empty((techs.find((t) => t.email) ?? techs[0])?.id ?? ""), status: defaultStatus ?? "aberto" });
  const [saving, setSaving] = useState(false);
  const [cep, setCep] = useState("");
  const [searchingCep, setSearchingCep] = useState(false);

  const searchCep = async (value = cep) => {
    const digits = value.replace(/\D/g, "").slice(0, 8);
    if (digits.length !== 8) return;
    setSearchingCep(true);
    try {
      const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      if (!response.ok) throw new Error("Serviço de CEP indisponível.");
      const data = await response.json() as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string; complemento?: string };
      if (data.erro) { toast.error("CEP não encontrado. Confira os números ou preencha o endereço manualmente."); return; }
      const parts = [data.logradouro, data.bairro, [data.localidade, data.uf].filter(Boolean).join("/")].filter(Boolean);
      setF((current) => ({ ...current, address: parts.join(", ") || current.address }));
      toast.success("Endereço localizado! Complete com número e complemento.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível consultar o CEP.");
    } finally { setSearchingCep(false); }
  };

  // Carrega os técnicos reais do Supabase: a lista local só tem os criados neste navegador.
  useEffect(() => {
    if (!open) return;
    let active = true;
    void (async () => {
      try {
        const remote = await fetchTechnicians();
        if (!active) return;
        remote.forEach(upsertTechnician);
        if (!ticket) {
          // Novo chamado: se o técnico pré-selecionado não tem e-mail, troca por um que receba a agenda.
          setF((p) => {
            const all = useStore.getState().technicians;
            if (all.find((t) => t.id === p.technicianId)?.email) return p;
            const first = all.find((t) => t.email);
            return first ? { ...p, technicianId: first.id } : p;
          });
        }
      } catch (error) {
        if (active) toast.error("Não foi possível carregar os técnicos cadastrados: " + (error instanceof Error ? error.message : "verifique a conexão."));
      }
    })();
    return () => { active = false; };
  }, [open, ticket, upsertTechnician]);

  useEffect(() => {
    if (!open) return;
    setF(ticket ? { ...ticket, companyId: ticket.companyId ?? "", subCompanyId: ticket.subCompanyId ?? "", scheduledAt: toLocalDateTime(ticket.scheduledAt), paymentDueDate: ticket.paymentDueDate ?? "", paymentStatus: ticket.paymentStatus ?? "pendente", internalService: ticket.internalService ?? false, parentTicketId: ticket.parentTicketId ?? "" } : { ...empty(defaultTechnicianId()), status: defaultStatus ?? "aberto" });
    setTicketMaterials(ticket?.materials ?? []);
    setTicketPriceItems(ticket?.priceItems ?? []);
    setTicketTolls(ticket?.tolls ?? []);
    setTicketParkings(ticket?.parkings ?? []);
    setTollDesc(""); setTollValue(""); setParkingDesc(""); setParkingValue("");
    setSelectedPriceTableId(priceTables.find((table) => table.name === ticket?.priceTableName)?.id ?? "");
    setSelectedPriceId("");
    setPriceQty("1");
    setSelectedMaterialId("");
    setMaterialQty("1");
    void (async () => {
      try {
        const [mainRows, subRows] = await Promise.all([
          db<Array<{ id: string; name: string; cnpj: string | null; contact_name: string | null; email: string | null; phone: string | null; active: boolean; created_at: string; address: string | null; city: string | null }>>("companies", "?select=id,name,cnpj,contact_name,email,phone,active,created_at,address,city&active=eq.true&order=name"),
          db<Array<{ id: string; company_id: string; name: string; cnpj: string | null; contact_name: string | null; email: string | null; phone: string | null; active: boolean; created_at: string }>>("suborganizations", "?select=id,company_id,name,cnpj,contact_name,email,phone,active,created_at&active=eq.true&order=name"),
        ]);
        mainRows.forEach((row) => upsertCompany({ id: row.id, name: row.name, document: row.cnpj ?? "", contact: row.contact_name ?? "", phone: row.phone ?? "", email: row.email ?? "", address: row.address ?? "", city: row.city ?? "", notes: "", active: row.active, createdAt: row.created_at }));
        subRows.forEach((row) => upsertCompany({ id: row.id, name: row.name, document: row.cnpj ?? "", contact: row.contact_name ?? "", phone: row.phone ?? "", email: row.email ?? "", address: "", city: "", notes: "", parentId: row.company_id, active: row.active, createdAt: row.created_at }));
      } catch (error) {
        toast.error("Não foi possível carregar as empresas cadastradas: " + (error instanceof Error ? error.message : "verifique a conexão."));
      }
    })();
  }, [open, ticket, defaultStatus, pricing.priceTables, upsertCompany]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));

  const save = async () => {
    const r = schema.safeParse(f);
    if (!r.success) { toast.error(r.error.issues[0]?.message ?? "Dados inválidos"); return; }
    if (!techs.find((item) => item.id === f.technicianId)?.email) {
      toast.error("O técnico selecionado não tem e-mail cadastrado e não receberia este chamado. Escolha um técnico com e-mail ou complete o cadastro dele.");
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
    const remoteTickets = await fetchLinkTickets();
    remoteTickets.forEach((item) => upsert(item));
    const latestTickets = [...remoteTickets, ...useStore.getState().tickets.filter((item) => !remoteTickets.some((remote) => remote.id === item.id))];
    const now = new Date().toISOString();
    const remoteMatch = ticket ? remoteTickets.find((item) => item.id === ticket.id) : undefined;
    const serverId = ticket?.serverId ?? remoteMatch?.serverId;
    const base: Ticket = ticket
      ? { ...ticket, ...(serverId ? { serverId } : {}) }
      : { id: nextTicketId(latestTickets), days: 1, hours: 0, hoursAuto: false, createdAt: now, materials: [], tolls: [], parkings: [], paymentStatus: "pendente", ...r.data, technicianId: f.technicianId, priority: f.priority, status: f.status, billingMode: f.billingMode, client: "", contact: "", phone: "", address: "", description: "" };
    const next: Ticket = { ...base, ...r.data, technicianId: f.technicianId, priority: f.priority, status: f.status, billingMode: f.billingMode, paymentStatus: isTechnician ? (base.paymentStatus ?? "pendente") : f.internalService ? "cancelado" : f.paymentStatus, internalService: !isTechnician && f.internalService, ...(f.parentTicketId ? { parentTicketId: f.parentTicketId } : {}) };
    if (!isTechnician && (!f.paymentDueDate || f.internalService)) delete next.paymentDueDate;
    if (!f.parentTicketId) delete next.parentTicketId;
    next.scheduledAt = new Date(f.scheduledAt).toISOString();
    const selectedCompany = companies.find((company) => company.id === f.companyId && !company.parentId);
    const selectedSubCompany = companies.find((company) => company.id === f.subCompanyId && company.parentId === f.companyId);
    if (selectedCompany) {
      next.companyId = selectedCompany.id;
      next.companyName = selectedCompany.name;
      if (selectedSubCompany) {
        next.subCompanyId = selectedSubCompany.id;
        next.subCompanyName = selectedSubCompany.name;
      } else {
        delete next.subCompanyId;
        delete next.subCompanyName;
      }
    } else {
      delete next.companyId;
      delete next.companyName;
      delete next.subCompanyId;
      delete next.subCompanyName;
    }
    next.materials = ticketMaterials;
    next.priceItems = ticketPriceItems;
    next.tolls = ticketTolls;
    next.parkings = ticketParkings;
    const selectedPriceTable = priceTables.find((table) => table.id === selectedPriceTableId);
    if (selectedPriceTable) next.priceTableName = selectedPriceTable.name;
    else if (ticketPriceItems.length === 0) delete next.priceTableName;
    const savedTicket = await saveLinkTicket(next);
    upsert(savedTicket);
    try {
      if (next.status !== "agendamento") {
        await deleteAgendaItems([next.id]);
      } else {
        const auth = await getSession();
        const technician = techs.find((item) => item.id === next.technicianId);
        if (!auth) throw new Error("Sessão do Supabase indisponível.");
        if (!technician?.email) throw new Error("O técnico atribuído precisa ter e-mail cadastrado para sincronizar a agenda.");
        await db("ticket_agenda_items", "?on_conflict=ticket_ref", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({
            ticket_ref: next.id,
            title: next.description,
            client: next.client,
            location: next.address,
            technician_name: technician.name,
            technician_email: technician.email.toLowerCase(),
            scheduled_at: next.scheduledAt,
            created_by: auth.user.id,
            updated_at: new Date().toISOString(),
          }),
        });
        toast.success("Agendamento enviado ao calendário e ao técnico " + technician.name + ".");
      }
    } catch (error) {
      toast.error("Chamado salvo, mas a agenda não foi sincronizada: " + (error instanceof Error ? error.message : "verifique a conexão.") + " Abra o chamado e salve novamente.", { duration: 12000 });
    }

    onOpenChange(false);
    } catch (error) {
      toast.error("Não foi possível salvar o chamado no Supabase: " + (error instanceof Error ? error.message : "verifique a conexão."), { duration: 12000 });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-2rem)] max-w-[min(96vw,90rem)] overflow-y-auto sm:max-w-6xl">
        <DialogHeader><DialogTitle>{ticket ? `Editar ${ticket.id}` : "Novo chamado"}</DialogTitle></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Cliente"><Input value={f.client} onChange={(e) => set("client", e.target.value)} /></Field>
          <Field label="Empresa">
            <Select value={f.companyId || "none"} onValueChange={(value) => { set("companyId", value === "none" ? "" : value); set("subCompanyId", ""); }}>
              <SelectTrigger><SelectValue placeholder="Selecione a empresa" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sem empresa vinculada</SelectItem>
                {companies.filter((company) => company.active && !company.parentId).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((company) => (
                  <SelectItem key={company.id} value={company.id}>{company.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Subempresa / Unidade">
            <Select value={f.subCompanyId || "none"} onValueChange={(value) => set("subCompanyId", value === "none" ? "" : value)} disabled={!f.companyId}>
              <SelectTrigger><SelectValue placeholder={f.companyId ? "Selecione a subempresa" : "Selecione primeiro a empresa"} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nenhuma subempresa</SelectItem>
                {companies.filter((company) => company.active && company.parentId === f.companyId).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((company) => (
                  <SelectItem key={company.id} value={company.id}>{company.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Contato"><Input value={f.contact} onChange={(e) => set("contact", e.target.value)} /></Field>
          <Field label="Telefone"><Input value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
          <Field label="Técnico atribuído">
            <Select value={f.technicianId} onValueChange={(v) => set("technicianId", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{techs.map((t) => <SelectItem key={t.id} value={t.id} disabled={!t.email}>{t.name}{t.email ? "" : " (sem e-mail)"}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <div className="sm:col-span-2 space-y-2"><Field label="CEP"><div className="flex gap-2"><Input value={cep} onChange={(e) => { const value = e.target.value.replace(/\D/g, "").slice(0, 8); setCep(value); if (value.length === 8) void searchCep(value); }} placeholder="00000-000" inputMode="numeric" maxLength={8} /><span className="flex items-center px-2 text-xs text-muted-foreground">{searchingCep ? "Buscando..." : "Busca automática"}</span></div></Field><Field label="Endereço completo (rua, número, bairro, cidade e estado)"><Input value={f.address} onChange={(e) => set("address", e.target.value)} placeholder="Complete o número e complemento do endereço" /></Field></div>
          <Field label="Data e horário agendado"><Input type="datetime-local" value={f.scheduledAt} onChange={(e) => set("scheduledAt", e.target.value)} /></Field>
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
          {!isTechnician && <section className="sm:col-span-2 space-y-3 rounded-xl border border-primary/20 bg-primary/[0.025] p-4">
            <div className="flex items-start gap-3">
              <Checkbox id="ticket-internal-service" checked={f.internalService} onCheckedChange={(checked) => { const enabled = checked === true; set("internalService", enabled); if (enabled) { set("paymentDueDate", ""); set("paymentStatus", "cancelado"); } else { set("paymentStatus", "pendente"); } }} />
              <div className="space-y-1">
                <Label htmlFor="ticket-internal-service" className="cursor-pointer font-semibold">Atendimento interno — sem cobrança</Label>
                <p className="text-xs text-muted-foreground">Use para serviços internos da empresa. O chamado não terá vencimento nem será tratado como cobrança.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 border-t pt-3">
              <Checkbox id="ticket-child" checked={!!f.parentTicketId} onCheckedChange={(checked) => set("parentTicketId", checked === true ? (tickets.find((item) => item.companyId === f.companyId && item.id !== ticket?.id)?.id ?? tickets.find((item) => item.id !== ticket?.id)?.id ?? "") : "")} />
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor="ticket-child" className="cursor-pointer font-semibold">Este chamado é filho de outro chamado</Label>
                <p className="text-xs text-muted-foreground">Vincule esta solicitação a um chamado principal para manter o histórico organizado.</p>
                {!!f.parentTicketId && <Select value={f.parentTicketId} onValueChange={(value) => set("parentTicketId", value)}>
                  <SelectTrigger><SelectValue placeholder="Selecione o chamado principal" /></SelectTrigger>
                  <SelectContent>{tickets.filter((item) => item.id !== ticket?.id && !item.parentTicketId && (!f.companyId || item.companyId === f.companyId)).map((item) => <SelectItem key={item.id} value={item.id}>{item.id} · {item.client} — {item.description.slice(0, 65)}</SelectItem>)}</SelectContent>
                </Select>}
                {!!f.parentTicketId && !tickets.some((item) => item.id === f.parentTicketId) && <p className="text-xs text-amber-600">O chamado principal selecionado não está na lista atual. Selecione outro.</p>}
              </div>
            </div>
          </section>}
          {!isTechnician && !f.internalService && <>
          <Field label="Situação do pagamento">
            <Select value={f.paymentStatus} onValueChange={(v) => set("paymentStatus", v as Ticket["paymentStatus"])}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="pendente">Pendente</SelectItem><SelectItem value="faturado">Faturado</SelectItem><SelectItem value="pago">Pago</SelectItem><SelectItem value="cancelado">Cancelado</SelectItem></SelectContent>
            </Select>
          </Field>
          <Field label="Vencimento do pagamento"><Input type="date" value={f.paymentDueDate} onChange={(e) => set("paymentDueDate", e.target.value)} /></Field>
          </>}
          <Field label="Modalidade de cobrança">
            <Select value={f.billingMode} onValueChange={(v) => set("billingMode", v as Ticket["billingMode"])}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="hora">Por Hora</SelectItem><SelectItem value="diaria">Diária</SelectItem></SelectContent>
            </Select>
          </Field>
          <div className="sm:col-span-2"><Field label="Descrição do problema"><Textarea rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} /></Field></div>
          <section className="sm:col-span-2 space-y-3 rounded-xl border p-4">
            <div><h3 className="font-semibold">Tabela de preços</h3><p className="text-xs text-muted-foreground">Escolha uma das tabelas cadastradas e inclua os serviços e valores que serão cobrados neste chamado.</p></div>
            {priceTables.length === 0 ? <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">Nenhuma tabela cadastrada. Acesse a aba Tabela de Preços para criar suas tabelas e serviços.</p> : <>
              <Field label="Selecionar tabela de preços">
                <Select value={selectedPriceTableId} onValueChange={(value) => { setSelectedPriceTableId(value); setSelectedPriceId(""); setTicketPriceItems([]); }}>
                  <SelectTrigger><SelectValue placeholder="Escolha uma tabela" /></SelectTrigger>
                  <SelectContent>{priceTables.map((table) => <SelectItem key={table.id} value={table.id}>{table.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              {selectedPriceTableId && (() => {
                const table = priceTables.find((entry) => entry.id === selectedPriceTableId);
                return table ? <div className="space-y-3">
                  {table.items.length === 0 ? <p className="text-sm text-muted-foreground">Esta tabela ainda não possui preços cadastrados.</p> : <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_100px_auto]">
                    <Select value={selectedPriceId} onValueChange={setSelectedPriceId}><SelectTrigger><SelectValue placeholder="Selecione um preço" /></SelectTrigger><SelectContent>{table.items.map((item) => <SelectItem key={item.id} value={item.id}>{item.name} — {brl(item.value)}{item.chargeType === "hourly" ? ` inicial + ${brl(item.additionalHourRate ?? 0)}/h adicional` : (item.unit ? " / " + item.unit : "")}</SelectItem>)}</SelectContent></Select>
                    <Input type="number" min="1" step="1" value={priceQty} onChange={(e) => setPriceQty(e.target.value)} aria-label={table.items.find((item) => item.id === selectedPriceId)?.chargeType === "hourly" ? "Quantidade de horas" : "Quantidade do preço"} />
                    <Button type="button" variant="outline" onClick={() => {
                      const item = table.items.find((entry) => entry.id === selectedPriceId);
                      const qty = Number(priceQty);
                      if (!item || !Number.isInteger(qty) || qty < 1) { toast.error("Selecione um preço e informe uma quantidade válida."); return; }
                      setTicketPriceItems((current) => [...current, { id: "PRICE-" + Math.random().toString(36).slice(2, 9), name: item.name + (item.chargeType === "hourly" ? "" : (item.unit ? " (" + item.unit + ")" : "")), qty, unit: item.value, ...(item.chargeType === "hourly" ? { additionalHourRate: item.additionalHourRate ?? 0, includedHours: item.includedHours ?? 1 } : {}) }]);
                      setSelectedPriceId("");
                      setPriceQty("1");
                    }}><Plus className="size-4" /> Adicionar preço</Button>
                  </div>}
                </div> : null;
              })()}
            </>}
            {ticketPriceItems.length > 0 && <div className="space-y-2 rounded-lg border p-3">
              <div className="flex items-center justify-between gap-2 text-sm font-semibold"><span>{priceTables.find((table) => table.id === selectedPriceTableId)?.name ?? ticket?.priceTableName ?? "Preços adicionados"}</span><span>{brl(ticketPriceItems.reduce((sum, item) => sum + priceItemTotal(item), 0))}</span></div>
              {ticketPriceItems.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 border-t pt-2 text-sm"><div className="min-w-0"><p className="font-medium">{item.name}</p><p className="text-xs text-muted-foreground">{item.additionalHourRate != null ? `${item.qty} hora(s) · ${brl(item.unit)} inicial + ${Math.max(0, item.qty - (item.includedHours ?? 1))} adicional(is) × ${brl(item.additionalHourRate)}` : `${item.qty} × ${brl(item.unit)}`} = {brl(priceItemTotal(item))}</p></div><Button type="button" size="icon" variant="ghost" aria-label={"Remover " + item.name} onClick={() => setTicketPriceItems((current) => current.filter((entry) => entry.id !== item.id))}><Trash2 className="size-4 text-destructive" /></Button></div>)}
            </div>}
          </section>
          <section className="sm:col-span-2 space-y-3 rounded-xl border p-4">
            <div><h3 className="font-semibold">Materiais utilizados</h3><p className="text-xs text-muted-foreground">Selecione materiais do catálogo e informe a quantidade utilizada neste chamado.</p></div>
            {catalog.length === 0 ? <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">Seu catálogo está vazio. Cadastre materiais na aba Materiais para adicioná-los aos chamados.</p> : <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_100px_auto]">
              <Select value={selectedMaterialId} onValueChange={setSelectedMaterialId}><SelectTrigger><SelectValue placeholder="Selecione um material" /></SelectTrigger><SelectContent>{catalog.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}{m.code ? " · " + m.code : ""} — R$ {(m.unit * (1 + (m.marginPct ?? 0) / 100)).toFixed(2).replace(".", ",")}</SelectItem>)}</SelectContent></Select>
              <Input type="number" min="1" step="1" value={materialQty} onChange={(e) => setMaterialQty(e.target.value)} aria-label="Quantidade de material" />
              <Button type="button" variant="outline" onClick={() => { const item = catalog.find((m) => m.id === selectedMaterialId); const qty = Number(materialQty); if (!item || !Number.isInteger(qty) || qty < 1) { toast.error("Selecione um material e informe uma quantidade válida."); return; } setTicketMaterials((current) => [...current, { id: "MAT-" + Math.random().toString(36).slice(2, 9), name: item.name, qty, unit: item.unit * (1 + (item.marginPct ?? 0) / 100) }]); setSelectedMaterialId(""); setMaterialQty("1"); }}><Plus className="size-4" /> Adicionar</Button>
            </div>}
            {ticketMaterials.length > 0 && <div className="divide-y rounded-lg border">{ticketMaterials.map((m) => <div key={m.id} className="flex items-center justify-between gap-3 p-3 text-sm"><div className="min-w-0"><p className="font-medium">{m.name}</p><p className="text-xs text-muted-foreground">{m.qty} × R$ {m.unit.toFixed(2).replace(".", ",")} = R$ {(m.qty * m.unit).toFixed(2).replace(".", ",")}</p></div><Button type="button" size="icon" variant="ghost" aria-label={"Remover " + m.name} onClick={() => setTicketMaterials((current) => current.filter((x) => x.id !== m.id))}><Trash2 className="size-4 text-destructive" /></Button></div>)}</div>}
          </section>
          <section className="sm:col-span-2 grid gap-4 md:grid-cols-2">
            <ExpenseEditor title="Pedágios" items={ticketTolls} description={tollDesc} value={tollValue} onDescriptionChange={setTollDesc} onValueChange={setTollValue} onAdd={() => {
              const amount = Number(tollValue.replace(",", "."));
              if (!tollDesc.trim() || !Number.isFinite(amount) || amount <= 0) { toast.error("Informe a descrição e um valor válido para o pedágio."); return; }
              setTicketTolls((current) => [...current, { id: "TOLL-" + Math.random().toString(36).slice(2, 9), desc: tollDesc.trim(), value: amount }]); setTollDesc(""); setTollValue("");
            }} onRemove={(id) => setTicketTolls((current) => current.filter((item) => item.id !== id))} />
            <ExpenseEditor title="Estacionamentos" items={ticketParkings} description={parkingDesc} value={parkingValue} onDescriptionChange={setParkingDesc} onValueChange={setParkingValue} onAdd={() => {
              const amount = Number(parkingValue.replace(",", "."));
              if (!parkingDesc.trim() || !Number.isFinite(amount) || amount <= 0) { toast.error("Informe a descrição e um valor válido para o estacionamento."); return; }
              setTicketParkings((current) => [...current, { id: "PARK-" + Math.random().toString(36).slice(2, 9), desc: parkingDesc.trim(), value: amount }]); setParkingDesc(""); setParkingValue("");
            }} onRemove={(id) => setTicketParkings((current) => current.filter((item) => item.id !== id))} />
          </section>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={() => void save()} disabled={saving}>{saving ? "Salvando..." : "Salvar chamado"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>;
}

 
function ExpenseEditor({ title, items, description, value, onDescriptionChange, onValueChange, onAdd, onRemove }: { title: string; items: Ticket["tolls"]; description: string; value: string; onDescriptionChange: (value: string) => void; onValueChange: (value: string) => void; onAdd: () => void; onRemove: (id: string) => void }) {
  return <section className="space-y-3 rounded-xl border p-4">
    <div><h3 className="font-semibold">{title}</h3><p className="text-xs text-muted-foreground">Edite, adicione ou remova despesas deste chamado.</p></div>
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_auto]">
      <Input value={description} onChange={(event) => onDescriptionChange(event.target.value)} placeholder="Descrição" aria-label={"Descrição de " + title.toLowerCase()} />
      <Input type="number" min="0.01" step="0.01" value={value} onChange={(event) => onValueChange(event.target.value)} placeholder="Valor (R$)" aria-label={"Valor de " + title.toLowerCase()} />
      <Button type="button" variant="outline" onClick={onAdd}><Plus className="size-4" /> Adicionar</Button>
    </div>
    {items.length > 0 ? <div className="divide-y rounded-lg border">{items.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 p-3 text-sm"><div className="min-w-0"><p className="font-medium">{item.desc}</p><p className="text-xs text-muted-foreground">{brl(item.value)}</p></div><Button type="button" size="icon" variant="ghost" aria-label={"Remover " + item.desc} onClick={() => onRemove(item.id)}><Trash2 className="size-4 text-destructive" /></Button></div>)}</div> : <p className="text-sm text-muted-foreground">Nenhuma despesa adicionada.</p>}
    {items.length > 0 && <p className="text-right text-sm font-semibold">Subtotal: {brl(items.reduce((sum, item) => sum + item.value, 0))}</p>}
  </section>;
}
