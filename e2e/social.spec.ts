import { expect, test, type Page } from "@playwright/test";
import { signInForTest } from "./helpers";

test.describe.configure({ mode: "serial" });

async function noSidewaysScroll(page: Page) {
  const o = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    view: document.documentElement.clientWidth,
  }));
  expect(o.doc).toBeLessThanOrEqual(o.view);
}

test("friend request, accept, chat, unread badge, seen, friends-only reveal", async ({
  browser,
}) => {
  const memberCtx = await browser.newContext({
    viewport: { width: 390, height: 800 },
  });
  const otherCtx = await browser.newContext({
    viewport: { width: 320, height: 800 },
  });
  await signInForTest(memberCtx, "member");
  await signInForTest(otherCtx, "other");
  const member = await memberCtx.newPage();
  const other = await otherCtx.newPage();

  // Before friendship: Discord (friends only by default) is not in the page.
  await member.goto("/u/other-player");
  expect(await member.content()).not.toContain("emberwick#4242");

  // Member asks, with a note.
  await member.locator("main summary", { hasText: "Add friend" }).click();
  await member.getByLabel("Note").fill("Saw you like PvP. Fancy a duo?");
  await member.getByRole("button", { name: "Send friend request" }).click();
  await expect(member.locator("main [role=status]")).toContainText(
    "Friend request sent",
  );
  await expect(
    member.getByText("Friend request sent", { exact: true }),
  ).toBeVisible();

  // Other sees the badge and the request, and accepts.
  await other.goto("/discover");
  await expect(other.getByLabel("1 new")).toBeVisible();
  await other.goto("/inbox?tab=requests");
  await expect(other.getByText("Saw you like PvP. Fancy a duo?")).toBeVisible();
  await noSidewaysScroll(other);
  await other.getByRole("button", { name: "Accept" }).click();
  await expect(other.locator("main [role=status]")).toContainText(
    "now friends",
  );

  // Now friends: the member can see Discord, and can message.
  await member.goto("/u/other-player");
  await expect(member.getByText("emberwick#4242")).toBeVisible();
  await member.getByRole("link", { name: "Message" }).click();
  await expect(member).toHaveURL(/\/inbox\/other-player$/);
  await member
    .getByRole("textbox", { name: "Message" })
    .fill("Hello from the member");
  await member.getByRole("button", { name: "Send" }).click();
  await expect(member.getByText("Hello from the member")).toBeVisible();
  await expect(member.getByText("Seen", { exact: true })).toHaveCount(0);
  await noSidewaysScroll(member);
  // The header shows the display name with the main character under it,
  // and the day is marked above the first message.
  await expect(member.locator("h1:visible")).toHaveText(
    "Otherplayerwithaverylongname",
  );
  await expect(
    member.locator("header").getByText("Emberwick Sootfall"),
  ).toBeVisible();
  await expect(member.getByRole("separator")).toHaveCount(1);
  await expect(member.getByRole("separator")).toContainText(/^Today, /);

  // Other gets an unread count, opens the chat, replies.
  await other.goto("/inbox");
  await expect(other.getByLabel("1 unread")).toBeVisible();
  await expect(other.getByText("Hello from the member")).toBeVisible();
  await other.getByRole("link", { name: /Testy McTestface/ }).click();
  await expect(other).toHaveURL(/\/inbox\/testy-mctestface$/);
  await expect(other.locator("h1:visible")).toHaveCount(1);
  await noSidewaysScroll(other);
  await other
    .getByRole("textbox", { name: "Message" })
    .fill("Hi back, with a " + "long".repeat(60) + " word");
  await other.getByRole("button", { name: "Send" }).click();
  await expect(other.getByText(/Hi back, with a/)).toBeVisible();
  await noSidewaysScroll(other);

  // Member's side shows the reply and that theirs was seen (live or by polling).
  await expect(member.getByText(/Hi back, with a/)).toBeVisible({
    timeout: 15_000,
  });
  await member.reload();
  await expect(member.getByText("Hello from the member")).toBeVisible();
  await expect(member.getByText("Seen", { exact: true })).toHaveCount(0);
  await member.getByRole("textbox", { name: "Message" }).fill("Second one");
  await member.getByRole("button", { name: "Send" }).click();
  await expect(member.getByText("Second one")).toBeVisible();
  await other.goto("/inbox/testy-mctestface");
  await expect(other.getByText("Second one")).toBeVisible();
  await member.reload();
  await expect(member.getByText("Seen", { exact: true })).toBeVisible();

  // Reactions: other reacts to the member's message; the member sees it and adds theirs.
  await other.getByRole("button", { name: "Add a reaction" }).last().click();
  await other.getByRole("button", { name: "React with fire" }).click();
  await expect(
    other.getByRole("button", { name: /^fire\. Tap to remove yours/ }),
  ).toBeVisible();
  await noSidewaysScroll(other);
  await member.reload();
  const theirs = member.getByRole("button", {
    name: /^fire\. Tap to add yours/,
  });
  await expect(theirs).toBeVisible();
  await theirs.click();
  await expect(
    member.getByRole("button", { name: /^fire\. Tap to remove yours/ }),
  ).toBeVisible();
  await member.getByRole("button", { name: "Add a reaction" }).first().click();
  await member.getByRole("button", { name: "Add a reaction" }).first().click();
  await member
    .getByRole("button", { name: /^fire\. Tap to remove yours/ })
    .click();
  await expect(
    member.getByRole("button", { name: /^fire\. Tap to add yours/ }),
  ).toBeVisible();

  // Unread is cleared for the one who opened it.
  await other.goto("/inbox");
  await expect(other.getByLabel(/unread/)).toHaveCount(0);

  await memberCtx.close();
  await otherCtx.close();
});

