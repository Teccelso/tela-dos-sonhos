import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Download, FileText, RefreshCw, Save, ShieldCheck, Upload } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/app/admin-shell";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadNfseCertificate, fetchNfseCertificateStatus, fetchNfseDocuments, fetchNfseMunicipalParameters, fetchNfseSettings, saveNfseSettings, uploadNfseCertificate, type NfseDocument, type NfseMunicipalParametersResult, type NfseSettings } from "@/lib/supabase";

export const Route = createFileRoute("/admin/notas-fiscais")({
  head: pageHead("Notas fiscais", "Configuração e acompanhamento da emissão de NFS-e."),
  component: NotasFiscais,
});

const defaults: NfseSettings = {
  legal_name: "",
  cnpj: "67.030.362/0001-04",
  municipal_registration: "",
  city: "São Paulo",
  state: "SP",
  tax_regime: "simples_nacional",
  national_service_code: "01.07.01.001",
  municipal_service_code: "02919",
  service_description: "Suporte técnico em informática",
  iss_rate: null,
  environment: "homologacao",
  provider: "nao_configurado",
};

const statusLabel: Record<NfseDocument["status"], string> = {
  rascunho: "Rascunho",
  aguardando_configuracao: "Aguardando integração",
  enviando: "Em processamento",
  autorizada: "Autorizada",
  rejeitada: "Rejeitada",
  cancelamento_solicitado: "Cancelamento solicitado",
  cancelada: "Cancelada",
};

