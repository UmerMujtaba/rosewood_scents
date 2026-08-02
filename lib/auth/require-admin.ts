import { createClient } from "@/lib/supabase/server";
import type { Session } from "@supabase/supabase-js";

export async function requireAdmin(): Promise<Session["user"] | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  return profile?.role === "admin" ? user : null;
}
