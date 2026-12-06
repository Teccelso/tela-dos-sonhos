import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, ChartNoAxesCombined, CheckCircle2, ClipboardList, Headset, ShieldCheck, Users, Wrench } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Deskinnova — Gestão inteligente de chamados e serviços" },
      { name: "description", content: "Organize chamados, equipes técnicas, agendas, prazos e indicadores em uma única plataforma." },
      { property: "og:title", content: "Deskinnova — Gestão inteligente de serviços" },
      { property: "og:description", content: "Mais controle para sua operação. Mais agilidade para sua equipe." },
    ],
  }),
  component: LandingPage,
});

const features = [
  { icon: ClipboardList, title: "Chamados organizados", text: "Acompanhe solicitações, prioridades, status e histórico de cada atendimento." },
  { icon: CalendarDays, title: "Agenda integrada", text: "Planeje visitas, distribua atendimentos e acompanhe compromissos da equipe." },
  { icon: Users, title: "Gestão de técnicos", text: "Organize sua equipe, acompanhe atividades e controle os acessos." },
  { icon: ChartNoAxesCombined, title: "Indicadores e relatórios", text: "Visualize desempenho, prazos e resultados para decidir com segurança." },
  { icon: ShieldCheck, title: "Controle e segurança", text: "Tenha informações centralizadas e acesso conforme o perfil de cada usuário." },
  { icon: Wrench, title: "Operação conectada", text: "Reúna informações do atendimento, procedimentos e conclusão em um só lugar." },
];

function LandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#071426] text-white">
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-10">
        <a href="/" className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300"><Headset size={22} /></span>
          <span className="text-xl font-bold tracking-tight">Deskinnova<span className="text-cyan-400">.</span></span>
        </a>
        <nav className="hidden items-center gap-8 text-sm text-slate-300 md:flex">
          <a href="#recursos" className="transition hover:text-cyan-300">Recursos</a>
          <a href="#como-funciona" className="transition hover:text-cyan-300">A plataforma</a>
        </nav>
        <Link to="/login" className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-400/10 px-5 py-2.5 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-400 hover:text-slate-950">
          Entrar no sistema <ArrowRight size={16} />
        </Link>
      </header>

      <section className="relative isolate">
        <div className="pointer-events-none absolute -left-40 top-10 size-[28rem] rounded-full bg-blue-600/20 blur-[120px]" />
        <div className="pointer-events-none absolute right-0 top-0 size-[32rem] rounded-full bg-cyan-500/15 blur-[130px]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-16 lg:grid-cols-[1.02fr_.98fr] lg:px-10 lg:pb-32 lg:pt-24">
          <div>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/[0.08] px-4 py-2 text-xs font-semibold tracking-wide text-cyan-200">
              <span className="size-2 rounded-full bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,.9)]" /> GESTÃO DE SERVIÇOS EM UM SÓ LUGAR
            </div>
            <h1 className="max-w-2xl text-5xl font-bold leading-[1.08] tracking-tight sm:text-6xl lg:text-[4.35rem]">
              Sua operação mais <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">organizada.</span> Seus resultados mais claros.
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-slate-300">
              Gerencie chamados, técnicos, agendamentos e indicadores em uma plataforma feita para simplificar a rotina da sua empresa.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link to="/login" className="inline-flex items-center justify-center gap-3 rounded-xl bg-cyan-400 px-7 py-4 font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:-translate-y-0.5 hover:bg-cyan-300">
                Acessar plataforma <ArrowRight size={18} />
              </Link>
              <a href="#recursos" className="inline-flex items-center justify-center rounded-xl border border-white/15 px-7 py-4 font-semibold text-white transition hover:border-cyan-300/50 hover:bg-white/5">
                Conhecer recursos
              </a>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-400">
              <span className="flex items-center gap-2"><CheckCircle2 size={16} className="text-cyan-400" /> Visão centralizada</span>
              <span className="flex items-center gap-2"><CheckCircle2 size={16} className="text-cyan-400" /> Equipe conectada</span>
              <span className="flex items-center gap-2"><CheckCircle2 size={16} className="text-cyan-400" /> Mais previsibilidade</span>
            </div>
          </div>

          <div id="como-funciona" className="relative mx-auto w-full max-w-xl">
            <div className="absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-cyan-400/20 to-blue-600/10 blur-2xl" />
            <div className="relative rounded-[1.7rem] border border-white/10 bg-[#0c1d33]/95 p-4 shadow-2xl shadow-black/40 backdrop-blur">
              <div className="flex items-center justify-between border-b border-white/10 px-3 pb-4">
                <div className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-rose-400" /><span className="size-2.5 rounded-full bg-amber-300" /><span className="size-2.5 rounded-full bg-emerald-400" /></div>
                <span className="text-xs font-semibold tracking-widest text-slate-400">DESKINNOVA · PAINEL</span>
                <span className="size-7 rounded-lg bg-cyan-300/10" />
              </div>
              <div className="p-3 pt-5">
                <div className="mb-5 flex items-end justify-between"><div><p className="text-sm text-slate-400">Visão geral</p><h2 className="mt-1 text-2xl font-bold">Dashboard</h2></div><span className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300">Este mês</span></div>
                <div className="grid grid-cols-3 gap-3">
                  {[{ label: "Abertos", value: "24", color: "text-sky-300", bar: "bg-sky-400" }, { label: "Em andamento", value: "12", color: "text-amber-300", bar: "bg-amber-400" }, { label: "Concluídos", value: "86", color: "text-emerald-300", bar: "bg-emerald-400" }].map((item) => <div key={item.label} className="rounded-xl border border-white/[0.08] bg-white/[0.035] p-3"><p className="text-[10px] text-slate-400 sm:text-xs">{item.label}</p><p className={`mt-2 text-2xl font-bold ${item.color}`}>{item.value}</p><div className="mt-3 h-1 rounded-full bg-white/10"><div className={`h-1 w-2/3 rounded-full ${item.bar}`} /></div></div>)}
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-[1.25fr_.75fr]">
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.035] p-4">
                    <div className="flex items-center justify-between"><p className="text-sm font-semibold">Atendimentos</p><ChartNoAxesCombined size={17} className="text-cyan-300" /></div>
                    <div className="mt-5 flex h-32 items-end gap-2">{[42,66,50,78,58,90,70,100,64,82,55,92].map((height,i)=><div key={i} className="flex-1 rounded-t-sm bg-gradient-to-t from-blue-600 to-cyan-300 opacity-80" style={{height:`${height}%`}} />)}</div>
                    <div className="mt-2 flex justify-between text-[10px] text-slate-500"><span>Semana 1</span><span>Semana 2</span><span>Semana 3</span><span>Semana 4</span></div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.035] p-4">
                    <p className="text-sm font-semibold">Equipe técnica</p>
                    <div className="mt-5 flex items-center justify-center"><div className="grid size-24 place-items-center rounded-full border-[10px] border-emerald-400/80 border-r-amber-300 border-b-sky-400"><div className="text-center"><p className="text-xl font-bold">08</p><p className="text-[9px] text-slate-400">técnicos</p></div></div></div>
                    <p className="mt-4 text-center text-xs text-slate-400">Acompanhamento da equipe</p>
                  </div>
                </div>
                <div className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.035] p-4">
                  <div className="mb-3 flex items-center justify-between"><p className="text-sm font-semibold">Atividade recente</p><span className="text-xs text-cyan-300">Ver chamados</span></div>
                  {[["#1048","Manutenção preventiva","Em andamento","text-amber-300"],["#1047","Instalação de equipamento","Concluído","text-emerald-300"],["#1046","Suporte técnico","Aberto","text-sky-300"]].map((row)=><div key={row[0]} className="flex items-center gap-3 border-t border-white/[0.06] py-3 first:border-0"><span className="text-xs text-slate-500">{row[0]}</span><span className="flex-1 truncate text-xs text-slate-300">{row[1]}</span><span className={`text-[10px] font-semibold ${row[3]}`}>{row[2]}</span></div>)}
                </div>
              </div>
            </div>
            <div className="absolute -bottom-6 -left-5 hidden items-center gap-3 rounded-2xl border border-white/10 bg-[#10243b] px-4 py-3 shadow-xl sm:flex"><span className="grid size-9 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300"><CheckCircle2 size={19} /></span><span><strong className="block text-sm">Tudo conectado</strong><small className="text-xs text-slate-400">Sua operação em tempo real</small></span></div>
          </div>
        </div>
      </section>

      <section id="recursos" className="border-y border-white/[0.07] bg-[#0a192b] px-6 py-24 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-300">Recursos da plataforma</p>
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Tudo o que sua equipe precisa para trabalhar melhor</h2>
            <p className="mt-4 leading-7 text-slate-400">Do primeiro chamado ao relatório final, tenha mais clareza e controle em cada etapa do atendimento.</p>
          </div>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({icon:Icon,title,text})=><article key={title} className="group rounded-2xl border border-white/[0.08] bg-white/[0.025] p-7 transition hover:-translate-y-1 hover:border-cyan-300/30 hover:bg-cyan-300/[0.04]"><span className="grid size-12 place-items-center rounded-xl border border-cyan-300/15 bg-cyan-300/[0.08] text-cyan-300 transition group-hover:bg-cyan-300/15"><Icon size={23}/></span><h3 className="mt-6 text-lg font-bold">{title}</h3><p className="mt-3 text-sm leading-6 text-slate-400">{text}</p></article>)}
          </div>
        </div>
      </section>

      <section className="px-6 py-20 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-8 rounded-3xl border border-cyan-300/15 bg-gradient-to-r from-blue-950/80 to-cyan-950/40 p-8 sm:p-12 lg:flex-row">
          <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">Pronto para começar?</p><h2 className="mt-3 text-3xl font-bold">Sua gestão pode ser mais simples.</h2><p className="mt-3 text-slate-400">Acesse a plataforma e acompanhe sua operação.</p></div>
          <Link to="/login" className="inline-flex shrink-0 items-center gap-3 rounded-xl bg-cyan-400 px-7 py-4 font-bold text-slate-950 transition hover:bg-cyan-300">Entrar no sistema <ArrowRight size={18}/></Link>
        </div>
      </section>
      <footer className="border-t border-white/[0.07] px-6 py-8 text-center text-xs text-slate-500">© {new Date().getFullYear()} Deskinnova. Todos os direitos reservados.</footer>
    </main>
  );
}
