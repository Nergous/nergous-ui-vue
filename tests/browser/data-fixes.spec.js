// Regressions for table, pagination, tooltip and token fixes. Same isolation as
// regressions.spec.js: only the local fixture origin is reachable.
import { test, expect } from "@playwright/test";

test.beforeEach(async ({ context, page }) => {
    await context.route("**/*", (route) =>
        new URL(route.request().url()).origin === "http://127.0.0.1:4179"
            ? route.continue()
            : route.abort(),
    );
    page.on("pageerror", (error) => {
        throw error;
    });
});

async function load(page) {
    await page.goto("/?mode=data");
    await page.waitForFunction(() => !!window.dataAudit);
}

test("selecting a row shows the toolbar without moving any row", async ({ page }) => {
    await load(page);
    const table = page.locator("#sort-table");
    const second = table.locator("tbody tr").nth(1);
    const before = await second.boundingBox();
    await table.getByRole("checkbox", { name: "Select row" }).first().click();
    await expect(table.locator(".n-table__bulk")).toBeVisible();
    expect((await second.boundingBox()).y).toBe(before.y);
    // the covered sort control leaves the Tab order, select-all stays usable
    await expect(table.locator(".n-table__sort")).toHaveAttribute("tabindex", "-1");
    await table.getByRole("checkbox", { name: "Select all" }).click();
    await expect(table.getByText("6 selected")).toBeVisible();
});

test("sorting follows the locale and numbers without resizing columns", async ({ page }) => {
    await load(page);
    const table = page.locator("#sort-table");
    const head = table.locator("thead th").nth(1);
    const before = await head.boundingBox();
    await table.getByRole("button", { name: "Name" }).click();
    await expect(table.locator("tbody td[data-label='Name']")).toHaveText([
        "item9",
        "item10",
        "Апельсин",
        "Ёж",
        "Жук",
        "Яблоко",
    ]);
    const after = await head.boundingBox();
    expect(Math.abs(after.width - before.width)).toBeLessThan(0.5);
});

test("loading keeps the page and footer and never says there is no data", async ({ page }) => {
    await load(page);
    const table = page.locator("#paged-table");
    await table.getByRole("button", { name: "2", exact: true }).click();
    await expect(table.getByText("4–6 of 30")).toBeVisible();
    await page.evaluate(() => {
        window.dataAudit.loading.value = true;
        window.dataAudit.rows.value = [];
    });
    await expect(table.locator(".n-table__skeleton-row")).toHaveCount(3);
    await expect(table.getByRole("status")).toHaveText("Loading…");
    await expect(table.getByText("No data")).toHaveCount(0);
    await expect(table.locator('[aria-current="page"]')).toHaveText("2");
    await page.evaluate(() => {
        window.dataAudit.rows.value = window.dataAudit.many;
        window.dataAudit.loading.value = false;
    });
    await expect(table.getByText("4–6 of 30")).toBeVisible();
    // v-model:page: the app returns to the first page, e.g. after a new filter
    await page.evaluate(() => (window.dataAudit.page.value = 1));
    await expect(table.getByText("1–3 of 30")).toBeVisible();
});

test("pager keeps seven entries and a steady next button", async ({ page }) => {
    await load(page);
    const pager = page.locator("#pager .n-pg__pages");
    const next = pager.getByRole("button", { name: "Next page" });
    const positions = [];
    for (const number of [1, 4, 5, 10, 17, 20]) {
        await page.evaluate((n) => (window.dataAudit.pager.value = n), number);
        await expect(pager.locator('[aria-current="page"]')).toHaveText(String(number));
        await expect(pager.locator(":scope > *")).toHaveCount(9);
        positions.push(Math.round((await next.boundingBox()).x));
    }
    expect(new Set(positions).size).toBe(1);
});

test("phone layout keeps the pager, select-all and empty view usable", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await load(page);
    const paged = page.locator("#paged-table");
    const wrap = await paged.locator(".n-table-wrap").boundingBox();
    const next = await paged.getByRole("button", { name: "Next page" }).boundingBox();
    expect(next.x + next.width).toBeLessThanOrEqual(wrap.x + wrap.width);

    const table = page.locator("#sort-table");
    await expect(table.locator("thead button, thead [role='checkbox']")).toHaveCount(0);
    await table.getByRole("checkbox", { name: "Select all" }).click();
    await expect(table.getByText("6 selected")).toBeVisible();

    await expect(page.locator("#empty-table tbody td")).toHaveCSS("display", "block");
});

test("tooltips near the right edge stay readable and add no scrollbar", async ({ page }) => {
    await load(page);
    await expect(page.locator(".n-tip__bubble")).toHaveCSS("display", "none");
    await expect(page.locator(".n-tip")).toHaveAccessibleDescription(
        "A rather long explanation of this value",
    );
    expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBe(true);
    await page.locator("#edge-icon").hover();
    const bubble = page.locator(".n-itip");
    await expect(bubble).toHaveText("Delete the selected records");
    // one line, wider than the room left of the edge, and inside the viewport
    await expect
        .poll(async () => {
            const box = await bubble.boundingBox();
            return box.width > 120 && box.height < 40 && box.x + box.width <= 1100;
        })
        .toBe(true);
    await page.locator("#edge-tip").hover();
    await expect(page.locator(".n-tip__bubble")).toBeVisible();
});

test("progress rounds its value, takes a name, and themes set color-scheme", async ({ page }) => {
    await load(page);
    const bar = page.getByRole("progressbar", { name: "Storage used" });
    await expect(bar).toHaveAttribute("aria-valuenow", "33");
    await expect(page.getByText("33%")).toBeVisible();
    const scheme = () =>
        page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
    expect(await scheme()).toBe("light");
    await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
    expect(await scheme()).toBe("dark");
});
