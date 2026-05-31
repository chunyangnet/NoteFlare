import { createSupabaseServiceClient } from "@/lib/supabase/server";

export type ModerationDecision = {
  status: "pending" | "spam";
  reason: string | null;
  blocked: boolean;
};

type RuleRow = {
  type: "keyword" | "email_hash" | "ip_hash" | "url_domain";
  pattern: string;
  action: "pending" | "spam" | "block";
};

type GuestSubmission = {
  content: string;
  website?: string | null;
  emailHash?: string | null;
  ipHash?: string | null;
};

function decisionFromAction(action: RuleRow["action"], reason: string): ModerationDecision {
  if (action === "block") {
    return { status: "spam", reason, blocked: true };
  }

  return { status: action, reason, blocked: false };
}

function websiteHost(website?: string | null) {
  if (!website) {
    return "";
  }

  try {
    return new URL(website).hostname.toLowerCase();
  } catch {
    return "";
  }
}

export function evaluateBuiltInGuestSubmission(content: string, website?: string | null): ModerationDecision {
  const linkCount = (content.match(/https?:\/\//g) ?? []).length + (website ? 1 : 0);
  const blockedWords = ["casino", "loan", "viagra"];
  const lower = content.toLowerCase();

  if (blockedWords.some((word) => lower.includes(word))) {
    return { status: "spam", reason: "Matched built-in spam keyword", blocked: false };
  }

  if (linkCount > 3) {
    return { status: "spam", reason: "Too many links", blocked: false };
  }

  return { status: "pending", reason: null, blocked: false };
}

export async function evaluateGuestSubmission(input: GuestSubmission): Promise<ModerationDecision> {
  const builtIn = evaluateBuiltInGuestSubmission(input.content, input.website);
  const supabase = createSupabaseServiceClient();

  if (!supabase) {
    return builtIn;
  }

  try {
    const { data, error } = await supabase
      .from("moderation_rules")
      .select("type,pattern,action")
      .eq("enabled", true);

    if (error || !data) {
      return builtIn;
    }

    const lowerContent = input.content.toLowerCase();
    const host = websiteHost(input.website);

    for (const rule of data as RuleRow[]) {
      const pattern = rule.pattern.trim().toLowerCase();

      if (!pattern) {
        continue;
      }

      if (rule.type === "keyword" && lowerContent.includes(pattern)) {
        return decisionFromAction(rule.action, `Matched keyword rule: ${rule.pattern}`);
      }

      if (rule.type === "url_domain" && host.endsWith(pattern)) {
        return decisionFromAction(rule.action, `Matched domain rule: ${rule.pattern}`);
      }

      if (rule.type === "email_hash" && input.emailHash === rule.pattern) {
        return decisionFromAction(rule.action, "Matched email hash rule");
      }

      if (rule.type === "ip_hash" && input.ipHash === rule.pattern) {
        return decisionFromAction(rule.action, "Matched IP hash rule");
      }
    }

    return builtIn;
  } catch {
    return builtIn;
  }
}
