import { createFileRoute } from "@tanstack/react-router";
import { PackagePlus, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/app/admin-shell";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useStore, uid } from "@/lib/store";
import type { MaterialCatalogItem } from "@/lib/types";

export const Route = createFileRoute("/admin/materiais")({ head: pageHead("Materiais", "Cadastre e mantenha seu catálogo de materiais."), component: Materiais });

function Materiais() {
  const catalog = useStore((s) => s.materialsCatalog);
  const upsert = useStore((s) => s.upsertCatalogMaterial);
  const remove = useStore((s) => s.deleteCatalogMaterial);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MaterialCatalogItem | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [stock, setStock] = useState("0");
  const [price, setPrice] = useState("");
  const [marginPct, setMarginPct] = useState("0");
  const salePrice = Number(price || 0) * (1 + Number(marginPct || 0) / 100);
  const filtered = useMemo(() => catalog.filter((m) => (m.name + " " + (m.code ?? "")).toLowerCase().includes(query.toLowerCase())), [catalog, query]);
  const startNew = () => { setEditing(null); setName(""); setCode(""); setStock("0"); setPrice(""); setMarginPct("0"); setOpen(true); };
  const startEdit = (m: MaterialCatalogItem) => { setEditing(m); setName(m.name); setCode(m.code ?? ""); setStock(m.stock.toString()); setPrice(m.unit.toString()); setMarginPct(String(m.marginPct ?? 0)); setOpen(true); };
  const save = () => {
    const amount = Number(price); const qty = Number(stock);
    const margin = Number(marginPct);
    if (!name.trim() || !price.trim() || !Number.isFinite(amount) || amount < 0 || !Number.isFinite(margin) || margin < 0 || !Number.isFinite(qty) || qty < 0) { toast.error("Preencha nome, preço e estoque com valores válidos."); return; }
    upsert({ id: editing?.id ?? "MAT-" + uid().toUpperCase(), name: name.trim(), code: code.trim(), unit: amount, marginPct: margin, stock: qty });
    toast.success(editing ? "Material atualizado." : "Material cadastrado.");
    setOpen(false);
  };
  const del = (m: MaterialCatalogItem) => { if (window.confirm("Excluir " + m.name + " do catálogo?")) { remove(m.id); toast.success("Material excluído do catálogo."); } };
  return (
    <AdminShell title="Materiais" actions={<Button size="sm" onClick={startNew}><Plus className="size-4" /> Novo material</Button>}>
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between"><div><div className="flex items-center gap-2"><PackagePlus className="size-5 text-primary" /><h2 className="text-lg font-semibold">Catálogo de materiais</h2></div><p className="mt-1 text-sm text-muted-foreground">Cadastre materiais, códigos, preços unitários e quantidade disponível para usar nos chamados.</p></div><div className="grid min-w-36 place-items-center rounded-xl bg-primary/10 px-5 py-3"><span className="text-2xl font-bold text-primary">{catalog.length}</span><span className="text-xs text-muted-foreground">Itens cadastrados</span></div></section>
        <div className="relative max-w-md"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" placeholder="Buscar material ou código..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm"><div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(100px,1fr)_120px_100px_100px] gap-3 bg-muted/50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:grid"><span>Material</span><span>Código</span><span>Preço de venda</span><span>Estoque</span><span>Ações</span></div>
          {filtered.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">Nenhum material cadastrado. Clique em Novo material para começar.</p> : filtered.map((m) => <article key={m.id} className="grid gap-3 border-t px-5 py-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(100px,1fr)_120px_100px_100px] sm:items-center"><div><p className="font-semibold">{m.name}</p><p className="text-xs text-muted-foreground">ID: {m.id}</p></div><p className="text-sm text-muted-foreground">{m.code || "—"}</p><div><p className="text-sm font-semibold tabular-nums">R$ {(m.unit * (1 + (m.marginPct ?? 0) / 100)).toFixed(2).replace(".", ",")}</p><p className="text-xs text-muted-foreground">Custo R$ {m.unit.toFixed(2).replace(".", ",")} · +{m.marginPct ?? 0}%</p></div><p className="text-sm">{m.stock}</p><div className="flex gap-2"><Button size="icon" variant="outline" aria-label="Editar material" onClick={() => startEdit(m)}><Pencil className="size-4" /></Button><Button size="icon" variant="outline" aria-label="Excluir material" onClick={() => del(m)}><Trash2 className="size-4 text-destructive" /></Button></div></article>)}
        </section>
      </div>
      <Dialog open={open} onOpenChange={setOpen}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>{editing ? "Editar material" : "Cadastrar material"}</DialogTitle></DialogHeader><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-1.5 sm:col-span-2"><Label>Nome do material</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Cabo de rede Cat6" /></div><div className="space-y-1.5"><Label>Código / SKU</Label><Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Opcional" /></div><div className="space-y-1.5"><Label>Custo unitário (R$)</Label><Input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0,00" /></div><div className="space-y-1.5"><Label>Acréscimo para lucro (%)</Label><Input type="number" min="0" step="0.01" value={marginPct} onChange={(e) => setMarginPct(e.target.value)} placeholder="Ex.: 30" /><p className="text-xs text-muted-foreground">Preço de venda calculado: R$ {salePrice.toFixed(2).replace(".", ",")}</p></div><div className="space-y-1.5"><Label>Estoque disponível</Label><Input type="number" min="0" step="1" value={stock} onChange={(e) => setStock(e.target.value)} /></div></div><DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button><Button onClick={save}>Salvar material</Button></DialogFooter></DialogContent></Dialog>
    </AdminShell>
  );
}
