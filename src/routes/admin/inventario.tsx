import { createFileRoute } from "@tanstack/react-router";
import { Activity, Laptop, MonitorSmartphone, RefreshCw, ShieldCheck, Smartphone, Wifi, WifiOff } from "lucide-react";
import { AdminShell } from "@/components/app/admin-shell";
import { pageHead } from "@/components/app/meta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/inventario")({
  head: pageHead("Inventário", "Dispositivos vinculados e inventário de equipamentos."),
  component: Inventario,
});

const platforms = [
  { name: "Windows", detail: "Agente de computador", icon: Laptop },
  { name: "Android", detail: "Aplicativo móvel", icon: Smartphone },
  { name: "iOS", detail: "Aplicativo móvel", icon: MonitorSmartphone },
];

function Inventario() {
  return (
    <AdminShell title="Inventário de dispositivos">
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-card p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheck className="size-5 text-primary" />
                <Badge variant="outline">Central de dispositivos</Badge>
              </div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Inventário inteligente Deskinnova</h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
                Organize os equipamentos das empresas, acompanhe a comunicação dos agentes e abra chamados a partir do próprio dispositivo.
              </p>
            </div>
            <div className="flex size-20 shrink-0 items-center justify-center self-start rounded-2xl bg-primary/10 text-primary md:self-center">
              <Activity className="size-10" />
            </div>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Dispositivos cadastrados", value: "—", icon: Laptop, note: "Aguardando conexão do agente" },
            { label: "Online agora", value: "—", icon: Wifi, note: "Status após primeiro pareamento" },
            { label: "Sem comunicação", value: "—", icon: WifiOff, note: "Monitoramento ainda não ativado" },
          ].map((item) => (
            <article key={item.label} className="rounded-xl border bg-card p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
                <item.icon className="size-5 text-primary" />
              </div>
              <p className="mt-3 text-3xl font-bold tabular-nums">{item.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{item.note}</p>
            </article>
          ))}
        </section>

        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-semibold">Dispositivos por plataforma</h3>
              <p className="mt-1 text-sm text-muted-foreground">Plataformas previstas para o agente Deskinnova.</p>
            </div>
            <Button variant="outline" size="sm" disabled>
              <RefreshCw className="size-4" /> Atualizar inventário
            </Button>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {platforms.map((platform) => (
              <div key={platform.name} className="flex items-center gap-3 rounded-xl border p-4">
                <div className="grid size-11 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
                  <platform.icon className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{platform.name}</p>
                  <p className="text-xs text-muted-foreground">{platform.detail}</p>
                </div>
                <Badge variant="secondary">Em preparação</Badge>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-dashed bg-muted/20 px-5 py-10 text-center sm:px-8">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Laptop className="size-7" />
          </div>
          <h3 className="mt-4 text-lg font-semibold">Nenhum dispositivo sincronizado</h3>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            A lista será preenchida automaticamente depois que o serviço seguro de pareamento, inventário e sincronização estiver conectado ao banco de dados.
          </p>
          <div className="mx-auto mt-5 max-w-2xl rounded-lg border bg-card p-4 text-left">
            <p className="text-sm font-semibold">Próxima etapa técnica</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Criar o vínculo seguro por empresa, credenciais individuais dos dispositivos, histórico de inventário e revogação de acesso. Nenhum dado fictício é exibido nesta tela.
            </p>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
