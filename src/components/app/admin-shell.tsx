import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Activity, BarChart3, Building2, CalendarDays, ChevronDown, ClipboardList, Headset, LayoutDashboard, LogOut, BookOpen, PackagePlus, Settings, Tags, Users, Wallet, FileText } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { useStore } from "@/lib/store";
import { useStoreHydrated } from "@/hooks/use-store-hydrated";
import { fetchLinkTickets, getSession, saveLinkTicket, signOut } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { ProfilePhoto } from "@/components/app/profile-photo";

const groups = [
  {
    title: "Visão geral",
    items: [
      { title: "Dashboard", url: "/admin", hash: undefined, icon: LayoutDashboard },
    ],
  },
  {
    title: "Atendimento",
    items: [
      { title: "Chamados", url: "/admin/chamados", hash: undefined, icon: ClipboardList },
      { title: "Agenda", url: "/agenda", hash: undefined, icon: CalendarDays },
      { title: "Técnicos cadastrados", url: "/admin/tecnicos", hash: undefined, icon: Users },
      { title: "Inventário", url: "/admin/inventario", hash: undefined, icon: Activity },
    ],
  },
  {
    title: "Cadastros",
    items: [
      { title: "Empresas", url: "/admin", hash: "empresas", icon: Building2 },
      { title: "Materiais", url: "/admin/materiais", hash: undefined, icon: PackagePlus },
      { title: "Tabela de Preços", url: "/admin/precos", hash: undefined, icon: Tags },
      { title: "Procedimentos", url: "/procedimentos", hash: undefined, icon: BookOpen },
    ],
  },
  {
    title: "Gestão",
    items: [
      { title: "Faturamento", url: "/admin/faturamento", hash: undefined, icon: Wallet },
      { title: "Notas fiscais", url: "/admin/notas-fiscais", hash: undefined, icon: FileText },
      { title: "Fechamento", url: "/admin/relatorios", hash: undefined, icon: BarChart3 },
      { title: "Configurações", url: "/admin/configuracoes", hash: undefined, icon: Settings },
      { title: "Ajuda e suporte", url: "/ajuda", hash: undefined, icon: Headset },
    ],
  },
] as const;

/** O Link só recebe `hash` quando o item realmente tem um: props opcionais não aceitam undefined. */
const hashProp = (hash: string | undefined): { hash?: string } => (hash ? { hash } : {});

function Nav() {
  const { state } = useSidebar();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const hash = useRouterState({ select: (r) => r.location.hash });
  const login = useStore((s) => s.login);
  const navigate = useNavigate();
  const collapsed = state === "collapsed";
  const [openGroups, setOpenGroups] = useState<string[]>(groups.map((group) => group.title));

  const isItemActive = (item: (typeof groups)[number]["items"][number]) =>
    item.hash
      ? path === item.url && hash.replace(/^#/, "") === item.hash
      : path === item.url || (item.url !== "/admin" && path.startsWith(item.url));

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border/70 px-4 py-5"><div className="mb-2 flex items-center gap-2 px-1 text-[10px] font-bold uppercase tracking-[0.2em] text-sidebar-foreground/45"><span className="size-1.5 rounded-full bg-sky-400" /> Gestão operacional</div><Logo compact={collapsed} /></SidebarHeader>
      <SidebarContent className="gap-1">
        {groups.map((group) => {
          const expanded = openGroups.includes(group.title);
          const containsActive = group.items.some(isItemActive);
          return (
            <SidebarGroup key={group.title} className="px-3 py-2">
              <SidebarGroupLabel asChild>
                <button
                  type="button"
                  onClick={() => setOpenGroups((current) => expanded ? current.filter((name) => name !== group.title) : [...current, group.title])}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/60 hover:text-sidebar-foreground"
                  aria-expanded={expanded}
                >
                  <span>{group.title}</span>
                  <ChevronDown className={`size-3.5 transition-transform ${expanded ? "rotate-0" : "-rotate-90"}`} />
                </button>
              </SidebarGroupLabel>
              {(expanded || collapsed) && (
                <SidebarGroupContent>
                  <SidebarMenu>
                    {group.items.map((item) => (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          asChild
                          isActive={isItemActive(item)}
                          tooltip={item.title}
                          className={containsActive && !isItemActive(item) ? "" : undefined}
                        >
                          <Link to={item.url} {...hashProp(item.hash)}>
                            <item.icon className="size-4" />
                            <span>{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              )}
            </SidebarGroup>
          );
        })}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border/70 p-3"><SidebarMenu><SidebarMenuItem><SidebarMenuButton tooltip="Sair" onClick={() => { login(null); void signOut().finally(() => navigate({ to: "/" })); }}><LogOut className="size-4" /><span>Sair</span></SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarFooter>
    </Sidebar>
  );
}

export function AdminShell({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  const login = useStore((s) => s.login);
  const navigate = useNavigate();
  const [profile, setProfile] = useState<{ name: string; email: string; userId: string } | null>(null);
  const storeHydrated = useStoreHydrated();

  useEffect(() => {
    let active = true;
    void getSession().then((session) => {
      if (!active || !session) return;
      const metadata = (session.user as typeof session.user & { user_metadata?: Record<string, unknown> }).user_metadata ?? {};
      const name = String(metadata["full_name"] ?? metadata["name"] ?? session.user.email?.split("@")[0] ?? "Administrador");
      setProfile({ name, email: session.user.email ?? "", userId: session.user.id });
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
      <div className="flex min-h-screen w-full bg-background text-foreground">
        <div className="no-print"><Nav /></div>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-20 flex h-[4.25rem] items-center gap-3 border-b border-border/80 bg-background/90 px-3 shadow-sm shadow-black/5 backdrop-blur-xl sm:px-6">
            <SidebarTrigger />
            <Logo compact />
            <div className="min-w-0 flex-1"><p className="hidden text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground sm:block">Tela dos Sonhos · Gestão</p><h1 className="truncate text-base font-bold tracking-tight sm:text-lg">{title}</h1></div>
            {actions}
            <Button size="sm" variant="outline" onClick={() => { login(null); void navigate({ to: "/" }); }}>
              <LogOut className="mr-2 size-4" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
            <ThemeToggle />
            {profile?.userId ? <ProfilePhoto userId={profile.userId} name={profile.name} /> : <div className="grid size-10 shrink-0 place-items-center rounded-full border bg-muted text-xs font-semibold text-foreground shadow-sm" title={profile?.name || "Usuário conectado"}>{initials}</div>}
          </header>
          <main className="flex-1 p-3 sm:p-5 lg:p-7"><div className="mx-auto w-full max-w-[1600px]">{children}</div></main>
        </div>
      </div>
    </SidebarProvider>
  );
}
