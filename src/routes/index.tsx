import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { HardHat, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Logo } from "@/components/app/logo";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Entrar — TecOS" },
      { name: "description", content: "Acesse o painel administrativo ou o painel do técnico de campo." },
      { property: "og:title", content: "Entrar — TecOS" },
      { property: "og:description", content: "Acesse o painel administrativo ou o painel do técnico de campo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Login,
});

function Login() {
  const techs = useStore((s) => s.technicians);
  const login = useStore((s) => s.login);
  const navigate = useNavigate();
  const [tech, setTech] = useState("t1");

  return (
    <div className="relative grid min-h-screen place-items-center bg-background px-4">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-3xl">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <Logo />
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Sistema de Chamados e Ordens de Serviço</h1>
          <p className="text-muted-foreground">Escolha o perfil de acesso para continuar.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col rounded-xl border bg-card p-6">
            <ShieldCheck className="mb-4 size-8 text-primary" />
            <h2 className="text-lg font-semibold">Administrador</h2>
            <p className="mb-6 mt-1 flex-1 text-sm text-muted-foreground">Dashboard, chamados, tabela de preços, fechamento e relatórios.</p>
            <Button onClick={() => { login({ role: "adm" }); void navigate({ to: "/admin" }); }}>Entrar como ADM</Button>
          </div>
          <div className="flex flex-col rounded-xl border bg-card p-6">
            <HardHat className="mb-4 size-8 text-warning" />
            <h2 className="text-lg font-semibold">Técnico de Campo</h2>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">Chamados atribuídos, rota GPS, registro de horários e cobrança.</p>
            <div className="mb-4 flex-1 space-y-1.5">
              <Label>Técnico</Label>
              <Select value={tech} onValueChange={setTech}>
                <SelectTrigger aria-label="Técnico"><SelectValue /></SelectTrigger>
                <SelectContent>{techs.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button variant="secondary" onClick={() => { login({ role: "tecnico", technicianId: tech }); void navigate({ to: "/tecnico" }); }}>Entrar como Técnico</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
