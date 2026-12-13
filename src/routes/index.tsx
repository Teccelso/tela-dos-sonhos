import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, ChartNoAxesCombined, CheckCircle2, ClipboardList, Headset, MessageCircle, ShieldCheck, Users, Wrench } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Link Innova — Gestão inteligente de chamados e serviços" },
      { name: "description", content: "Organize chamados, equipes técnicas, agendas, prazos e indicadores em uma única plataforma." },
      { property: "og:title", content: "Link Innova — Gestão inteligente de serviços" },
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
    <main className="min-h-screen overflow-hidden bg-white text-slate-900">
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-10">
        <a href="/" className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl border border-cyan-200 bg-cyan-50 text-blue-700"><Headset size={22} /></span>
          <span className="text-xl font-bold tracking-tight">Link Innova<span className="text-blue-600">.</span></span>
        </a>
        <nav className="hidden items-center gap-8 text-sm text-slate-600 md:flex">
          <a href="#recursos" className="transition hover:text-blue-600">Recursos</a>
          <a href="#como-funciona" className="transition hover:text-blue-600">A plataforma</a>
        </nav>
        <Link to="/login" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-5 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-600 hover:text-slate-900">
          Entrar no sistema <ArrowRight size={16} />
        </Link>
      </header>

      <section className="relative isolate">
        <div className="pointer-events-none absolute -left-40 top-10 size-[28rem] rounded-full bg-blue-200/50 blur-[120px]" />
        <div className="pointer-events-none absolute right-0 top-0 size-[32rem] rounded-full bg-cyan-100/70 blur-[130px]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-16 lg:grid-cols-[1.02fr_.98fr] lg:px-10 lg:pb-32 lg:pt-24">
          <div>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold tracking-wide text-blue-700">
              <span className="size-2 rounded-full bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,.9)]" /> GESTÃO DE SERVIÇOS EM UM SÓ LUGAR
            </div>
            <h1 className="max-w-2xl text-5xl font-bold leading-[1.08] tracking-tight sm:text-6xl lg:text-[4.35rem]">
              Sua operação mais <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">organizada.</span> Seus resultados mais claros.
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">
              Gerencie chamados, técnicos, agendamentos e indicadores em uma plataforma feita para simplificar a rotina da sua empresa.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link to="/login" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-3 rounded-xl bg-blue-600 px-7 py-4 font-bold text-slate-900 shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5 hover:bg-blue-700">
                Acessar plataforma <ArrowRight size={18} />
              </Link>
              <a href="#recursos" className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-7 py-4 font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50">
                Conhecer recursos
              </a>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-500">
              <span className="flex items-center gap-2"><CheckCircle2 size={16} className="text-blue-600" /> Visão centralizada</span>
              <span className="flex items-center gap-2"><CheckCircle2 size={16} className="text-blue-600" /> Equipe conectada</span>
              <span className="flex items-center gap-2"><CheckCircle2 size={16} className="text-blue-600" /> Mais previsibilidade</span>
            </div>
          </div>

          <div id="como-funciona" className="relative mx-auto w-full max-w-xl">
            <div className="absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-cyan-400/25 to-blue-600/10 blur-2xl" />
            <div className="relative overflow-hidden rounded-[1.7rem] border border-slate-200 bg-white p-2 shadow-2xl shadow-slate-900/15">
              <div className="relative overflow-hidden rounded-[1.25rem]">
                <img
                  src="/linkinnova-dashboard.svg"
                  alt="Prévia ilustrada do painel Link Innova com chamados, indicadores e desempenho da equipe"
                  className="h-[440px] w-full object-cover object-center sm:h-[520px]"
                  loading="eager"
                  fetchPriority="high"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/10" />
                <div className="absolute left-5 top-5 rounded-full border border-white/40 bg-white/90 px-4 py-2 text-xs font-bold tracking-wide text-blue-800 shadow-lg backdrop-blur">
                  DESKINNOVA · GESTÃO DE SERVIÇOS
                </div>
                <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-white/50 bg-white/95 p-4 shadow-xl backdrop-blur sm:bottom-6 sm:left-6 sm:right-6 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Sua operação em tempo real</p>
                      <p className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">Tudo sob controle.</p>
                      <p className="mt-1 text-sm text-slate-600">Chamados, equipe e agenda em um só lugar.</p>
                    </div>
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                      <CheckCircle2 size={23} />
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-5 -right-3 hidden items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xl sm:flex">
              <span className="grid size-9 place-items-center rounded-xl bg-blue-50 text-blue-700"><ClipboardList size={19} /></span>
              <span><strong className="block text-sm text-slate-900">Atendimento organizado</strong><small className="text-xs text-slate-500">Mais agilidade para sua equipe</small></span>
            </div>
          </div>
        </div>
      </section>

      <section id="recursos" className="border-y border-slate-200 bg-slate-50 px-6 py-24 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-blue-600">Recursos da plataforma</p>
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Tudo o que sua equipe precisa para trabalhar melhor</h2>
            <p className="mt-4 leading-7 text-slate-500">Do primeiro chamado ao relatório final, tenha mais clareza e controle em cada etapa do atendimento.</p>
          </div>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({icon:Icon,title,text})=><article key={title} className="group rounded-2xl border border-slate-200 bg-white shadow-sm p-7 transition hover:-translate-y-1 hover:border-cyan-300/30 hover:bg-blue-700/[0.04]"><span className="grid size-12 place-items-center rounded-xl border border-cyan-300/15 bg-blue-50 text-blue-600 transition group-hover:bg-blue-700/15"><Icon size={23}/></span><h3 className="mt-6 text-lg font-bold">{title}</h3><p className="mt-3 text-sm leading-6 text-slate-500">{text}</p></article>)}
          </div>
        </div>
      </section>

      <section id="painel-tecnico" className="overflow-hidden border-y border-slate-200 bg-white px-6 py-24 lg:px-10">
        <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1fr_1.05fr]">
          <div className="order-2 lg:order-1">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-xs font-bold uppercase tracking-wider text-blue-700">
              <Wrench size={15} /> Para sua equipe em campo
            </div>
            <h2 className="max-w-xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl">Painel do Técnico: atendimento organizado, do início à conclusão.</h2>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-600">
              Uma área de trabalho direta para o técnico acompanhar sua própria fila, consultar os dados do atendimento e atualizar o andamento dos chamados, sem perder tempo procurando informações.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><ClipboardList size={19} /></span><div><h3 className="font-bold text-slate-900">Minha fila e agenda</h3><p className="mt-1 text-sm leading-6 text-slate-500">Visualize chamados atribuídos e atendimentos agendados em um só lugar.</p></div></div>
              <div className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cyan-50 text-cyan-700"><CheckCircle2 size={19} /></span><div><h3 className="font-bold text-slate-900">Atualização do atendimento</h3><p className="mt-1 text-sm leading-6 text-slate-500">Inicie, atualize e conclua chamados de acordo com as permissões liberadas.</p></div></div>
              <div className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700"><Users size={19} /></span><div><h3 className="font-bold text-slate-900">Acesso por empresa</h3><p className="mt-1 text-sm leading-6 text-slate-500">Acesso às empresas autorizadas pela administração.</p></div></div>
              <div className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck size={19} /></span><div><h3 className="font-bold text-slate-900">Permissões configuráveis</h3><p className="mt-1 text-sm leading-6 text-slate-500">Cada técnico acessa somente as ações habilitadas para seu perfil.</p></div></div>
            </div>
            <p className="mt-7 text-xs leading-5 text-slate-400">As opções disponíveis podem variar conforme as permissões e empresas configuradas pela administração.</p>
          </div>
          <div className="order-1 lg:order-2">
            <div className="rounded-[1.75rem] border border-slate-200 bg-slate-50 p-2 shadow-2xl shadow-slate-900/10">
              <img src="/linkinnova-painel-tecnico.svg" alt="Prévia ilustrada do Painel do Técnico Link Innova em computador e celular, com fila de chamados e status dos atendimentos" className="h-auto w-full rounded-[1.25rem]" loading="lazy" />
            </div>
            <p className="mt-3 text-center text-xs text-slate-400">Prévia ilustrativa do painel do técnico.</p>
          </div>
        </div>
      </section>

      <section className="px-6 py-20 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-8 rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 to-cyan-50 p-8 sm:p-12 lg:flex-row">
          <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">Pronto para começar?</p><h2 className="mt-3 text-3xl font-bold">Sua gestão pode ser mais simples.</h2><p className="mt-3 text-slate-500">Acesse a plataforma e acompanhe sua operação.</p></div>
          <Link to="/login" target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-3 rounded-xl bg-blue-600 px-7 py-4 font-bold text-white transition hover:bg-blue-700">Entrar no sistema <ArrowRight size={18}/></Link>
        </div>
      </section>
      <footer className="border-t border-slate-200 px-6 py-8 text-center text-xs text-slate-500">© {new Date().getFullYear()} Link Innova. Todos os direitos reservados.</footer>
      <a
        href="https://wa.me/5511948398466?text=Olá%21%20Gostaria%20de%20conhecer%20o%20sistema%20Link Innova."
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Fale com um especialista pelo WhatsApp"
        className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-3 rounded-full bg-[#25D366] px-5 py-3.5 text-sm font-bold text-white shadow-xl shadow-emerald-900/20 transition hover:-translate-y-1 hover:bg-[#1fbd5b] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 sm:bottom-7 sm:right-7"
      >
        <MessageCircle size={22} fill="currentColor" strokeWidth={1.8} />
        <span>Fale com um especialista</span>
      </a>
    </main>
  );
}
