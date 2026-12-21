import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Download, Laptop, Plus, RefreshCw, ShieldCheck, Wifi, WifiOff, Building2, Cpu, Monitor, CheckCircle2, HardDrive } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { db } from "@/lib/supabase";

type CompanyOption = { id: string; name: string };
type ManagedDevice = {
  id: string; company_id: string; device_name: string;
  platform: "windows" | "android" | "ios"; os_version: string;
  agent_version: string; status: "active" | "revoked";
  last_seen_at: string | null; enrollment_method: "agent" | "manual";
  created_at: string; manufacturer?: string | null; model?: string | null;
};
type DeviceForm = {
  companyId: string; deviceName: string; platform: ManagedDevice["platform"];
  osVersion: string; manufacturer: string; model: string;
};
const emptyForm: DeviceForm = {
  companyId: "", deviceName: "", platform: "windows",
  osVersion: "", manufacturer: "", model: "",
};
const installerUrl = "https://raw.githubusercontent.com/Teccelso/tela-dos-sonhos/main/agent/windows/Instalar-Agente-TecOS.bat";

function platformLabel(platform: ManagedDevice["platform"]) {
  return platform === "windows" ? "Windows" : platform === "android" ? "Android" : "iOS";
}

export function InventoryActions() {
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [devices, setDevices] = useState<ManagedDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<DeviceForm>(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [companyRows, deviceRows] = await Promise.all([
        db<CompanyOption[]>("companies", "?select=id,name&active=eq.true&order=name"),
        db<ManagedDevice[]>("managed_devices", "?select=id,company_id,device_name,platform,os_version,agent_version,status,last_seen_at,enrollment_method,created_at,manufacturer,model&order=created_at.desc"),
      ]);
      setCompanies(companyRows);
      setDevices(deviceRows);
      setForm((current) => ({ ...current, companyId: current.companyId || companyRows[0]?.id || "" }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível carregar o inventário.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function update<K extends keyof DeviceForm>(key: K, value: DeviceForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function saveManualDevice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.companyId) return toast.error("Selecione a empresa responsável.");
    if (!form.deviceName.trim() || !form.osVersion.trim()) return toast.error("Preencha o nome do equipamento e o sistema operacional.");
    setSaving(true);
    try {
      const rows = await db<Array<{ id: string }>>("managed_devices", "?select=id", {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          company_id: form.companyId, device_name: form.deviceName.trim(),
          platform: form.platform, os_version: form.osVersion.trim(),
          agent_version: "manual", manufacturer: form.manufacturer.trim() || null,
          model: form.model.trim() || null, credential_hash: null,
          enrollment_method: "manual", status: "active",
        }),
      });
      if (!rows[0]?.id) throw new Error("O banco não confirmou o cadastro do equipamento.");
      toast.success("Equipamento adicionado ao inventário!");
      setOpen(false);
      setForm({ ...emptyForm, companyId: form.companyId });
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar o equipamento.");
    } finally { setSaving(false); }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="border-b border-border bg-gradient-to-r from-primary/[0.07] via-card to-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-start gap-3">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><Laptop className="size-6" /></div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold tracking-tight">Cadastro de equipamentos</h3>
                <Badge variant="secondary" className="gap-1"><ShieldCheck className="size-3" /> Inventário TecOS</Badge>
              </div>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Adicione computadores e dispositivos manualmente ou instale o agente para identificar automaticamente as informações do Windows.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 xl:justify-end">
            <Button asChild variant="outline" className="bg-background">
              <a href={installerUrl} download="Instalar-Agente-TecOS.bat"><Download className="mr-2 size-4" /> Instalar agente Windows</a>
            </Button>
            <Button onClick={() => setOpen(true)} disabled={!companies.length}><Plus className="mr-2 size-4" /> Novo equipamento</Button>
            <Button size="icon" variant="ghost" onClick={() => void load()} disabled={loading} aria-label="Atualizar inventário"><RefreshCw className={loading ? "size-4 animate-spin" : "size-4"} /></Button>
          </div>
        </div>
      </div>

      <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-3 sm:p-5">
        <div className="rounded-xl border border-border bg-background p-3.5">
          <div className="flex items-center justify-between text-muted-foreground"><span className="text-xs font-medium uppercase tracking-wide">Equipamentos</span><Laptop className="size-4" /></div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{devices.length}</p><p className="text-xs text-muted-foreground">Registrados no inventário</p>
        </div>
        <div className="rounded-xl border border-border bg-background p-3.5">
          <div className="flex items-center justify-between text-muted-foreground"><span className="text-xs font-medium uppercase tracking-wide">Com agente</span><Wifi className="size-4" /></div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{devices.filter((d) => d.enrollment_method === "agent").length}</p><p className="text-xs text-muted-foreground">Origem do cadastro: agente</p>
        </div>
        <div className="rounded-xl border border-border bg-background p-3.5">
          <div className="flex items-center justify-between text-muted-foreground"><span className="text-xs font-medium uppercase tracking-wide">Manuais</span><Monitor className="size-4" /></div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{devices.filter((d) => d.enrollment_method === "manual").length}</p><p className="text-xs text-muted-foreground">Registrados pela equipe</p>
        </div>
      </div>

      <div className="flex items-start gap-2.5 border-b border-sky-500/20 bg-sky-500/[0.045] px-5 py-3.5 text-xs leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-sky-600" />
        <p><strong className="font-semibold text-foreground">Privacidade e sincronização:</strong> o agente coleta nome do computador, Windows, fabricante e modelo, além de informações técnicas locais. Nesta versão, o arquivo fica salvo no computador; o envio automático ao painel depende da API segura de pareamento, ainda não implantada.</p>
      </div>

      <div className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div><h4 className="text-sm font-semibold">Dispositivos cadastrados</h4><p className="text-xs text-muted-foreground">A lista respeita o acesso autorizado da empresa.</p></div>
          <Badge variant="outline">{devices.length} total</Badge>
        </div>
        {loading ? <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Carregando dispositivos...</div> :
          devices.length ? <div className="overflow-hidden rounded-xl border border-border">
            <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground"><tr>
                <th className="px-4 py-3 font-medium">Equipamento</th><th className="px-4 py-3 font-medium">Sistema</th><th className="px-4 py-3 font-medium">Fabricante / modelo</th><th className="px-4 py-3 font-medium">Origem</th><th className="px-4 py-3 font-medium">Última comunicação</th>
              </tr></thead>
              <tbody>{devices.map((device) => <tr key={device.id} className="border-t border-border transition-colors hover:bg-muted/30">
                <td className="px-4 py-3"><div className="flex items-center gap-2.5"><span className="grid size-8 place-items-center rounded-lg bg-muted"><Laptop className="size-4 text-muted-foreground" /></span><div><p className="font-medium">{device.device_name}</p><p className="text-xs text-muted-foreground">{platformLabel(device.platform)}</p></div></div></td>
                <td className="px-4 py-3 text-muted-foreground">{device.os_version}</td><td className="px-4 py-3 text-muted-foreground">{[device.manufacturer, device.model].filter(Boolean).join(" · ") || "Não informado"}</td>
                <td className="px-4 py-3"><Badge variant="outline">{device.enrollment_method === "manual" ? "Manual" : "Agente"}</Badge></td>
                <td className="px-4 py-3">{device.last_seen_at ? <span className="inline-flex items-center gap-1.5 text-emerald-600"><Wifi className="size-3.5" />{new Date(device.last_seen_at).toLocaleString("pt-BR")}</span> : <span className="inline-flex items-center gap-1.5 text-muted-foreground"><WifiOff className="size-3.5" />Sem comunicação</span>}</td>
              </tr>)}</tbody>
            </table></div>
          </div> :
          <div className="rounded-xl border border-dashed border-border bg-muted/10 px-5 py-10 text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-muted"><HardDrive className="size-5 text-muted-foreground" /></div>
            <p className="mt-3 text-sm font-semibold">Seu inventário ainda está vazio</p><p className="mt-1 text-xs text-muted-foreground">Comece instalando o agente Windows ou cadastrando o primeiro equipamento.</p>
            <Button className="mt-4" size="sm" onClick={() => setOpen(true)} disabled={!companies.length}><Plus className="mr-2 size-4" /> Cadastrar equipamento</Button>
          </div>}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[620px]">
          <DialogHeader>
            <div className="mb-1 flex items-center gap-2"><span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary"><Laptop className="size-4" /></span><Badge variant="outline">Cadastro manual</Badge></div>
            <DialogTitle className="text-xl">Novo equipamento</DialogTitle>
            <DialogDescription>Preencha os dados de identificação. Use os mesmos campos apresentados pelo agente durante a coleta do Windows.</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveManualDevice} className="space-y-5">
            <section className="space-y-3">
              <div className="flex items-center gap-2 border-b border-border pb-2"><Building2 className="size-4 text-primary" /><h4 className="text-sm font-semibold">Vínculo e identificação</h4></div>
              <div className="space-y-2"><Label htmlFor="inventory-company">Empresa responsável <span className="text-destructive">*</span></Label>
                <Select value={form.companyId} onValueChange={(v) => update("companyId", v)}><SelectTrigger id="inventory-company" className="h-10"><SelectValue placeholder="Selecione a empresa" /></SelectTrigger><SelectContent>{companies.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-2"><Label htmlFor="inventory-device-name">Nome do equipamento <span className="text-destructive">*</span></Label><Input id="inventory-device-name" className="h-10" value={form.deviceName} onChange={(e) => update("deviceName", e.target.value)} placeholder="Ex.: NOTE-ADMIN-01 ou Notebook Administrativo" maxLength={120} required /></div>
            </section>
            <section className="space-y-3">
              <div className="flex items-center gap-2 border-b border-border pb-2"><Monitor className="size-4 text-primary" /><h4 className="text-sm font-semibold">Sistema operacional</h4></div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="inventory-platform">Plataforma <span className="text-destructive">*</span></Label><Select value={form.platform} onValueChange={(v) => update("platform", v as DeviceForm["platform"])}><SelectTrigger id="inventory-platform" className="h-10"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="windows">Windows</SelectItem><SelectItem value="android">Android</SelectItem><SelectItem value="ios">iOS</SelectItem></SelectContent></Select></div>
                <div className="space-y-2"><Label htmlFor="inventory-os-version">Sistema e versão <span className="text-destructive">*</span></Label><Input id="inventory-os-version" className="h-10" value={form.osVersion} onChange={(e) => update("osVersion", e.target.value)} placeholder="Ex.: Windows 11 Pro 23H2" maxLength={80} required /></div>
              </div>
            </section>
            <section className="space-y-3">
              <div className="flex items-center gap-2 border-b border-border pb-2"><Cpu className="size-4 text-primary" /><h4 className="text-sm font-semibold">Fabricante e modelo</h4><span className="ml-auto text-xs text-muted-foreground">Opcional</span></div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="inventory-manufacturer">Fabricante</Label><Input id="inventory-manufacturer" className="h-10" value={form.manufacturer} onChange={(e) => update("manufacturer", e.target.value)} placeholder="Ex.: Dell, Lenovo, HP" maxLength={100} /></div>
                <div className="space-y-2"><Label htmlFor="inventory-model">Modelo</Label><Input id="inventory-model" className="h-10" value={form.model} onChange={(e) => update("model", e.target.value)} placeholder="Ex.: Latitude 5420" maxLength={100} /></div>
              </div>
            </section>
            <div className="flex items-start gap-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" /><p>Os campos de identificação correspondem aos dados básicos coletados pelo instalador Windows. O cadastro manual não simula uma coleta automática nem uma conexão ativa.</p></div>
            <DialogFooter className="gap-2 border-t border-border pt-4 sm:gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit" disabled={saving || !companies.length}>{saving ? <><RefreshCw className="mr-2 size-4 animate-spin" /> Salvando...</> : <><Plus className="mr-2 size-4" /> Salvar equipamento</>}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
