// useScrollLock — lock <body> scroll while `isActive` is truthy, restoring the
// previous styles on release. Ref-counted across stacked overlays. When hiding
// the scrollbar widens the page, body padding makes up for it and
// --n-scrollbar-width on <html> lets fixed elements do the same.
import { watch, onMounted, onBeforeUnmount, type Ref } from "vue";

type ActiveSource = Ref<boolean> | (() => boolean);

let locks = 0;
let previousOverflow = "";
let previousPadding = "";

const WIDTH_VAR = "--n-scrollbar-width";

function lock(): void {
    if (locks === 0) {
        const root = document.documentElement;
        const before = root.clientWidth;
        previousOverflow = document.body.style.overflow;
        previousPadding = document.body.style.paddingRight;
        document.body.style.overflow = "hidden";
        // Measured, not assumed: overlay scrollbars and scrollbar-gutter
        // keep the width as it was.
        const gap = root.clientWidth - before;
        if (gap > 0) {
            const padding = parseFloat(getComputedStyle(document.body).paddingRight) || 0;
            document.body.style.paddingRight = `${padding + gap}px`;
            root.style.setProperty(WIDTH_VAR, `${gap}px`);
        }
    }
    locks++;
}

function unlock(): void {
    if (locks === 0) return;
    locks--;
    if (locks > 0) return;
    document.body.style.overflow = previousOverflow;
    document.body.style.paddingRight = previousPadding;
    document.documentElement.style.removeProperty(WIDTH_VAR);
}

export function useScrollLock(isActive: ActiveSource): void {
    const active =
        typeof isActive === "function" ? isActive : () => isActive.value;
    let held = false;

    function apply(on: boolean): void {
        if (on && !held) {
            lock();
            held = true;
        } else if (!on && held) {
            unlock();
            held = false;
        }
    }

    watch(active, (value) => apply(!!value), { flush: "post" });
    onMounted(() => {
        if (active()) apply(true);
    });
    onBeforeUnmount(() => apply(false));
}
