import { useEffect, useMemo, useState } from "react";
import { Building2, Plus, Search, Pencil, Trash2, X, GitBranch, MapPin, Phone, Mail, Users, Activity, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/app/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStore } from "@/lib/store";
import type { Company } from "@/lib/types";
import { db } from "@/lib/supabase";

const emptyForm = { name: "", document: "", contact: "", phone: "", email: "", address: "", city: "", notes: "", parentId: "" };

export function CompaniesPage() {
  const companies = useStore((s) => s.companies);
  const upsertCompany = useStore((s) => s.upsertCompany);
  const deleteCompany = useStore((s) => s.deleteCompany);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Company | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [cep, setCep] = useState("");
  const [searchingCep, setSearchingCep] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [mainRows, subRows] = await Promise.all([
          db<Array<{ id: string; name: string; cnpj: string | null; contact_name: string | null; email: string | null; phone: string | null; active: boolean; created_at: string; address: string | null; city: string | null }>>("companies", "?select=id,name,cnpj,contact_name,email,phone,active,created_at,address,city&order=name"),
          db<Array<{ id: string; company_id: string; name: string; cnpj: string | null; contact_name: string | null; email: string | null; phone: string | null; active: boolean; created_at: string }>>("suborganizations", "?select=id,company_id,name,cnpj,contact_name,email,phone,active,created_at&order=name"),
        ]);
        if (!active) return;
        const mapped: Company[] = [
          ...mainRows.map((row) => ({ id: row.id, name: row.name, document: row.cnpj ?? "", contact: row.contact_name ?? "", phone: row.phone ?? "", email: row.email ?? "", address: row.address ?? "", city: row.city ?? "", notes: "", active: row.active, createdAt: row.created_at })),
          ...subRows.map((row) => ({ id: row.id, name: row.name, document: row.cnpj ?? "", contact: row.contact_name ?? "", phone: row.phone ?? "", email: row.email ?? "", address: "", city: "", notes: "", parentId: row.company_id, active: row.active, createdAt: row.created_at })),
        ];
        mapped.forEach(upsertCompany);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Não foi possível carregar as empresas.");
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [upsertCompany]);

  const filtered = useMemo(() => companies.filter((c) => [c.name, c.document, c.contact, c.city].join(" ").toLowerCase().includes(query.toLowerCase())), [companies, query]);
  const parents = companies.filter((c) => !c.parentId && (filtered.some((item) => item.id === c.id) || companies.some((child) => child.parentId === c.id && filtered.some((item) => item.id === child.id))));
  const subsidiaries = (parentId: string) => filtered.filter((c) => c.parentId === parentId);

  function startNew(parentId = "") {
    setEditing(null);
    setForm({ ...emptyForm, parentId });
    setCep("");
    setShowForm(true);
  }
  function startEdit(company: Company) {
    setEditing(company);
    setForm({ name: company.name, document: company.document, contact: company.contact, phone: company.phone, email: company.email, address: company.address, city: company.city, notes: company.notes, parentId: company.parentId ?? "" });
    setCep("");
    setShowForm(true);
  }
  async function searchCep(value = cep) {
    const digits = value.replace(/\D/g, "").slice(0, 8);
    if (digits.length !== 8) return;
    setSearchingCep(true);
    try {
      const response = await fetch("https://viacep.com.br/ws/" + digits + "/json/");
      if (!response.ok) throw new Error("Serviço de CEP indisponível.");
      const data = await response.json() as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
      if (data.erro) { toast.error("CEP não encontrado. Confira os números ou preencha o endereço manualmente."); return; }
      const street = [data.logradouro, data.bairro].filter(Boolean).join(", ");
      setForm((current) => ({ ...current, address: street || current.address, city: [data.localidade, data.uf].filter(Boolean).join(" - ") || current.city }));
      toast.success("Endereço preenchido pelo CEP. Você ainda pode editar os campos.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível consultar o CEP."); }
    finally { setSearchingCep(false); }
  }
  async function save() {
    if (!form.name.trim()) { toast.error("Informe o nome da empresa."); return; }
    if (form.parentId && form.parentId === editing?.id) { toast.error("Uma empresa não pode ser subempresa dela mesma."); return; }
    setSaving(true);
    try {
      const values = { name: form.name.trim(), cnpj: form.document || null, contact_name: form.contact || null, email: form.email || null, phone: form.phone || null, active: editing?.active ?? true };
      let saved: Company;
      if (form.parentId) {
        const payload = { ...values, company_id: form.parentId };
        const rows = await db<Array<{ id: string; created_at: string }>>("suborganizations", editing ? `?id=eq.${encodeURIComponent(editing.id)}&select=id,created_at` : "?select=id,created_at", { method: editing ? "PATCH" : "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(payload) });
        const row = rows[0];
        if (!row) throw new Error("O Supabase não retornou o cadastro da subempresa.");
        saved = { ...form, id: row.id, parentId: form.parentId, active: values.active, createdAt: row.created_at };
      } else {
        const payload = { ...values, address: form.address || null, city: form.city || null };
        const rows = await db<Array<{ id: string; created_at: string }>>("companies", editing ? `?id=eq.${encodeURIComponent(editing.id)}&select=id,created_at` : "?select=id,created_at", { method: editing ? "PATCH" : "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(payload) });
        const row = rows[0];
        if (!row) throw new Error("O Supabase não retornou o cadastro da empresa.");
        saved = { ...form, id: row.id, active: values.active, createdAt: row.created_at };
      }
      upsertCompany(saved);
      setShowForm(false);
      toast.success(editing ? "Cadastro atualizado no Supabase." : form.parentId ? "Subempresa cadastrada e vinculada." : "Empresa cadastrada no Supabase.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível salvar no Supabase."); }
    finally { setSaving(false); }
  }
  async function remove(company: Company) {
    const children = companies.filter((c) => c.parentId === company.id).length;
    const message = children ? `A empresa possui ${children} subempresa(s). Excluir também todos esses vínculos?` : `Excluir o cadastro de "${company.name}"?`;
    if (!window.confirm(message)) return;
    try {
      if (company.parentId) await db("suborganizations", `?id=eq.${encodeURIComponent(company.id)}`, { method: "DELETE" });
      else {
        await db("suborganizations", `?company_id=eq.${encodeURIComponent(company.id)}`, { method: "DELETE" });
        await db("companies", `?id=eq.${encodeURIComponent(company.id)}`, { method: "DELETE" });
      }
      deleteCompany(company.id);
      toast.success("Cadastro removido do Supabase.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível excluir."); }
  }

  const CompanyCard = ({ company, nested = false }: { company: Company; nested?: boolean }) => (
    <div className={`group relative rounded-2xl border bg-card p-4 shadow-sm transition-all hover:border-primary/30 hover:shadow-md sm:p-5 ${nested ? "ml-5 border-l-4 border-l-primary/25 bg-muted/20 sm:ml-10" : "border-l-4 border-l-primary"}`}>
      {nested && <div className="absolute -left-6 top-1/2 h-px w-6 bg-border sm:-left-11 sm:w-11" />}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className={`grid size-11 shrink-0 place-items-center rounded-xl ${nested ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`}><Building2 className="size-5" /></div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold tracking-tight">{company.name}</h3><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${company.active ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-muted text-muted-foreground"}`}>{company.active ? "Ativa" : "Inativa"}</span>{nested && <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary">Unidade vinculada</span>}</div>
            <p className="mt-1 text-xs text-muted-foreground">{company.document || "Documento não informado"}{company.city ? ` · ${company.city}` : ""}</p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
              {company.contact && <span className="inline-flex items-center gap-1.5"><Users className="size-3.5" />{company.contact}</span>}
              {company.phone && <span className="inline-flex items-center gap-1.5"><Phone className="size-3.5" />{company.phone}</span>}
              {company.email && <span className="inline-flex items-center gap-1.5"><Mail className="size-3.5" />{company.email}</span>}
              {company.address && <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" />{company.address}</span>}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!nested && companies.some((item) => item.parentId === company.id) && <Button size="icon" variant="outline" className="size-9 rounded-lg" aria-label={collapsed[company.id] !== false ? "Mostrar subempresas" : "Ocultar subempresas"} aria-expanded={collapsed[company.id] === false} title={collapsed[company.id] !== false ? "Mostrar subempresas" : "Ocultar subempresas"} onClick={() => setCollapsed((current) => ({ ...current, [company.id]: !(current[company.id] ?? true) }))}><ChevronDown className={`size-4 transition-transform duration-200 ${collapsed[company.id] !== false ? "-rotate-90" : "rotate-0"}`} /></Button>}
          {!nested && <Button size="sm" variant="outline" className="rounded-lg" onClick={() => startNew(company.id)}><GitBranch className="mr-1.5 size-4" /> Adicionar subempresa</Button>}
          <Button size="icon" variant="ghost" className="rounded-lg" aria-label="Editar empresa" onClick={() => startEdit(company)}><Pencil className="size-4" /></Button>
          <Button size="icon" variant="ghost" className="rounded-lg hover:bg-destructive/10" aria-label="Excluir empresa" onClick={() => remove(company)}><Trash2 className="size-4 text-destructive" /></Button>
        </div>
      </div>
    </div>
  );

  return (
    <AdminShell title="Empresas" actions={<Button size="sm" onClick={() => startNew()}><Plus className="mr-1 size-4" /> Nova empresa</Button>}>
      <div className="mb-6 rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Gestão organizacional</p><h2 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">Empresas e unidades</h2><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Organize sua estrutura empresarial, cadastre filiais e mantenha cada unidade vinculada à sua empresa principal.</p></div><Button onClick={() => startNew()} className="rounded-xl"><Plus className="mr-2 size-4" /> Nova empresa</Button></div>
      </div>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border bg-card p-4 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">Empresas principais</p><Building2 className="size-4 text-primary" /></div><p className="mt-2 text-2xl font-bold tabular-nums">{companies.filter((c) => !c.parentId).length}</p><p className="mt-1 text-xs text-muted-foreground">Organizações cadastradas</p></div>
        <div className="rounded-2xl border bg-card p-4 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">Subempresas</p><GitBranch className="size-4 text-primary" /></div><p className="mt-2 text-2xl font-bold tabular-nums">{companies.filter((c) => !!c.parentId).length}</p><p className="mt-1 text-xs text-muted-foreground">Filiais e unidades vinculadas</p></div>
        <div className="rounded-2xl border bg-card p-4 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">Cadastros ativos</p><Activity className="size-4 text-emerald-600" /></div><p className="mt-2 text-2xl font-bold tabular-nums">{companies.filter((c) => c.active).length}</p><p className="mt-1 text-xs text-muted-foreground">Empresas e unidades ativas</p></div>
      </div>
      <div className="mb-4 flex items-center gap-2 rounded-lg border bg-card px-3"><Search className="size-4 text-muted-foreground" /><Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por empresa, CNPJ, contato ou cidade..." className="border-0 shadow-none focus-visible:ring-0" /></div>
      {showForm && <div className="mb-5 rounded-xl border bg-card p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold">{editing ? "Editar cadastro" : form.parentId ? "Cadastrar subempresa" : "Cadastrar empresa"}</h2><p className="text-sm text-muted-foreground">{form.parentId ? `Vinculada a ${companies.find((c) => c.id === form.parentId)?.name ?? "empresa"}` : "Preencha os dados da organização."}</p></div><Button size="icon" variant="ghost" onClick={() => setShowForm(false)}><X className="size-4" /></Button></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1 text-sm sm:col-span-2 lg:col-span-1">Nome da empresa *<Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Razão social ou nome fantasia" /></label>
          <label className="space-y-1 text-sm">CNPJ / CPF<Input value={form.document} onChange={(e) => setForm({ ...form, document: e.target.value })} placeholder="00.000.000/0000-00" /></label>
          <label className="space-y-1 text-sm">Responsável / contato<Input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} placeholder="Nome do responsável" /></label>
          <label className="space-y-1 text-sm">Telefone<Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="(00) 00000-0000" /></label>
          <label className="space-y-1 text-sm">E-mail<Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="contato@empresa.com.br" /></label>
          <label className="space-y-1 text-sm">CEP<Input value={cep} onChange={(e) => { const value = e.target.value.replace(/\D/g, "").slice(0, 8); setCep(value); if (value.length === 8) void searchCep(value); }} placeholder="00000-000" inputMode="numeric" maxLength={8} />{searchingCep && <span className="text-xs text-muted-foreground">Buscando endereço...</span>}</label>
          <label className="space-y-1 text-sm">Cidade / UF<Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Cidade - UF" /></label>
          <label className="space-y-1 text-sm sm:col-span-2">Endereço<Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Rua, número, bairro" /></label>
          <label className="space-y-1 text-sm sm:col-span-2 lg:col-span-3">Observações<Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Informações adicionais (opcional)" /></label>
        </div>
        <div className="mt-4 flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button><Button onClick={() => void save()} disabled={saving}>{saving ? "Salvando..." : "Salvar cadastro"}</Button></div>
      </div>}
      {loading && <p className="mb-3 text-sm text-muted-foreground">Carregando empresas do Supabase...</p>}
      <div className="space-y-3">
        {parents.map((parent) => <div key={parent.id} className="space-y-2"><CompanyCard company={parent} />{collapsed[parent.id] === false && subsidiaries(parent.id).map((child) => <CompanyCard key={child.id} company={child} nested />)}</div>)}
        {filtered.filter((c) => c.parentId && !companies.some((p) => p.id === c.parentId)).map((c) => <CompanyCard key={c.id} company={c} nested />)}
        {filtered.length === 0 && <div className="rounded-xl border border-dashed p-10 text-center"><Building2 className="mx-auto size-9 text-muted-foreground" /><h3 className="mt-3 font-semibold">Nenhuma empresa encontrada</h3><p className="mt-1 text-sm text-muted-foreground">Cadastre uma empresa principal e depois adicione suas unidades ou filiais.</p></div>}
      </div>
    </AdminShell>
  );
}
