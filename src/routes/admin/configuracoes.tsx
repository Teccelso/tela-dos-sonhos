import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Banknote, Building2, CheckCircle2, QrCode, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/app/admin-shell";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchPaymentSettings, savePaymentSettings } from "@/lib/supabase";
import { buildPixPayload, pixQrImageUrl } from "@/lib/pix";
import { brandUpperName, getBrand } from "@/lib/brand";
import type { PaymentSettings } from "@/lib/types";

export const Route = createFileRoute("/admin/configuracoes")({
  head: pageHead("Configurações de recebimento", `Cadastre os dados bancários e a chave Pix da ${getBrand().name}.`),
  component: Configuracoes,
});

const emptySettings: PaymentSettings = {
  pix_key: "",
  pix_key_type: "aleatoria",
  beneficiary_name: brandUpperName(),
  beneficiary_city: "SAO PAULO",
  bank_name: "",
  bank_branch: "",
  bank_account: "",
  bank_account_type: "corrente",
  document_number: "",
};

function Configuracoes() {
  const [form, setForm] = useState<PaymentSettings>(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const payload = useMemo(() => buildPixPayload(form, 150, "PREVIA"), [form]);
  const qrUrl = useMemo(() => pixQrImageUrl(payload, 220), [payload]);

  useEffect(() => {
    let active = true;
    void fetchPaymentSettings()
      .then((saved) => { if (active && saved) setForm({ ...emptySettings, ...saved }); })
      .catch((error) => { if (active) toast.error(error instanceof Error ? error.message : "Não foi possível carregar as configurações."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const update = <K extends keyof PaymentSettings,>(field: K, value: PaymentSettings[K]) => setForm((current) => ({ ...current, [field]: value }));
  const save = async () => {
    if (!form.pix_key.trim() && !form.bank_name.trim() && !form.bank_account.trim()) {
      toast.error("Cadastre ao menos uma chave Pix ou uma conta bancária.");
      return;
    }
    if (form.pix_key.trim() && !form.beneficiary_name.trim()) {
      toast.error("Informe o nome do titular da chave Pix.");
      return;
    }
    setSaving(true);
    try {
      await savePaymentSettings(form);
      toast.success("Dados de recebimento salvos com segurança.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar os dados.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="Configurações de recebimento" actions={<Button size="sm" onClick={save} disabled={saving || loading}><Save className="mr-2 size-4" />{saving ? "Salvando..." : "Salvar configurações"}</Button>}>
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><ShieldCheck className="size-5" /></span>
            <div><h2 className="text-lg font-semibold">Dados de recebimento</h2><p className="mt-1 text-sm text-muted-foreground">Essas informações serão usadas na prévia e no PDF dos chamados faturados. O acesso fica restrito ao Administrador Master.</p></div>
          </div>
        </div>

        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-emerald-500/10 text-emerald-600"><QrCode className="size-5" /></span><div><h2 className="font-semibold">Chave Pix</h2><p className="text-sm text-muted-foreground">O QR Code será gerado automaticamente com o valor total de cada chamado.</p></div></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="pix-type">Tipo de chave</Label><select id="pix-type" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.pix_key_type} onChange={(e) => update("pix_key_type", e.target.value as PaymentSettings["pix_key_type"])}><option value="cpf">CPF</option><option value="cnpj">CNPJ</option><option value="email">E-mail</option><option value="telefone">Telefone</option><option value="aleatoria">Chave aleatória</option></select></div>
            <div className="space-y-1.5"><Label htmlFor="pix-key">Sua chave Pix</Label><Input id="pix-key" value={form.pix_key} onChange={(e) => update("pix_key", e.target.value)} placeholder="Digite sua chave Pix" /></div>
            <div className="space-y-1.5"><Label htmlFor="pix-holder">Nome do titular / beneficiário</Label><Input id="pix-holder" value={form.beneficiary_name} onChange={(e) => update("beneficiary_name", e.target.value)} placeholder="Nome que aparecerá no Pix" /></div>
            <div className="space-y-1.5"><Label htmlFor="pix-city">Cidade do beneficiário</Label><Input id="pix-city" value={form.beneficiary_city} onChange={(e) => update("beneficiary_city", e.target.value)} placeholder="Ex.: SAO PAULO" maxLength={15} /></div>
          </div>
          {form.pix_key.trim() && <div className="mt-5 flex flex-col items-center gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center">
            <div className="rounded-xl bg-white p-2 shadow-sm"><img src={qrUrl} alt="QR Code Pix de demonstração com valor de R$ 150,00" className="size-40" /></div>
            <div className="text-center sm:text-left"><p className="font-semibold">Prévia do QR Code Pix</p><p className="mt-1 text-sm text-muted-foreground">Exemplo com R$ 150,00. No faturamento, o QR Code será gerado com o total real do chamado.</p><p className="mt-2 text-xs text-muted-foreground">O pagamento é feito diretamente na sua conta Pix. O sistema não confirma o recebimento automaticamente.</p></div>
          </div>}
        </section>

        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-blue-500/10 text-blue-600"><Building2 className="size-5" /></span><div><h2 className="font-semibold">Conta bancária</h2><p className="text-sm text-muted-foreground">Dados que serão exibidos como alternativa de pagamento no documento.</p></div></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="bank-name">Banco</Label><Input id="bank-name" value={form.bank_name} onChange={(e) => update("bank_name", e.target.value)} placeholder="Ex.: Banco do Brasil" /></div>
            <div className="space-y-1.5"><Label htmlFor="bank-holder-doc">CPF / CNPJ do titular</Label><Input id="bank-holder-doc" value={form.document_number} onChange={(e) => update("document_number", e.target.value)} placeholder="Documento do titular" /></div>
            <div className="space-y-1.5"><Label htmlFor="bank-branch">Agência</Label><Input id="bank-branch" value={form.bank_branch} onChange={(e) => update("bank_branch", e.target.value)} placeholder="Número da agência" /></div>
            <div className="space-y-1.5"><Label htmlFor="bank-account">Conta</Label><Input id="bank-account" value={form.bank_account} onChange={(e) => update("bank_account", e.target.value)} placeholder="Número da conta e dígito" /></div>
            <div className="space-y-1.5"><Label htmlFor="bank-account-type">Tipo de conta</Label><select id="bank-account-type" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.bank_account_type} onChange={(e) => update("bank_account_type", e.target.value as PaymentSettings["bank_account_type"])}><option value="corrente">Conta corrente</option><option value="poupanca">Conta poupança</option><option value="pagamento">Conta de pagamento</option></select></div>
          </div>
        </section>

        <div className="flex flex-col justify-between gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Banknote className="size-4 shrink-0" /><span>Os dados serão exibidos no faturamento e na prévia/PDF da ordem de serviço.</span></div>
          <Button onClick={save} disabled={saving || loading}><CheckCircle2 className="mr-2 size-4" />{saving ? "Salvando..." : "Salvar dados bancários e Pix"}</Button>
        </div>
        {loading && <p className="text-center text-sm text-muted-foreground">Carregando configurações...</p>}
      </div>
    </AdminShell>
  );
}
