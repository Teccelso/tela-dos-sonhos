import { createFileRoute } from "@tanstack/react-router";
import {
  Activity,
  AlertTriangle,
  HardDrive,
  Laptop,
  MonitorSmartphone,
  RefreshCw,
  Server,
  ShieldCheck,
  Smartphone,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/app/admin-shell";
import { pageHead } from "@/components/app/meta";
import { Badge } from "@/components/ui/badge";
import { InventoryActions } from "@/components/app/inventory-actions";

export const Route = createFileRoute("/admin/inventario")({
  head: pageHead("Inventário", "Monitoramento de dispositivos e inventário de equipamentos."),
  component: Inventario,
});

type TelemetryPoint = {
  time: string;
  online: number;
  offline: number;
  cpu: number;
  memory: number;
  storage: number;
  devices: number;
};

// Os gráficos começam vazios intencionalmente: só serão preenchidos por telemetria
// autenticada dos agentes, nunca por valores simulados.
const telemetry: TelemetryPoint[] = [];
const platformData: Array<{ name: string; value: number; color: string }> = [];

const chartTooltipStyle = {
  backgroundColor: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "8px",
  color: "hsl(var(--popover-foreground))",
};

function ChartEmpty({ label }: { label: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
      <div className="grid size-10 place-items-center rounded-xl border border-border bg-muted text-muted-foreground">
        <Activity className="size-5" />
      </div>
      <p className="text-sm font-medium text-muted-foreground">Aguardando dados do agente</p>
      <p className="max-w-xs text-center text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function ChartPanel({
  title,
  subtitle,
  children,
  className = "",
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 rounded-xl border border-border bg-card p-4 shadow-lg shadow-black/10 sm:p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-card-foreground">{title}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <Badge className="border-border bg-muted text-muted-foreground" variant="outline">Sem telemetria</Badge>
      </div>
      <div className="relative h-[230px] overflow-hidden rounded-lg border border-border/70 bg-muted/60">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "linear-gradient(to right, color-mix(in oklch, var(--border) 55%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklch, var(--border) 55%, transparent) 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }}
        />
        <div className="absolute inset-0 opacity-60">{children}</div>
        <ChartEmpty label="O gráfico será atualizado quando os dispositivos começarem a sincronizar." />
      </div>
    </section>
  );
}

function Inventario() {
  const metrics = [
    { label: "Dispositivos cadastrados", value: "—", detail: "Total de agentes pareados", icon: Laptop },
    { label: "Online", value: "—", detail: "Com comunicação recente", icon: Wifi },
    { label: "Offline", value: "—", detail: "Sem comunicação", icon: WifiOff },
    { label: "Alertas ativos", value: "—", detail: "Eventos que exigem atenção", icon: AlertTriangle },
  ];

  return (
    <AdminShell title="Inventário de dispositivos">
      <div className="mx-auto max-w-[1600px] space-y-5">\n        <InventoryActions />
        <section className="overflow-hidden rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-xl sm:p-7">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                  <Activity className="size-3.5" /> Monitoramento de ativos
                </span>
                <Badge variant="outline" className="border-warning/30 bg-warning/10 text-warning">
                  Agente ainda não conectado
                </Badge>
              </div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Visão geral do inventário</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                Acompanhe a saúde dos equipamentos, recursos de hardware, disponibilidade e eventos em uma central inspirada no Grafana.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-xl border border-border bg-muted px-4 py-3">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Estado da coleta</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-warning">
                  <span className="size-2 rounded-full bg-warning" /> Aguardando pareamento
                </p>
              </div>
              <div className="grid size-14 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                <Server className="size-7" />
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map((metric) => (
              <article key={metric.label} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-medium text-muted-foreground">{metric.label}</p>
                  <metric.icon className="size-4 text-primary" />
                </div>
                <p className="mt-3 text-3xl font-semibold tabular-nums text-card-foreground">{metric.value}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{metric.detail}</p>
              </article>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div>
            <h3 className="text-base font-semibold">Métricas e desempenho</h3>
            <p className="mt-1 text-xs text-muted-foreground">Painéis preparados para séries temporais dos agentes instalados.</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <RefreshCw className="size-3.5" />
            Atualização automática após conexão
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <ChartPanel title="Disponibilidade dos dispositivos" subtitle="Online e offline ao longo do tempo">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={telemetry}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="var(--muted-foreground)" />
                <YAxis stroke="var(--muted-foreground)" />
                <Tooltip contentStyle={chartTooltipStyle} />
                <Area type="monotone" dataKey="online" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.15} />
                <Area type="monotone" dataKey="offline" stroke="var(--chart-4)" fill="var(--chart-4)" fillOpacity={0.12} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartPanel>

          <ChartPanel title="Dispositivos por sistema operacional" subtitle="Distribuição entre Windows, Android e iOS">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={platformData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={86} paddingAngle={4}>
                  {platformData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={chartTooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </ChartPanel>

          <ChartPanel title="Uso de recursos" subtitle="Processador, memória RAM e armazenamento">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={telemetry}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="var(--muted-foreground)" />
                <YAxis domain={[0, 100]} unit="%" stroke="var(--muted-foreground)" />
                <Tooltip contentStyle={chartTooltipStyle} />
                <Line type="monotone" dataKey="cpu" name="CPU" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="memory" name="Memória" stroke="var(--chart-5)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="storage" name="Disco" stroke="var(--chart-2)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartPanel>

          <ChartPanel title="Sincronizações recebidas" subtitle="Quantidade de atualizações de inventário por período">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={telemetry}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="var(--muted-foreground)" />
                <YAxis allowDecimals={false} stroke="var(--muted-foreground)" />
                <Tooltip contentStyle={chartTooltipStyle} />
                <Bar dataKey="devices" name="Sincronizações" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartPanel>
        </div>

        <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-card-foreground">Inventário por plataforma</h3>
                <p className="mt-1 text-xs text-muted-foreground">Resumo dos equipamentos cadastrados</p>
              </div>
              <MonitorSmartphone className="size-5 text-primary" />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { name: "Windows", detail: "Agente desktop", icon: Laptop },
                { name: "Android", detail: "Aplicativo móvel", icon: Smartphone },
                { name: "iOS", detail: "Aplicativo móvel", icon: MonitorSmartphone },
              ].map((platform) => (
                <div key={platform.name} className="flex items-center gap-3 rounded-lg border border-border bg-muted/60 p-3">
                  <platform.icon className="size-5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-card-foreground">{platform.name}</p>
                    <p className="text-[11px] text-muted-foreground">{platform.detail}</p>
                  </div>
                  <span className="ml-auto text-lg font-semibold text-muted-foreground">—</span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-card-foreground">Alertas e eventos</h3>
                <p className="mt-1 text-xs text-muted-foreground">Falhas, desconexões e uso elevado</p>
              </div>
              <AlertTriangle className="size-5 text-warning" />
            </div>
            <div className="flex min-h-[90px] flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/60 px-4 py-5 text-center">
              <ShieldCheck className="size-6 text-muted-foreground" />
              <p className="mt-2 text-xs font-medium text-muted-foreground">Nenhum evento recebido</p>
              <p className="mt-1 text-[11px] text-muted-foreground">Os alertas aparecerão após a ativação da telemetria.</p>
            </div>
          </section>
        </div>

        <section className="rounded-xl border border-dashed border-border bg-muted/20 px-5 py-7 text-center">
          <div className="mx-auto grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
            <HardDrive className="size-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold">Aguardando o primeiro dispositivo</h3>
          <p className="mx-auto mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">
            Os indicadores, gráficos e alertas serão alimentados pelo inventário real enviado pelos agentes pareados. O painel não utiliza dados demonstrativos.
          </p>
        </section>
      </div>
    </AdminShell>
  );
}
