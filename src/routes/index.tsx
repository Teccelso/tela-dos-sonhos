import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/app/logo";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { useStore } from "@/lib/store";
import { getSession, isMaster, signIn } from "@/lib/supabase";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Entrar — Link Innova" }, { name: "description", content: "Acesse o sistema Link Innova." }] }),
  component: Login,
});

function Login() {
  const login = useStore((s) => s.login);
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) { toast.error("Informe e-mail e senha."); return; }
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      const verified = await getSession();
      if (!verified || !(await isMaster(verified))) {
        toast.error("Este usuário não possui acesso ao painel administrativo.");
        return;
      }
      login({ role: "adm" });
      toast.success("Acesso autorizado.");
      await navigate({ to: "/admin" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível entrar.");
    } finally { setLoading(false); }
  }

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-4 py-12">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <form onSubmit={handleLogin} className="w-full max-w-md rounded-2xl border bg-card p-7 shadow-sm">
        <div className="mb-7 flex justify-center"><Logo /></div>
        <div className="mb-6 text-center">
          <h1 className="text-xl font-semibold">Bem-vindo à Link Innova</h1>
          <p className="mt-1 text-sm text-muted-foreground">Acesse sua conta para continuar</p>
        </div>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="email">E-mail</Label><Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" required /></div>
          <div className="space-y-1.5"><Label htmlFor="password">Senha</Label><Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
          <Button type="submit" className="h-11 w-full" disabled={loading}>{loading ? "Validando acesso..." : "Entrar"}</Button>
        </div>
        <p className="mt-5 text-center text-xs text-muted-foreground">Acesso protegido por autenticação e permissões.</p>
      </form>
    </main>
  );
}
