import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Boxes, CalendarDays, ChartNoAxesCombined, CheckCircle2, ClipboardList, Headset, MessageCircle, ShieldCheck, Users, Wrench } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tela dos Sonhos — Gestão inteligente de chamados" },
      { name: "description", content: "Organize chamados, técnicos, agenda, inventário e indicadores em uma única plataforma." },
      { property: "og:title", content: "Tela dos Sonhos — Gestão inteligente de serviços" },
      { property: "og:description", content: "Mais controle para sua operação. Mais agilidade para sua equipe." },
    ],
  }),
  component: LandingPage,
});

const features = [
  { icon: ClipboardList, title: "Gestão de chamados", text: "Acompanhe solicitações, prioridades, status e histórico de cada atendimento." },
  { icon: CalendarDays, title: "Agenda inteligente", text: "Planeje visitas, organize prazos e acompanhe os compromissos da equipe." },
  { icon: Users, title: "Equipe técnica", text: "Distribua atendimentos e acompanhe a rotina dos técnicos em campo." },
  { icon: ChartNoAxesCombined, title: "Indicadores e relatórios", text: "Tenha uma visão clara da operação para acompanhar resultados e tomar decisões." },
  { icon: Boxes, title: "Inventário de equipamentos", text: "Centralize informações dos equipamentos e acompanhe seu parque tecnológico." },
  { icon: ShieldCheck, title: "Acesso organizado", text: "Mantenha informações centralizadas com permissões conforme o perfil de cada usuário." },
];

function LandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-white text-slate-900">
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-10">
        <a href="/" className="flex items-center gap-3" aria-label="Tela dos Sonhos - início">
          <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-blue-700 to-cyan-500 text-white shadow-lg shadow-blue-900/20"><Headset size={23} /></span>
          <span className="text-xl font-extrabold tracking-tight">Tela dos Sonhos<span className="text-cyan-500">.</span></span>
        </a>
        <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
          <a href="#recursos" className="transition hover:text-blue-700">Recursos</a>
          <a href="#tecnicos" className="transition hover:text-blue-700">Área do técnico</a>
        </nav>
        <Link to="/login" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 shadow-sm transition hover:border-blue-300 hover:text-blue-700 sm:px-5">
          Entrar no sistema <ArrowRight size={16} />
        </Link>
      </header>

      <section className="relative isolate">
        <div className="pointer-events-none absolute -left-40 top-10 size-[30rem] rounded-full bg-blue-200/50 blur-[120px]" />
        <div className="pointer-events-none absolute right-0 top-0 size-[32rem] rounded-full bg-cyan-100/80 blur-[130px]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-14 lg:grid-cols-[.95fr_1.05fr] lg:px-10 lg:pb-28 lg:pt-20">
          <div>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-xs font-bold tracking-wide text-blue-800">
              <span className="size-2 rounded-full bg-cyan-500 shadow-[0_0_12px_rgba(6,182,212,.65)]" /> PLATAFORMA DE GESTÃO DE SERVIÇOS
            </div>
            <h1 className="max-w-2xl text-5xl font-extrabold leading-[1.06] tracking-tight sm:text-6xl lg:text-[4.2rem]">
              Sua operação sob controle. <span className="bg-gradient-to-r from-blue-700 to-cyan-500 bg-clip-text text-transparent">Seu trabalho mais simples.</span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">
              Gerencie chamados, técnicos, agendamentos e equipamentos em um só lugar. Mais organização para sua equipe e mais clareza para sua gestão.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link to="/login" className="inline-flex items-center justify-center gap-3 rounded-xl bg-blue-700 px-7 py-4 font-bold text-white shadow-lg shadow-blue-700/20 transition hover:-translate-y-0.5 hover:bg-blue-800">
                Acessar plataforma <ArrowRight size={18} />
              </Link>
              <a href="#recursos" className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white/80 px-7 py-4 font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50">
                Conhecer recursos
              </a>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-500">
              <span className="flex items-center gap-2"><CheckCircle2 size={16} className="text-cyan-600" /> Gestão centralizada</span>
              <span className="flex items-center gap-2"><CheckCircle2 size={16} className="text-cyan-600" /> Equipe conectada</span>
              <span className="flex items-center gap-2"><CheckCircle2 size={16} className="text-cyan-600" /> Acompanhamento fácil</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-2xl">
            <div className="absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-cyan-400/30 to-blue-700/15 blur-2xl" />
            <div className="relative rounded-[1.7rem] border border-slate-200 bg-white p-3 shadow-2xl shadow-slate-900/15">
              <div className="overflow-hidden rounded-[1.2rem] bg-slate-950">
                <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                  <div className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-rose-400" /><span className="size-2.5 rounded-full bg-amber-300" /><span className="size-2.5 rounded-full bg-emerald-400" /></div>
                  <span className="text-xs font-semibold tracking-wide text-slate-300">TELA DOS SONHOS · PAINEL DE GESTÃO</span>
                  <span className="size-2 rounded-full bg-emerald-400" />
                </div>
                <div className="grid gap-4 p-5 sm:grid-cols-[8.5rem_1fr] sm:p-6">
                  <aside className="hidden space-y-3 rounded-xl bg-white/[0.06] p-3 sm:block">
                    <div className="mb-5 flex items-center gap-2 text-xs font-bold text-white"><span className="grid size-7 place-items-center rounded-lg bg-blue-600"><Headset size={15}/></span> Painel</div>
                    {["Visão geral", "Chamados", "Agenda", "Técnicos", "Inventário"].map((item, i) => <div key={item} className={`rounded-lg px-2 py-2 text-[10px] ${i === 0 ? "bg-blue-600/30 font-bold text-cyan-200" : "text-slate-400"}`}>{item}</div>)}
                  </aside>
                  <div className="min-w-0">
                    <div className="mb-5 flex items-center justify-between gap-2"><div><p className="text-xs text-slate-400">Visão geral</p><h2 className="mt-1 text-lg font-bold text-white sm:text-xl">Resumo da operação</h2></div><span className="rounded-lg border border-white/10 px-3 py-2 text-[10px] text-slate-300">Este mês</span></div>
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                      {[{label:"Abertos",value:"24",color:"text-cyan-300"},{label:"Em andamento",value:"08",color:"text-amber-300"},{label:"Concluídos",value:"126",color:"text-emerald-300"},{label:"Técnicos",value:"12",color:"text-violet-300"}].map((item)=><div key={item.label} className="rounded-xl border border-white/10 bg-white/[0.06] p-3"><p className="text-[10px] text-slate-400">{item.label}</p><p className={`mt-2 text-2xl font-extrabold ${item.color}`}>{item.value}</p><div className="mt-2 h-1 rounded-full bg-white/10"><div className="h-1 w-2/3 rounded-full bg-current opacity-70"/></div></div>)}
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-[1.3fr_.7fr]">
                      <div className="rounded-xl border border-white/10 bg-white/[0.06] p-4"><div className="flex items-center justify-between"><p className="text-xs font-bold text-white">Atendimentos da semana</p><ChartNoAxesCombined size={16} className="text-cyan-300"/></div><div className="mt-5 flex h-28 items-end gap-2">{[42,68,51,85,62,96,74].map((height,i)=><div key={i} className="flex flex-1 flex-col items-center gap-2"><div className="w-full rounded-t-md bg-gradient-to-t from-blue-700 to-cyan-400" style={{height:`${height}%`}}/><span className="text-[9px] text-slate-500">{["S","T","Q","Q","S","S","D"][i]}</span></div>)}</div></div>
                      <div className="rounded-xl border border-white/10 bg-white/[0.06] p-4"><p className="text-xs font-bold text-white">Status recentes</p><div className="mt-4 space-y-4">{[["Aberto","bg-cyan-400"],["Pendente cliente","bg-amber-300"],["Resolvido","bg-emerald-400"]].map(([label,color])=><div key={label} className="flex items-center gap-2"><span className={`size-2 rounded-full ${color}`}/><span className="text-[10px] text-slate-300">{label}</span></div>)}</div></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-5 -right-2 hidden items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xl sm:flex">
              <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><CheckCircle2 size={21}/></span>
              <span><strong className="block text-sm text-slate-900">Tudo conectado</strong><small className="text-xs text-slate-500">Informações em um só lugar</small></span>
            </div>
          </div>
        </div>
      </section>

      <section id="recursos" className="border-y border-slate-200 bg-slate-50 px-6 py-24 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-blue-700">Recursos da plataforma</p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Tudo conectado para sua empresa avançar</h2>
            <p className="mt-4 leading-7 text-slate-500">Do primeiro chamado ao acompanhamento dos equipamentos, tenha mais clareza em cada etapa da operação.</p>
          </div>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({icon:Icon,title,text})=><article key={title} className="group rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition duration-300 hover:-translate-y-1.5 hover:border-cyan-300 hover:shadow-xl hover:shadow-blue-900/5"><span className="grid size-12 place-items-center rounded-xl bg-gradient-to-br from-blue-50 to-cyan-50 text-blue-700 ring-1 ring-blue-100 transition group-hover:from-blue-700 group-hover:to-cyan-500 group-hover:text-white"><Icon size={23}/></span><h3 className="mt-6 text-lg font-bold">{title}</h3><p className="mt-3 text-sm leading-6 text-slate-500">{text}</p></article>)}
          </div>
        </div>
      </section>

      <section id="tecnicos" className="overflow-hidden bg-white px-6 py-24 lg:px-10">
        <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1fr_1fr]">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-xs font-bold uppercase tracking-wider text-blue-800"><Wrench size={15}/> Para sua equipe em campo</div>
            <h2 className="max-w-xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">O técnico tem tudo o que precisa para atender melhor.</h2>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-600">Uma área de trabalho simples e objetiva para acompanhar a própria fila, consultar informações do atendimento, abrir rotas e atualizar o andamento dos chamados.</p>
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              <div className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><ClipboardList size={19}/></span><div><h3 className="font-bold">Minha fila e agenda</h3><p className="mt-1 text-sm leading-6 text-slate-500">Chamados atribuídos e visitas organizadas.</p></div></div>
              <div className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cyan-50 text-cyan-700"><CheckCircle2 size={19}/></span><div><h3 className="font-bold">Status do atendimento</h3><p className="mt-1 text-sm leading-6 text-slate-500">Atualização clara de cada etapa do serviço.</p></div></div>
              <div className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700"><Users size={19}/></span><div><h3 className="font-bold">Acesso por perfil</h3><p className="mt-1 text-sm leading-6 text-slate-500">Cada usuário visualiza o que está autorizado.</p></div></div>
              <div className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck size={19}/></span><div><h3 className="font-bold">Mais mobilidade</h3><p className="mt-1 text-sm leading-6 text-slate-500">Informações úteis também no celular.</p></div></div>
            </div>
          </div>
          <div className="relative rounded-[2rem] border border-slate-200 bg-gradient-to-br from-slate-950 to-blue-950 p-6 shadow-2xl shadow-blue-950/15 sm:p-8">
            <div className="absolute right-8 top-8 size-32 rounded-full bg-cyan-400/20 blur-3xl"/>
            <div className="relative rounded-2xl border border-white/10 bg-white/[0.07] p-5 backdrop-blur">
              <div className="flex items-center justify-between border-b border-white/10 pb-4"><div><p className="text-xs text-slate-400">Painel do técnico</p><h3 className="mt-1 text-xl font-bold text-white">Minha fila</h3></div><span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-300">Online</span></div>
              <div className="mt-5 space-y-3">
                {[{id:"OS-1048",title:"Manutenção de equipamento",status:"Pendente cliente",tone:"bg-amber-300/15 text-amber-200"},{id:"OS-1049",title:"Suporte técnico",status:"Em andamento",tone:"bg-cyan-300/15 text-cyan-200"},{id:"OS-1050",title:"Verificação de rede",status:"Agendado",tone:"bg-violet-300/15 text-violet-200"}].map(item=><div key={item.id} className="rounded-xl border border-white/10 bg-slate-900/50 p-4"><div className="flex items-center justify-between gap-3"><span className="text-[10px] font-bold tracking-wider text-cyan-300">{item.id}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${item.tone}`}>{item.status}</span></div><p className="mt-2 text-sm font-semibold text-white">{item.title}</p></div>)}
              </div>
              <div className="mt-5 flex items-center gap-2 text-xs text-slate-400"><CheckCircle2 size={15} className="text-emerald-300"/> Exemplo ilustrativo da experiência do técnico</div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-6 pb-24 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-8 rounded-3xl bg-gradient-to-r from-blue-800 via-blue-700 to-cyan-600 p-8 text-white shadow-xl shadow-blue-900/15 sm:p-12 lg:flex-row">
          <div><p className="text-xs font-extrabold uppercase tracking-[0.2em] text-cyan-100">Sua operação em outro nível</p><h2 className="mt-3 text-3xl font-extrabold">Pronto para organizar sua gestão?</h2><p className="mt-3 text-blue-100">Entre na plataforma e acompanhe sua operação em um só lugar.</p></div>
          <Link to="/login" className="inline-flex shrink-0 items-center gap-3 rounded-xl bg-white px-7 py-4 font-bold text-blue-800 shadow-lg transition hover:-translate-y-0.5 hover:bg-blue-50">Entrar no sistema <ArrowRight size={18}/></Link>
        </div>
      </section>
      <footer className="border-t border-slate-200 px-6 py-8 text-center text-xs text-slate-500">© {new Date().getFullYear()} Tela dos Sonhos. Todos os direitos reservados.</footer>
      <a href="https://wa.me/5511948398466?text=Ol%C3%A1%21%20Gostaria%20de%20conhecer%20o%20sistema%20Tela%20dos%20Sonhos." target="_blank" rel="noopener noreferrer" aria-label="Fale com um especialista pelo WhatsApp" className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-3 rounded-full bg-[#25D366] px-5 py-3.5 text-sm font-bold text-white shadow-xl shadow-emerald-900/20 transition hover:-translate-y-1 hover:bg-[#1fbd5b] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 sm:bottom-7 sm:right-7">
        <MessageCircle size={22} fill="currentColor" strokeWidth={1.8}/><span>Fale com um especialista</span>
      </a>
    </main>
  );
}
