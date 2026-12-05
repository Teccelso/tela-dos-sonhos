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
      { title: "Entrar — Link Innova" },
      { name: "description", content: "Acesse o sistema de gestão Link Innova." },
      { property: "og:title", content: "Entrar — Link Innova" },
      { property: "og:description", content: "Acesse o sistema de gestão Link Innova." },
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
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-4 py-12">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-4xl">
        <header className="mb-10 flex flex-col items-center gap-4 text-center">
          <div className="w-full max-w-2xl rounded-3xl border border-border/70 bg-white px-6 py-7 shadow-sm sm:px-10 sm:py-9">
            <Logo large />
          </div>
          <p className="max-w-xl text-sm text-muted-foreground sm:text-base">Acesse seu ambiente de trabalho e gerencie chamados e ordens de serviço com a Link Innova.</p>
        </header>
        <section className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col rounded-2xl border bg-card p-7 shadow-sm">
            <ShieldCheck className="mb-4 size-9 text-primary" />
            <h2 className="text-lg font-semibold">Administrador</h2>
            <p className="mb-6 mt-1 flex-1 text-sm text-muted-foreground">Dashboard, chamados, tabela de preços, fechamento e relatórios.</p>
            <Button className="h-11" onClick={() => { login({ role: "adm" }); void navigate({ to: "/admin" }); }}>Entrar como ADM</Button>
          </div>
          <div className="flex flex-col rounded-2xl border bg-card p-7 shadow-sm">
            <HardHat className="mb-4 size-9 text-primary" />
            <h2 className="text-lg font-semibold">Técnico de Campo</h2>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">Acesse os chamados atribuídos e registre seus atendimentos.</p>
            <div className="mb-4 flex-1 space-y-1.5">
              <Label>Técnico</Label>
              <Select value={tech} onValueChange={setTech}>
                <SelectTrigger aria-label="Técnico"><SelectValue /></SelectTrigger>
                <SelectContent>{techs.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button className="h-11" variant="secondary" onClick={() => { login({ role: "tecnico", technicianId: tech }); void navigate({ to: "/tecnico" }); }}>Entrar como Técnico</Button>
          </div>
        </section>
        <p className="mt-8 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} Link Innova. Todos os direitos reservados.</p>
      </div>
    </main>
  );
}
