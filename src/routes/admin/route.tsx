import { createFileRoute, Navigate, Outlet } from "@tanstack/react-router";
import { useStoreHydrated } from "@/hooks/use-store-hydrated";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/admin")({ component: AdminLayout });

function AdminLayout() {
  const hydrated = useStoreHydrated();
  const session = useStore((s) => s.session);
  if (!hydrated) return <div className="min-h-screen bg-background" />;
  if (session?.role !== "adm") return <Navigate to="/" />;
  return <Outlet />;
}
