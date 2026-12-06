import { describe, expect, it } from "vitest";
import { inTechnicianQueue, type QueueFilter } from "@/lib/technician-queue";
import type { Status } from "@/lib/types";

const todos: Status[] = ["aberto", "agendamento", "deslocamento", "atendimento", "aprovacao", "finalizado"];
const nasListas = (status: Status) => (["todos", "agendamentos", "pendentes", "andamento", "concluidos"] as QueueFilter[]).filter((filter) => inTechnicianQueue({ status }, filter));

describe("fila do técnico", () => {
  it("chamado finalizado sai da fila 'Todos' e fica só em 'Concluídos'", () => {
    expect(nasListas("finalizado")).toEqual(["concluidos"]);
  });
  it("chamado aguardando aprovação também sai da fila 'Todos'", () => {
    expect(nasListas("aprovacao")).toEqual(["concluidos"]);
  });
  it("chamados em aberto continuam na fila 'Todos' e na lista da sua etapa", () => {
    expect(nasListas("aberto")).toEqual(["todos", "pendentes"]);
    expect(nasListas("agendamento")).toEqual(["todos", "agendamentos"]);
    expect(nasListas("deslocamento")).toEqual(["todos", "andamento"]);
    expect(nasListas("atendimento")).toEqual(["todos", "andamento"]);
  });
  it("todo chamado aparece em pelo menos uma lista", () => {
    todos.forEach((status) => expect(nasListas(status).length).toBeGreaterThan(0));
  });
});
