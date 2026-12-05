import { useMemo, useState } from "react";
import { Building2, Plus, Search, Pencil, Trash2, X, GitBranch, MapPin, Phone, Mail } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/app/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStore, uid } from "@/lib/store";
import type { Company } from "@/lib/types";

const emptyForm = { name: "", document: "", contact: "", phone: "", email: "", address: "", city: "", notes: "", parentId: "" };

export function CompaniesPage() {
  const companies = useStore((s) => s.companies);
  const upsertCompany = useStore((s) => s.upsertCompany);
  const deleteCompany = useStore((s) => s.deleteCompany);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Company | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);

  const filtered = useMemo(() => companies.filter((c) => [c.name, c.document, c.contact, c.city].join(" ").toLowerCase().includes(query.toLowerCase())), [companies, query]);
  const parents = companies.filter((c) => !c.parentId && (filtered.some((item) => item.id === c.id) || companies.some((child) => child.parentId === c.id && filtered.some((item) => item.id === child.id))));
  const subsidiaries = (parentId: string) => filtered.filter((c) => c.parentId === parentId);

  function startNew(parentId = "") {
    setEditing(null);
    setForm({ ...emptyForm, parentId });
    setShowForm(true);
  }
  function startEdit(company: Company) {
    setEditing(company);
    setForm({ name: company.name, document: company.document, contact: company.contact, phone: company.phone, email: company.email, address: company.address, city: company.city, notes: company.notes, parentId: company.parentId ?? "" });
    setShowForm(true);
  }
  function save() {
    if (!form.name.trim()) { toast.error("Informe o nome da empresa."); return; }
    if (form.parentId && form.parentId === editing?.id) { toast.error("Uma empresa não pode ser subempresa dela mesma."); return; }
    const record: Company = { ...form, id: editing?.id ?? uid(), parentId: form.parentId || undefined, active: editing?.active ?? true, createdAt: editing?.createdAt ?? new Date().toISOString() };
    upsertCompany(record);
    setShowForm(false);
    toast.success(editing ? "Cadastro atualizado." : form.parentId ? "Subempresa cadastrada e vinculada." : "Empresa cadastrada.");
  }
  function remove(company: Company) {
    const children = companies.filter((c) => c.parentId === company.id).length;
    const message = children ? `A empresa possui ${children} subempresa(s). Excluir também todos esses vínculos?` : `Excluir o cadastro de "${company.name}"?`;
    if (!window.confirm(message)) return;
    deleteCompany(company.id);
    toast.success("Cadastro removido.");
  }

  const CompanyCard = ({ company, nested = false }: { company: Company; nested?: boolean }) => (
    <div className={`rounded-xl border bg-card p-4 ${nested ? "ml-5 border-dashed bg-muted/30" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Building2 className="size-5" /></div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{company.name}</h3><span className={`rounded-full px-2 py-0.5 text-xs ${company.active ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"}`}>{company.active ? "Ativa" : "Inativa"}</span>{nested && <span className="text-xs text-muted-foreground">Subempresa</span>}</div>
            <p className="mt-1 text-xs text-muted-foreground">{company.document || "Documento não informado"}{company.city ? ` • ${company.city}` : ""}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {company.contact && <span>{company.contact}</span>}
              {company.phone && <span className="inline-flex items-center gap-1"><Phone className="size-3" />{company.phone}</span>}
              {company.email && <span className="inline-flex items-center gap-1"><Mail className="size-3" />{company.email}</span>}
              {company.address && <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{company.address}</span>}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          {!nested && <Button size="sm" variant="outline" onClick={() => startNew(company.id)}><GitBranch className="mr-1 size-4" /> Subempresa</Button>}
          <Button size="icon" variant="ghost" aria-label="Editar empresa" onClick={() => startEdit(company)}><Pencil className="size-4" /></Button>
          <Button size="icon" variant="ghost" aria-label="Excluir empresa" onClick={() => remove(company)}><Trash2 className="size-4 text-destructive" /></Button>
        </div>
      </div>
    </div>
  );

  return (
    <AdminShell title="Empresas" actions={<Button size="sm" onClick={() => startNew()}><Plus className="mr-1 size-4" /> Nova empresa</Button>}>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Empresas principais</p><p className="mt-1 text-2xl font-bold">{companies.filter((c) => !c.parentId).length}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Subempresas vinculadas</p><p className="mt-1 text-2xl font-bold">{companies.filter((c) => !!c.parentId).length}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Cadastros ativos</p><p className="mt-1 text-2xl font-bold">{companies.filter((c) => c.active).length}</p></div>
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
          <label className="space-y-1 text-sm">Cidade / UF<Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Cidade - UF" /></label>
          <label className="space-y-1 text-sm sm:col-span-2">Endereço<Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Rua, número, bairro" /></label>
          <label className="space-y-1 text-sm sm:col-span-2 lg:col-span-3">Observações<Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Informações adicionais (opcional)" /></label>
        </div>
        <div className="mt-4 flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button><Button onClick={save}>Salvar cadastro</Button></div>
      </div>}
      <div className="space-y-3">
        {parents.map((parent) => <div key={parent.id} className="space-y-2"><CompanyCard company={parent} />{subsidiaries(parent.id).map((child) => <CompanyCard key={child.id} company={child} nested />)}</div>)}
        {filtered.filter((c) => c.parentId && !companies.some((p) => p.id === c.parentId)).map((c) => <CompanyCard key={c.id} company={c} nested />)}
        {filtered.length === 0 && <div className="rounded-xl border border-dashed p-10 text-center"><Building2 className="mx-auto size-9 text-muted-foreground" /><h3 className="mt-3 font-semibold">Nenhuma empresa encontrada</h3><p className="mt-1 text-sm text-muted-foreground">Cadastre uma empresa principal e depois adicione suas unidades ou filiais.</p></div>}
      </div>
    </AdminShell>
  );
}
