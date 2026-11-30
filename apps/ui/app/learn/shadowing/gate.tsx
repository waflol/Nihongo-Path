import { redirect } from "next/navigation";
import { ShadowingLibrary } from "@/components/learn/shadowing-library";
import { getSession } from "@/lib/session";

/** Server gate for `/learn/shadowing`: signed out → login; the list is a client component over `/api/shadowing`. */
export async function ShadowingGate() {
  const session = await getSession();
  if (!session.authenticated) redirect("/login?from=/learn/shadowing");
  return <ShadowingLibrary accountLevel={session.user?.targetLevel ?? null} />;
}
