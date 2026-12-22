// Browser regressions for the form controls. Same isolation as kit.spec.js:
// only the local fixture origin is reachable.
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
    await page.goto("/?mode=form-fixes");
    await page.waitForFunction(() => !!window.audit);
});
const value = (page, key) => page.evaluate((k) => window.audit[k].value, key);
const set = (page, key, v) =>
    page.evaluate(([k, x]) => (window.audit[k].value = x), [key, v]);
const box = (locator) =>
    locator.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { width: r.width, height: r.height };
    });

test("fields fill their column without the optional reset", async ({ page }) => {
    await page.evaluate(() => document.body.classList.remove("nergous-ui-vue-reset"));
    for (const name of ["Due", "Plain", "Notes"]) {
        const field = page.getByRole("textbox", { name, exact: true });
        expect((await box(field)).width, name).toBeLessThanOrEqual(260);
    }
});

test("controls of one size share a height in every density", async ({ page }) => {
    // Switching the density animates some heights: measure the final ones.
    await page.addStyleTag({ content: "* { transition: none !important; }" });
    for (const density of ["compact", "comfortable", "spacious"]) {
        await page.evaluate((d) => (document.documentElement.dataset.density = d), density);
        const heights = {};
        for (const size of ["sm", "md", "lg"]) {
            const found = await page.locator(".row-" + size).evaluate((row) =>
                [
                    ".n-btn",
                    ".n-input",
                    ".n-select__control",
                    ".n-selects__control",
                    ".n-ms__control",
                    ".n-dp__input",
                    ".n-seg",
                ].map((s) => Math.round(row.querySelector(s).getBoundingClientRect().height)),
            );
            expect(new Set(found).size, `${density} ${size}: ${found}`).toBe(1);
            heights[size] = found[0];
        }
        expect(heights.sm, density).toBeLessThanOrEqual(heights.md);
        expect(heights.md, density).toBeLessThan(heights.lg);
    }
});

test("a narrow search select keeps labels whole and its list width while typing", async ({
    page,
}) => {
    const control = page.locator(".row-md .n-selects__control");
    await control.click();
    const popup = page.locator(".n-selects__pop");
    await expect(popup).toBeVisible();
    const open = (await box(popup)).width;
    expect(open).toBeGreaterThan((await box(control)).width);
    await popup.locator("input").fill("Alpha");
    await expect(popup.getByRole("option")).toHaveCount(1);
    expect((await box(popup)).width).toBe(open);
});

test("unreadable date text does not submit the previous value", async ({ page }) => {
    const input = page.getByRole("textbox", { name: "Due", exact: true });
    await input.fill("31/31/2026");
    await input.press("Enter");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveAccessibleDescription("Unrecognized value");
    await expect(page.getByText("Unrecognized value")).toBeVisible();
    expect(await value(page, "submits")).toBe(0);
    expect(await value(page, "badDue")).toBe(true);
    expect(await input.evaluate((el) => el.validity.customError)).toBe(true);

    await input.fill("10/20/2026");
    await input.press("Enter");
    await expect.poll(() => value(page, "submits")).toBe(1);
    expect(await value(page, "due")).toBe("2026-10-20");
    expect(await value(page, "badDue")).toBe(false);
});

test("error fields keep the danger ring while focused", async ({ page }) => {
    const input = page.getByRole("textbox", { name: "Broken" });
    const danger = await page.evaluate(() => {
        const probe = document.createElement("i");
        probe.style.color = "var(--danger)";
        document.body.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
    });
    await input.focus();
    await expect(input).toHaveCSS("border-top-color", danger);
    await expect(input).toHaveCSS("box-shadow", `${danger} 0px 0px 0px 2px`);
});

test("number and trim modifiers do not rewrite text being typed", async ({ page }) => {
    const amount = page.getByRole("textbox", { name: "Amount" });
    await amount.fill("");
    await amount.pressSequentially("1.50");
    await expect(amount).toHaveValue("1.50");
    expect(await value(page, "amount")).toBe(1.5);
    await amount.press("Tab");
    await expect(amount).toHaveValue("1.5");

    const title = page.getByRole("textbox", { name: "Title" });
    await title.pressSequentially("two words ");
    await expect(title).toHaveValue("two words ");
    expect(await value(page, "title")).toBe("two words");
});

