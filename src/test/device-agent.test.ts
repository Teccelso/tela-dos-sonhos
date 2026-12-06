import { describe, expect, it } from "vitest";
import {
  deviceInventorySchema,
  devicePairingRequestSchema,
  deviceTicketRequestSchema,
} from "@/lib/device-agent";

describe("contratos do agente de dispositivos", () => {
  it("aceita pareamento sem permitir que o cliente escolha a empresa", () => {
    const result = devicePairingRequestSchema.safeParse({
      code: "ABCD1234EFGH",
      deviceName: "Notebook Recepção",
      platform: "windows",
      osVersion: "Windows 11",
      agentVersion: "1.0.0",
    });
    expect(result.success).toBe(true);
    expect(devicePairingRequestSchema.safeParse({
      code: "ABCD1234EFGH",
      deviceName: "Notebook",
      platform: "windows",
      osVersion: "Windows 11",
      agentVersion: "1.0.0",
      company_id: "empresa-escolhida-pelo-cliente",
    }).success).toBe(false);
  });

  it("aceita somente os campos de inventário explicitamente permitidos", () => {
    const result = deviceInventorySchema.safeParse({
      deviceName: "Notebook Financeiro",
      platform: "windows",
      osVersion: "Windows 11",
      agentVersion: "1.0.0",
      memoryBytes: 16 * 1024 ** 3,
      storageTotalBytes: 512 * 1024 ** 3,
      storageFreeBytes: 200 * 1024 ** 3,
      collectedAt: "2026-12-06T12:00:00-03:00",
    });
    expect(result.success).toBe(true);
    expect(deviceInventorySchema.safeParse({
      deviceName: "Notebook",
      platform: "windows",
      osVersion: "Windows 11",
      agentVersion: "1.0.0",
      collectedAt: "2026-12-06T12:00:00-03:00",
      keystrokes: "conteúdo privado",
    }).success).toBe(false);
  });

  it("rejeita espaço livre maior que o armazenamento total", () => {
    const result = deviceInventorySchema.safeParse({
      deviceName: "Notebook",
      platform: "windows",
      osVersion: "Windows 11",
      agentVersion: "1.0.0",
      storageTotalBytes: 100,
      storageFreeBytes: 101,
      collectedAt: "2026-12-06T12:00:00-03:00",
    });
    expect(result.success).toBe(false);
  });

  it("valida chamado e limita anexos a tipos e tamanhos permitidos", () => {
    const valid = deviceTicketRequestSchema.safeParse({
      title: "Computador sem conexão",
      description: "O equipamento não consegue acessar a rede da empresa.",
      priority: "alta",
      attachments: [{ fileName: "erro.png", contentType: "image/png", sizeBytes: 1024 }],
    });
    expect(valid.success).toBe(true);

    const invalid = deviceTicketRequestSchema.safeParse({
      title: "Falha",
      description: "Problema de rede no computador.",
      priority: "alta",
      attachments: [{ fileName: "arquivo.exe", contentType: "application/octet-stream", sizeBytes: 1024 }],
    });
    expect(invalid.success).toBe(false);
  });

  it("não aceita company_id ou device_id enviados no chamado", () => {
    expect(deviceTicketRequestSchema.safeParse({
      title: "Computador sem conexão",
      description: "O equipamento não consegue acessar a rede da empresa.",
      priority: "media",
      company_id: "outra-empresa",
      device_id: "outro-dispositivo",
    }).success).toBe(false);
  });
});
