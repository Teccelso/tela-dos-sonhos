import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Save, Trash2, X, Table2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/app/admin-shell";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { brl } from "@/lib/billing";
import { uid, useStore } from "@/lib/store";
import type { CustomPrice, PriceTable, Pricing } from "@/lib/types";

export const Route = createFileRoute("/admin/precos")({ head: pageHead("Tabela de Preços", "Crie e gerencie várias tabelas de preços."), component: Precos });

type NumericPricingKey = Exclude<keyof Pricing, "customItems" | "priceTables">;
const fields: { k: NumericPricingKey; label: string; hint: string }[] = [
  { k: "dailyRate", label: "Diária (R$)", hint: "Valor cobrado por dia de atendimento." },
  { k: "hourRate", label: "Hora técnica (R$)", hint: "Valor da hora de serviço." },
  { k: "minHours", label: "Hora mínima", hint: "Quantidade mínima cobrada por chamado." },
  { k: "overtimeAfter", label: "Hora extra a partir de", hint: "Limite de horas antes do adicional." },
  { k: "overtimePct", label: "Adicional de hora extra (%)", hint: "Percentual aplicado após o limite." },
];

function migratePricing(value: Pricing): Pricing {
  const { customItems: legacyItems = [], ...current } = value;
  if (current.priceTables) return current;
  return {
    ...current,
    priceTables: legacyItems.length ? [{ id: uid(), name: "Tabela principal", items: legacyItems }] : [],
  };
}

