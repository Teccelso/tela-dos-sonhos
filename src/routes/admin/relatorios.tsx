import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/app/admin-shell";
import { PaymentBadge } from "@/components/app/badges";
import { pageHead } from "@/components/app/meta";
import { Button } from "@/components/ui/button";
import { brl, totals } from "@/lib/billing";
import { useStore } from "@/lib/store";
import type { PaymentStatus } from "@/lib/types";

export const Route = createFileRoute("/admin/relatorios")({ head: pageHead("Fechamento", "Detalhamento de cobrança por OS."), component: Relatorios });

function Relatorios() {
  const tickets = useStore((s) => s.tickets);
  const pricing = useStore((s) => s.pricing);
  const update = useStore((s) => s.updateTicket);
  return (
    <AdminShell title="Fechamento e Relatórios" actions={<Button size="sm" variant="outline" onClick={() => window.print()}>Imprimir / PDF</Button>}>
      <div className="space-y-3">
        {tickets.map((t) => {
          const x = totals(t, pricing);
          return (
            <div key={t.id} className="rounded-xl border bg-card p-4 text-sm">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-primary">{t.id}</span><span className="flex-1">{t.client}</span>
                <PaymentBadge p={t.paymentStatus} />
                <select className="no-print rounded-md border bg-background px-2 py-1" value={t.paymentStatus} onChange={(e) => update(t.id, { paymentStatus: e.target.value as PaymentStatus })}>
                  <option value="pendente">Pendente</option><option value="faturado">Faturado</option><option value="pago">Pago</option>
                </select>
              </div>
              {t.priceTableName && <p className="mb-2 text-xs text-muted-foreground">Tabela aplicada: <b>{t.priceTableName}</b></p>}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                <span>Mão de obra ({t.billingMode === "diaria" ? `${x.qty} diária(s)` : `${x.qty} h`}): <b>{brl(x.labor)}</b></span>
                <span>Preços da tabela: <b>{brl(x.services)}</b></span>
                <span>Materiais: <b>{brl(x.materials)}</b></span>
                <span>Pedágios: <b>{brl(x.tolls)}</b></span>
                <span>Estacionamentos: <b>{brl(x.parkings)}</b></span>
                <span>Total: <b className="text-primary">{brl(x.total)}</b></span>
              </div>
            </div>
          );
        })}
      </div>
    </AdminShell>
  );
}
