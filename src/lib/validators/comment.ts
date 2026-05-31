import { z } from "zod";

export const commentSchema = z.object({
  postId: z.string().min(1),
  authorName: z.string().trim().min(2).max(80),
  authorEmail: z.string().trim().email().max(160),
  authorUrl: z
    .string()
    .trim()
    .max(240)
    .optional()
    .transform((value) => (value ? value : undefined)),
  content: z.string().trim().min(2).max(3000),
  honeypot: z.string().max(0).optional(),
  turnstileToken: z.string().optional()
});

export type CommentInput = z.infer<typeof commentSchema>;
