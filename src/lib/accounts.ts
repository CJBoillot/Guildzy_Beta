import type postgres from "postgres";
import type { Role } from "@/db/schema";

export type Account = { id: string; email: string; role: Role };

type Sql = ReturnType<typeof postgres>;

/** The account for a signed-in user, or null if they have none. One query. */
export async function findAccount(
  sql: Sql,
  userId: string,
): Promise<Account | null> {
  const rows = await sql<Account[]>`
    select id, email, role from players where id = ${userId}
  `;
  return rows[0] ?? null;
}

/**
 * Return the user's account, creating it if their email holds an unused,
 * unexpired invite. Returns null when they are not invited. The invite is
 * consumed and the account created in one statement, so two sign-ins at the
 * same moment cannot both spend it.
 */
export async function claimAccount(
  sql: Sql,
  userId: string,
  rawEmail: string,
): Promise<Account | null> {
  const email = rawEmail.trim().toLowerCase();
  const rows = await sql<Account[]>`
    with existing as (
      select id, email, role from players where id = ${userId}
    ),
    claimed as (
      update invites
         set uses = uses + 1
       where email = ${email}
         and uses < max_uses
         and (expires_at is null or expires_at > now())
         and not exists (select 1 from existing)
      returning role
    ),
    created as (
      insert into players (id, email, role)
      select ${userId}, ${email}, role from claimed
      on conflict do nothing
      returning id, email, role
    )
    select id, email, role from existing
    union all
    select id, email, role from created
  `;
  return rows[0] ?? null;
}
