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

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Entrar — Link Innova" }, { name: "description", content: "Acesse o sistema Link Innova." }] }),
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
      await sendPasswordReset(email.trim(), window.location.origin + "/");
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
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-4 py-12">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <form onSubmit={handleLogin} className="w-full max-w-md rounded-2xl border bg-card p-7 shadow-sm">
        <div className="mb-7 flex justify-center"><Logo /></div>
        <div className="mb-6 text-center">
          <h1 className="text-xl font-semibold">{recoveryMode ? "Criar nova senha" : resetMode ? "Redefinir senha" : "Bem-vindo à Link Innova"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{recoveryMode ? "Escolha uma nova senha para sua conta" : resetMode ? "Informe seu e-mail para receber o link" : "Acesse sua conta para continuar"}</p>
        </div>
        {recoveryMode ? (
          <form onSubmit={handleNewPassword} className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="new-password">Nova senha</Label><Input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} required /></div>
            <Button type="submit" className="h-11 w-full" disabled={loading}>{loading ? "Salvando..." : "Salvar nova senha"}</Button>
          </form>
        ) : (
          <>
            <div className="space-y-4">
              <div className="space-y-1.5"><Label htmlFor="email">E-mail</Label><Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" required /></div>
              {!resetMode && <div className="space-y-1.5"><Label htmlFor="password">Senha</Label><Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>}
              {resetMode ? <Button type="button" className="h-11 w-full" disabled={loading} onClick={() => void handlePasswordReset()}>{loading ? "Enviando..." : "Enviar link de redefinição"}</Button> : <Button type="submit" className="h-11 w-full" disabled={loading}>{loading ? "Validando acesso..." : "Entrar"}</Button>}
            </div>
            <button type="button" className="mt-4 w-full text-center text-sm text-primary underline-offset-4 hover:underline" onClick={() => setResetMode((value) => !value)}>{resetMode ? "Voltar para entrar" : "Esqueceu sua senha? Redefinir senha"}</button>
          </>
        )}
      </form>
    </main>
  );
}
