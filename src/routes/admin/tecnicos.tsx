import { createFileRoute } from "@tanstack/react-router";
import { Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { AdminShell } from "@/components/app/admin-shell";
import { pageHead } from "@/components/app/meta";
import { Input } from "@/components/ui/input";
import { useStore } from "@/lib/store";
import { STATUS_LABEL } from "@/lib/types";

export const Route = createFileRoute("/admin/tecnicos")({ head: pageHead("Técnicos cadastrados", "Consulte os técnicos e seus chamados vinculados."), component: Tecnicos });

function Tecnicos() {
  const technicians = useStore((s) => s.technicians);
  const tickets = useStore((s) => s.tickets);
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => technicians.filter((t) => (t.name + " " + t.phone + " " + t.id).toLowerCase().includes(query.toLowerCase())), [technicians, query]);

  return (
    <AdminShell title="Técnicos cadastrados">
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div><div className="flex items-center gap-2"><Users className="size-5 text-primary" /><h2 className="text-lg font-semibold">Equipe técnica</h2></div><p className="mt-1 text-sm text-muted-foreground">Visualize os profissionais cadastrados e acompanhe seus chamados.</p></div>
          <div className="grid min-w-36 place-items-center rounded-xl bg-primary/10 px-5 py-3"><span className="text-2xl font-bold text-primary">{technicians.length}</span><span className="text-xs text-muted-foreground">Técnicos cadastrados</span></div>
        </section>
        <div className="relative max-w-md"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" placeholder="Buscar por nome, telefone ou ID..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(130px,1fr)_90px_110px_120px] gap-3 bg-muted/50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:grid"><span>Técnico</span><span>Telefone</span><span>Chamados</span><span>Em andamento</span><span>Concluídos</span></div>
          {filtered.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">{technicians.length === 0 ? "Nenhum técnico cadastrado ainda." : "Nenhum técnico encontrado para essa busca."}</p> : filtered.map((tech) => {
            const assigned = tickets.filter((ticket) => ticket.technicianId === tech.id);
            const active = assigned.filter((ticket) => ticket.status === "atendimento" || ticket.status === "deslocamento").length;
            const done = assigned.filter((ticket) => ticket.status === "finalizado").length;
            return <article key={tech.id} className="grid gap-3 border-t px-5 py-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(130px,1fr)_90px_110px_120px] sm:items-center">
              <div className="min-w-0"><p className="font-semibold">{tech.name}</p><p className="text-xs text-muted-foreground">ID: {tech.id}</p></div>
              <p className="text-sm text-muted-foreground">{tech.phone || "Telefone não informado"}</p>
              <div className="flex justify-between text-sm sm:block"><span className="text-muted-foreground sm:hidden">Chamados</span><b>{assigned.length}</b></div>
              <div className="flex justify-between text-sm sm:block"><span className="text-muted-foreground sm:hidden">Em andamento</span><b className="text-amber-600">{active}</b></div>
              <div className="flex justify-between text-sm sm:block"><span className="text-muted-foreground sm:hidden">Concluídos</span><b className="text-emerald-600">{done}</b></div>
              <div className="sm:col-span-5"><details className="text-xs"><summary className="w-fit cursor-pointer text-primary">Ver chamados vinculados ({assigned.length})</summary><div className="mt-2 space-y-1 rounded-lg bg-muted/40 p-3">{assigned.length === 0 ? <p className="text-muted-foreground">Nenhum chamado vinculado.</p> : assigned.map((ticket) => <div key={ticket.id} className="flex flex-wrap justify-between gap-2"><span className="font-medium">{ticket.id} · {ticket.client}</span><span className="text-muted-foreground">{STATUS_LABEL[ticket.status]}</span></div>)}</div></details></div>
            </article>;
          })}
        </section>
      </div>
    </AdminShell>
  );
}
