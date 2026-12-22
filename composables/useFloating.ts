import { ref, watch, nextTick, onBeforeUnmount, type CSSProperties, type Ref } from "vue";
import { focusableWithin } from "./useFocusTrap.ts";

type FloatingAlign = "left" | "right"

interface FloatingOptions {
    matchWidth?: boolean;
    // Size to the content alone; by default a non-matching popup is still at
    // least as wide as its anchor.
    contentWidth?: boolean;
    // Never narrow while open: for popups whose content is filtered by typing.
    keepWidth?: boolean;
    // Height cap in px (also the flip threshold, minus 40px). @defaultValue 320
    maxHeight?: number;
    align?: FloatingAlign | (() => FloatingAlign);
}

export interface FloatingState {
    target: Ref<string | HTMLElement>;
    style: Ref<CSSProperties>;
}

// Teleported popup → the element it belongs to. A popup lives outside its
// owner's DOM, so "is this click inside me?" has to follow this link. Entries
// outlive the popup, which may already be gone when a listener runs.
const popupAnchors = new WeakMap<EventTarget, Element>();

/**
 * Whether an event happened inside `container`, or inside a teleported popup
 * (at any depth) whose anchor is inside it. Uses the dispatch-time path, so a
 * target removed by an earlier handler still counts. Call during dispatch.
 */
export function eventWithin(event: Event, container: Element | null): boolean {
    if (!container) return false;
    const queue: EventTarget[] = event.composedPath();
    const seen = new Set<EventTarget>();
    for (let i = 0; i < queue.length; i++) {
        const node = queue[i];
        if (node === container) return true;
        const anchor = popupAnchors.get(node);
        if (!anchor || seen.has(node)) continue;
        seen.add(node);
        for (let el: Node | null = anchor; el; el = el.parentNode) queue.push(el);
    }
    return false;
}

/**
 * Dispatched on a popup when Tab would leave it from a control that had opened
 * a popup of its own; `detail` is the original keyboard event.
 */
export const TAB_EXIT = "n-tab-exit";

// The teleported popup the element sits in, if any.
function hostPopup(el: Element): HTMLElement | null {
    for (let node = el.parentElement; node; node = node.parentElement) {
        if (popupAnchors.has(node)) return node;
    }
    return null;
}

/**
 * Tab pressed inside a teleported popup that should continue from its trigger
 * rather than from the popup's place at the end of the document. Moves focus to
 * the trigger and lets the browser carry on; inside an overlay, where the focus
 * trap owns the order, or inside another popup, it moves to the neighbour itself.
 */
export function tabFromPopup(
    event: KeyboardEvent,
    trigger: HTMLElement,
    popup: HTMLElement | null,
): void {
    const host = hostPopup(trigger);
    if (host) {
        const siblings = focusableWithin(host);
        const at = siblings.indexOf(trigger);
        const next = at === -1 ? undefined : siblings[at + (event.shiftKey ? -1 : 1)];
        if (next) {
            event.preventDefault();
            next.focus();
            return;
        }
        // The trigger is at the edge of the outer popup: let that one decide.
        trigger.focus();
        host.dispatchEvent(new CustomEvent(TAB_EXIT, { detail: event }));
        return;
    }
    const scope = trigger.closest<HTMLElement>("[data-overlay]");
    const items = scope
        ? focusableWithin(scope).filter((el) => !popup?.contains(el))
        : [];
    const index = items.indexOf(trigger);
    if (index === -1) {
        trigger.focus();
        return;
    }
    event.preventDefault();
    items[(index + (event.shiftKey ? -1 : 1) + items.length) % items.length].focus();
}

// Width the popup wants for its content (border-box). Inline sizing is lifted
// for one synchronous layout so the result never depends on the width set by
// the previous pass; reading scrollWidth instead fed that width back (minus the
// border) and the ResizeObserver shrank the popup frame by frame.
function naturalWidth(el: HTMLElement): number {
    const saved = el.style.cssText;
    el.style.position = "fixed";
    el.style.width = "max-content";
    el.style.minWidth = "";
    el.style.maxWidth = "none";
    const width = Math.ceil(el.getBoundingClientRect().width);
    el.style.cssText = saved;
    return width;
}

// Fixed from the first render: focus() or scrollIntoView() on a popup that is
// still in normal flow would scroll the page to wherever it landed.
const UNPLACED: CSSProperties = { position: "fixed", top: "0px", left: "0px" };

