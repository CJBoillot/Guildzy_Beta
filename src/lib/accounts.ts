import type postgres from "postgres";
import type { Role } from "@/db/schema";

export type Account = {
  id: string;
  email: string;
  role: Role;
  displayName: string | null;
  handle: string | null;
  /** Accepted the terms and passed the age check (first join screen). */
  ageChecked: boolean;
  /** Finished Tier 1: has a display name and a main game. */
  joined: boolean;
};

type AccountRow = {
  id: string;
  email: string;
  role: Role;
  display_name: string | null;
  handle: string | null;
  age_checked: boolean;
  joined: boolean;
};

const toAccount = (r: AccountRow): Account => ({
  id: r.id,
  email: r.email,
  role: r.role,
  displayName: r.display_name,
  handle: r.handle,
  ageChecked: r.age_checked,
  joined: r.joined,
});

type Sql = ReturnType<typeof postgres>;

/** The account for a signed-in user, or null if they have none. One query. */
export async function findAccount(
  sql: Sql,
  userId: string,
): Promise<Account | null> {
  const rows = await sql<AccountRow[]>`
    select id, email, role, display_name, handle,
      (terms_accepted_at is not null and date_of_birth is not null) as age_checked,
      (joined_at is not null) as joined
    from players where id = ${userId}
  `;
  return rows[0] ? toAccount(rows[0]) : null;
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
  const rows = await sql<AccountRow[]>`
    with existing as (
      select id, email, role, display_name, handle,
        (terms_accepted_at is not null and date_of_birth is not null) as age_checked,
        (joined_at is not null) as joined
      from players where id = ${userId}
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
    select id, email, role, display_name, handle, age_checked, joined from existing
    union all
    select id, email, role, null, null, false, false from created
  `;
  return rows[0] ? toAccount(rows[0]) : null;
}
