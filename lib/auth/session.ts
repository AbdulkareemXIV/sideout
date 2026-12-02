import { createClient } from "@/lib/supabase/server";

/** The signed-in user's id, or null when there is no session. */
export async function signedInUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user?.id ?? null;
}
