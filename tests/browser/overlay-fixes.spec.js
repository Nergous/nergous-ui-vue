// Regressions for overlay, popup and scroll-spy fixes. Same isolation as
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
    await page.goto("/?mode=overlay-fixes");
    await page.waitForFunction(() => !!window.audit);
});

const pushToast = (page) =>
    page.evaluate(() =>
        window.audit.ds.useToast().push({ title: "Saved", duration: 0 }),
    );

test("toasts stay above a modal, clickable and not inert", async ({ page }) => {
    await page.locator("#fx-open").click();
    await pushToast(page);
    const toast = page.locator(".n-toast");
    await expect(toast).toBeVisible();
    expect(
        await page.locator(".n-toaster").evaluate((el) => el.inert),
    ).toBe(false);
    expect(
        await toast.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return el.contains(
                document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
            );
        }),
    ).toBe(true);
    await toast.getByRole("button", { name: "Dismiss" }).click();
    await expect(toast).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Form" })).toBeVisible();
});

test("a toast can be reached with Tab while a modal is open", async ({ page }) => {
    await page.locator("#fx-open").click();
    const dialog = page.getByRole("dialog", { name: "Form" });
    await expect(dialog).toBeVisible();
    await pushToast(page);
    const dismiss = page.getByRole("button", { name: "Dismiss" });
    await expect(dismiss).toBeVisible();
    const focused = () => dismiss.evaluate((el) => el === document.activeElement);
    for (let i = 0; i < 8 && !(await focused()); i++) {
        await page.keyboard.press("Tab");
    }
    await expect(dismiss).toBeFocused();
    // The cycle goes back into the dialog, and Shift+Tab returns to the toast.
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Shift+Tab");
    await expect(dismiss).toBeFocused();
});

test("Tab leaves a popover from a list opened by its last control", async ({ page }) => {
    await page.getByRole("button", { name: "Tail", exact: true }).click();
    const panel = page.locator(".n-pop__panel");
    const trigger = panel.getByRole("button", { name: /^Tail letters/ });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("checkbox", { name: "Alpha" })).toBeVisible();
    const after = page.locator("#fx-tail");
    const left = () => after.evaluate((el) => el === document.activeElement);
    for (let i = 0; i < 8 && !(await left()); i++) {
        await page.keyboard.press("Tab");
    }
    await expect(after).toBeFocused();
    await expect(panel).toBeHidden();
});

test("a text selection dragged out of a dialog does not close it", async ({
    page,
}) => {
    await page.locator("#fx-open").click();
    const dialog = page.getByRole("dialog", { name: "Form" });
    const field = dialog.getByRole("textbox", { name: "Form field" });
    const box = await field.boundingBox();
    await page.mouse.move(box.x + 20, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(5, 5, { steps: 4 });
    await page.mouse.up();
    await expect(dialog).toBeVisible();
    // A real backdrop click still closes it.
    await page.mouse.click(5, 5);
    await expect(dialog).toBeHidden();
});

test("a confirm dialog cannot be dismissed while the action runs", async ({
    page,
}) => {
    await page.locator("#fx-ask").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(
        dialog.getByRole("button", { name: "Close" }),
    ).toBeDisabled();
    await page.keyboard.press("Escape");
    await page.mouse.click(5, 5);
    await expect(dialog).toBeVisible();
    expect(await page.evaluate(() => window.audit.cancels)).toBe(0);
    await page.evaluate(() => window.audit.fixes.finish());
    await expect(dialog).toBeHidden();
});

test("popover stays open while its child popups are used", async ({ page }) => {
    const toggle = page.getByRole("button", { name: "Filters" });
    const panel = page.locator(".n-pop__panel");
    await toggle.click();

    await panel.getByRole("combobox", { name: "Popover select" }).click();
    await page.getByRole("option", { name: "Beta" }).click();
    await expect(panel).toBeVisible();

    await panel.getByRole("button", { name: /^Popover letters/ }).click();
    await page.getByRole("checkbox", { name: "Alpha" }).click();
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");

    await panel.locator(".n-dp__toggle").click();
    const picker = page.locator(".n-dp__pop");
    await expect(picker).toBeVisible();
    await picker
        .locator(".n-dp__cell")
        .filter({ hasText: /^15$/ })
        .first()
        .click();
    expect(await page.evaluate(() => window.audit.dp.date.value)).toBe(
        "2026-10-15",
    );
    await expect(panel).toBeVisible();

    await page.locator("h1").click();
    await expect(panel).toBeHidden();
});

test("Tab moves into the popover panel and back to the button", async ({
    page,
}) => {
    const toggle = page.getByRole("button", { name: "Filters" });
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".n-pop__panel")).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(
        page.getByRole("combobox", { name: "Popover select" }),
    ).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(toggle).toBeFocused();
});

test("dropdown opens without scrolling the page and Tab continues from it", async ({
    page,
}) => {
    const trigger = page.locator("#fx-menu");
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem", { name: "First" })).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("menu")).toBeHidden();
    await expect(page.locator("#fx-after")).toBeFocused();
});

test("command palette shortcut works on a Cyrillic layout and fits without reset styles", async ({
    page,
}) => {
    // The library must not depend on the optional reset class.
    await page.evaluate(() => (document.body.className = ""));
    await page.evaluate(() =>
        window.dispatchEvent(
            new KeyboardEvent("keydown", {
                key: "л",
                code: "KeyK",
                ctrlKey: true,
                bubbles: true,
                cancelable: true,
            }),
        ),
    );
    await expect(page.locator(".n-cmd")).toBeVisible();
    expect(
        await page
            .locator(".n-cmd__list")
            .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBe(0);
});

test("anchored form keeps the initial section and a picked short last section", async ({
    page,
}) => {
    const form = page.locator(".n-aform");
    const item = (name) => form.getByRole("button", { name });
    const section = () =>
        page.evaluate(() => window.audit.fixes.section.value);
    await expect(item("Beta section")).toHaveAttribute("aria-current", "true");
    expect(await section()).toBe("b");

    await item("Gamma section").click();
    await expect
        .poll(() =>
            form
                .locator(".n-aform__scroll")
                .evaluate(
                    (el) => el.scrollHeight - el.clientHeight - el.scrollTop,
                ),
        )
        .toBeLessThan(2);
    await expect(item("Gamma section")).toHaveAttribute("aria-current", "true");
    expect(await section()).toBe("c");

    // The user's own scrolling takes over again.
    await form.locator(".n-aform__scroll").hover();
    await page.mouse.wheel(0, -2000);
    await expect.poll(section).toBe("a");
});
