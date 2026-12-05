import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/app/admin-shell";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { brl } from "@/lib/billing";
import { useStore } from "@/lib/store";
import type { Pricing } from "@/lib/types";

export const Route = createFileRoute("/admin/precos")({ head: pageHead("Tabela de Preços", "Valores de diária, hora técnica e regras de cobrança."), component: Precos });

const fields: { k: keyof Pricing; label: string; hint: string }[] = [
  { k: "dailyRate", label: "Valor da Diária (R$)", hint: "Cobrado por dia de atendimento" },
  { k: "hourRate", label: "Valor da Hora Técnica (R$)", hint: "Cobrado por hora trabalhada" },
  { k: "minHours", label: "Hora mínima (h)", hint: "Mínimo cobrado por chamado em modalidade por hora" },
  { k: "overtimeAfter", label: "Hora extra a partir de (h)", hint: "Horas acima deste limite recebem adicional" },
  { k: "overtimePct", label: "Adicional de hora extra (%)", hint: "Percentual sobre o valor da hora" },
];

function Precos() {
  const pricing = useStore((s) => s.pricing);
  const setPricing = useStore((s) => s.setPricing);
  const [f, setF] = useState(pricing);
  useEffect(() => setF(pricing), [pricing]);
  return (
    <AdminShell title="Tabela de Preços / Regras">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="rounded-xl border bg-card p-5">
          <div className="grid gap-5 sm:grid-cols-2">
            {fields.map((x) => (
              <div key={x.k} className="space-y-1.5">
                <Label htmlFor={x.k}>{x.label}</Label>
                <Input id={x.k} type="number" min={0} step="0.01" value={f[x.k]} onChange={(e) => setF({ ...f, [x.k]: Math.max(0, Number(e.target.value)) })} />
                <p className="text-xs text-muted-foreground">{x.hint}</p>
              </div>
            ))}
          </div>
          <Button className="mt-6" onClick={() => { setPricing(f); toast.success("Tabela de preços salva"); }}>Salvar regras</Button>
        </div>
        <div className="h-fit rounded-xl border bg-card p-5 text-sm">
          <h3 className="mb-3 font-semibold">Resumo vigente</h3>
          <dl className="space-y-2">
            <Row l="Diária" v={brl(pricing.dailyRate)} />
            <Row l="Hora técnica" v={brl(pricing.hourRate)} />
            <Row l="Hora mínima" v={`${pricing.minHours} h`} />
            <Row l="Hora extra" v={`+${pricing.overtimePct}% após ${pricing.overtimeAfter} h`} />
          </dl>
        </div>
      </div>
    </AdminShell>
  );
}
const Row = ({ l, v }: { l: string; v: string }) => <div className="flex justify-between gap-2"><dt className="text-muted-foreground">{l}</dt><dd className="font-medium">{v}</dd></div>;
