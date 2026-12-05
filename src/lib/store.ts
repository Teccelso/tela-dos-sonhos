import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Company, MaterialCatalogItem, Pricing, Technician, Ticket } from "./types";
import { seedPricing } from "./seed";

export type Session = { role: "adm" } | { role: "tecnico"; technicianId: string; technicianName?: string; technicianEmail?: string } | null;

interface State {
  session: Session;
  tickets: Ticket[];
  technicians: Technician[];
  companies: Company[];
  materialsCatalog: MaterialCatalogItem[];
  pricing: Pricing;
  theme: "dark" | "light";
  login: (s: Session) => void;
  upsertTicket: (t: Ticket) => void;
  updateTicket: (id: string, patch: Partial<Ticket>) => void;
  deleteTicket: (id: string) => void;
  clearTickets: () => void;
  replaceTickets: (tickets: Ticket[]) => void;
  upsertTechnician: (t: Technician) => void;
  replaceTechnicians: (technicians: Technician[]) => void;
  upsertCompany: (c: Company) => void;
  deleteCompany: (id: string) => void;
  deleteTechnician: (id: string) => void;
  upsertCatalogMaterial: (m: MaterialCatalogItem) => void;
  deleteCatalogMaterial: (id: string) => void;
  setPricing: (p: Pricing) => void;
  toggleTheme: () => void;
  reset: () => void;
}

const demoTicketIds = new Set(["OS-1012", "OS-1011", "OS-1010", "OS-1009", "OS-1008", "OS-1007", "OS-1006", "OS-1005"]);
const demoTechnicianIds = new Set(["t1", "t2", "t3"]);

export const useStore = create<State>()(
  persist(
    (set) => ({
      session: null,
      tickets: [],
      technicians: [],
      companies: [],
      materialsCatalog: [],
      pricing: seedPricing,
      theme: "dark",
      login: (session) => set({ session }),
      upsertTicket: (t) => set((s) => ({ tickets: s.tickets.some((x) => x.id === t.id) ? s.tickets.map((x) => (x.id === t.id ? t : x)) : [t, ...s.tickets] })),
      updateTicket: (id, patch) => set((s) => ({ tickets: s.tickets.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
      deleteTicket: (id) => set((s) => ({ tickets: s.tickets.filter((x) => x.id !== id) })),
      clearTickets: () => set({ tickets: [] }),
      replaceTickets: (tickets) => set({ tickets }),
      upsertTechnician: (t) => set((s) => ({ technicians: s.technicians.some((x) => x.id === t.id) ? s.technicians.map((x) => x.id === t.id ? t : x) : [...s.technicians, t] })),
      replaceTechnicians: (technicians) => set({ technicians }),
      upsertCompany: (c) => set((s) => ({ companies: s.companies.some((x) => x.id === c.id) ? s.companies.map((x) => x.id === c.id ? c : x) : [...s.companies, c] })),
      deleteCompany: (id) => set((s) => ({ companies: s.companies.filter((x) => x.id !== id && x.parentId !== id) })),
      deleteTechnician: (id) => set((s) => ({ technicians: s.technicians.filter((x) => x.id !== id) })),
      upsertCatalogMaterial: (m) => set((s) => ({ materialsCatalog: s.materialsCatalog.some((x) => x.id === m.id) ? s.materialsCatalog.map((x) => x.id === m.id ? m : x) : [...s.materialsCatalog, m] })),
      deleteCatalogMaterial: (id) => set((s) => ({ materialsCatalog: s.materialsCatalog.filter((x) => x.id !== id) })),
      setPricing: (pricing) => set({ pricing }),
      toggleTheme: () => set((s) => ({ theme: s.theme === "dark" ? "light" : "dark" })),
      reset: () => set({ tickets: [], technicians: [], companies: [], materialsCatalog: [], pricing: seedPricing }),
    }),
    {
      name: "chamados-ti-v1",
      skipHydration: true,
      // Remove somente os registros de demonstração conhecidos já salvos no navegador.
      // Todos os demais cadastros locais são preservados.
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<State>;
        return {
          ...currentState,
          ...persisted,
          tickets: (persisted.tickets ?? currentState.tickets).filter((ticket) => !demoTicketIds.has(ticket.id)),
          technicians: (persisted.technicians ?? currentState.technicians).filter((technician) => !demoTechnicianIds.has(technician.id)),
        };
      },
    },
  ),
);

export const uid = () => Math.random().toString(36).slice(2, 10);
export function nextTicketId(tickets: Ticket[]) {
  const n = tickets.reduce((m, t) => Math.max(m, Number(t.id.replace(/\D/g, "")) || 0), 1000);
  return `OS-${n + 1}`;
}