test("a loading button keeps its width and name", async ({ page }) => {
    const button = page.locator(".saver");
    const before = await box(button);
    await set(page, "loading", true);
    await expect(button).toHaveAttribute("aria-busy", "true");
    expect((await box(button)).width).toBeCloseTo(before.width, 0);
    await expect(button).toHaveAccessibleName(/Save changes/);
});

test("disabled options cannot be chosen by pointer or keyboard", async ({ page }) => {
    for (const [role, group, name] of [
        ["radio", "Segments", "radiogroup"],
        ["radio", "Radios", "radiogroup"],
        ["tab", null, "tablist"],
    ]) {
        const scope = group ? page.getByRole(name, { name: group, exact: true }) : page.getByRole(name);
        const second = scope.getByRole(role, { name: "Second" });
        await expect(second).toBeDisabled();
        await second.click({ force: true });
        const first = scope.getByRole(role, { name: "First" });
        const third = scope.getByRole(role, { name: "Third" });
        await first.focus();
        await page.keyboard.press("ArrowRight");
        await expect(third).toBeFocused();
        await page.keyboard.press("Home");
        await expect(first).toBeFocused();
    }
});

test("multi-select keeps values the options do not offer", async ({ page }) => {
    await page.getByRole("button", { name: /^Kept:/ }).click();
    await page.getByRole("group", { name: "Kept" }).getByRole("checkbox", { name: "Alpha" }).click();
    expect(await value(page, "chosen")).toEqual(["a", "gone"]);
});

test("multi-select Tab past the panel continues from the button", async ({ page }) => {
    const trigger = page.getByRole("button", { name: /^Kept:/ });
    await trigger.click();
    const panel = page.getByRole("group", { name: "Kept" });
    await expect(panel.getByRole("checkbox").first()).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(panel).toBeHidden();
    await expect(trigger).toBeFocused();
});

test("choosing a longer option does not resize the select", async ({ page }) => {
    const control = page.getByRole("combobox", { name: "Order" });
    const before = await box(control);
    await control.click();
    await page.getByRole("option", { name: "Beta with a much longer label" }).click();
    await expect(control).toBeFocused();
    expect((await box(control)).width).toBeCloseTo(before.width, 0);
});

test("opening a select scrolls its list, not the page", async ({ page }) => {
    const control = page.getByRole("combobox", { name: "Far" });
    await control.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const top = await page.evaluate(() => window.scrollY);
    await control.click();
    const selected = page.getByRole("option", { name: "Item 39" });
    await expect(selected).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBe(top);
});

test("Escape closes only the dropdown inside a modal", async ({ page }) => {
    await page.locator("#open-picker-modal").click();
    const dialog = page.getByRole("dialog", { name: "Edit" });

    const plain = dialog.getByRole("combobox", { name: "In modal", exact: true });
    await plain.click();
    await page.getByRole("option", { name: "Alpha" }).click();
    await expect(plain).toBeFocused();

    const searched = dialog.getByRole("combobox", { name: "Searched in modal" });
    await searched.click();
    const search = page.locator(".n-selects__search");
    await search.fill("zzz");
    await page.locator(".n-selects__empty").click();
    await expect(search).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator(".n-selects__pop")).toBeHidden();
    await expect(dialog).toBeVisible();
    await expect(searched).toBeFocused();
});

test("rich text keeps the list after its last character is erased", async ({ page }) => {
    const editor = page.getByRole("textbox", { name: "Body" });
    await editor.locator("li").click();
    await page.keyboard.press("End");
    await page.keyboard.press("Backspace");
    await expect.poll(() => value(page, "html")).toBe("");
    await expect(editor.locator("ul li")).toHaveCount(1);
    await page.keyboard.type("y");
    await expect.poll(() => value(page, "html")).toMatch(/<li>y(<br>)?<\/li>/);
});
