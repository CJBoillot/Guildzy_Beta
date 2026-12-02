"use server";

import { redirect } from "next/navigation";
import { getSql } from "@/db/client";
import { requireMember } from "@/lib/auth";
import { str } from "@/lib/form";
import { cleanText } from "@/lib/profile/validate";
import {
  REQUEST_NOTE_MAX,
  answerFriendRequest,
  blockPlayer,
  cancelFriendRequest,
  reportPlayer,
  resolveReport,
  sendFriendRequest,
  sendMessage,
  toggleReaction,
  unblockPlayer,
  unfriend,
} from "@/lib/social/data";

async function start() {
  const viewer = await requireMember();
  const sql = getSql();
  if (!sql) redirect("/inbox?note=unavailable");
  return { viewer, sql };
}

/** Only ever send people back to a page on this site. */
function back(form: FormData, fallback: string): string {
  const to = str(form, "back") ?? "";
  return /^\/(?!\/)[A-Za-z0-9/_\-?=&#.]*$/.test(to) ? to : fallback;
}

function withNote(path: string, note: string): string {
  const [base, hash] = path.split("#");
  const joined = `${base}${base.includes("?") ? "&" : "?"}note=${note}`;
  return hash ? `${joined}#${hash}` : joined;
}

export async function requestFriend(form: FormData) {
  const { viewer, sql } = await start();
  const note = cleanText(str(form, "note"), REQUEST_NOTE_MAX);
  const outcome = await sendFriendRequest(
    sql,
    viewer.id,
    str(form, "to_id") ?? "",
    note,
  );
  redirect(withNote(back(form, "/inbox?tab=requests"), outcome));
}

export async function answerRequest(form: FormData) {
  const { viewer, sql } = await start();
  const accept = form.get("answer") === "accept";
  const ok = await answerFriendRequest(
    sql,
    str(form, "request_id") ?? "",
    viewer.id,
    accept,
  );
  redirect(
    withNote(
      back(form, "/inbox?tab=requests"),
      ok ? (accept ? "accepted" : "declined") : "gone",
    ),
  );
}

export async function cancelRequest(form: FormData) {
  const { viewer, sql } = await start();
  await cancelFriendRequest(sql, str(form, "request_id") ?? "", viewer.id);
  redirect(withNote(back(form, "/inbox?tab=requests"), "cancelled"));
}

export async function removeFriend(form: FormData) {
  const { viewer, sql } = await start();
  await unfriend(sql, viewer.id, str(form, "other_id") ?? "");
  redirect(withNote(back(form, "/inbox?tab=friends"), "unfriended"));
}

export async function block(form: FormData) {
  const { viewer, sql } = await start();
  await blockPlayer(sql, viewer.id, str(form, "other_id") ?? "");
  redirect("/inbox?tab=friends&note=blocked");
}

export async function unblock(form: FormData) {
  const { viewer, sql } = await start();
  await unblockPlayer(sql, viewer.id, str(form, "other_id") ?? "");
  redirect(withNote(back(form, "/inbox?tab=friends"), "unblocked"));
}

export async function report(form: FormData) {
  const { viewer, sql } = await start();
  const ok = await reportPlayer(
    sql,
    viewer.id,
    str(form, "other_id") ?? "",
    str(form, "reason") ?? "",
    cleanText(str(form, "details"), 500),
    str(form, "message_id"),
  );
  redirect(withNote(back(form, "/inbox"), ok ? "reported" : "report_failed"));
}

export async function send(form: FormData) {
  const { viewer, sql } = await start();
  const handle = str(form, "handle") ?? "";
  const path = /^[a-z0-9-]{3,40}$/.test(handle) ? `/inbox/${handle}` : "/inbox";
  const outcome = await sendMessage(
    sql,
    viewer.id,
    str(form, "friendship_id") ?? "",
    str(form, "body") ?? "",
  );
  redirect(
    outcome === "sent" || outcome === "empty" ? path : withNote(path, outcome),
  );
}

export async function setOnline(form: FormData) {
  const { viewer, sql } = await start();
  await sql`update players set show_online = ${form.get("show_online") === "on"} where id = ${viewer.id}`;
  redirect("/profile/edit?saved=extras#messaging");
}

export async function resolve(form: FormData) {
  const { viewer, sql } = await start();
  if (viewer.role !== "super_admin" && viewer.role !== "admin")
    redirect("/discover");
  await resolveReport(sql, str(form, "report_id") ?? "");
  redirect("/admin/reports");
}

/** Called from the chat screen, which then redraws itself. */
export async function react(
  messageId: string,
  emoji: string,
): Promise<boolean> {
  const { viewer, sql } = await start();
  return toggleReaction(sql, viewer.id, messageId, emoji);
}
