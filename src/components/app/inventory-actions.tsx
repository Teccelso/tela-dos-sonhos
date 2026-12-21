import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Copy, Download, KeyRound, Laptop, Plus, RefreshCw, ShieldCheck, ShieldOff, Wifi, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { db, invokeDeviceAgent } from "@/lib/supabase";

type CompanyOption = { id: string; name: string };
type ManagedDevice = {
  id: string;
  company_id: string;
  device_name: string;
  platform: "windows" | "android" | "ios";
  os_version: string;
  agent_version: string;
  status: "active" | "revoked";
  last_seen_at: string | null;
  enrollment_method: "agent" | "manual";
  created_at: string;
  manufacturer?: string | null;
  model?: string | null;
};

const installerUrl = "https://raw.githubusercontent.com/Teccelso/tela-dos-sonhos/main/agent/windows/Instalar-Agente-TecOS.bat";

function platformLabel(platform: ManagedDevice["platform"]) {
  return platform === "windows" ? "Windows" : platform === "android" ? "Android" : "iOS";
}

export function InventoryActions() {
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [devices, setDevices] = useState<ManagedDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);\n  const [pairing, setPairing] = useState(false);\n  const [pairingCode, setPairingCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    companyId: "",
    deviceName: "",
    platform: "windows" as ManagedDevice["platform"],
    osVersion: "",
    manufacturer: "",
    model: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [companyRows, deviceRows] = await Promise.all([
        db<CompanyOption[]>("companies", "?select=id,name&active=eq.true&order=name"),
        db<ManagedDevice[]>(
          "managed_devices",
          "?select=id,company_id,device_name,platform,os_version,agent_version,status,last_seen_at,enrollment_method,created_at,manufacturer,model&order=created_at.desc",
        ),
      ]);
      setCompanies(companyRows);
      setDevices(deviceRows);
      setForm((current) => ({
        ...current,
        companyId: current.companyId || companyRows[0]?.id || "",
      }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível carregar o inventário.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function generatePairingCode() {
    if (!form.companyId) {
      toast.error("Selecione a empresa para gerar o código.");
      return;
    }
    setPairing(true);
    try {
      const result = await invokeDeviceAgent<{ code: string; expiresAt: string }>({
        action: "create-code",
        companyId: form.companyId,
      });
      setPairingCode(result);
      toast.success("Código de pareamento gerado. Ele expira em 10 minutos.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível gerar o código.");
    } finally {
      setPairing(false);
    }
  }

  async function revokeDevice(deviceId: string) {
    if (!window.confirm("Revogar este equipamento? O agente deixará de enviar inventários.")) return;
    try {
      await invokeDeviceAgent({ action: "revoke", deviceId });
      toast.success("Equipamento revogado. A credencial foi invalidada.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível revogar o equipamento.");
    }
  }

  async function saveManualDevice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.companyId) {
      toast.error("Selecione a empresa responsável pelo equipamento.");
      return;
    }
    if (!form.deviceName.trim() || !form.osVersion.trim()) {
      toast.error("Informe o nome do equipamento e a versão do sistema.");
      return;
    }
    setSaving(true);
    try {
      const rows = await db<Array<{ id: string }>>("managed_devices", "?select=id", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          company_id: form.companyId,
          device_name: form.deviceName.trim(),
          platform: form.platform,
          os_version: form.osVersion.trim(),
          agent_version: "manual",
          manufacturer: form.manufacturer.trim() || null,
          model: form.model.trim() || null,
          credential_hash: null,
          enrollment_method: "manual",
          status: "active",
        }),
      });
      if (!rows[0]?.id) throw new Error("O Supabase não confirmou o cadastro do equipamento.");
      toast.success("Equipamento cadastrado manualmente.");
      setOpen(false);
      setForm((current) => ({ ...current, deviceName: "", osVersion: "", manufacturer: "", model: "" }));
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível cadastrar o equipamento.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Laptop className="size-5" />
          </div>
          <div>
            <h3 className="font-semibold">Adicionar equipamento ao inventário</h3>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Instale o agente no Windows para coletar dados localmente ou cadastre um dispositivo manualmente.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={form.companyId} onValueChange={(value) => setForm((current) => ({ ...current, companyId: value }))}>
            <SelectTrigger className="w-[190px]"><SelectValue placeholder="Empresa" /></SelectTrigger>
            <SelectContent>{companies.map((company) => <SelectItem key={company.id} value={company.id}>{company.name}</SelectItem>)}</SelectContent>
          </Select>
          <Button type="button" variant="secondary" onClick={() => void generatePairingCode()} disabled={pairing || !form.companyId}>
            <KeyRound className="mr-2 size-4" /> {pairing ? "Gerando..." : "Gerar código"}
          </Button>
          <Button asChild variant="outline">
            <a href={installerUrl} download="Instalar-Agente-TecOS.bat">
              <Download className="mr-2 size-4" /> Instalador Windows
            </a>
          </Button>
          <Button onClick={() => setOpen(true)} disabled={!companies.length}>
            <Plus className="mr-2 size-4" /> Adicionar manualmente
          </Button>
          <Button size="icon" variant="ghost" onClick={() => void load()} disabled={loading} aria-label="Atualizar inventário">
            <RefreshCw className={loading ? "size-4 animate-spin" : "size-4"} />
          </Button>
        </div>
      </div>

      {pairingCode && (\n        <div className="mt-4 flex flex-col gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 sm:flex-row sm:items-center sm:justify-between">\n          <div className="min-w-0">\n            <p className="text-sm font-semibold">Código de pareamento (uso único)</p>\n            <p className="mt-1 break-all font-mono text-sm">{pairingCode.code}</p>\n            <p className="mt-1 text-xs text-muted-foreground">Expira em {new Date(pairingCode.expiresAt).toLocaleTimeString("pt-BR")}. Digite este código no instalador do Windows.</p>\n          </div>\n          <Button type="button" variant="outline" size="sm" onClick={() => { void navigator.clipboard.writeText(pairingCode.code).then(() => toast.success("Código copiado."), () => toast.error("Não foi possível copiar o código.")); }}>\n            <Copy className="mr-2 size-4" /> Copiar código\n          </Button>\n        </div>\n      )}\n\n      <div className="mt-4 flex items-start gap-2 rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-sky-600" />
        <p>
          Gere um código de pareamento e informe-o durante a instalação do agente. O agente usa uma credencial individual protegida pelo Windows para enviar hardware e sistema via HTTPS. Nunca compartilhe a credencial do dispositivo.
        </p>
      </div>

      <div className="mt-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold">Equipamentos cadastrados</h4>
            <p className="text-xs text-muted-foreground">Visibilidade limitada pelas permissões da sua empresa.</p>
          </div>
          <Badge variant="outline">{devices.length} dispositivo(s)</Badge>
        </div>
        {loading ? (
          <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">Carregando inventário...</p>
        ) : devices.length ? (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="bg-muted/60 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Equipamento</th>
                  <th className="px-3 py-2.5 font-medium">Plataforma</th>
                  <th className="px-3 py-2.5 font-medium">Sistema</th>
                  <th className="px-3 py-2.5 font-medium">Cadastro</th>
                  <th className="px-3 py-2.5 font-medium">Comunicação</th>\n                  <th className="px-3 py-2.5 font-medium">Acesso</th>
                </tr>
              </thead>
              <tbody>
                {devices.map((device) => (
                  <tr key={device.id} className="border-t border-border">
                    <td className="px-3 py-3 font-medium">{device.device_name}<span className="block text-xs font-normal text-muted-foreground">{[device.manufacturer, device.model].filter(Boolean).join(" ")}</span></td>
                    <td className="px-3 py-3">{platformLabel(device.platform)}</td>
                    <td className="px-3 py-3 text-muted-foreground">{device.os_version}</td>
                    <td className="px-3 py-3">
                      <Badge variant="outline">{device.enrollment_method === "manual" ? "Manual" : "Agente"}</Badge>
                    </td>
                    <td className="px-3 py-3">
                      {device.last_seen_at ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-600"><Wifi className="size-3.5" /> {new Date(device.last_seen_at).toLocaleString("pt-BR")}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground"><WifiOff className="size-3.5" /> Sem comunicação</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {device.status === "active" ? (
                        <Button type="button" size="sm" variant="outline" onClick={() => void revokeDevice(device.id)}><ShieldOff className="mr-1 size-3.5" /> Revogar</Button>
                      ) : <Badge variant="destructive">Revogado</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-border p-6 text-center">
            <Laptop className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium">Nenhum equipamento cadastrado</p>
            <p className="mt-1 text-xs text-muted-foreground">Use o instalador ou o cadastro manual para começar.</p>
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar equipamento manualmente</DialogTitle>
            <DialogDescription>Cadastre o computador ou dispositivo sem instalar o agente. Os dados podem ser editados posteriormente na gestão do inventário.</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveManualDevice} className="space-y-4">
            <div className="space-y-2">
              <Label>Empresa</Label>
              <Select value={form.companyId} onValueChange={(value) => setForm((current) => ({ ...current, companyId: value }))}>
                <SelectTrigger><SelectValue placeholder="Selecione a empresa" /></SelectTrigger>
                <SelectContent>
                  {companies.map((company) => <SelectItem key={company.id} value={company.id}>{company.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="inventory-device-name">Nome do equipamento *</Label>
              <Input id="inventory-device-name" value={form.deviceName} onChange={(event) => setForm((current) => ({ ...current, deviceName: event.target.value }))} placeholder="Ex.: Notebook Administrativo" maxLength={120} required />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Plataforma</Label>
                <Select value={form.platform} onValueChange={(value) => setForm((current) => ({ ...current, platform: value as ManagedDevice["platform"] }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="windows">Windows</SelectItem>
                    <SelectItem value="android">Android</SelectItem>
                    <SelectItem value="ios">iOS</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="inventory-os-version">Versão do sistema *</Label>
                <Input id="inventory-os-version" value={form.osVersion} onChange={(event) => setForm((current) => ({ ...current, osVersion: event.target.value }))} placeholder="Ex.: Windows 11 Pro" maxLength={80} required />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="inventory-manufacturer">Fabricante</Label>
                <Input id="inventory-manufacturer" value={form.manufacturer} onChange={(event) => setForm((current) => ({ ...current, manufacturer: event.target.value }))} placeholder="Ex.: Dell" maxLength={100} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="inventory-model">Modelo</Label>
                <Input id="inventory-model" value={form.model} onChange={(event) => setForm((current) => ({ ...current, model: event.target.value }))} placeholder="Ex.: Latitude 5420" maxLength={100} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={saving || !companies.length}>{saving ? "Salvando..." : "Salvar equipamento"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
