import { createFileRoute, Navigate, Outlet } from "@tanstack/react-router";
import { useStoreHydrated } from "@/hooks/use-store-hydrated";
import { useStore } from "@/lib/store";
import { TechnicianShell } from "@/components/app/technician-shell";

export const Route = createFileRoute("/tecnico")({ component: TechLayout });

function TechLayout() {
  const hydrated = useStoreHydrated();
  const session = useStore((s) => s.session);
  if (!hydrated) return <div className="min-h-screen bg-background" />;
  if (session?.role !== "tecnico") return <Navigate to="/" />;
  return <TechnicianShell title="Painel do técnico"><Outlet /></TechnicianShell>;
}