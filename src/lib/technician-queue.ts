import type { Ticket } from "./types";

export type QueueFilter = "todos" | "agendamentos" | "pendentes" | "andamento" | "concluidos";

/** Chamados que o técnico já fechou: saem da fila de trabalho e ficam só em "Concluídos". */
export const isClosedForTechnician = (status: Ticket["status"]) => status === "finalizado" || status === "aprovacao";

/** Diz se o chamado aparece na lista escolhida no painel do técnico. */
export function inTechnicianQueue(ticket: Pick<Ticket, "status">, filter: QueueFilter): boolean {
  switch (filter) {
    case "todos": return !isClosedForTechnician(ticket.status);
    case "agendamentos": return ticket.status === "agendamento";
    case "pendentes": return ticket.status === "aberto";
    case "andamento": return ticket.status === "deslocamento" || ticket.status === "atendimento";
    case "concluidos": return isClosedForTechnician(ticket.status);
  }
}
