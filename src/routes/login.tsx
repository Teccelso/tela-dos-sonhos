import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ArrowRight, BookOpen, ChartNoAxesCombined, Eye, EyeOff, Headset, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { useStore } from "@/lib/store";
import { getSession, getTechnicianAccess, isMaster, signIn, signOut, sendPasswordReset, restoreRecoverySessionFromUrl, updatePassword } from "@/lib/supabase";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Entrar — Link Innova" }, { name: "description", content: "Acesse sua conta Link Innova." }] }),
  component: Login,
});

function Login() {
  const login = useStore((s) => s.login);
  const upsertTechnician = useStore((s) => s.upsertTechnician);
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => { if (restoreRecoverySessionFromUrl()) setRecoveryMode(true); }, []);

  async function handlePasswordReset() {
    if (!email.trim()) { toast.error("Informe seu e-mail para receber o link de redefinição."); return; }
    setLoading(true);
    try {
      await sendPasswordReset(email.trim(), window.location.origin + "/login");
      toast.success("Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.");
      setResetMode(false);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível enviar o link."); }
    finally { setLoading(false); }
  }

  async function handleNewPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword.length < 8) { toast.error("A nova senha deve ter pelo menos 8 caracteres."); return; }
    setLoading(true);
    try { await updatePassword(newPassword); setRecoveryMode(false); setNewPassword(""); toast.success("Senha redefinida. Entre com sua nova senha."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível redefinir a senha."); }
    finally { setLoading(false); }
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) { toast.error("Informe e-mail e senha."); return; }
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      const verified = await getSession();
      if (!verified) throw new Error("Não foi possível validar a sessão. Entre novamente.");
      if (await isMaster(verified)) {
        login({ role: "adm" });
        toast.success("Acesso autorizado.");
        await navigate({ to: "/admin" });
        return;
      }
      const technician = await getTechnicianAccess(verified);
      if (!technician) throw new Error("Esta conta não está cadastrada como técnico. Verifique o e-mail ou fale com o administrador.");
      upsertTechnician({ id: technician.id, name: technician.name, email: technician.email, phone: technician.phone });
      login({ role: "tecnico", technicianId: technician.id, technicianName: technician.name, technicianEmail: technician.email });
      toast.success("Acesso do técnico autorizado.");
      await navigate({ to: "/tecnico" });
    } catch (error) {
      await signOut();
      login(null);
      toast.error(error instanceof Error ? error.message : "Não foi possível entrar.");
    } finally { setLoading(false); }
  }

  const features = [
    { icon: Headset, title: "Atendimento organizado", description: "Chamados e equipe em um só lugar" },
    { icon: ChartNoAxesCombined, title: "Desempenho em tempo real", description: "Acompanhe indicadores e resultados" },
    { icon: BookOpen, title: "Base de conhecimento", description: "Informações sempre à mão" },
    { icon: ShieldCheck, title: "Segurança e controle", description: "Acesso protegido para sua operação" },
  ];

  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#071426] text-slate-100">\n      <div className="pointer-events-none absolute inset-0 -z-0 overflow-hidden"><div className="absolute -left-40 top-0 size-[34rem] rounded-full bg-blue-600/20 blur-[130px]" /><div className="absolute -bottom-40 right-0 size-[34rem] rounded-full bg-cyan-500/10 blur-[140px]" /><div className="absolute inset-0 opacity-[0.035] [background-image:linear-gradient(rgba(255,255,255,.8)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.8)_1px,transparent_1px)] [background-size:48px_48px]" /></div>
      <div className="absolute right-5 top-5 z-20"><ThemeToggle /></div>
      <div className="relative z-10 grid min-h-screen lg:grid-cols-[1.08fr_.92fr]">
        <section className="relative hidden min-h-screen overflow-hidden border-r border-white/10 bg-[#061a35] lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-12 xl:px-16">
          <div className="absolute inset-0">
            <img
              src="https://files.cpscentral.com/2026/04/CPS_customer_service_helping.webp"
              alt="Profissional de atendimento ao cliente trabalhando com headset"
              className="h-full w-full object-cover object-center opacity-35 saturate-75"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-[#06152b]/95 via-[#082b55]/90 to-[#075985]/65" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#041225]/95 via-transparent to-[#041225]/30" />
          </div>
          <div className="relative z-10">
            <a href="/" className="inline-flex items-center gap-3 text-3xl font-extrabold tracking-tight text-white">
              <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-cyan-300 to-blue-500 text-2xl text-[#062653] shadow-lg shadow-cyan-950/30">D</span>
              <span>Desk<span className="text-cyan-300">innova</span></span>
            </a>
            <p className="mt-2 pl-[3.75rem] text-sm text-blue-100">Sua central de atendimento inteligente</p>
          </div>

          <div className="relative z-10 max-w-xl py-12">
            <p className="mb-4 text-sm font-bold uppercase tracking-[0.24em] text-cyan-300">Gestão inteligente de serviços</p>
            <h2 className="max-w-lg text-4xl font-bold leading-[1.12] tracking-tight xl:text-5xl">
              Gerencie seus chamados de forma <span className="text-cyan-300">simples e eficiente.</span>
            </h2>
            <p className="mt-6 max-w-lg text-lg leading-8 text-blue-100/90">
              Tenha controle dos atendimentos, da equipe e dos resultados em uma plataforma feita para sua empresa.
            </p>
            <div className="mt-9 grid gap-5 sm:grid-cols-2">
              {features.map(({ icon: Icon, title, description }) => (
                <div key={title} className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-cyan-200/20 bg-blue-500/25 text-cyan-200"><Icon size={21} /></span>
                  <span><strong className="block text-sm text-white">{title}</strong><span className="mt-1 block text-xs leading-5 text-blue-100/75">{description}</span></span>
                </div>
              ))}
            </div>
          </div>
          <p className="relative z-10 text-sm text-blue-100/65">Link Innova · Tecnologia a favor do seu negócio</p>
        </section>

        <section className="relative flex min-h-screen items-center justify-center px-5 py-24 sm:px-10 lg:px-12">
          <div className="w-full max-w-md">
            <div className="mb-8 text-center lg:text-left">
              <a href="/" className="inline-flex items-center gap-3 text-3xl font-extrabold tracking-tight text-[#0b2850] dark:text-white lg:hidden">
                <span className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-2xl text-white">D</span>
                <span>Desk<span className="text-blue-600 dark:text-cyan-300">innova</span></span>
              </a>
              <p className="hidden text-xs font-bold uppercase tracking-[0.24em] text-blue-600 dark:text-cyan-300 lg:block">Bem-vindo ao Link Innova</p>
            </div>

            <div className="rounded-[2rem] border border-white/10 bg-[#0c1d34]/95 p-7 shadow-[0_30px_100px_-35px_rgba(0,0,0,.8)] backdrop-blur-2xl sm:p-10">
              <div className="mb-8 text-center">
                <div className="mx-auto mb-5 grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 text-3xl font-black text-white shadow-lg shadow-blue-600/20">D</div>
                <h1 className="text-2xl font-bold tracking-tight text-white">
                  {recoveryMode ? "Criar nova senha" : resetMode ? "Redefinir senha" : "Acesse sua conta"}
                </h1>
                <p className="mt-2 text-sm text-slate-400">
                  {recoveryMode ? "Escolha uma nova senha para sua conta" : resetMode ? "Informe seu e-mail para receber o link" : "Entre com seu e-mail e senha para continuar"}
                </p>
              </div>

              <form onSubmit={recoveryMode ? handleNewPassword : handleLogin} className="space-y-5">
                {recoveryMode ? (
                  <div className="space-y-2">
                    <Label htmlFor="new-password">Nova senha</Label>
                    <Input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} required className="h-12 rounded-xl" />
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="email">E-mail</Label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={19} />
                        <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" required className="h-12 rounded-xl pl-11" />
                      </div>
                    </div>
                    {!resetMode && (
                      <div className="space-y-2">
                        <Label htmlFor="password">Senha</Label>
                        <div className="relative">
                          <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={19} />
                          <Input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Sua senha" required className="h-12 rounded-xl px-11 pr-12" />
                          <button type="button" aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"} onClick={() => setShowPassword((value) => !value)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white">
                            {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {recoveryMode ? (
                  <Button type="submit" className="h-12 w-full rounded-xl bg-blue-600 text-base font-semibold text-white hover:bg-blue-700" disabled={loading}>{loading ? "Salvando..." : "Salvar nova senha"}<ArrowRight className="ml-2" size={18} /></Button>
                ) : resetMode ? (
                  <Button type="button" className="h-12 w-full rounded-xl bg-blue-600 text-base font-semibold text-white hover:bg-blue-700" disabled={loading} onClick={() => void handlePasswordReset()}>{loading ? "Enviando..." : "Enviar link de redefinição"}<ArrowRight className="ml-2" size={18} /></Button>
                ) : (
                  <Button type="submit" className="h-12 w-full rounded-xl bg-blue-600 text-base font-semibold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700" disabled={loading}>{loading ? "Validando acesso..." : "Entrar"}<ArrowRight className="ml-2" size={19} /></Button>
                )}
              </form>

              {!recoveryMode && (
                <button type="button" className="mt-5 w-full text-center text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline dark:text-cyan-300" onClick={() => setResetMode((value) => !value)}>
                  {resetMode ? "Voltar para entrar" : "Esqueceu sua senha?"}
                </button>
              )}

              <div className="mt-7 flex items-center gap-3 rounded-2xl border border-cyan-300/10 bg-blue-500/10 px-4 py-4">
                <ShieldCheck className="shrink-0 text-blue-600 dark:text-cyan-300" size={27} />
                <div><p className="text-sm font-semibold text-white">Sua conta está protegida</p><p className="mt-0.5 text-xs text-slate-400">Conexão segura e acesso controlado</p></div>
              </div>
            </div>
            <p className="mt-6 text-center text-xs text-slate-500">Link Innova · Tecnologia a serviço da sua empresa</p>
          </div>
        </section>
      </div>
    </main>
  );
}
