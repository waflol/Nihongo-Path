import { redirect } from "next/navigation";
import { ShadowingHome } from "@/components/learn/shadowing-home";
import { getSession } from "@/lib/session";

/** Server gate for `/learn/shadowing`: signed out → login; the page is a client component over `/api/shadowing`. */
export async function ShadowingGate() {
  const session = await getSession();
  if (!session.authenticated) redirect("/login?from=/learn/shadowing");
  return <ShadowingHome />;
}
