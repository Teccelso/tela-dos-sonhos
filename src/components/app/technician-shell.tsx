import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { BookOpen, CalendarDays, ClipboardList, Headset, LogOut } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/app/logo";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { ProfilePhoto } from "@/components/app/profile-photo";
import { getSession } from "@/lib/supabase";
import { useStore } from "@/lib/store";
import { signOut } from "@/lib/supabase";

const links = [
  { title: "Minha fila", url: "/tecnico", icon: ClipboardList },
  { title: "Agenda", url: "/agenda", icon: CalendarDays },
  { title: "Procedimentos", url: "/procedimentos", icon: BookOpen },
  { title: "Ajuda e suporte", url: "/ajuda", icon: Headset },
] as const;

function TechnicianNavigation() {
  const path = useRouterState({ select: (router) => router.location.pathname });
  const login = useStore((state) => state.login);
  const navigate = useNavigate();
  return <Sidebar collapsible="icon">
    <SidebarHeader className="border-b border-sidebar-border/70 px-4 py-5"><div className="mb-2 flex items-center gap-2 px-1 text-[10px] font-bold uppercase tracking-[0.2em] text-sidebar-foreground/45"><span className="size-1.5 rounded-full bg-sky-400" /> Área de trabalho</div><Logo /></SidebarHeader>
    <SidebarContent>
      <SidebarGroup className="px-3 py-3">
        <SidebarGroupLabel>Área do técnico</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>{links.map((item) => <SidebarMenuItem key={item.url}>
            <SidebarMenuButton asChild isActive={path === item.url || (item.url !== "/tecnico" && path.startsWith(item.url))} tooltip={item.title}>
              <Link to={item.url}><item.icon className="size-4"/><span>{item.title}</span></Link>
            </SidebarMenuButton>
          </SidebarMenuItem>)}</SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
    <SidebarFooter className="border-t border-sidebar-border/70 p-3"><SidebarMenu><SidebarMenuItem><SidebarMenuButton tooltip="Sair" onClick={() => { login(null); void signOut().finally(() => navigate({ to: "/" })); }}><LogOut className="size-4"/><span>Sair</span></SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarFooter>
  </Sidebar>;
}

export function TechnicianShell({ title, children }: { title: string; children: ReactNode }) {
  const session = useStore((state) => state.session);
  const [authUserId, setAuthUserId] = useState("");
  useEffect(() => { let active = true; void getSession().then((value) => { if (active) setAuthUserId(value?.user.id ?? ""); }); return () => { active = false; }; }, []);
  const name = session?.role === "tecnico" ? (session.technicianName || session.technicianEmail || "Técnico") : "Técnico";
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "T";
  return <SidebarProvider>
    <div className="flex min-h-screen w-full bg-background">
      <TechnicianNavigation/>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[4.25rem] items-center gap-3 border-b border-border/80 bg-background/90 px-3 shadow-sm shadow-black/5 backdrop-blur-xl sm:px-6">
          <SidebarTrigger/>
          <Logo compact/>
          <div className="min-w-0 flex-1"><p className="hidden text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground sm:block">Tela dos Sonhos · Técnico</p><h1 className="truncate text-base font-bold sm:text-lg">{title}</h1></div>
          <ThemeToggle/>
          {authUserId ? <ProfilePhoto userId={authUserId} name={name} /> : <div title={name} className="grid size-9 shrink-0 place-items-center rounded-full border bg-muted text-xs font-semibold">{initials}</div>}
        </header>
        <main className="min-w-0 flex-1 p-3 sm:p-5 lg:p-7"><div className="mx-auto w-full max-w-[1500px]">{children}</div></main>
      </div>
    </div>
  </SidebarProvider>;
}
