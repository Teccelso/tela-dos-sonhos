import { createFileRoute, Navigate, Outlet } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { getSession, isMaster } from "@/lib/supabase";

export const Route = createFileRoute("/admin")({ component: AdminLayout });

function AdminLayout() {
  const session = useStore((s) => s.session);
  const login = useStore((s) => s.login);
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const auth = await getSession();
        if (!auth) {
          if (active) { setAuthorized(false); login(null); }
          return;
        }
        const allowed = await isMaster(auth);
        if (!active) return;
        setAuthorized(allowed);
        if (!allowed) login(null);
      } catch {
        // Falhas momentâneas de rede não encerram uma sessão já autenticada.
        // As operações protegidas continuam sujeitas às políticas do Supabase.
        if (active) setAuthorized(useStore.getState().session?.role === "adm");
      } finally { if (active) setChecking(false); }
    })();
    return () => { active = false; };
  }, [login]);

  if (checking) return <div className="min-h-screen bg-background" />;
  if (!authorized || session?.role !== "adm") return <Navigate to="/" />;
  return <Outlet />;
}
