import { redirect } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

type Props = {
  params: Promise<{ locale: string }>;
};

/**
 * Each role lands on its home: the director on the academy dashboard, a player on
 * their own profile, a coach on the squads list.
 */
export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirect({ href: "/sign-in", locale });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role === "director") {
    return redirect({ href: "/dashboard", locale });
  }

  if (profile?.role === "player") {
    const { data: player } = await supabase
      .from("players")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (player) {
      return redirect({ href: `/players/${player.id}`, locale });
    }
  }

  return redirect({ href: "/squads", locale });
}
