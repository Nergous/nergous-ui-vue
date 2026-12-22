<script setup lang="ts">

// NButton — primary clickable button. The default slot is the button label.
import { computed, useSlots, useAttrs, type Component, type PropType } from "vue";
import NIcon from "../primitives/NIcon.vue";

type ButtonVariant =
    | "primary"
    | "secondary"
    | "ghost"
    | "danger";

type ButtonSize = "sm" | "md" | "lg";
type ButtonTone = "" | "accent" | "danger";
type ButtonType = "button" | "submit" | "reset";

const props = defineProps({
    /** Visual style: `primary` | `secondary` | `ghost` | `danger`. */
    variant: { type: String as PropType<ButtonVariant>, default: "primary" },
    /** Size: `sm` | `md` | `lg`. `md` and `lg` track density (`--control-h`). */
    size: { type: String as PropType<ButtonSize>, default: "md" },
    /** Hover-tone for ghost/icon buttons: `''` | `accent` | `danger`. */
    tone: { type: String as PropType<ButtonTone>, default: "" },
    /** Leading icon name (see NIcon); empty = no icon. */
    icon: { type: String, default: "" },
    /** Show a spinner and ignore clicks while busy. */
    loading: { type: Boolean, default: false },
    /** Disable interaction. */
    disabled: { type: Boolean, default: false },
    /** Stretch to the full container width. */
    block: { type: Boolean, default: false },
    /** Native button type. Defaults to `button` so it never submits a form by
     *  accident; pass `submit` for a form's submit button. Ignored when `as`
     *  is not a `<button>`. */
    type: { type: String as PropType<ButtonType>, default: "button" },
    /** Polymorphic root: render as a different element/component (for example,
     *  a router link component or `"a"`) instead of `<button>`. Keeps button
     *  styling while
     *  yielding correct link semantics — avoids nesting a `<button>` inside an
     *  `<a>`. Non-button roots ignore `type`; a disabled non-button gets
     *  `aria-disabled` instead of the `disabled` attribute. */
    as: { type: [String, Object, Function] as PropType<string | Component>, default: "button" },
    /** Counter shown on the button (e.g. unread notifications). Empty string,
     *  null and 0 hide it. An icon-only button shows it in the top-right corner;
     *  its aria-label should then include the count, since aria-label replaces
     *  the visible content as the accessible name. */
    badge: { type: [String, Number] as PropType<string | number | null>, default: "" },
});

const slots = useSlots();
const attrs = useAttrs();
// icon-only (square) button: has an icon and no default (text) slot.
const iconOnly = computed(() => !!props.icon && !slots.default);
// Native <button> root vs a polymorphic one (link/component).
const isButton = computed(() => props.as === "button");
const blocked = computed(() => props.disabled || props.loading);
const hasBadge = computed(
    () => props.badge !== "" && props.badge !== null && props.badge !== 0,
);

function guardActivation(event: Event) {
    if (!blocked.value) return;

    event.preventDefault();
    event.stopImmediatePropagation();
}

function guardKey(event: KeyboardEvent) {
    if (event.key === "Enter" || event.key === " ") guardActivation(event);
}

// An icon-only button has no visible text — it needs an accessible name.
// aria-label / aria-labelledby fall through to <button>; warn in dev if missing.
if (
    import.meta.env.DEV &&
    iconOnly.value &&
    !attrs["aria-label"] &&
    !attrs["aria-labelledby"]
) {
    console.warn(
        `[NButton] icon-only button ("${props.icon}") has no accessible name — add aria-label.`,
    );
}
</script>

<template>
    <component
        :is="as"
        class="n-btn"
        :type="isButton ? type : undefined"
        :class="[
            'n-btn--' + variant,
            'n-btn--' + size,
            {
                'n-btn--block': block,
                'n-btn--icon': iconOnly,
                'n-btn--badged': hasBadge,
                'n-btn--busy': loading,
                'n-btn--overlay': loading && !icon,
            },
            tone ? 'n-btn--tone-' + tone : '',
        ]"
        :disabled="isButton ? disabled || loading : undefined"
        :aria-disabled="!isButton && (disabled || loading) ? true : undefined"
        :aria-busy="loading || undefined"
        :tabindex="!isButton && blocked ? -1 : undefined"
        @click.capture="guardActivation"
        @auxclick.capture="guardActivation"
        @keydown.capture="guardKey"
    >
        <!-- With an icon the spinner takes its place and size; without one it is
             laid over the hidden label, so loading never changes the width. -->
        <span
            v-if="loading"
            class="n-btn__spin"
            :class="{ 'n-btn__spin--lg': size === 'lg' }"
            aria-hidden="true"
        />
        <NIcon v-else-if="icon" :name="icon" :size="size === 'lg' ? 18 : 16" />
        <span class="n-btn__content"><slot /></span>
        <span
            v-if="hasBadge"
            class="n-btn__badge"
            :aria-hidden="iconOnly || undefined"
            >{{ badge }}</span
        >
    </component>
