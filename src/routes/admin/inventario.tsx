import { createFileRoute } from "@tanstack/react-router";
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpRight,
  Cpu,
  HardDrive,
  Laptop,
  MemoryStick,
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
import { AdminShell } from "@/components/app/admin-shell";
import { pageHead } from "@/components/app/meta";
import { Badge } from "@/components/ui/badge";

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
  backgroundColor: "#111827",
  border: "1px solid #334155",
  borderRadius: "8px",
  color: "#e2e8f0",
};

function ChartEmpty({ label }: { label: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
      <div className="grid size-10 place-items-center rounded-xl border border-slate-700 bg-slate-800/80 text-slate-400">
        <Activity className="size-5" />
      </div>
      <p className="text-sm font-medium text-slate-300">Aguardando dados do agente</p>
      <p className="max-w-xs text-center text-xs text-slate-500">{label}</p>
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
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 rounded-xl border border-slate-700/80 bg-[#182230] p-4 shadow-lg shadow-black/10 sm:p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
          <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
        </div>
        <Badge className="border-slate-600 bg-slate-800 text-slate-300" variant="outline">Sem telemetria</Badge>
      </div>
      <div className="relative h-[230px] overflow-hidden rounded-lg border border-slate-700/60 bg-[#141e2b]">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "linear-gradient(rgba(100,116,139,.16) 1px, transparent 1px), linear-gradient(90deg, rgba(100,116,139,.16) 1px, transparent 1px)",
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
      <div className="mx-auto max-w-[1600px] space-y-5">
        <section className="overflow-hidden rounded-2xl border border-slate-700 bg-[#111827] p-5 text-slate-100 shadow-xl sm:p-7">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-300">
                  <Activity className="size-3.5" /> Monitoramento de ativos
                </span>
                <Badge variant="outline" className="border-amber-400/30 bg-amber-400/10 text-amber-300">
                  Agente ainda não conectado
                </Badge>
              </div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Visão geral do inventário</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
                Acompanhe a saúde dos equipamentos, recursos de hardware, disponibilidade e eventos em uma central inspirada no Grafana.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-3">
                <p className="text-[11px] uppercase tracking-wider text-slate-500">Estado da coleta</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-amber-300">
                  <span className="size-2 rounded-full bg-amber-400" /> Aguardando pareamento
                </p>
              </div>
              <div className="grid size-14 place-items-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
                <Server className="size-7" />
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map((metric) => (
              <article key={metric.label} className="rounded-xl border border-slate-700 bg-[#182230] p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-medium text-slate-400">{metric.label}</p>
                  <metric.icon className="size-4 text-cyan-300" />
                </div>
                <p className="mt-3 text-3xl font-semibold tabular-nums text-slate-100">{metric.value}</p>
                <p className="mt-1 text-[11px] text-slate-500">{metric.detail}</p>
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
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="#64748b" />
                <YAxis stroke="#64748b" />
                <Tooltip contentStyle={chartTooltipStyle} />
                <Area type="monotone" dataKey="online" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.15} />
                <Area type="monotone" dataKey="offline" stroke="#fb7185" fill="#fb7185" fillOpacity={0.12} />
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
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="#64748b" />
                <YAxis domain={[0, 100]} unit="%" stroke="#64748b" />
                <Tooltip contentStyle={chartTooltipStyle} />
                <Line type="monotone" dataKey="cpu" name="CPU" stroke="#38bdf8" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="memory" name="Memória" stroke="#a78bfa" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="storage" name="Disco" stroke="#34d399" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartPanel>

          <ChartPanel title="Sincronizações recebidas" subtitle="Quantidade de atualizações de inventário por período">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={telemetry}>
                <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="#64748b" />
                <YAxis allowDecimals={false} stroke="#64748b" />
                <Tooltip contentStyle={chartTooltipStyle} />
                <Bar dataKey="devices" name="Sincronizações" fill="#22d3ee" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartPanel>
        </div>

        <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <section className="rounded-xl border border-slate-700 bg-[#182230] p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">Inventário por plataforma</h3>
                <p className="mt-1 text-xs text-slate-400">Resumo dos equipamentos cadastrados</p>
              </div>
              <MonitorSmartphone className="size-5 text-cyan-300" />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { name: "Windows", detail: "Agente desktop", icon: Laptop },
                { name: "Android", detail: "Aplicativo móvel", icon: Smartphone },
                { name: "iOS", detail: "Aplicativo móvel", icon: MonitorSmartphone },
              ].map((platform) => (
                <div key={platform.name} className="flex items-center gap-3 rounded-lg border border-slate-700 bg-[#141e2b] p-3">
                  <platform.icon className="size-5 shrink-0 text-slate-400" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-200">{platform.name}</p>
                    <p className="text-[11px] text-slate-500">{platform.detail}</p>
                  </div>
                  <span className="ml-auto text-lg font-semibold text-slate-500">—</span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-slate-700 bg-[#182230] p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">Alertas e eventos</h3>
                <p className="mt-1 text-xs text-slate-400">Falhas, desconexões e uso elevado</p>
              </div>
              <AlertTriangle className="size-5 text-amber-300" />
            </div>
            <div className="flex min-h-[90px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-700 bg-[#141e2b] px-4 py-5 text-center">
              <ShieldCheck className="size-6 text-slate-500" />
              <p className="mt-2 text-xs font-medium text-slate-300">Nenhum evento recebido</p>
              <p className="mt-1 text-[11px] text-slate-500">Os alertas aparecerão após a ativação da telemetria.</p>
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
