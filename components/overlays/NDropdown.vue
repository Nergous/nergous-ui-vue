<script setup lang="ts">
import {
    ref,
    watch,
    nextTick,
    onMounted,
    onUpdated,
    onBeforeUnmount,
    useId,
    type PropType,
} from "vue";
import NIcon from "../primitives/NIcon.vue";
import {
    useFloating,
    eventWithin,
    tabFromPopup,
} from "../../composables/useFloating.ts";
import { useDismiss } from "../../composables/useDismiss.ts";

// NDropdown — WAI-ARIA menu button. Trigger goes in the default slot (receives
// { open }). Emits `select` with the chosen item; that item's action?.() also runs.
// items: [{ label, icon?, danger?, divider?, selected?, action? }]. align: left | right.
// Keyboard: ↓/Enter/Space open & focus first item; ↑/↓/Home/End move; Esc closes;
// Tab closes and moves on from the trigger.
type DropdownAlign = "left" | "right";

interface DropdownItem {
    label?: string;
    icon?: string;
    danger?: boolean;
    divider?: boolean;
    selected?: boolean;
    action?: () => void;
}

const props = defineProps({
    items: {
        type: Array as PropType<DropdownItem[]>,
        default: () => [],
    },
    align: {
        type: String as PropType<DropdownAlign>,
        default: "left",
        validator: (value: string) => ["left", "right"].includes(value),
    }, // left | right
});
const emit = defineEmits<{
    select: [item: DropdownItem];
}>();

const open = ref(false);
const root = ref<HTMLElement | null>(null);
const menuEl = ref<HTMLElement | null>(null);
const floating = useFloating(root, menuEl, open, {
    matchWidth: false,
    align: () => props.align,
});
const menuId = useId();
const triggerEl = ref<HTMLElement | null>(null);
// Preserve the legacy slot API while placing state on its real interactive
// control rather than an anonymous span (invalid ARIA for aria-expanded).
function syncTrigger(): void {
    const wrapper = triggerEl.value;
    if (!wrapper) return;
    const control =
        wrapper.querySelector("button, a[href], [role=button]") || wrapper;
    if (control === wrapper) {
        wrapper.setAttribute("role", "button");
        wrapper.tabIndex = 0;
    } else {
        wrapper.removeAttribute("role");
        wrapper.removeAttribute("tabindex");
    }
    control.setAttribute("aria-haspopup", "menu");
    control.setAttribute("aria-expanded", String(open.value));
    if (open.value) control.setAttribute("aria-controls", menuId);
    else control.removeAttribute("aria-controls");
}
onMounted(syncTrigger);
onUpdated(syncTrigger);
let triggerReturnEl: HTMLElement | null = null;

function menuItems(): HTMLElement[] {
    return menuEl.value
        ? Array.from(
              menuEl.value.querySelectorAll<HTMLElement>(".n-dd__item"),
          )
        : [];
}
function focusItem(i: number, options?: FocusOptions): void {
    const items = menuItems();
    if (items.length) items[(i + items.length) % items.length].focus(options);
}

function openMenu(focusFirst: boolean): void {
    // The control itself, not activeElement: some browsers do not focus a
    // button on click, which would lose the place to return to.
    const wrapper = triggerEl.value;
    triggerReturnEl =
        wrapper?.querySelector<HTMLElement>("button, a[href], [role=button]") ??
        wrapper;
    open.value = true;
    if (focusFirst) nextTick(() => focusItem(0, { preventScroll: true }));
}
function closeMenu(returnFocus: boolean): void {
    open.value = false;
    if (returnFocus && triggerReturnEl) triggerReturnEl.focus();
}
function toggle(): void {
    open.value ? closeMenu(false) : openMenu(true);
}

function onTriggerKeydown(e: KeyboardEvent): void {
    if (e.key === "Escape" && open.value) {
        e.preventDefault();
        closeMenu(true);
        return;
    }
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu(true);
    }
}
function onMenuKeydown(e: KeyboardEvent): void {
    const items = menuItems();
    if (!items.length) return;
    const activeElement = document.activeElement;
    const cur =
        activeElement instanceof HTMLElement
            ? items.indexOf(activeElement)
            : -1;
    switch (e.key) {
        case "ArrowDown":
            e.preventDefault();
            focusItem(cur + 1);
            break;
        case "ArrowUp":
            e.preventDefault();
            focusItem(cur - 1);
            break;
        case "Home":
            e.preventDefault();
            focusItem(0);
            break;
        case "End":
            e.preventDefault();
            focusItem(items.length - 1);
            break;
        case "Escape":
            e.preventDefault();
            closeMenu(true);
            break;
        case "Tab":
            // The menu lives at the end of the document: continue from the
            // trigger instead.
            if (triggerReturnEl)
                tabFromPopup(e, triggerReturnEl, menuEl.value);
            closeMenu(false);
            break;
    }
}