</template>

<style scoped>
.n-btn {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    border: none;
    border-radius: var(--radius-md);
    font-family: inherit;
    font-weight: 700;
    cursor: pointer;
    transition: 0.14s;
    white-space: nowrap;
    text-decoration: none;
    outline: none;
}
.n-btn:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
}
.n-btn--block {
    display: flex;
    width: 100%;
}
.n-btn--sm {
    height: 32px;
    padding: 0 13px;
    font-size: 12.5px;
    border-radius: var(--radius-sm);
}
.n-btn--md {
    height: var(--control-h);
    padding: 0 16px;
    font-size: var(--fs);
}
.n-btn--lg {
    height: calc(var(--control-h) + 6px);
    padding: 0 20px;
    font-size: calc(var(--fs) + 0.5px);
}
/* icon-only — square sized to the control height */
.n-btn--icon {
    padding: 0;
}
.n-btn--icon.n-btn--sm {
    width: 32px;
}
.n-btn--icon.n-btn--md {
    width: var(--control-h);
}
.n-btn--icon.n-btn--lg {
    width: calc(var(--control-h) + 6px);
}
.n-btn--primary {
    background: var(--accent);
    color: var(--accent-on);
    box-shadow: 0 2px 8px -2px var(--accent);
}
.n-btn--primary:hover:not(:disabled, [aria-disabled="true"]) {
    background: var(--accent-h);
}
.n-btn--secondary {
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border);
}
.n-btn--secondary:hover:not(:disabled, [aria-disabled="true"]) {
    background: var(--surface-3);
    border-color: var(--text-3);
}
.n-btn--ghost {
    background: transparent;
    color: var(--text-2);
}
.n-btn--ghost:hover:not(:disabled, [aria-disabled="true"]) {
    background: var(--surface-3);
    color: var(--text);
}
.n-btn--ghost.n-btn--tone-accent:hover:not(:disabled, [aria-disabled="true"]) {
    background: var(--surface-3);
    color: var(--accent);
}
.n-btn--ghost.n-btn--tone-danger:hover:not(:disabled, [aria-disabled="true"]) {
    background: var(--danger-bg);
    color: var(--danger);
}
.n-btn--danger {
    background: var(--danger-bg);
    color: var(--danger);
}
.n-btn:disabled,
.n-btn[aria-disabled="true"] {
    background: var(--surface-3);
    color: var(--text-3);
    cursor: not-allowed;
    box-shadow: none;
}
.n-btn__content {
    display: contents;
}
/* Keeps the label's box (and accessible name) while the spinner covers it. */
.n-btn--overlay .n-btn__content {
    display: inline-flex;
    align-items: center;
    gap: inherit;
    opacity: 0;
}
:where(.n-btn--overlay) {
    position: relative;
}
.n-btn--overlay .n-btn__spin {
    position: absolute;
    top: 50%;
    left: 50%;
    margin: -8px 0 0 -8px;
}
.n-btn__spin {
    box-sizing: border-box;
    flex: none;
    width: 16px;
    height: 16px;
    border: 2px solid currentColor;
    border-top-color: transparent;
    border-radius: 50%;
    animation: n-spin 0.7s linear infinite;
    opacity: 0.55;
}
.n-btn__spin--lg {
    width: 18px;
    height: 18px;
}
.n-btn--overlay .n-btn__spin--lg {
    margin: -9px 0 0 -9px;
}
@keyframes n-spin {
    to {
        transform: rotate(360deg);
    }
}
.n-btn--badged {
    position: relative;
}
.n-btn__badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 999px;
    background: var(--danger);
    color: var(--surface);
    font-size: 10.5px;
    font-weight: 800;
    line-height: 1;
    font-variant-numeric: tabular-nums;
}
.n-btn--icon .n-btn__badge {
    position: absolute;
    top: -5px;
    right: -5px;
    box-shadow: 0 0 0 2px var(--surface);
    pointer-events: none;
}
</style>
