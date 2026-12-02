"use server";

import { redirect } from "next/navigation";
import { getSql } from "@/db/client";
import { requireMember } from "@/lib/auth";
import { PICTURE_MAX_BYTES, isPreset, pictureType } from "@/lib/avatars";
import { str } from "@/lib/form";
import { refreshCompleteness } from "@/lib/profile/data";

export type UploadResult = { ok: true } | { ok: false; error: string };

/** Use one of the free avatars. Any uploaded picture is discarded. */
export async function choosePreset(form: FormData) {
  const viewer = await requireMember();
  const sql = getSql();
  const key = str(form, "avatar") ?? "";
  if (!sql || !isPreset(key)) redirect("/profile/edit?error=picture#picture");
  await sql.begin(async (tx) => {
    await tx`update players set avatar = ${"preset:" + key} where id = ${viewer.id}`;
    await tx`delete from player_pictures where player_id = ${viewer.id}`;
  });
  await refreshCompleteness(sql, viewer.id);
  redirect("/profile/edit?saved=picture#picture");
}

/**
 * Save a picture the browser has already cropped to a small square. The
 * server still checks it is a real image of the right kind and size.
 */
export async function uploadPicture(form: FormData): Promise<UploadResult> {
  const viewer = await requireMember();
  const sql = getSql();
  if (!sql) return { ok: false, error: "That isn't possible right now." };
  const file = form.get("picture");
  if (!(file instanceof Blob) || file.size === 0) {
    return { ok: false, error: "No picture was received." };
  }
  if (file.size > PICTURE_MAX_BYTES) {
    return { ok: false, error: "That picture is too large." };
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = pictureType(bytes);
  if (!mime)
    return { ok: false, error: "That file isn't a picture we can use." };

  await sql.begin(async (tx) => {
    await tx`
      insert into player_pictures (player_id, image, mime, updated_at)
      values (${viewer.id}, ${bytes}, ${mime}, now())
      on conflict (player_id) do update
        set image = excluded.image, mime = excluded.mime, updated_at = now()
    `;
    // A new version in the address, so no browser shows the old picture.
    await tx`update players set avatar = ${"custom:" + Date.now()} where id = ${viewer.id}`;
  });
  await refreshCompleteness(sql, viewer.id);
  return { ok: true };
}

export async function removePicture() {
  const viewer = await requireMember();
  const sql = getSql();
  if (!sql) redirect("/profile/edit?error=unavailable");
  await sql.begin(async (tx) => {
    await tx`update players set avatar = null where id = ${viewer.id}`;
    await tx`delete from player_pictures where player_id = ${viewer.id}`;
  });
  await refreshCompleteness(sql, viewer.id);
  redirect("/profile/edit?saved=picture#picture");
}
