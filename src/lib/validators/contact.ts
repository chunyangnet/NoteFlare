import { z } from "zod";

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  website: z.string().trim().max(240).optional(),
  subject: z.string().trim().max(140).optional(),
  content: z.string().trim().min(4).max(4000),
  honeypot: z.string().max(0).optional(),
  turnstileToken: z.string().optional()
});

export type ContactInput = z.infer<typeof contactSchema>;