test("only friends can open a chat; blocking removes the player", async ({
  browser,
}) => {
  const memberCtx = await browser.newContext();
  const otherCtx = await browser.newContext();
  await signInForTest(memberCtx, "member");
  await signInForTest(otherCtx, "other");
  const member = await memberCtx.newPage();
  const other = await otherCtx.newPage();

  const gone = member.getByRole("heading", { name: "That page isn't here" });
  await member.goto("/inbox/no-such-player");
  await expect(gone).toBeVisible();

  // The chat's "more" menu: remove, block, report, each behind a pop-up.
  await member.setViewportSize({ width: 390, height: 800 });
  await member.goto("/inbox/other-player");
  await member.getByRole("button", { name: "More options" }).click();
  await expect(member.getByRole("menuitem")).toHaveText([
    "Remove friend",
    "Block",
    "Report",
  ]);
  await member.getByRole("menuitem", { name: "Remove friend" }).click();
  const removeBox = member.getByRole("dialog", { name: /^Remove / });
  await expect(removeBox).toBeVisible();
  await member.keyboard.press("Escape");
  await expect(removeBox).toBeHidden();
  await member
    .getByRole("button", { name: "Report this message" })
    .first()
    .click();
  await expect(
    member.getByRole("dialog", { name: "Report this message?" }),
  ).toBeVisible();
  await member.getByRole("button", { name: "Cancel" }).click();

  // Report from the profile.
  await other.goto("/u/testy-mctestface");
  await other.getByRole("button", { name: "Report", exact: true }).click();
  const reportBox = other.getByRole("dialog", { name: /^Report / });
  await expect(reportBox).toBeVisible();
  // The pop-up stays inside a small phone screen.
  await other.setViewportSize({ width: 320, height: 568 });
  const fits = await reportBox.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return (
      r.left >= 0 &&
      r.right <= window.innerWidth &&
      r.top >= 0 &&
      r.bottom <= window.innerHeight
    );
  });
  expect(fits).toBe(true);
  await reportBox.getByRole("button", { name: "Send report" }).click();
  await expect(other.locator("main [role=status]")).toContainText(
    "report has been sent",
  );

  // A normal player cannot open the reports queue.
  await other.goto("/admin/reports");
  await expect(other).toHaveURL(/\/discover/);

  // Block: the friendship and chat go, and each disappears for the other.
  await other.goto("/u/testy-mctestface");
  await other.getByRole("button", { name: "Block", exact: true }).click();
  const blockBox = other.getByRole("dialog", { name: /^Block / });
  await blockBox.getByRole("button", { name: "Cancel" }).click();
  await expect(blockBox).toBeHidden();
  await other.getByRole("button", { name: "Block", exact: true }).click();
  await blockBox.getByRole("button", { name: "Block", exact: true }).click();
  await expect(other.locator("main [role=status]")).toContainText("blocked");
  await expect(other.getByRole("heading", { name: "Blocked" })).toBeVisible();

  await member.goto("/u/other-player");
  await expect(gone).toBeVisible();
  await member.goto("/inbox/other-player");
  await expect(gone).toBeVisible();
  await member.goto("/discover?q=Otherplayer");
  expect(await member.content()).not.toContain("Otherplayerwithaverylongname");

  // Unblock puts things back to strangers.
  await other.getByRole("button", { name: "Unblock" }).click();
  await expect(other.locator("main [role=status]")).toContainText("unblocked");
  await member.goto("/u/other-player");
  await expect(
    member.locator("main summary", { hasText: "Add friend" }),
  ).toBeVisible();

  await memberCtx.close();
  await otherCtx.close();
});
