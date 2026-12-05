import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { BarChart3, Building2, ClipboardList, LayoutDashboard, LogOut, PackagePlus, Tags, Users, CalendarDays, BookOpen, Headset, Settings } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { useStore } from "@/lib/store";
import { useStoreHydrated } from "@/hooks/use-store-hydrated";
import { fetchLinkTickets, getSession, saveLinkTicket, signOut } from "@/lib/supabase";
import { Button } from "@/components/ui/button";

const items = [
  { title: "Dashboard", url: "/admin", hash: undefined, icon: LayoutDashboard },
  { title: "Empresas", url: "/admin", hash: "empresas", icon: Building2 },
  { title: "Chamados", url: "/admin/chamados", hash: undefined, icon: ClipboardList },
  { title: "Técnicos cadastrados", url: "/admin/tecnicos", hash: undefined, icon: Users },
  { title: "Materiais", url: "/admin/materiais", hash: undefined, icon: PackagePlus },
  { title: "Tabela de Preços", url: "/admin/precos", hash: undefined, icon: Tags },
  { title: "Fechamento", url: "/admin/relatorios", hash: undefined, icon: BarChart3 },
  { title: "Configurações", url: "/admin/configuracoes", hash: undefined, icon: Settings },
  { title: "Agenda", url: "/agenda", hash: undefined, icon: CalendarDays },
  { title: "Procedimentos", url: "/procedimentos", hash: undefined, icon: BookOpen },
  { title: "Ajuda e suporte", url: "/ajuda", hash: undefined, icon: Headset },
] as const;

function Nav() {
  const { state } = useSidebar();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const hash = useRouterState({ select: (r) => r.location.hash });
  const login = useStore((s) => s.login);
  const navigate = useNavigate();
  const collapsed = state === "collapsed";
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 py-4"><Logo compact={collapsed} /></SidebarHeader>
      <SidebarContent>
        <SidebarGroup><SidebarGroupContent><SidebarMenu>
          {items.map((i) => <SidebarMenuItem key={i.url}><SidebarMenuButton asChild isActive={i.hash ? path === i.url && hash.replace(/^#/, "") === i.hash : path === i.url || (i.url !== "/admin" && path.startsWith(i.url))} tooltip={i.title}><Link to={i.url} hash={i.hash}><i.icon className="size-4" /><span>{i.title}</span></Link></SidebarMenuButton></SidebarMenuItem>)}
        </SidebarMenu></SidebarGroupContent></SidebarGroup>
      </SidebarContent>
      <SidebarFooter><SidebarMenu><SidebarMenuItem><SidebarMenuButton tooltip="Sair" onClick={() => { login(null); void signOut().finally(() => navigate({ to: "/" })); }}><LogOut className="size-4" /><span>Sair</span></SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarFooter>
    </Sidebar>
  );
}

export function AdminShell({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  const login = useStore((s) => s.login);
  const navigate = useNavigate();
  const [profile, setProfile] = useState<{ name: string; email: string } | null>(null);
  const storeHydrated = useStoreHydrated();

  useEffect(() => {
    let active = true;
    void getSession().then((session) => {
      if (!active || !session) return;
      const metadata = (session.user as typeof session.user & { user_metadata?: Record<string, unknown> }).user_metadata ?? {};
      const name = String(metadata.full_name ?? metadata.name ?? session.user.email?.split("@")[0] ?? "Administrador");
      setProfile({ name, email: session.user.email ?? "" });
    }).catch(() => { if (active) setProfile(null); });
    return () => { active = false; };
  }, []);

  // Faz a migração única dos chamados locais legítimos e passa a manter a fila
  // do painel alinhada com o Supabase em todos os dispositivos.
  useEffect(() => {
    if (!storeHydrated) return;
    let active = true;
    const syncTickets = async () => {
      try {
        const session = await getSession();
        if (!session) return;
        let remote = await fetchLinkTickets();
        if (!active) return;
        const migrationKey = "linkinnova-tickets-migrated-v1";
        if (!localStorage.getItem(migrationKey)) {
          const local = useStore.getState().tickets;
          for (const ticket of local) {
            if (!remote.some((saved) => saved.id === ticket.id)) {
              await saveLinkTicket(ticket);
            }
          }
          localStorage.setItem(migrationKey, "1");
          remote = await fetchLinkTickets();
        }
        if (active) useStore.getState().replaceTickets(remote);
      } catch (error) {
        if (active) console.error("Falha ao sincronizar chamados do Link Innova:", error);
      }
    };
    void syncTickets();
    const timer = window.setInterval(() => void syncTickets(), 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [storeHydrated]);

  const initials = (profile?.name || profile?.email || "AD").trim().split(/\\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "AD";

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <div className="no-print"><Nav /></div>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/95 px-3 backdrop-blur sm:px-6">
            <SidebarTrigger />
            <Logo compact />
            <h1 className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight sm:text-lg">{title}</h1>
            {actions}
            <Button size="sm" variant="outline" onClick={() => { login(null); void navigate({ to: "/" }); }}>
              <LogOut className="mr-2 size-4" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
            <ThemeToggle />
            <div className="grid size-10 shrink-0 place-items-center rounded-full border bg-muted text-xs font-semibold text-foreground shadow-sm" title={profile?.name || "Usuário conectado"}>{initials}</div>
          </header>
          <main className="flex-1 p-4 sm:p-6 lg:p-7">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}
