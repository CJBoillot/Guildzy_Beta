import { expect, test } from "@playwright/test";
import { signInForTest } from "./helpers";

test.describe.configure({ mode: "serial" });

test("a member sees their own hidden fields, another member does not", async ({
  page,
  context,
}) => {
  await signInForTest(context, "member");
  await page.goto("/profile");
  await expect(
    page.getByRole("heading", { level: 1, name: "Testy McTestface" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Main: Lumenveil Dawnmere · Priest · Healer · Alliance · Normal",
    ),
  ).toBeVisible();
  await expect(page.getByText("Gender")).toBeVisible();
  await expect(page.getByText("35 to 44")).toBeVisible();

  // The other player keeps gender and age hidden by default.
  await page.goto("/u/other-player");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Otherplayerwithaverylongname",
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Main: Emberwick Sootfall · Mage · Damage · Horde · PvP"),
  ).toBeVisible();
  const html = await page.content();
  expect(html).not.toContain("Woman");
  expect(html).not.toContain("45 to 54");
  expect(html).not.toContain("e2e-other@example.test");
  await expect(
    page
      .getByText("Profile", { exact: false })
      .filter({ hasText: "% complete" }),
  ).toHaveCount(0);
});

test("discover lists other members and not the viewer", async ({
  page,
  context,
}) => {
  await signInForTest(context, "member");
  await page.goto("/discover");
  await expect(
    page.getByRole("link", { name: /Otherplayerwithaverylongname/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Testy McTestface/ }),
  ).toHaveCount(0);
});

test("nobody gets past the first join screen without confirming they are 18 or older", async ({
  page,
  context,
}) => {
  await signInForTest(context, "new");
  await page.goto("/discover");
  await expect(page).toHaveURL(/\/join$/);
  await expect(page.getByText("Are you over 18?")).toBeVisible();
  // Tick the terms only, and switch off the browser's own check so the
  // request reaches the server.
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page
    .locator("input[name=adult]")
    .evaluate((el) => el.removeAttribute("required"));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("main [role=alert]")).toContainText("18 and over");
  await expect(
    page.getByRole("heading", { name: "Join Guildzy" }),
  ).toBeVisible();
});

test("a new player joins in two steps and lands on a 30% profile, then builds it up", async ({
  page,
  context,
}) => {
  await signInForTest(context, "new");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/join");
  await page.getByRole("checkbox", { name: "Yes, I am 18 or older" }).check();
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Almost in" })).toBeVisible();
  await page.getByLabel("Display name").fill("New Player");
  await page.getByRole("button", { name: "Join Guildzy" }).click();

  await expect(page).toHaveURL(/\/profile$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "New Player" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Profile 30% complete/ }),
  ).toBeVisible();
  await expect(
    page.getByText("Plays World of Warcraft: Forever"),
  ).toBeVisible();

  // Add a main character.
  await page.getByRole("link", { name: "Add a character" }).click();
  await page.getByLabel("Character first name").fill("Thessaly");
  await page.getByLabel("Character surname").fill("Vane");
  const characters = page.locator("#characters");
  await characters.getByText("Druid", { exact: true }).click();
  await characters.getByText("Healer", { exact: true }).click();
  await characters.getByText("Horde", { exact: true }).click();
  await characters.getByText("RP", { exact: true }).click();
  await page.getByRole("button", { name: "Add character" }).click();
  await expect(page.locator("main [role=status]")).toContainText(
    "Characters updated",
  );
  await expect(characters.getByText("Thessaly Vane")).toBeVisible();
  await expect(characters.getByText("MAIN", { exact: true })).toBeVisible();

  // Game details and about you.
  const game = page.locator("#game");
  await game.getByText("Europe", { exact: true }).click();
  await game.getByText("Apprentice", { exact: true }).click();
  await game.getByText("Guild", { exact: true }).click();
  await page.getByRole("button", { name: "Save game details" }).click();
  await expect(page.locator("main [role=status]")).toContainText(
    "Game details saved",
  );

  const about = page.locator("#about");
  await about.getByText("Prefer not to say", { exact: true }).click();
  await about.getByText("25 to 34", { exact: true }).click();
  await about.getByRole("checkbox", { name: /set my play style/ }).check();
  await page.getByRole("button", { name: "Save about you" }).click();
  await expect(page.locator("main [role=status]")).toContainText("Saved");

  await page.goto("/profile");
  await expect(
    page.getByRole("heading", { name: /Profile 75% complete/ }),
  ).toBeVisible();
  await expect(
    page.getByText("Main: Thessaly Vane · Druid · Healer · Horde · RP"),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Finish Tier 3" })).toBeVisible();
});

test("a character with a made-up class is refused", async ({
  page,
  context,
}) => {
  await signInForTest(context, "member");
  await page.goto("/profile/edit");
  // With a main already set, the form sits behind a small "+".
  await expect(page.getByLabel("Character first name")).toBeHidden();
  await page.locator("#characters summary").click();
  await page.getByLabel("Character first name").fill("Cheater");
  await page
    .locator("#characters input[name=f_class]")
    .first()
    .evaluate((el) => {
      (el as HTMLInputElement).value = "deathknight";
      (el as HTMLInputElement).checked = true;
    });
  const characters = page.locator("#characters");
  await characters.getByText("Tank", { exact: true }).click();
  await characters.getByText("Alliance", { exact: true }).click();
  await characters.getByText("Normal", { exact: true }).click();
  await page.getByRole("button", { name: "Add character" }).click();
  await expect(page.locator("main [role=alert]")).toContainText("pick a class");
  // After an error the form stays open so the player can fix it.
  await expect(page.getByLabel("Character first name")).toBeVisible();
  await expect(page.getByText("Cheater")).toHaveCount(0);
});