function pick(item: DropdownItem): void {
    if (item.divider) return;
    closeMenu(true);
    item.action?.();
    emit("select", item);
}

// Capture phase: a `@click.stop` around another trigger must not leave two
// menus open.
function onDocClick(e: MouseEvent): void {
    if (eventWithin(e, root.value) || eventWithin(e, menuEl.value)) return;
    closeMenu(false);
}
// Only watch for outside clicks while the menu is open.
watch(open, (isOpen) => {
    if (isOpen) document.addEventListener("click", onDocClick, true);
    else document.removeEventListener("click", onDocClick, true);
});
onBeforeUnmount(() =>
    document.removeEventListener("click", onDocClick, true),
);
// Escape with focus elsewhere must close the menu, not the dialog under it.
useDismiss(open, () => closeMenu(true));
</script>

<template>
    <div ref="root" class="n-dd">
        <span
            ref="triggerEl"
            class="n-dd__trigger"
            @click="toggle"
            @keydown="onTriggerKeydown"
            ><slot :open="open"
        /></span>
        <Teleport :to="floating.target.value">
            <Transition name="n-dd-pop">
                <div
                    v-if="open"
                    :id="menuId"
                    ref="menuEl"
                    :style="floating.style.value"
                    class="n-dd__menu"
                    :class="'align-' + align"
                    role="menu"
                    @keydown="onMenuKeydown"
                >
                    <template v-for="(it, i) in items" :key="i">
                        <div
                            v-if="it.divider"
                            class="n-dd__divider"
                            role="separator"
                        />
                        <button
                            v-else
                            type="button"
                            class="n-dd__item"
                            :class="{ danger: it.danger }"
                            :role="
                                it.selected !== undefined
                                    ? 'menuitemcheckbox'
                                    : 'menuitem'
                            "
                            :aria-checked="
                                it.selected !== undefined
                                    ? !!it.selected
                                    : undefined
                            "
                            tabindex="-1"
                            @click="pick(it)"
                        >
                            <span
                                v-if="it.selected !== undefined"
                                class="n-dd__check"
                                :class="{ on: it.selected }"
                            >
                                <NIcon name="check" :size="11" />
                            </span>
                            <NIcon
                                v-if="it.icon"
                                :name="it.icon"
                                :size="16"
                                class="n-dd__icon"
                            />
                            {{ it.label }}
                        </button>
                    </template>
                </div>
            </Transition>
        </Teleport>
    </div>
</template>

<style scoped>
.n-dd {
    position: relative;
    display: inline-flex;
}
.n-dd__trigger {
    display: inline-flex;
    cursor: pointer;
}
.n-dd__menu {
    box-sizing: border-box;
    overflow-y: auto;
    position: fixed;
    min-width: 184px;
    z-index: 1200;
    padding: 6px;
    background: var(--surface);
    border: 1px solid var(--border-2);
    border-radius: 12px;
    box-shadow: var(--shadow-lg);
}

.n-dd__item {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 9px 11px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: var(--text);
    font-family: inherit;
    font-weight: 600;
    font-size: 13.5px;
    white-space: nowrap;
    text-align: left;
    cursor: pointer;
    transition: 0.1s;
}
.n-dd__item:hover {
    background: var(--surface-3);
}
.n-dd__item:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
    background: var(--surface-3);
}
.n-dd__item.danger {
    color: var(--danger);
}
.n-dd__item.danger:hover,
.n-dd__item.danger:focus-visible {
    background: var(--danger-bg);
}
.n-dd__icon {
    color: var(--text-3);
}
.n-dd__item.danger .n-dd__icon {
    color: var(--danger);
}
.n-dd__check {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 15px;
    height: 15px;
    border-radius: 5px;
    box-sizing: border-box;
    border: 1.6px solid var(--accent);
    background: var(--accent);
    color: var(--accent-on);
    opacity: 0;
    transition: opacity 0.15s;
}
.n-dd__check.on {
    opacity: 1;
}
.n-dd__divider {
    height: 1px;
    background: var(--border);
    margin: 5px 0;
}
.n-dd-pop-enter-active,
.n-dd-pop-leave-active {
    transition:
        opacity 0.14s ease,
        transform 0.14s ease;
}
.n-dd-pop-enter-from,
.n-dd-pop-leave-to {
    opacity: 0;
    transform: translateY(-6px);
}
/* Fade only — no slide — for users who ask for reduced motion. */
@media (prefers-reduced-motion: reduce) {
    .n-dd-pop-enter-from,
    .n-dd-pop-leave-to {
        transform: none;
    }
}
</style>
