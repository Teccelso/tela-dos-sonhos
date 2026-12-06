import { createFileRoute } from "@tanstack/react-router";
import { CalendarPlus, CalendarDays, Clock3, KeyRound, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/app/admin-shell";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useStore, uid } from "@/lib/store";
import { db, deleteTechnicianAccount, fetchTechnicians, provisionTechnician, sendPasswordReset } from "@/lib/supabase";
import { STATUS_LABEL, type Technician } from "@/lib/types";

export const Route = createFileRoute("/admin/tecnicos")({ head: pageHead("Técnicos", "Cadastre, edite e acompanhe sua equipe técnica."), component: Tecnicos });

function Tecnicos() {
  const technicians = useStore((s) => s.technicians);
  const tickets = useStore((s) => s.tickets);
  const upsert = useStore((s) => s.upsertTechnician);
  const replaceTechnicians = useStore((s) => s.replaceTechnicians);
  const remove = useStore((s) => s.deleteTechnician);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [editing, setEditing] = useState<Technician | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleTech, setScheduleTech] = useState<Technician | null>(null);
  const [scheduleTitle, setScheduleTitle] = useState("");
  const [scheduleLocation, setScheduleLocation] = useState("");
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleSaving, setScheduleSaving] = useState(false);
  useEffect(() => {
    let active = true;
    void fetchTechnicians().then((remote) => { if (active) replaceTechnicians(remote); }).catch((error) => {
      if (active) toast.error("Não foi possível carregar os técnicos cadastrados: " + (error instanceof Error ? error.message : "verifique a conexão."));
    });
    return () => { active = false; };
  }, [replaceTechnicians]);
  const filtered = useMemo(() => technicians.filter((t) => (t.name + " " + (t.email ?? "") + " " + t.phone).toLowerCase().includes(query.toLowerCase())), [technicians, query]);

  const startNew = () => { setEditing(null); setName(""); setEmail(""); setPhone(""); setPassword(""); setConfirmPassword(""); setOpen(true); };
  const startEdit = (t: Technician) => { setEditing(t); setName(t.name); setEmail(t.email ?? ""); setPhone(t.phone); setPassword(""); setConfirmPassword(""); setOpen(true); };
  const save = async () => {
    if (!name.trim()) { toast.error("Informe o nome do técnico."); return; }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { toast.error("Informe um e-mail válido para o técnico."); return; }
    if (!editing && password.length < 8) { toast.error("A senha deve ter pelo menos 8 caracteres."); return; }
    if (!editing && password !== confirmPassword) { toast.error("A confirmação da senha não confere."); return; }
    setSaving(true);
    try {
      let technicianId = editing?.id;
      if (!editing) {
        const created = await provisionTechnician({ fullName: name.trim(), email: email.trim().toLowerCase(), password });
        technicianId = created.userId;
      }
      upsert({ id: technicianId ?? "TEC-" + uid().toUpperCase(), name: name.trim(), email: email.trim().toLowerCase(), phone: phone.trim() });
      toast.success(editing ? "Técnico atualizado." : "Conta de acesso criada e técnico cadastrado com sucesso.");
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível cadastrar o técnico.");
    } finally {
      setSaving(false);
    }
  };
  const resetPassword = async () => {
    const target = (editing?.email || email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) { toast.error("Este técnico não tem um e-mail válido cadastrado."); return; }
    if (!window.confirm("Enviar e-mail de redefinição de senha para " + target + "?")) return;
    setResetting(true);
    try {
      await sendPasswordReset(target, window.location.origin + "/");
      toast.success("E-mail de redefinição enviado para " + target + ". O técnico define a nova senha pelo link.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar o e-mail de redefinição.");
    } finally {
      setResetting(false);
    }
  };
  const openSchedule = (tech: Technician) => {
    if (!tech.email) { toast.error("Cadastre um e-mail para este técnico antes de agendar."); return; }
    setScheduleTech(tech); setScheduleTitle(""); setScheduleLocation("");
    const date = new Date(Date.now() + 60 * 60 * 1000); date.setMinutes(0, 0, 0);
    setScheduleDate(new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16));
    setScheduleOpen(true);
  };
  const saveSchedule = async () => {
    if (!scheduleTech?.email) return;
    if (!scheduleTitle.trim() || !scheduleDate) { toast.error("Informe a descrição e a data/hora do agendamento."); return; }
    const scheduled = new Date(scheduleDate);
    if (Number.isNaN(scheduled.getTime()) || scheduled.getTime() <= Date.now()) { toast.error("Escolha uma data e horário futuros."); return; }
    setScheduleSaving(true);
    try {
      await db("ticket_agenda_items", "", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ticket_ref: "AG-" + uid().toUpperCase(), title: scheduleTitle.trim(), client: "Agendamento direto", location: scheduleLocation.trim(), technician_name: scheduleTech.name, technician_email: scheduleTech.email.toLowerCase(), scheduled_at: scheduled.toISOString() }) });
      toast.success("Agendamento criado e vinculado a " + scheduleTech.name + "."); setScheduleOpen(false);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível salvar o agendamento."); }
    finally { setScheduleSaving(false); }
  };
  const deleteTech = async (t: Technician) => {
    if (!window.confirm("Excluir o técnico " + t.name + "? O acesso será bloqueado e ele sairá da lista. Os chamados antigos serão preservados no histórico.")) return;
    try {
      await deleteTechnicianAccount(t.id);
      remove(t.id);
      toast.success("Técnico excluído e remoção salva no Supabase.");
    } catch (error) {
      toast.error(error instanceof Error ? "Não foi possível excluir o técnico: " + error.message : "Não foi possível salvar a exclusão no Supabase.");
    }
  };

  return (
    <AdminShell title="Técnicos cadastrados" actions={<Button size="sm" onClick={startNew}><Plus className="size-4" /> Novo técnico</Button>}>
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div><div className="flex items-center gap-2"><Users className="size-5 text-primary" /><h2 className="text-lg font-semibold">Gestão da equipe</h2></div><p className="mt-1 text-sm text-muted-foreground">Cadastre novos profissionais, e-mails, contatos e acompanhe os chamados atribuídos.</p></div>
          <div className="grid min-w-36 place-items-center rounded-xl bg-primary/10 px-5 py-3"><span className="text-2xl font-bold text-primary">{technicians.length}</span><span className="text-xs text-muted-foreground">Técnicos cadastrados</span></div>
        </section>
        <div className="relative max-w-md"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" placeholder="Buscar por nome, e-mail, telefone ou ID..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <section className="space-y-4">
          {filtered.length === 0 ? <div className="rounded-2xl border bg-card p-10 text-center text-sm text-muted-foreground">{technicians.length === 0 ? "Nenhum técnico cadastrado. Clique em Novo técnico para começar." : "Nenhum técnico encontrado."}</div> : <div className="grid gap-4 xl:grid-cols-2">{filtered.map((tech) => {
            const assigned = tickets.filter((ticket) => ticket.technicianId === tech.id);
            const active = assigned.filter((ticket) => ticket.status === "atendimento" || ticket.status === "deslocamento").length;
            const done = assigned.filter((ticket) => ticket.status === "finalizado").length;
            return <article key={tech.id} className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm">
              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">{tech.avatarUrl ? <img src={tech.avatarUrl} alt={"Foto de " + tech.name} className="size-14 shrink-0 rounded-full border object-cover" loading="lazy" /> : <div className="grid size-14 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary">{tech.name.split(/\s+/).slice(0,2).map((part) => part[0]).join("").toUpperCase()}</div>}
                  <div className="min-w-0"><h3 className="break-words font-semibold">{tech.name}</h3><p className="mt-1 break-all text-sm text-muted-foreground">{tech.email || "E-mail não informado"}</p><p className="mt-1 text-xs text-muted-foreground">{tech.phone || "Telefone não informado"}</p></div></div>
                <div className="flex shrink-0 gap-2 self-end sm:self-start"><Button size="sm" onClick={() => openSchedule(tech)} disabled={!tech.email}><CalendarPlus className="mr-1.5 size-4"/>Agendar</Button><Button size="icon" variant="outline" aria-label="Editar técnico" onClick={() => startEdit(tech)}><Pencil className="size-4"/></Button><Button size="icon" variant="outline" aria-label="Excluir técnico" onClick={() => deleteTech(tech)}><Trash2 className="size-4 text-destructive"/></Button></div>
              </div>
              <div className="grid grid-cols-3 gap-2 border-y bg-muted/20 p-3 sm:gap-3 sm:px-5">
                <div className="rounded-lg bg-background px-3 py-2"><p className="text-[11px] uppercase tracking-wide text-muted-foreground">Chamados</p><p className="mt-1 text-xl font-semibold tabular-nums">{assigned.length}</p></div>
                <div className="rounded-lg bg-background px-3 py-2"><p className="text-[11px] uppercase tracking-wide text-muted-foreground">Em andamento</p><p className="mt-1 text-xl font-semibold tabular-nums text-amber-600">{active}</p></div>
                <div className="rounded-lg bg-background px-3 py-2"><p className="text-[11px] uppercase tracking-wide text-muted-foreground">Concluídos</p><p className="mt-1 text-xl font-semibold tabular-nums text-emerald-600">{done}</p></div>
              </div>
              <div className="px-5 py-3"><details className="text-sm"><summary className="w-fit cursor-pointer font-medium text-primary">Ver chamados vinculados ({assigned.length})</summary><div className="mt-3 space-y-2 rounded-xl bg-muted/40 p-3">{assigned.length === 0 ? <p className="text-xs text-muted-foreground">Nenhum chamado vinculado.</p> : assigned.map((ticket) => <div key={ticket.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2 last:border-0 last:pb-0"><span className="min-w-0 break-words text-xs font-medium">{ticket.id} · {ticket.client}</span><span className="text-xs text-muted-foreground">{STATUS_LABEL[ticket.status]}</span></div>)}</div></details></div>
            </article>;
          })}</div>}
        </section>
      </div>
      <Dialog open={scheduleOpen} onOpenChange={(next) => { if (!scheduleSaving) setScheduleOpen(next); }}>
        <DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle className="flex items-center gap-2"><CalendarDays className="size-5 text-primary"/>Agendar atendimento</DialogTitle></DialogHeader>
          <div className="space-y-4"><div className="rounded-xl bg-muted/40 p-3"><p className="text-sm font-semibold">{scheduleTech?.name}</p><p className="break-all text-xs text-muted-foreground">{scheduleTech?.email}</p></div>
            <div className="space-y-1.5"><Label htmlFor="schedule-title">Descrição do agendamento *</Label><Input id="schedule-title" value={scheduleTitle} onChange={(e) => setScheduleTitle(e.target.value)} placeholder="Ex.: Manutenção preventiva, visita técnica..."/></div>
            <div className="space-y-1.5"><Label htmlFor="schedule-date">Data e horário *</Label><Input id="schedule-date" type="datetime-local" value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)}/></div>
            <div className="space-y-1.5"><Label htmlFor="schedule-location">Endereço / local</Label><Input id="schedule-location" value={scheduleLocation} onChange={(e) => setScheduleLocation(e.target.value)} placeholder="Informe o local do atendimento"/></div>
            <p className="flex items-center gap-2 text-xs text-muted-foreground"><Clock3 className="size-4 shrink-0"/>O compromisso ficará disponível na Agenda e vinculado ao e-mail deste técnico.</p>
          </div>
          <DialogFooter><Button variant="outline" disabled={scheduleSaving} onClick={() => setScheduleOpen(false)}>Cancelar</Button><Button disabled={scheduleSaving} onClick={() => void saveSchedule()}>{scheduleSaving ? "Salvando..." : "Confirmar agendamento"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={open} onOpenChange={(nextOpen) => { if (!saving && !resetting) setOpen(nextOpen); }}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>{editing ? "Editar técnico" : "Cadastrar técnico"}</DialogTitle></DialogHeader><div className="space-y-4"><div className="space-y-1.5"><Label>Nome completo</Label><Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do técnico" /></div><div className="space-y-1.5"><Label htmlFor="technician-email">E-mail de acesso *</Label><Input id="technician-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tecnico@empresa.com" /></div>{editing && <div className="space-y-2 rounded-lg border bg-muted/40 p-3"><div><p className="text-sm font-medium">Senha de acesso</p><p className="text-xs text-muted-foreground">Envia um e-mail para {editing.email || email || "o técnico"} com um link para criar uma nova senha.</p></div><Button type="button" variant="outline" size="sm" disabled={resetting || saving} onClick={() => void resetPassword()}><KeyRound className="mr-2 size-4" />{resetting ? "Enviando..." : "Resetar senha"}</Button></div>}{!editing && <><div className="space-y-1.5"><Label htmlFor="technician-password">Criar senha *</Label><Input id="technician-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo de 8 caracteres" /><p className="text-xs text-muted-foreground">Essa será a senha usada pelo técnico para entrar no painel.</p></div><div className="space-y-1.5"><Label htmlFor="technician-confirm-password">Confirmar senha *</Label><Input id="technician-confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Digite a senha novamente" /></div></>}<div className="space-y-1.5"><Label>Telefone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(00) 00000-0000" /></div></div><DialogFooter><Button variant="outline" disabled={saving} onClick={() => setOpen(false)}>Cancelar</Button><Button disabled={saving} onClick={() => void save()}>{saving ? "Criando conta..." : editing ? "Salvar alterações" : "Criar técnico e senha"}</Button></DialogFooter></DialogContent></Dialog>
    </AdminShell>
  );
}
