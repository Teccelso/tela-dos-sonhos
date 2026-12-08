import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpen, Plus, Pencil, Trash2, Search, RefreshCw, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { db } from "@/lib/supabase";
import { useStore } from "@/lib/store";
import { AdminShell } from "@/components/app/admin-shell";
import { TechnicianShell } from "@/components/app/technician-shell";

export const Route = createFileRoute("/procedimentos")({ component: ProceduresPage });
type ProcedureCategory = { id: string; name: string; company_id: string | null; company_name: string | null };
type Procedure = { id: string; title: string; category: string; content: string; company_id?: string | null; company_name?: string | null; created_at: string; updated_at: string };
const isMissingCompanyColumn = (e: unknown) => e instanceof Error && /company_(id|name)/i.test(e.message) && /(schema cache|does not exist|column)/i.test(e.message);
const stripCompany = (payload: Record<string, unknown>) => { const copy = { ...payload }; delete copy['company_id']; delete copy['company_name']; return copy; };
function ProceduresPage() {
  const session = useStore((s) => s.session);
  const companies = useStore((s) => s.companies);
  const mainCompanies = companies.filter((company) => company.active && !company.parentId);
  const [items, setItems] = useState<Procedure[]>([]);\n  const [savedCategories, setSavedCategories] = useState<ProcedureCategory[]>([]);\n  const [newCategory, setNewCategory] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Procedure | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Geral");
  const [content, setContent] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [hideInfo, setHideInfo] = useState(false);
  const load = async () => {
    setLoading(true);
    try {
      let rows: Procedure[] | null;
      try { rows = await db<Procedure[]>("shared_procedures", "?select=id,title,category,content,company_id,company_name,created_at,updated_at&order=updated_at.desc"); }
      catch (e) { if (!isMissingCompanyColumn(e)) throw e; rows = await db<Procedure[]>("shared_procedures", "?select=id,title,category,content,created_at,updated_at&order=updated_at.desc"); }
      setItems(rows || []);\n      try { setSavedCategories(await db<ProcedureCategory[]>("shared_procedure_categories", "?select=id,name,company_id,company_name&order=name.asc") || []); }\n      catch (categoryError) { toast.error(categoryError instanceof Error ? "Não foi possível carregar as categorias cadastradas: " + categoryError.message : "Não foi possível carregar as categorias."); }
    } catch (e) { toast.error(e instanceof Error ? e.message : "Falha ao carregar procedimentos."); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const reset = () => { setEditing(null); setTitle(""); setCategory("Geral"); setContent(""); setCompanyId(""); };
  const save = async () => {
    if (title.trim().length < 2 || !content.trim()) { toast.error("Informe o título e o conteúdo do procedimento."); return; }
    // Envia com o vínculo de empresa; se o banco ainda não tem as colunas company_id/company_name,
    // repete sem elas para o procedimento ser salvo mesmo assim (ficará como geral).
    const send = async (query: string, method: "POST" | "PATCH", payload: Record<string, unknown>) => {
      const run = (body: Record<string, unknown>) => db("shared_procedures", query, { method, headers: { Prefer: "return=minimal" }, body: JSON.stringify(body) });
      try { await run(payload); return false; }
      catch (e) { if (!isMissingCompanyColumn(e)) throw e; await run(stripCompany(payload)); return true; }
    };
    try {
      const base = { title: title.trim(), category: category.trim() || "Geral", content: content.trim(), company_id: companyId || null, company_name: mainCompanies.find((company) => company.id === companyId)?.name ?? null };
      let withoutCompany: boolean;
      if (editing) withoutCompany = await send("?id=eq." + editing.id, "PATCH", { ...base, updated_at: new Date().toISOString() });
      else { const auth = await (await import("@/lib/supabase")).getSession(); withoutCompany = await send("", "POST", { ...base, created_by: auth?.user.id }); }
      toast.success(editing ? "Procedimento atualizado." : "Procedimento criado.");
      if (withoutCompany && companyId) toast.warning("O vínculo com a empresa ainda não está disponível no banco; o procedimento foi salvo como geral.");
      reset(); await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); }
  };
  const remove = async (item: Procedure) => { if (!window.confirm("Excluir o procedimento " + item.title + "?")) return; try { await db("shared_procedures", "?id=eq." + item.id, { method: "DELETE" }); toast.success("Procedimento excluído."); await load(); } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível excluir."); } };
  // Resolve qualquer vínculo antigo de subempresa para a empresa principal.
  const getMainCompany = (id?: string | null) => {
    if (!id) return null;
    let company = companies.find((entry) => entry.id === id);
    const visited = new Set<string>();
    while (company?.parentId && !visited.has(company.id)) {
      visited.add(company.id);
      company = companies.find((entry) => entry.id === company?.parentId);
    }
    return company ?? null;
  };
  const companyLabel = (item: Procedure) => getMainCompany(item.company_id)?.name || item.company_name || "Geral";
  const filtered = items.filter((p) => (p.title + " " + p.category + " " + p.content + " " + companyLabel(p)).toLowerCase().includes(query.toLowerCase()));
  const scopedItems = items.filter((item) => companyId ? getMainCompany(item.company_id)?.id === companyId : !item.company_id);
  const scopedCategories = savedCategories.filter((item) => companyId ? item.company_id === companyId : !item.company_id);\n  const categories = Array.from(new Set([...scopedItems.map((item) => item.category?.trim() || "Geral"), ...scopedCategories.map((item) => item.name)])).sort((a, b) => a.localeCompare(b, "pt-BR"));\n  const createCategory = async () => {\n    const name = newCategory.trim();\n    if (name.length < 2) { toast.error("Informe um nome de categoria com pelo menos 2 caracteres."); return; }\n    if (categories.some((item) => item.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) { toast.error("Essa categoria já existe neste grupo."); return; }\n    try {\n      await db("shared_procedure_categories", "", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ name, company_id: companyId || null, company_name: mainCompanies.find((company) => company.id === companyId)?.name ?? null }) });\n      setCategory(name); setNewCategory(""); toast.success("Categoria cadastrada. Ela já está disponível para os procedimentos."); await load();\n    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível cadastrar a categoria. Confira se a migração do banco foi aplicada."); }\n  };
  const updateCategory = async (oldName: string, nextName: string) => {
    const normalized = nextName.trim();
    if (!normalized || normalized === oldName) return;
    try {
      const targets = scopedItems.filter((item) => (item.category?.trim() || "Geral") === oldName);
      await Promise.all(targets.map((item) => db("shared_procedures", "?id=eq." + item.id, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ category: normalized, updated_at: new Date().toISOString() }) })));\n      const registered = scopedCategories.find((item) => item.name === oldName);\n      if (registered) await db("shared_procedure_categories", "?id=eq." + registered.id, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ name: normalized }) });
      toast.success("Categoria atualizada em " + targets.length + " procedimento(s).");
      await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível atualizar a categoria."); }
  };
  const removeCategory = async (name: string) => {
    const targets = scopedItems.filter((item) => (item.category?.trim() || "Geral") === name);
    if (!window.confirm("Mover " + targets.length + " procedimento(s) da categoria “" + name + "” para “Geral”?")) return;
    try {
      await Promise.all(targets.map((item) => db("shared_procedures", "?id=eq." + item.id, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ category: "Geral", updated_at: new Date().toISOString() }) })));\n      const registered = scopedCategories.find((item) => item.name === name);\n      if (registered) await db("shared_procedure_categories", "?id=eq." + registered.id, { method: "DELETE" });
      toast.success("Categoria removida. Os procedimentos foram mantidos em Geral.");
      await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível remover a categoria."); }
  };
  const groupedProcedures = Array.from(new Set(filtered.map((item) => companyLabel(item)))).sort((a, b) => a.localeCompare(b, "pt-BR")).map((company) => ({
    company,
    categories: Array.from(new Set(filtered.filter((item) => companyLabel(item) === company).map((item) => item.category?.trim() || "Geral"))).sort((a, b) => a.localeCompare(b, "pt-BR")).map((name) => ({
      name,
      items: filtered.filter((item) => companyLabel(item) === company && (item.category?.trim() || "Geral") === name),
    })),
  }));
  if (!session) return <div className="p-8 text-center">Faça login para acessar os procedimentos.</div>;
  const pageContent = <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-muted-foreground">Base compartilhada</p><h1 className="text-2xl font-bold">Procedimentos</h1><p className="text-sm text-muted-foreground">Todos os usuários autenticados podem consultar, criar e editar.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setHideInfo((value) => !value)}>{hideInfo ? "Mostrar informações" : "Ocultar informações"}</Button><Button variant="outline" onClick={() => { window.location.href = session?.role === "tecnico" ? "/tecnico" : "/"; }}><ArrowLeft className="mr-2 size-4"/>Voltar à tela inicial</Button><Button variant="outline" onClick={() => void load()}><RefreshCw className="mr-2 size-4"/>Atualizar</Button></div></div>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="size-5"/> {editing ? "Editar procedimento" : "Novo procedimento"}</CardTitle></CardHeader><CardContent className="space-y-3"><div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label>Título</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Instalação de equipamento"/></div><div className="space-y-1.5"><Label>Categoria</Label><Input list="procedure-categories" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Digite ou escolha uma categoria"/><datalist id="procedure-categories">{categories.map((name) => <option key={name} value={name}/>)}</datalist><p className="text-xs text-muted-foreground">Categorias já cadastradas aparecem como sugestões. Você também pode criar uma nova digitando o nome.</p></div></div><div className="space-y-1.5 sm:col-span-2"><Label>Empresa vinculada</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={companyId} onChange={(e) => setCompanyId(e.target.value)}><option value="">Procedimento geral (todas as empresas)</option>{mainCompanies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select><p className="text-xs text-muted-foreground">As categorias ficam organizadas dentro da empresa principal selecionada. Subempresas não aparecem nesta lista. Se deixar geral, ficará disponível para todas.</p></div><div className="space-y-1.5"><Label>Passo a passo / conteúdo</Label><Textarea rows={5} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Descreva os materiais, etapas, cuidados e testes..."/></div><div className="flex flex-wrap gap-2"><Button onClick={() => void save()}><Plus className="mr-2 size-4"/>{editing ? "Salvar alterações" : "Criar procedimento"}</Button>{editing && <Button variant="outline" onClick={reset}>Cancelar edição</Button>}</div></CardContent></Card>
    <Card><CardHeader><CardTitle>Cadastrar e gerenciar categorias</CardTitle><p className="text-sm text-muted-foreground">{companyId ? "As categorias serão cadastradas para " + (mainCompanies.find((company) => company.id === companyId)?.name || "a empresa selecionada") + "." : "As categorias serão cadastradas para procedimentos gerais, sem empresa vinculada."} Você pode cadastrar categorias antes de criar os procedimentos.</p></CardHeader><CardContent className="space-y-4"><div className="flex flex-col gap-2 sm:flex-row"><Input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Nome da nova categoria" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void createCategory(); } }}/><Button onClick={() => void createCategory()}><Plus className="mr-2 size-4"/>Cadastrar categoria</Button></div>{categories.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma categoria cadastrada neste grupo.</p> : <div className="flex flex-wrap gap-2">{categories.map((name) => <div key={name} className="flex items-center gap-1 rounded-lg border px-2 py-1"><Badge variant="secondary">{name}</Badge><Button size="sm" variant="ghost" aria-label={"Editar categoria " + name} onClick={() => { const value = window.prompt("Novo nome para a categoria:", name); if (value !== null) void updateCategory(name, value); }}><Pencil className="size-3.5"/></Button><Button size="sm" variant="ghost" aria-label={"Remover categoria " + name} onClick={() => void removeCategory(name)}><Trash2 className="size-3.5"/></Button></div>)}</div>}</CardContent></Card>\n    <div className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/><Input className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por título, categoria ou conteúdo..."/></div>
    {loading ? <p className="py-8 text-center text-muted-foreground">Carregando...</p> : filtered.length === 0 ? <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Nenhum procedimento encontrado.</CardContent></Card> : <div className="space-y-6">{groupedProcedures.map((companyGroup) => <section key={companyGroup.company} className="space-y-4 rounded-xl border bg-muted/20 p-4"><div className="flex items-center justify-between border-b pb-3"><div className="flex items-center gap-2"><BookOpen className="size-5 text-primary"/><h2 className="text-xl font-bold">{companyGroup.company}</h2></div><Badge variant="secondary">{companyGroup.categories.reduce((sum, group) => sum + group.items.length, 0)} procedimentos</Badge></div>{companyGroup.categories.map((group) => <div key={group.name} className="space-y-3"><div className="flex items-center justify-between border-b pb-2"><h3 className="text-base font-semibold">{group.name}</h3><Badge variant="outline">{group.items.length} {group.items.length === 1 ? "procedimento" : "procedimentos"}</Badge></div><div className="grid gap-3 md:grid-cols-2">{group.items.map((item) => <Card key={item.id}><CardHeader className="pb-2"><CardTitle className="text-base">{item.title}</CardTitle></CardHeader><CardContent className="space-y-3">{hideInfo ? <p className="text-sm text-muted-foreground italic">Informações ocultas.</p> : <p className="whitespace-pre-wrap text-sm text-muted-foreground">{item.content}</p>}<div className="flex gap-2 border-t pt-3"><Button size="sm" variant="outline" onClick={() => { setEditing(item); setTitle(item.title); setCategory(item.category); setContent(item.content); setCompanyId(getMainCompany(item.company_id)?.id ?? ""); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Pencil className="mr-2 size-4"/>Editar</Button><Button size="sm" variant="ghost" onClick={() => void remove(item)}><Trash2 className="mr-2 size-4"/>Excluir</Button></div></CardContent></Card>)}</div></div>)}</section>)}</div>}
  </main>;
  return session?.role === "adm" ? <AdminShell title="Procedimentos">{pageContent}</AdminShell> : <TechnicianShell title="Procedimentos">{pageContent}</TechnicianShell>;
}
