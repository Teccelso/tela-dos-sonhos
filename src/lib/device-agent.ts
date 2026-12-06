import { z } from "zod";

/**
 * Contratos de entrada do agente de inventário.
 *
 * IMPORTANTE: estas validações no cliente melhoram a qualidade dos dados, mas
 * não substituem validação/autorização no servidor. O backend deve derivar
 * empresa e dispositivo exclusivamente da credencial pareada e nunca aceitar
 * company_id, device_id ou permissões enviados pelo agente.
 */

const shortText = (max: number) => z.string().trim().min(1).max(max);
const platform = z.enum(["windows", "android", "ios"]);

export const devicePairingRequestSchema = z.object({
  code: z.string().trim().min(8).max(128),
  deviceName: shortText(120),
  platform,
  osVersion: shortText(80),
  agentVersion: shortText(40),
}).strict();

export const deviceInventorySchema = z.object({
  deviceName: shortText(120),
  platform,
  osVersion: shortText(80),
  agentVersion: shortText(40),
  manufacturer: z.string().trim().max(100).optional(),
  model: z.string().trim().max(100).optional(),
  processor: z.string().trim().max(160).optional(),
  memoryBytes: z.number().int().nonnegative().max(2 ** 50).optional(),
  storageTotalBytes: z.number().int().nonnegative().max(2 ** 60).optional(),
  storageFreeBytes: z.number().int().nonnegative().max(2 ** 60).optional(),
  collectedAt: z.string().datetime({ offset: true }),
}).strict().superRefine((value, context) => {
  if (
    value.storageTotalBytes !== undefined &&
    value.storageFreeBytes !== undefined &&
    value.storageFreeBytes > value.storageTotalBytes
  ) {
    context.addIssue({
      code: "custom",
      path: ["storageFreeBytes"],
      message: "O espaço livre não pode superar a capacidade total.",
    });
  }
});

const allowedAttachmentTypes = [
  "application/pdf",
  "text/plain",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const deviceTicketAttachmentSchema = z.object({
  fileName: shortText(180),
  contentType: z.enum(allowedAttachmentTypes),
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024),
}).strict();

export const deviceTicketRequestSchema = z.object({
  title: shortText(120).pipe(z.string().min(5)),
  description: shortText(3000).pipe(z.string().min(10)),
  priority: z.enum(["baixa", "media", "alta", "critica"]),
  attachments: z.array(deviceTicketAttachmentSchema).max(5).default([]),
}).strict();

export type DevicePairingRequest = z.infer<typeof devicePairingRequestSchema>;
export type DeviceInventoryInput = z.infer<typeof deviceInventorySchema>;
export type DeviceTicketRequest = z.infer<typeof deviceTicketRequestSchema>;
