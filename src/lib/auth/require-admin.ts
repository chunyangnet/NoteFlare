import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AdminSession = {
  id: string;
  email: string | null;
  displayName: string;
};

type ProfileRow = {
  id: string;
  email: string | null;
  display_name: string | null;
  role: string;
};

export async function getAdminSession(): Promise<AdminSession | null> {
  if (process.env.NOTEFLARE_DEMO_ADMIN === "1") {
    return {
      id: "demo-admin",
      email: "demo@noteflare.local",
      displayName: "Demo Admin"
    };
  }

  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    return null;
  }

  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data } = await supabase
    .from("profiles")
    .select("id,email,display_name,role")
    .eq("id", user.id)
    .maybeSingle();
  const profile = data as unknown as ProfileRow | null;

  if (profile?.role !== "admin") {
    return null;
  }

  return {
    id: profile.id,
    email: profile.email ?? user.email ?? null,
    displayName: profile.display_name ?? user.email ?? "Admin"
  };
}

export async function requireAdmin() {
  const session = await getAdminSession();

  if (!session) {
    redirect("/admin/login");
  }

  return session;
}
