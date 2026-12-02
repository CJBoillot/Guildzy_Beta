import { expect, test } from "@playwright/test";
import { signInForTest } from "./helpers";

// Every page, at phone, large phone, tablet and desktop widths.
const WIDTHS = [320, 390, 768, 1280];
const SIGNED_OUT = ["/", "/sign-in", "/sign-in?error=not-invited"];
const MEMBER = [
  "/discover",
  "/discover?cls=druid&role=tank&gender=woman&q=nothing-matches-this",
  "/discover?exp=master&lf=guild&alts=1",
  "/profile",
  "/profile/edit",
  "/u/other-player",
  "/inbox",
  "/inbox?tab=requests",
  "/inbox?tab=friends",
];
const NEWCOMER = ["/join"];

for (const path of [...SIGNED_OUT, ...MEMBER, ...NEWCOMER]) {
  for (const width of WIDTHS) {
    test(`${path} at ${width}px: no sideways scroll, tap targets are big enough`, async ({
      page,
      context,
    }) => {
      if (MEMBER.includes(path)) await signInForTest(context, "member");
      if (NEWCOMER.includes(path)) await signInForTest(context, "new");
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(path.split("?")[0]);

      const overflow = await page.evaluate(() => ({
        doc: document.documentElement.scrollWidth,
        view: document.documentElement.clientWidth,
        wide: [...document.querySelectorAll("body *")]
          .filter(
            (el) => el.getBoundingClientRect().right > window.innerWidth + 1,
          )
          .map((el) => el.tagName + "." + el.className)
          .slice(0, 5),
      }));
      expect(overflow.wide, "elements past the right edge").toEqual([]);
      expect(overflow.doc).toBeLessThanOrEqual(overflow.view);

      const small = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            "main a, main button, nav a, nav button, main label span.chip, main summary",
          ),
        ]
          // Skip anything not drawn at this width (display: none).
          .filter((el) => el.getClientRects().length > 0)
          .filter((el) => el.getBoundingClientRect().height < 44)
          .map((el) => (el.textContent ?? "").trim()),
      );
      expect(small, "buttons, links and choices under 44px tall").toEqual([]);
    });
  }
}

test("signed-out visitors to an app page are sent to sign-in", async ({
  page,
}) => {
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();
});

test("phones get a bottom bar and desktops a sidebar", async ({
  page,
  context,
}) => {
  await signInForTest(context, "member");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/discover");
  const nav = page.getByRole("navigation", { name: "Main" });
  const phone = await nav.boundingBox();
  // A floating bar: near the bottom edge, nearly full width.
  expect(phone!.y + phone!.height).toBeGreaterThan(800 - 24);
  expect(phone!.y + phone!.height).toBeLessThanOrEqual(800);
  expect(phone!.width).toBeGreaterThan(340);

  await page.setViewportSize({ width: 1280, height: 800 });
  const desktop = await nav.boundingBox();
  expect(desktop!.x).toBe(0);
  expect(desktop!.width).toBeLessThan(300);
  await expect(nav.getByRole("link", { name: "Discover" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
