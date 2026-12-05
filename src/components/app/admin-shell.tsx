import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { BarChart3, ClipboardList, LayoutDashboard, LogOut, Tags } from "lucide-react";
import type { ReactNode } from "react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { useStore } from "@/lib/store";

const items = [
  { title: "Dashboard", url: "/admin", icon: LayoutDashboard },
  { title: "Chamados", url: "/admin/chamados", icon: ClipboardList },
  { title: "Tabela de Preços", url: "/admin/precos", icon: Tags },
  { title: "Fechamento", url: "/admin/relatorios", icon: BarChart3 },
] as const;

function Nav() {
  const { state } = useSidebar();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const login = useStore((s) => s.login);
  const navigate = useNavigate();
  const collapsed = state === "collapsed";
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 py-4"><Logo compact={collapsed} /></SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((i) => (
                <SidebarMenuItem key={i.url}>
                  <SidebarMenuButton asChild isActive={path === i.url || (i.url !== "/admin" && path.startsWith(i.url))} tooltip={i.title}>
                    <Link to={i.url}><i.icon className="size-4" /><span>{i.title}</span></Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Sair" onClick={() => { login(null); void navigate({ to: "/" }); }}>
              <LogOut className="size-4" /><span>Sair</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

export function AdminShell({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <div className="no-print"><Nav /></div>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print flex h-14 items-center gap-2 border-b px-3 sm:px-6">
            <SidebarTrigger />
            <h1 className="min-w-0 flex-1 truncate text-base font-semibold sm:text-lg">{title}</h1>
            {actions}
            <ThemeToggle />
            <div className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold">AD</div>
          </header>
          <main className="flex-1 p-3 sm:p-6">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}
