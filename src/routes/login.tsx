import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/app/logo";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { useStore } from "@/lib/store";
import { getSession, getTechnicianAccess, isMaster, signIn, signOut, sendPasswordReset, restoreRecoverySessionFromUrl, updatePassword } from "@/lib/supabase";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Entrar — Deskinnova" }, { name: "description", content: "Acesse sua conta Deskinnova." }] }),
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

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#071426] px-4 py-12 text-white">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(14,165,233,0.16),transparent_55%)]" />
      <div className="relative w-full max-w-md">
        <a href="/" className="mb-8 flex justify-center text-2xl font-bold tracking-tight">Deskinnova<span className="text-cyan-400">.</span></a>
        <form onSubmit={recoveryMode ? handleNewPassword : handleLogin} className="rounded-3xl border border-white/10 bg-white/[0.06] p-7 shadow-2xl shadow-black/30 backdrop-blur-xl">
          <div className="mb-6 text-center">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-cyan-300">Acesso seguro</p>
            <h1 className="text-2xl font-bold">{recoveryMode ? "Criar nova senha" : resetMode ? "Redefinir senha" : "Bem-vindo de volta"}</h1>
            <p className="mt-2 text-sm text-slate-400">{recoveryMode ? "Escolha uma nova senha para sua conta" : resetMode ? "Informe seu e-mail para receber o link" : "Entre para gerenciar seus atendimentos"}</p>
          </div>
          {recoveryMode ? (
            <div className="space-y-4">
              <div className="space-y-1.5"><Label htmlFor="new-password" className="text-slate-200">Nova senha</Label><Input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} required /></div>
              <Button type="submit" className="h-11 w-full bg-cyan-500 text-slate-950 hover:bg-cyan-400" disabled={loading}>{loading ? "Salvando..." : "Salvar nova senha"}</Button>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                <div className="space-y-1.5"><Label htmlFor="email" className="text-slate-200">E-mail</Label><Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" required /></div>
                {!resetMode && <div className="space-y-1.5"><Label htmlFor="password" className="text-slate-200">Senha</Label><Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>}
                {resetMode ? <Button type="button" className="h-11 w-full bg-cyan-500 text-slate-950 hover:bg-cyan-400" disabled={loading} onClick={() => void handlePasswordReset()}>{loading ? "Enviando..." : "Enviar link de redefinição"}</Button> : <Button type="submit" className="h-11 w-full bg-cyan-500 text-slate-950 hover:bg-cyan-400" disabled={loading}>{loading ? "Validando acesso..." : "Entrar no Deskinnova"}</Button>}
              </div>
              <button type="button" className="mt-4 w-full text-center text-sm text-cyan-300 underline-offset-4 hover:underline" onClick={() => setResetMode((value) => !value)}>{resetMode ? "Voltar para entrar" : "Esqueceu sua senha? Redefinir senha"}</button>
            </>
          )}
        </form>
        <p className="mt-6 text-center text-xs text-slate-500">Deskinnova · Gestão inteligente de serviços</p>
      </div>
    </main>
  );
}
