import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/app/admin-shell";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { brl } from "@/lib/billing";
import { uid, useStore } from "@/lib/store";
import type { Pricing } from "@/lib/types";

export const Route = createFileRoute("/admin/precos")({ head: pageHead("Tabela de Preços", "Gerencie valores fixos e serviços adicionais."), component: Precos });

type NumericPricingKey = Exclude<keyof Pricing, "customItems">;

const fields: { k: NumericPricingKey; label: string; hint: string }[] = [
  { k: "dailyRate", label: "Diária (R$)", hint: "Valor cobrado por dia de atendimento." },
  { k: "hourRate", label: "Hora técnica (R$)", hint: "Valor da hora de serviço." },
  { k: "minHours", label: "Hora mínima", hint: "Quantidade mínima cobrada por chamado." },
  { k: "overtimeAfter", label: "Hora extra a partir de", hint: "Limite de horas antes do adicional." },
  { k: "overtimePct", label: "Adicional de hora extra (%)", hint: "Percentual aplicado após o limite." },
];

function Precos() {
  const pricing = useStore((s) => s.pricing);
  const setPricing = useStore((s) => s.setPricing);
  const [f, setF] = useState<Pricing>({ ...pricing, customItems: pricing.customItems ?? [] });
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState("serviço");
  const [editingId, setEditingId] = useState<string | null>(null);
  useEffect(() => setF({ ...pricing, customItems: pricing.customItems ?? [] }), [pricing]);

  const items = f.customItems ?? [];
  const addItem = () => {
    const amount = Number(value);
    if (!name.trim() || !value.trim() || !Number.isFinite(amount) || amount < 0) {
      toast.error("Informe o nome e um preço válido.");
      return;
    }
    const entry = { id: editingId ?? uid(), name: name.trim(), description: description.trim(), value: amount, unit: unit.trim() || "serviço" };
    setF((current) => ({
      ...current,
      customItems: editingId
        ? (current.customItems ?? []).map((item) => item.id === editingId ? entry : item)
        : [...(current.customItems ?? []), entry],
    }));
    setName(""); setDescription(""); setValue(""); setUnit("serviço"); setEditingId(null);
    toast.success(editingId ? "Preço individual atualizado." : "Preço individual adicionado.");
  };
  const editItem = (item: NonNullable<Pricing["customItems"]>[number]) => {
    setEditingId(item.id); setName(item.name); setDescription(item.description ?? "");
    setValue(String(item.value)); setUnit(item.unit ?? "serviço");
  };
  const cancelEdit = () => { setEditingId(null); setName(""); setDescription(""); setValue(""); setUnit("serviço"); };
  const removeItem = (id: string) => setF((current) => ({ ...current, customItems: (current.customItems ?? []).filter((item) => item.id !== id) }));

  return (
    <AdminShell title="Tabela de Preços" actions={<Button size="sm" onClick={() => { setPricing(f); toast.success("Tabela de preços salva com sucesso."); }}><Save className="size-4" /> Salvar alterações</Button>}>
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-5"><h2 className="text-lg font-semibold">Valores padrão de atendimento</h2><p className="mt-1 text-sm text-muted-foreground">Configure as regras usadas no cálculo de mão de obra dos chamados.</p></div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {fields.map((x) => (
              <div key={x.k} className="space-y-2">
                <Label htmlFor={x.k}>{x.label}</Label>
                <Input id={x.k} type="number" min={0} step="0.01" value={Number(f[x.k])} onChange={(e) => setF({ ...f, [x.k]: Math.max(0, Number(e.target.value)) })} />
                <p className="text-xs text-muted-foreground">{x.hint}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-5"><h2 className="text-lg font-semibold">Preços individuais</h2><p className="mt-1 text-sm text-muted-foreground">Cadastre e gerencie cada serviço ou cobrança com seu próprio nome, descrição, valor e unidade.</p></div>
          <div className="grid gap-3 rounded-xl bg-muted/40 p-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="space-y-1.5"><Label>Nome do preço</Label><Input placeholder="Ex.: Instalação" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Descrição</Label><Input placeholder="Detalhes (opcional)" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Valor (R$)</Label><Input type="number" min="0" step="0.01" placeholder="0,00" value={value} onChange={(e) => setValue(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Unidade</Label><Input placeholder="serviço, unidade..." value={unit} onChange={(e) => setUnit(e.target.value)} /></div>
            <div className="flex items-end gap-2"><Button className="w-full" onClick={addItem}>{editingId ? <><Save className="size-4" /> Atualizar preço</> : <><Plus className="size-4" /> Adicionar preço</>}</Button>{editingId && <Button type="button" variant="outline" size="icon" onClick={cancelEdit} aria-label="Cancelar edição"><X className="size-4" /></Button>}</div>
          </div>
          <div className="mt-5 overflow-hidden rounded-xl border">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 bg-muted/50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><span>Serviço / item</span><span>Valor</span><span>Ação</span></div>
            {items.length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">Nenhum preço individual cadastrado. Use o formulário acima para adicionar.</p> : items.map((item) => <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-t px-4 py-3 text-sm"><div className="min-w-0"><p className="truncate font-medium">{item.name}</p><p className="text-xs text-muted-foreground">{item.description || ("Cobrança por " + (item.unit || "serviço"))}</p></div><span className="whitespace-nowrap font-semibold tabular-nums">{brl(item.value)}</span><div className="flex items-center gap-1"><Button size="icon" variant="ghost" aria-label={"Editar " + item.name} onClick={() => editItem(item)}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={"Excluir " + item.name} onClick={() => { removeItem(item.id); if (editingId === item.id) cancelEdit(); }}><Trash2 className="size-4 text-destructive" /></Button></div></div>)}
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <h2 className="mb-4 text-lg font-semibold">Resumo vigente</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Summary label="Diária" value={brl(f.dailyRate)} />
            <Summary label="Hora técnica" value={brl(f.hourRate)} />
            <Summary label="Hora mínima" value={f.minHours + " h"} />
            <Summary label="Hora extra" value={"+" + f.overtimePct + "% após " + f.overtimeAfter + " h"} />
            <Summary label="Preços individuais cadastrados" value={String(items.length)} />
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-muted/40 p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-lg font-semibold">{value}</p></div>;
}
