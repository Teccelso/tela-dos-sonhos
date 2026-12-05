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
type Procedure = { id: string; title: string; category: string; content: string; created_at: string; updated_at: string };
function ProceduresPage() {
  const session = useStore((s) => s.session);
  const [items, setItems] = useState<Procedure[]>([]);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Procedure | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Geral");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const load = async () => { setLoading(true); try { setItems(await db<Procedure[]>("shared_procedures", "?select=id,title,category,content,created_at,updated_at&order=updated_at.desc") || []); } catch (e) { toast.error(e instanceof Error ? e.message : "Falha ao carregar procedimentos."); } finally { setLoading(false); } };
  useEffect(() => { void load(); }, []);
  const reset = () => { setEditing(null); setTitle(""); setCategory("Geral"); setContent(""); };
  const save = async () => {
    if (title.trim().length < 2 || !content.trim()) { toast.error("Informe o título e o conteúdo do procedimento."); return; }
    try {
      if (editing) await db("shared_procedures", "?id=eq." + editing.id, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ title: title.trim(), category: category.trim() || "Geral", content: content.trim(), updated_at: new Date().toISOString() }) });
      else { const auth = await (await import("@/lib/supabase")).getSession(); await db("shared_procedures", "", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ title: title.trim(), category: category.trim() || "Geral", content: content.trim(), created_by: auth?.user.id }) }); }
      toast.success(editing ? "Procedimento atualizado." : "Procedimento criado."); reset(); await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); }
  };
  const remove = async (item: Procedure) => { if (!window.confirm("Excluir o procedimento " + item.title + "?")) return; try { await db("shared_procedures", "?id=eq." + item.id, { method: "DELETE" }); toast.success("Procedimento excluído."); await load(); } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível excluir."); } };
  const filtered = items.filter((p) => (p.title + " " + p.category + " " + p.content).toLowerCase().includes(query.toLowerCase()));
  if (!session) return <div className="p-8 text-center">Faça login para acessar os procedimentos.</div>;
  const pageContent = <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-muted-foreground">Base compartilhada</p><h1 className="text-2xl font-bold">Procedimentos</h1><p className="text-sm text-muted-foreground">Todos os usuários autenticados podem consultar, criar e editar.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { window.location.href = session?.role === "tecnico" ? "/tecnico" : "/"; }}><ArrowLeft className="mr-2 size-4"/>Voltar à tela inicial</Button><Button variant="outline" onClick={() => void load()}><RefreshCw className="mr-2 size-4"/>Atualizar</Button></div></div>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="size-5"/> {editing ? "Editar procedimento" : "Novo procedimento"}</CardTitle></CardHeader><CardContent className="space-y-3"><div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label>Título</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Instalação de equipamento"/></div><div className="space-y-1.5"><Label>Categoria</Label><Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Ex.: Instalação"/></div></div><div className="space-y-1.5"><Label>Passo a passo / conteúdo</Label><Textarea rows={5} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Descreva os materiais, etapas, cuidados e testes..."/></div><div className="flex flex-wrap gap-2"><Button onClick={() => void save()}><Plus className="mr-2 size-4"/>{editing ? "Salvar alterações" : "Criar procedimento"}</Button>{editing && <Button variant="outline" onClick={reset}>Cancelar edição</Button>}</div></CardContent></Card>
    <div className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/><Input className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por título, categoria ou conteúdo..."/></div>
    {loading ? <p className="py-8 text-center text-muted-foreground">Carregando...</p> : filtered.length === 0 ? <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Nenhum procedimento encontrado.</CardContent></Card> : <div className="grid gap-3 md:grid-cols-2">{filtered.map((item) => <Card key={item.id}><CardHeader className="pb-2"><div className="flex items-start justify-between gap-2"><CardTitle className="text-base">{item.title}</CardTitle><Badge variant="secondary">{item.category}</Badge></div></CardHeader><CardContent className="space-y-3"><p className="whitespace-pre-wrap text-sm text-muted-foreground">{item.content}</p><div className="flex gap-2 border-t pt-3"><Button size="sm" variant="outline" onClick={() => { setEditing(item); setTitle(item.title); setCategory(item.category); setContent(item.content); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Pencil className="mr-2 size-4"/>Editar</Button><Button size="sm" variant="ghost" onClick={() => void remove(item)}><Trash2 className="mr-2 size-4"/>Excluir</Button></div></CardContent></Card>)}</div>}
  </main>;
  return session?.role === "adm" ? <AdminShell title="Procedimentos">{pageContent}</AdminShell> : <TechnicianShell title="Procedimentos">{pageContent}</TechnicianShell>;
}