function NotasFiscais() {
  const [settings, setSettings] = useState<NfseSettings>(defaults);
  const [documents, setDocuments] = useState<NfseDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [certificateExists, setCertificateExists] = useState(false);
  const [cerExists, setCerExists] = useState(false);
  const [certificateBusy, setCertificateBusy] = useState(false);
  const [municipalParameters, setMunicipalParameters] = useState<NfseMunicipalParametersResult | null>(null);
  const [parametersBusy, setParametersBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [saved, rows, certificateStatus] = await Promise.all([fetchNfseSettings(), fetchNfseDocuments(), fetchNfseCertificateStatus()]);
      setSettings({ ...defaults, ...(saved ?? {}) });
      setDocuments(rows);
      setCertificateExists(certificateStatus.pfx);
      setCerExists(certificateStatus.cer);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível carregar os dados fiscais.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const checkMunicipalParameters = async () => {
    setParametersBusy(true);
    try {
      const result = await fetchNfseMunicipalParameters();
      setMunicipalParameters(result);
      toast.success("Parâmetros municipais consultados em Produção Restrita.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível consultar os parâmetros municipais.");
    } finally {
      setParametersBusy(false);
    }
  };

  const update = <K extends keyof NfseSettings>(key: K, value: NfseSettings[K]) =>
    setSettings((current) => ({ ...current, [key]: value }));

  const importCertificate = async (file?: File) => {
    if (!file) return;
    if (!/\.(pfx|p12|cer)$/i.test(file.name)) {
      toast.error("Selecione um arquivo .PFX, .P12 ou .CER.");
      return;
    }
    setCertificateBusy(true);
    try {
      await uploadNfseCertificate(file);
      setCertificateExists(true);
      toast.success("Certificado enviado para o armazenamento privado. A senha será configurada separadamente no servidor.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível importar o certificado.");
    } finally {
      setCertificateBusy(false);
    }
  };

  const exportCertificate = async () => {
    setCertificateBusy(true);
    try {
      await downloadNfseCertificate("pfx");
      toast.success("Download do certificado A1 iniciado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível exportar o certificado.");
    } finally {
      setCertificateBusy(false);
    }
  };

  const exportCerCertificate = async () => {
    setCertificateBusy(true);
    try {
      await downloadNfseCertificate("cer");
      toast.success("Download do certificado .CER iniciado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível exportar o certificado .CER.");
    } finally {
      setCertificateBusy(false);
    }
  };

  const save = async () => {
    if (!settings.legal_name.trim()) {
      toast.error("Informe a razão social da empresa emissora.");
      return;
    }
    if (!settings.cnpj.trim() || !settings.city.trim() || !settings.service_description.trim()) {
      toast.error("Preencha CNPJ, município e descrição do serviço.");
      return;
    }
    setSaving(true);
    try {
      await saveNfseSettings(settings);
      toast.success("Configuração fiscal salva. A emissão continua bloqueada até concluir a integração.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar a configuração.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="Notas fiscais" actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 size-4" />Atualizar</Button>}>
      <div className="mx-auto max-w-6xl space-y-5">
        <section className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <div>
            <h2 className="font-semibold">Integração fiscal ainda não ativada</h2>
            <p className="mt-1 text-sm text-muted-foreground">O certificado e-CNPJ A1 informado é compatível em princípio, mas ainda não foi instalado no backend. Nenhuma nota é transmitida, numerada ou considerada emitida. Antes da emissão real, confirme a Inscrição Municipal, valide o código de serviço e configure o certificado e sua senha em segredo seguro do servidor — nunca no navegador ou no GitHub. Depois, valide assinatura e transmissão em homologação.</p>
          </div>
        </section>

        <section className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><ShieldCheck className="size-5" /></span>
            <div><h2 className="font-semibold">Dados da empresa emissora</h2><p className="text-sm text-muted-foreground">Configuração inicial para São Paulo / Simples Nacional.</p></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="nfse-legal-name">Razão social</Label><Input id="nfse-legal-name" value={settings.legal_name} onChange={(e) => update("legal_name", e.target.value)} placeholder="Razão social conforme cartão CNPJ" /></div>
            <div className="space-y-1.5"><Label htmlFor="nfse-cnpj">CNPJ</Label><Input id="nfse-cnpj" value={settings.cnpj} onChange={(e) => update("cnpj", e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="nfse-city">Município</Label><Input id="nfse-city" value={settings.city} onChange={(e) => update("city", e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="nfse-state">UF</Label><Input id="nfse-state" value={settings.state} onChange={(e) => update("state", e.target.value.toUpperCase())} maxLength={2} /></div>
            <div className="space-y-1.5"><Label htmlFor="nfse-im">Inscrição municipal (CCM)</Label><Input id="nfse-im" value={settings.municipal_registration} onChange={(e) => update("municipal_registration", e.target.value)} placeholder="Informe o CCM ativo" /><a className="text-xs text-primary underline underline-offset-4" href="https://prefeitura.sp.gov.br/w/servico/cadastro-de-contribuentes-mobiliarios-ccm-1" target="_blank" rel="noreferrer">Consultar serviços oficiais do CCM de São Paulo</a></div>
            <div className="space-y-1.5"><Label htmlFor="nfse-regime">Regime tributário</Label><Input id="nfse-regime" value="Simples Nacional" readOnly /></div>
            <div className="space-y-1.5"><Label htmlFor="nfse-code">Código nacional sugerido (PJ)</Label><Input id="nfse-code" value={settings.national_service_code} onChange={(e) => update("national_service_code", e.target.value)} /><p className="text-xs text-muted-foreground">Sugestão para suporte técnico em informática: 01.07.01.001. Confirme a vigência no Painel Municipal antes de emitir.</p></div>
            <div className="space-y-1.5"><Label htmlFor="nfse-municipal-code">Código municipal (São Paulo)</Label><Input id="nfse-municipal-code" value={settings.municipal_service_code} onChange={(e) => update("municipal_service_code", e.target.value)} placeholder="Código conforme CCM/Nota do Milhão" /><p className="text-xs text-muted-foreground">02919 é a correspondência indicada para pessoa jurídica no serviço 01.07.01; confirme na tabela oficial vigente.</p></div>
            <div className="space-y-1.5"><Label htmlFor="nfse-service">Descrição do serviço</Label><Input id="nfse-service" value={settings.service_description} onChange={(e) => update("service_description", e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="nfse-iss">Alíquota ISS (%)</Label><Input id="nfse-iss" type="number" min="0" max="100" step="0.0001" value={settings.iss_rate ?? ""} onChange={(e) => update("iss_rate", e.target.value === "" ? null : Number(e.target.value))} placeholder="Não preencher sem validação contábil" /></div>
            <div className="space-y-1.5"><Label htmlFor="nfse-environment">Ambiente</Label><Input id="nfse-environment" value="Homologação (preparação)" readOnly /></div>
          </div>
          <div className="mt-5 flex justify-end"><Button onClick={() => void save()} disabled={saving || loading}><Save className="mr-2 size-4" />{saving ? "Salvando..." : "Salvar dados fiscais"}</Button></div>
        </section>

        <section className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">Conexão com a NFS-e Nacional</h2>
              <p className="mt-1 text-sm text-muted-foreground">Consulta oficial do convênio de São Paulo/SP (IBGE 3550308), somente em Produção Restrita. Esta etapa não emite notas.</p>
            </div>
            <Button type="button" variant="outline" onClick={() => void checkMunicipalParameters()} disabled={parametersBusy}>
              <RefreshCw className={"mr-2 size-4 " + (parametersBusy ? "animate-spin" : "")} />
              {parametersBusy ? "Consultando..." : "Consultar parâmetros municipais"}
            </Button>
          </div>
          {municipalParameters ? (
            <div className="mt-4 space-y-2">
              <p className="text-sm font-medium text-emerald-700">Consulta concluída · Homologação · {new Date(municipalParameters.checkedAt).toLocaleString("pt-BR")}</p>
              <pre className="max-h-80 overflow-auto rounded-lg bg-muted p-3 text-xs leading-relaxed">{JSON.stringify(municipalParameters.parameters, null, 2)}</pre>
            </div>
          ) : null}
        </section>

        <section className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><ShieldCheck className="size-5" /></span>
            <div><h2 className="font-semibold">Certificado digital e-CNPJ A1</h2><p className="text-sm text-muted-foreground">Importe e exporte o certificado A1 (.PFX/.P12) e o certificado público (.CER).</p></div>
          </div>
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm text-muted-foreground">
            O arquivo fica em um bucket privado do Supabase, acessível somente ao Administrador Master da conta. A senha do arquivo .PFX/.P12 não é solicitada nem armazenada nesta tela; ela deverá ser cadastrada separadamente como segredo do servidor. O arquivo .CER contém apenas a parte pública e não substitui o .PFX/.P12 para assinatura. Ao exportar, proteja as cópias baixadas.
          </div>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="font-medium">{certificateExists ? "Certificado A1 armazenado" : "Nenhum certificado importado"}</p><p className="text-sm text-muted-foreground">{certificateExists ? "Arquivo privado encontrado. A integração ainda precisa da senha no servidor e da configuração de assinatura/transmissão." : "Envie o arquivo .PFX/.P12 com chave privada e, se disponível, o .CER público correspondente."}</p></div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                <Upload className="mr-2 size-4" />{certificateBusy ? "Aguarde..." : "Importar certificado"}
                <input type="file" accept=".pfx,.p12,.cer,application/x-pkcs12,application/pkcs12,application/pkix-cert,application/x-x509-ca-cert" className="sr-only" disabled={certificateBusy} onChange={(event) => { void importCertificate(event.target.files?.[0]); event.currentTarget.value = ""; }} />
              </label>
              <Button type="button" variant="outline" onClick={() => void exportCertificate()} disabled={!certificateExists || certificateBusy}><Download className="mr-2 size-4" />Exportar A1 (.PFX)</Button>
              <label className="inline-flex cursor-pointer items-center justify-center rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent">
                <Upload className="mr-2 size-4" />Importar .CER
                <input type="file" accept=".cer,application/pkix-cert,application/x-x509-ca-cert" className="sr-only" disabled={certificateBusy} onChange={(event) => { void importCertificate(event.target.files?.[0]); event.currentTarget.value = ""; }} />
              </label>
              <Button type="button" variant="outline" onClick={() => void exportCerCertificate()} disabled={!cerExists || certificateBusy}><Download className="mr-2 size-4" />Exportar .CER</Button>
            </div>
          </div>
        </section>
        <section className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center gap-3"><FileText className="size-5 text-primary" /><div><h2 className="font-semibold">Histórico de NFS-e</h2><p className="text-sm text-muted-foreground">Documentos preparados e situação de autorização fiscal.</p></div></div>
          {loading ? <p className="py-8 text-center text-sm text-muted-foreground">Carregando histórico...</p> : documents.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma nota preparada. A criação e transmissão serão liberadas após a configuração da integração fiscal.</p> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 pr-3">Chamado</th><th className="px-3 py-2">Tomador</th><th className="px-3 py-2">Data</th><th className="px-3 py-2">Situação</th><th className="py-2 pl-3 text-right">Valor</th></tr></thead><tbody>{documents.map((doc) => <tr key={doc.id} className="border-b last:border-0"><td className="py-3 pr-3 font-medium">{doc.ticket_code}</td><td className="px-3 py-3">{doc.recipient_name || "—"}</td><td className="px-3 py-3">{new Date(doc.created_at).toLocaleDateString("pt-BR")}</td><td className="px-3 py-3">{statusLabel[doc.status]}</td><td className="py-3 pl-3 text-right tabular-nums">{Number(doc.amount).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}</td></tr>)}</tbody></table></div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
