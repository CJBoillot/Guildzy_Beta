import { getSql } from "@/db/client";

/**
 * Serves an uploaded profile picture. The address includes a version that
 * changes on every upload, so the picture can be cached for good and the
 * database is asked at most once per picture per cache.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; v: string }> },
) {
  const { id, v } = await params;
  const sql = getSql();
  if (
    !sql ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
      id,
    ) ||
    !/^\d{1,16}$/.test(v)
  ) {
    return new Response(null, { status: 404 });
  }
  const [row] = await sql<{ image: Buffer; mime: string }[]>`
    select pp.image, pp.mime
    from player_pictures pp join players p on p.id = pp.player_id
    where pp.player_id = ${id} and p.avatar = ${"custom:" + v}
  `;
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.image), {
    headers: {
      "Content-Type": row.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
