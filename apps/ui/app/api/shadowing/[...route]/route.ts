import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { API_BASE_URL, clientIpHeaders } from "@/lib/api";
import { getSession } from "@/lib/session";

/**
 * Learner gateway for shadowing lessons (NP-703/704): `/api/shadowing/*` →
 * API `/shadowing/*` (list, recent, one lesson, PUT progress, POST practice turn — never audio). The access
 * token stays server-side (P2-UI-05); the API only shows published lessons.
 */
async function forward(request: NextRequest, { params }: { params: Promise<{ route: string[] }> }): Promise<NextResponse> {
  const session = await getSession();
  if (!session.authenticated || !session.accessToken) {
    return NextResponse.json({ error: "Không đăng nhập" }, { status: 401 });
  }
  const { route } = await params;
  const method = request.method.toUpperCase();
  const upstream = await fetch(
    `${API_BASE_URL}/shadowing${route.map((s) => `/${encodeURIComponent(s)}`).join("")}${request.nextUrl.search}`,
    {
      method,
      headers: {
        ...(await clientIpHeaders()),
        Authorization: `Bearer ${session.accessToken}`,
        ...(method !== "GET" && method !== "DELETE" ? { "Content-Type": "application/json" } : {}),
      },
      body: method !== "GET" && method !== "DELETE" ? await request.text() : undefined,
      cache: "no-store",
    },
  );
  const text = await upstream.text();
  let payload: unknown = text;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    // pass through non-JSON
  }
  return NextResponse.json(payload, { status: upstream.status });
}

export const GET = forward;
export const PUT = forward;
export const POST = forward;
export const DELETE = forward;
export const PATCH = forward;