function Precos() {
  const pricing = useStore((s) => s.pricing);
  const setPricing = useStore((s) => s.setPricing);
  const [f, setF] = useState<Pricing>(() => migratePricing(pricing));
  const [activeId, setActiveId] = useState("");
  const [tableName, setTableName] = useState("");
  const [itemName, setItemName] = useState("");
  const [description, setDescription] = useState("");
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState("serviço");
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => setF(migratePricing(pricing)), [pricing]);
  const tables = f.priceTables ?? [];
  const activeTable = tables.find((table) => table.id === activeId) ?? tables[0];
  const items = activeTable?.items ?? [];
  const totalItems = useMemo(() => tables.reduce((sum, table) => sum + table.items.length, 0), [tables]);

  const updateTables = (next: PriceTable[]) => setF((current) => {
    const { customItems: _legacyItems, ...pricingWithoutLegacyItems } = current;
    return { ...pricingWithoutLegacyItems, priceTables: next };
  });
  const createTable = () => {
    if (!tableName.trim()) { toast.error("Informe o nome da tabela."); return; }
    const table = { id: uid(), name: tableName.trim(), items: [] };
    updateTables([...tables, table]);
    setActiveId(table.id);
    setTableName("");
    toast.success("Tabela criada. Agora adicione os preços.");
  };
  const saveItem = () => {
    const amount = Number(value);
    if (!activeTable) { toast.error("Crie ou selecione uma tabela primeiro."); return; }
    if (!itemName.trim() || !value.trim() || !Number.isFinite(amount) || amount < 0) {
      toast.error("Informe o nome e um valor válido."); return;
    }
    const entry: CustomPrice = { id: editingId ?? uid(), name: itemName.trim(), description: description.trim(), value: amount, unit: unit.trim() || "serviço" };
    updateTables(tables.map((table) => table.id === activeTable.id
      ? { ...table, items: editingId ? table.items.map((item) => item.id === editingId ? entry : item) : [...table.items, entry] }
      : table));
    cancelEdit();
    toast.success(editingId ? "Preço atualizado." : "Preço adicionado à tabela.");
  };
  const editItem = (item: CustomPrice) => {
    setEditingId(item.id); setItemName(item.name); setDescription(item.description ?? "");
    setValue(String(item.value)); setUnit(item.unit ?? "serviço");
  };
  const cancelEdit = () => { setEditingId(null); setItemName(""); setDescription(""); setValue(""); setUnit("serviço"); };
  const removeItem = (id: string) => updateTables(tables.map((table) => table.id === activeTable?.id
    ? { ...table, items: table.items.filter((item) => item.id !== id) } : table));
  const removeTable = (id: string) => {
    const next = tables.filter((table) => table.id !== id);
    updateTables(next);
    if (activeId === id) setActiveId(next[0]?.id ?? "");
    cancelEdit();
  };
  const renameTable = (id: string, name: string) => updateTables(tables.map((table) => table.id === id ? { ...table, name } : table));

  return (
    <AdminShell title="Tabela de Preços" actions={<Button size="sm" onClick={() => { setPricing(migratePricing(f)); toast.success("Tabelas de preços salvas com sucesso."); }}><Save className="size-4" /> Salvar alterações</Button>}>
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-5"><h2 className="text-lg font-semibold">Valores padrão de atendimento</h2><p className="mt-1 text-sm text-muted-foreground">Configure os valores gerais usados no cálculo de mão de obra dos chamados.</p></div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {fields.map((x) => <div key={x.k} className="space-y-2">
              <Label htmlFor={x.k}>{x.label}</Label>
              <Input id={x.k} type="number" min={0} step="0.01" value={Number(f[x.k])} onChange={(e) => setF({ ...f, [x.k]: Math.max(0, Number(e.target.value)) })} />
              <p className="text-xs text-muted-foreground">{x.hint}</p>
            </div>)}
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-5"><h2 className="text-lg font-semibold">Gerenciar tabelas de preços</h2><p className="mt-1 text-sm text-muted-foreground">Crie tabelas separadas para diferentes tipos de serviço, clientes ou contratos. Cada tabela pode ter quantos preços precisar.</p></div>
          <div className="flex flex-col gap-3 rounded-xl bg-muted/40 p-4 sm:flex-row">
            <div className="min-w-0 flex-1 space-y-1.5"><Label htmlFor="new-table">Nome da nova tabela</Label><Input id="new-table" placeholder="Ex.: Tabela de instalação, Contrato mensal..." value={tableName} onChange={(e) => setTableName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") createTable(); }} /></div>
            <div className="flex items-end"><Button className="w-full sm:w-auto" onClick={createTable}><Plus className="size-4" /> Criar tabela</Button></div>
          </div>

          {tables.length > 0 ? <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tables.map((table) => <div key={table.id} className={`rounded-xl border p-4 transition-colors ${activeTable?.id === table.id ? "border-primary bg-primary/5" : "bg-card"}`}>
              <button type="button" className="flex w-full items-center gap-2 text-left" onClick={() => { setActiveId(table.id); cancelEdit(); }}>
                <Table2 className="size-5 shrink-0 text-primary" /><span className="min-w-0 flex-1 truncate font-semibold">{table.name}</span>
                <span className="text-xs text-muted-foreground">{table.items.length} itens</span>
              </button>
              <div className="mt-3 flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => { const nextName = window.prompt("Nome da tabela:", table.name); if (nextName?.trim()) renameTable(table.id, nextName.trim()); }}>Renomear</Button>
                <Button size="icon" variant="ghost" aria-label={"Excluir tabela " + table.name} onClick={() => { if (window.confirm("Excluir a tabela " + table.name + " e todos os seus preços?")) removeTable(table.id); }}><Trash2 className="size-4 text-destructive" /></Button>
              </div>
            </div>)}
          </div> : <div className="mt-5 rounded-xl border border-dashed p-8 text-center"><Table2 className="mx-auto size-8 text-muted-foreground" /><p className="mt-2 font-medium">Nenhuma tabela criada</p><p className="mt-1 text-sm text-muted-foreground">Crie sua primeira tabela acima para começar a cadastrar preços.</p></div>}

          {activeTable && <div className="mt-6 border-t pt-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-base font-semibold">{activeTable.name}</h3><p className="text-sm text-muted-foreground">Adicione e gerencie os serviços e valores desta tabela.</p></div><span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{items.length} preços</span></div>
            <div className="grid gap-3 rounded-xl bg-muted/40 p-4 sm:grid-cols-2 xl:grid-cols-5">
              <div className="space-y-1.5"><Label>Nome do preço</Label><Input placeholder="Ex.: Instalação" value={itemName} onChange={(e) => setItemName(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Descrição</Label><Input placeholder="Detalhes (opcional)" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Valor (R$)</Label><Input type="number" min="0" step="0.01" placeholder="0,00" value={value} onChange={(e) => setValue(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Unidade</Label><Input placeholder="serviço, unidade..." value={unit} onChange={(e) => setUnit(e.target.value)} /></div>
              <div className="flex items-end gap-2"><Button className="w-full" onClick={saveItem}>{editingId ? <><Save className="size-4" /> Atualizar</> : <><Plus className="size-4" /> Adicionar preço</>}</Button>{editingId && <Button type="button" variant="outline" size="icon" onClick={cancelEdit} aria-label="Cancelar edição"><X className="size-4" /></Button>}</div>
            </div>
            <div className="mt-5 overflow-hidden rounded-xl border">
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 bg-muted/50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><span>Serviço / item</span><span>Valor</span><span>Ações</span></div>
              {items.length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">Esta tabela ainda não possui preços cadastrados.</p> : items.map((item) => <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-t px-4 py-3 text-sm">
                <div className="min-w-0"><p className="truncate font-medium">{item.name}</p><p className="text-xs text-muted-foreground">{item.description || ("Cobrança por " + (item.unit || "serviço"))}</p></div>
                <span className="whitespace-nowrap font-semibold tabular-nums">{brl(item.value)}</span>
                <div className="flex items-center gap-1"><Button size="icon" variant="ghost" aria-label={"Editar " + item.name} onClick={() => editItem(item)}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={"Excluir " + item.name} onClick={() => { removeItem(item.id); if (editingId === item.id) cancelEdit(); }}><Trash2 className="size-4 text-destructive" /></Button></div>
              </div>)}
            </div>
          </div>}
        </section>

        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <h2 className="mb-4 text-lg font-semibold">Resumo das tabelas</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Summary label="Tabelas cadastradas" value={String(tables.length)} />
            <Summary label="Preços cadastrados" value={String(totalItems)} />
            <Summary label="Diária padrão" value={brl(f.dailyRate)} />
            <Summary label="Hora técnica padrão" value={brl(f.hourRate)} />
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-muted/40 p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-lg font-semibold">{value}</p></div>;
}
