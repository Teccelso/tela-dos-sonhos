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
        const allowed = Boolean(auth && await isMaster(auth));
        if (!active) return;
        setAuthorized(allowed);
        if (!allowed) login(null);
      } catch {
        if (active) { setAuthorized(false); login(null); }
      } finally { if (active) setChecking(false); }
    })();
    return () => { active = false; };
  }, [login]);

  if (checking) return <div className="min-h-screen bg-background" />;
  if (!authorized || session?.role !== "adm") return <Navigate to="/" />;
  return <Outlet />;
}
