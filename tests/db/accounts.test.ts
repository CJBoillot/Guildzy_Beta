import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { claimAccount, findAccount } from "@/lib/accounts";

// Runs against a real Postgres with migrations applied. Skipped without one.
const url = process.env.TEST_DATABASE_URL;
const sql = url ? postgres(url, { prepare: false, max: 1 }) : null;
const tag = `t${Date.now()}`;
const mail = (name: string) => `${name}.${tag}@example.test`;

describe.skipIf(!sql)("accounts", () => {
  afterAll(async () => {
    await sql!`delete from players where email like ${"%." + tag + "@example.test"}`;
    await sql!`delete from invites where email like ${"%." + tag + "@example.test"}`;
    await sql!.end();
  });

  it("refuses someone who is not invited", async () => {
    const id = randomUUID();
    expect(await claimAccount(sql!, id, mail("stranger"))).toBeNull();
    expect(await findAccount(sql!, id)).toBeNull();
  });

  it("creates the account with the invite's role and spends the invite", async () => {
    await sql!`insert into invites (email, role) values (${mail("boss")}, 'super_admin')`;
    const id = randomUUID();
    const account = await claimAccount(sql!, id, mail("boss").toUpperCase());
    expect(account).toMatchObject({
      id,
      email: mail("boss"),
      role: "super_admin",
      joined: false,
      ageChecked: false,
    });
    const [invite] =
      await sql!`select uses from invites where email = ${mail("boss")}`;
    expect(invite.uses).toBe(1);
  });

  it("returns the same account on later sign-ins without spending again", async () => {
    await sql!`insert into invites (email) values (${mail("regular")})`;
    const id = randomUUID();
    const first = await claimAccount(sql!, id, mail("regular"));
    const second = await claimAccount(sql!, id, mail("regular"));
    expect(second).toEqual(first);
    expect(first?.role).toBe("player");
    const [invite] =
      await sql!`select uses from invites where email = ${mail("regular")}`;
    expect(invite.uses).toBe(1);
  });

  it("does not let a second person reuse a spent invite", async () => {
    await sql!`insert into invites (email) values (${mail("once")})`;
    expect(await claimAccount(sql!, randomUUID(), mail("once"))).not.toBeNull();
    expect(await claimAccount(sql!, randomUUID(), mail("once"))).toBeNull();
  });

  it("ignores an expired invite", async () => {
    await sql!`insert into invites (email, expires_at) values (${mail("late")}, now() - interval '1 day')`;
    expect(await claimAccount(sql!, randomUUID(), mail("late"))).toBeNull();
  });

  it("lets only one of two simultaneous sign-ins spend an invite", async () => {
    await sql!`insert into invites (email) values (${mail("race")})`;
    const other = postgres(url!, { prepare: false, max: 1 });
    const results = await Promise.all([
      claimAccount(sql!, randomUUID(), mail("race")).catch(() => null),
      claimAccount(other, randomUUID(), mail("race")).catch(() => null),
    ]);
    await other.end();
    expect(results.filter(Boolean)).toHaveLength(1);
  });
});
