import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { BookOpen, CalendarDays, ClipboardList, Headset, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/app/logo";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { ProfilePhoto } from "@/components/app/profile-photo";
import { getSession } from "@/lib/supabase";
import { useEffect, useState } from "react";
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
    <SidebarHeader className="px-3 py-4"><Logo /></SidebarHeader>
    <SidebarContent>
      <SidebarGroup>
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
    <SidebarFooter><SidebarMenu><SidebarMenuItem><SidebarMenuButton tooltip="Sair" onClick={() => { login(null); void signOut().finally(() => navigate({ to: "/" })); }}><LogOut className="size-4"/><span>Sair</span></SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarFooter>
  </Sidebar>;
}

export function TechnicianShell({ title, children }: { title: string; children: ReactNode }) {
  const session = useStore((state) => state.session);
  const [authUserId, setAuthUserId] = useState("");
  useEffect(() => { let active = true; void getSession().then((value) => { if (active) setAuthUserId(value?.user.id ?? ""); }); return () => { active = false; }; }, []);
  const name = session?.role === "tecnico" ? (session.technicianName || session.technicianEmail || "Técnico") : "Técnico";
  const initials = name.trim().split(/\\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "T";
  return <SidebarProvider>
    <div className="flex min-h-screen w-full bg-background">
      <TechnicianNavigation/>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/95 px-3 backdrop-blur sm:px-6">
          <SidebarTrigger/>
          <Logo compact/>
          <h1 className="min-w-0 flex-1 truncate text-base font-semibold sm:text-lg">{title}</h1>
          <ThemeToggle/>
          {authUserId ? <ProfilePhoto userId={authUserId} name={name} /> : <div title={name} className="grid size-9 shrink-0 place-items-center rounded-full border bg-muted text-xs font-semibold">{initials}</div>}
        </header>
        <main className="min-w-0 flex-1 p-3 sm:p-5 lg:p-6">{children}</main>
      </div>
    </div>
  </SidebarProvider>;
}
