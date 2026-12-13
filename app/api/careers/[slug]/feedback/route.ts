import { NextRequest, NextResponse } from "next/server";
import { getCareer } from "@/lib/careerDatabase";
import { addComment, getFeedback, setReaction, sourceHash, validVisitorId, type Reaction } from "@/lib/careerFeedback";

const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!getCareer(slug)) return fail("Career not found.", 404);
  return NextResponse.json(getFeedback(slug, request.nextUrl.searchParams.get("visitorId") || undefined));
}
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!getCareer(slug)) return fail("Career not found.", 404);
  let input: { visitorId?: string; reaction?: Reaction | null; comment?: string };
  try { input = await request.json(); } catch { return fail("Invalid request."); }
  if (!input.visitorId || !validVisitorId(input.visitorId)) return fail("Invalid visitor.");
  if ("reaction" in input) {
    if (input.reaction !== null && input.reaction !== "like" && input.reaction !== "dislike") return fail("Invalid reaction.");
    setReaction(slug, input.visitorId, input.reaction ?? null);
  } else if (typeof input.comment === "string") {
    const body = input.comment.replace(/\s+/g, " ").trim();
    if (body.length < 2 || body.length > 500) return fail("Comment must be between 2 and 500 characters.");
    if ((body.match(/https?:\/\//gi) || []).length > 1) return fail("Please include at most one link.");
    const source = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
    try { addComment(slug, input.visitorId, body, sourceHash(source)); }
    catch (cause) { if (cause instanceof Error && cause.message === "RATE_LIMIT") return fail("Please wait before posting another comment.", 429); throw cause; }
  } else return fail("Nothing to submit.");
  return NextResponse.json(getFeedback(slug, input.visitorId));
}