// Keep existing popups out of scroll-clipping bodies, but inside their overlay
// owner so inertness, focus trapping and layer order remain consistent.
export function useFloating(
    anchor: Ref<HTMLElement | null>,
    popup: Ref<HTMLElement | null>,
    open: Ref<boolean>,
    {
        matchWidth = true,
        contentWidth = false,
        keepWidth = false,
        maxHeight = 320,
        align = "left",
    }: FloatingOptions = {},
): FloatingState {
    const target = ref<string | HTMLElement>("body");
    const style = ref<CSSProperties>({ ...UNPLACED });
    let resize: ResizeObserver | null = null;
    // Side chosen when the popup opened; filtering or scrolling keeps it.
    let flipped: boolean | null = null;
    let widest = 0;

    function position() {
        if (!open.value || !anchor.value || !popup.value) return;

        const rect = anchor.value.getBoundingClientRect();
        const gap = 6;
        const margin = 8;
        let wanted = matchWidth
            ? rect.width
            : contentWidth
              ? naturalWidth(popup.value)
              : Math.max(rect.width, naturalWidth(popup.value));
        if (keepWidth) wanted = widest = Math.max(widest, wanted);
        const width = Math.min(wanted, window.innerWidth - margin * 2);
        const below = window.innerHeight - rect.bottom - gap - margin;
        const above = rect.top - gap - margin;
        // Re-decide only when scrolling has left the chosen side unusable.
        const collapsed =
            flipped !== null &&
            (flipped ? above < 96 && below > above : below < 96 && above > below);
        if (flipped === null || collapsed) {
            // Measure the height at the final width: labels may wrap.
            popup.value.style.width = `${width}px`;
            flipped =
                below < Math.min(popup.value.scrollHeight, maxHeight - 40) &&
                above > below;
        }
        const flip = flipped;
        const height = Math.max(0, flip ? above : below);
        const rightAligned = (typeof align === "function" ? align() : align) === "right";
        const left = Math.max(
            margin,
            Math.min(
                rightAligned ? rect.right - width : rect.left,
                window.innerWidth - width - margin,
            ),
        );

        popupAnchors.set(popup.value, anchor.value);
        style.value = {
            position: "fixed",
            left: `${left}px`,
            width: `${width}px`,
            minWidth: "0",
            maxWidth: `${width}px`,
            top: flip ? "auto" : `${rect.bottom + gap}px`,
            bottom: flip ? `${window.innerHeight - rect.top + gap}px` : "auto",
            maxHeight: `${Math.min(maxHeight, height)}px`,
            // Body popups must clear normal navigation; overlay-local popups
            // only need to clear their own panel content.
            zIndex: target.value === document.body ? 1250 : 2,
        };
        // The same values on the element now: callers focus or scroll popup
        // content before Vue re-renders the bound style.
        const s = popup.value.style;
        const next = style.value;
        s.position = "fixed";
        s.left = next.left as string;
        s.width = next.width as string;
        s.minWidth = next.minWidth as string;
        s.maxWidth = next.maxWidth as string;
        s.top = next.top as string;
        s.bottom = next.bottom as string;
        s.maxHeight = next.maxHeight as string;
        s.zIndex = String(next.zIndex);
    }

    function stop() {
        window.removeEventListener("resize", position);
        document.removeEventListener("scroll", position, true);
        resize?.disconnect();
        resize = null;
    }

    // Before the render, so the popup is mounted straight into its target.
    watch(open, (on) => {
        if (!on || typeof document === "undefined") return;
        flipped = null;
        widest = 0;
        style.value = { ...UNPLACED };
        target.value = anchor.value?.closest<HTMLElement>("[data-overlay]") ?? document.body;
    });

    watch(
        open,
        async (on) => {
            if (typeof document === "undefined") return;
            stop();
            if (!on) return;
            // Position in this flush, ahead of the caller's nextTick focus.
            if (!popup.value) await nextTick();
            if (!open.value) return;
            position();
            resize = new ResizeObserver(position);

            if (anchor.value) resize.observe(anchor.value);
            if (popup.value) resize.observe(popup.value);
            window.addEventListener("resize", position);
            document.addEventListener("scroll", position, true);
        },
        { flush: "post" },
    );
    onBeforeUnmount(() => {
        if (typeof window !== "undefined") stop();
    });

    return { target, style };
}
