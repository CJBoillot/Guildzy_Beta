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

test("discover finds other members by name and leaves the viewer out", async ({
  page,
  context,
}) => {
  await signInForTest(context, "member");
  await page.goto("/discover?q=Otherplayer");
  await expect(
    page.getByRole("link", { name: /Otherplayerwithaverylongname/ }),
  ).toBeVisible();
  await page.goto("/discover?q=Testy");
  await expect(
    page.getByRole("heading", { name: "No players match" }),
  ).toBeVisible();
});

test("filters on a phone: open, choose, apply, then remove one", async ({
  page,
  context,
}) => {
  await signInForTest(context, "member");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/discover");
  const count = page.locator("main p[role=status]");
  await expect(count).toContainText("players, fullest profiles first");
  const all = Number((await count.textContent())!.match(/\d+/)![0]);

  // Closed until asked for.
  const filters = page.locator("#discover-filters");
  await expect(filters).toBeHidden();
  await page.getByRole("button", { name: "Filters" }).click();
  await filters.getByText("Druid", { exact: true }).click();
  await filters.getByText("Tank", { exact: true }).click();
  await page.getByRole("button", { name: "Show results" }).click();

  await expect(page).toHaveURL(/cls=druid/);
  await expect(count).toContainText("match your filters");
  const some = Number((await count.textContent())!.match(/\d+/)![0]);
  expect(some).toBeGreaterThan(0);
  expect(some).toBeLessThan(all);
  await expect(page.getByText("· Druid · Tank ·").first()).toBeVisible();
  // The panel closes again so the results are in view.
  await expect(filters).toBeHidden();

  await page.getByRole("link", { name: "Remove filter Role: Tank" }).click();
  await expect(page).not.toHaveURL(/role=tank/);
  await expect(page).toHaveURL(/cls=druid/);
  const more = Number((await count.textContent())!.match(/\d+/)![0]);
  expect(more).toBeGreaterThanOrEqual(some);
});

test("searching by gender leaves out players who keep it private, and says so", async ({
  page,
  context,
}) => {
  await signInForTest(context, "member");
  await page.goto("/discover?gender=woman&n=120");
  await expect(
    page.getByText("Players who keep their gender private are not included"),
  ).toBeVisible();
  // A seed who shows her gender is found; one who hides it is not.
  await expect(
    page.getByRole("link", { name: /Elena_seed Moravec_seed/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Nadia_seed Belovar_seed/ }),
  ).toHaveCount(0);
  // The other test member is a woman who hides it.
  await expect(
    page.getByRole("link", { name: /Otherplayerwithaverylongname/ }),
  ).toHaveCount(0);
});

test("on a wide screen the filters are open and apply on their own", async ({
  page,
  context,
}) => {
  await signInForTest(context, "member");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/discover");
  const filters = page.locator("#discover-filters");
  await expect(filters).toBeVisible();
  await filters.getByText("Horde", { exact: true }).click();
  await expect(page).toHaveURL(/faction=horde/);
  await expect(
    page.getByRole("link", { name: "Remove filter Faction: Horde" }),
  ).toBeVisible();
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

  // A free avatar is the last Tier 2 item.
  await page.getByRole("button", { name: "Dryad avatar" }).click();
  await expect(page.locator("main [role=status]")).toContainText(
    "Profile picture updated",
  );
  await expect(
    page.getByRole("button", { name: "Dryad avatar" }),
  ).toHaveAttribute("aria-pressed", "true");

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

test("a member uploads their own picture, crops it, and others see it", async ({
  page,
  context,
  browser,
}) => {
  await signInForTest(context, "member");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/profile/edit");
  await page
    .locator("#picture input[type=file]")
    .setInputFiles("e2e/fixtures/photo.png");

  const frame = page.getByRole("application");
  await expect(frame).toBeVisible();
  // The cropper fits a phone with no sideways scroll.
  const o = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    view: document.documentElement.clientWidth,
  }));
  expect(o.doc).toBeLessThanOrEqual(o.view);

  await page.getByRole("slider", { name: "Zoom" }).fill("2");
  const box = (await frame.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 + 60,
    box.y + box.height / 2 + 20,
    { steps: 4 },
  );
  await page.mouse.up();
  await page.getByRole("button", { name: "Use this picture" }).click();
  await expect(frame).toHaveCount(0);

  const shown = page.locator('#picture img[src^="/avatar/"]');
  await expect(shown).toBeVisible();
  const src = await shown.getAttribute("src");
  expect(src).toMatch(/^\/avatar\/[0-9a-f-]{36}\/\d+$/);
  const picture = await page.request.get(src!);
  expect(picture.status()).toBe(200);
  expect(["image/webp", "image/jpeg"]).toContain(
    picture.headers()["content-type"],
  );
  expect(picture.headers()["cache-control"]).toContain("immutable");
  expect((await picture.body()).length).toBeLessThan(120_000);

  // Another member sees it on the profile.
  const otherCtx = await browser.newContext();
  await signInForTest(otherCtx, "other");
  const other = await otherCtx.newPage();
  await other.goto("/u/testy-mctestface");
  await expect(other.locator(`main img[src="${src}"]`)).toBeVisible();
  await otherCtx.close();

  // Removing it goes back to the initial, and the old address stops working.
  await page.getByRole("button", { name: "Remove picture" }).click();
  await expect(page.locator("main [role=status]")).toContainText(
    "Profile picture updated",
  );
  await expect(page.locator('#picture img[src^="/avatar/"]')).toHaveCount(0);
  expect((await page.request.get(src!)).status()).toBe(404);
});
