import { createFileRoute, Navigate, Outlet } from "@tanstack/react-router";
import { Logo } from "@/components/app/logo";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { useStoreHydrated } from "@/hooks/use-store-hydrated";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/tecnico")({ component: TechLayout });

function TechLayout() {
  const hydrated = useStoreHydrated();
  const session = useStore((s) => s.session);
  if (!hydrated) return <div className="min-h-screen bg-background" />;
  if (session?.role !== "tecnico") return <Navigate to="/" />;
  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-20 items-center justify-between border-b bg-card px-4 sm:px-8">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}
