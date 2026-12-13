"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
type Reaction = "like" | "dislike";
type Feedback = { likes: number; dislikes: number; reaction: Reaction | null; comments: { id: number; body: string; createdAt: string }[] };
function visitorId() { const key = "careeratlas-visitor-id"; let value = localStorage.getItem(key); if (!value) { value = crypto.randomUUID(); localStorage.setItem(key, value); } return value; }
export default function CareerFeedback({ slug }: { slug: string }) {
  const [data, setData] = useState<Feedback | null>(null); const [comment, setComment] = useState(""); const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  const load = useCallback(async () => { const response = await fetch(`/api/careers/${slug}/feedback?visitorId=${visitorId()}`); if (response.ok) setData(await response.json()); }, [slug]);
  useEffect(() => { void load(); }, [load]);
  async function submit(payload: object) { setBusy(true); setMessage(""); try { const response = await fetch(`/api/careers/${slug}/feedback`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ visitorId: visitorId(), ...payload }) }); const result = await response.json(); if (!response.ok) throw new Error(result.error || "Something went wrong."); setData(result); return true; } catch (error) { setMessage(error instanceof Error ? error.message : "Something went wrong."); return false; } finally { setBusy(false); } }
  async function post(event: FormEvent) { event.preventDefault(); if (await submit({ comment })) { setComment(""); setMessage("Comment posted."); } }
  return <section className="careerFeedback shell">
    <div className="feedbackHeading"><div><span className="eyebrow">Community</span><h2>What do you think about this career?</h2></div><div className="feedbackReactions" aria-label="Rate this career">
      <button className={data?.reaction === "like" ? "active" : ""} disabled={busy} onClick={() => submit({ reaction: data?.reaction === "like" ? null : "like" })} aria-pressed={data?.reaction === "like"}>👍 <span>Like</span> <b>{data?.likes ?? 0}</b></button>
      <button className={data?.reaction === "dislike" ? "active" : ""} disabled={busy} onClick={() => submit({ reaction: data?.reaction === "dislike" ? null : "dislike" })} aria-pressed={data?.reaction === "dislike"}>👎 <span>Not for me</span> <b>{data?.dislikes ?? 0}</b></button>
    </div></div>
    <form className="commentForm" onSubmit={post}><label htmlFor={`comment-${slug}`}>Share a thought or question <small>Anonymous · 500 characters max</small></label><textarea id={`comment-${slug}`} value={comment} onChange={(event) => setComment(event.target.value)} maxLength={500} placeholder="What interests you, worries you, or makes you curious about this career?" required /><div><span className={message === "Comment posted." ? "success" : "error"} role="status">{message}</span><button className="button primary" disabled={busy || comment.trim().length < 2}>Post comment</button></div></form>
    <div className="commentList"><h3>Comments <span>{data?.comments.length ?? 0}</span></h3>{data?.comments.length ? data.comments.map((item) => <article key={item.id}><div><b>Anonymous visitor</b><time dateTime={item.createdAt}>{new Date(`${item.createdAt}Z`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</time></div><p>{item.body}</p></article>) : <p className="commentEmpty">No comments yet. Start the conversation.</p>}</div>
  </section>;
}
