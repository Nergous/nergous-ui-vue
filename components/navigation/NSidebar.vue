<script setup lang="ts">
import { computed, nextTick, ref, watch, type Component, type PropType } from "vue";
import NIcon from "../primitives/NIcon.vue";
import NBrand from "./NBrand.vue";
import { useLabels } from "../../composables/useLocale.ts";

// NSidebar — collapsible navigation rail. v-model is the active item id;
// v-model:collapsed toggles the narrow icon-only mode. #footer slot receives { collapsed }.
// groups: [{ label, items: [{ id, label, icon, badge }] }]
// brand:  { name, sub, glyph, logo } — logo is an image URL shown instead of the glyph
// If an item has an `href` it renders as `linkAs` (defaults to <a>); pass any
// compatible router link component via `linkAs`. The active item is
// driven by `modelValue` (derive it from the current route in the parent) so the
// component stays framework-agnostic.
// Collapsing removes nothing from the DOM: texts fade while the width changes
// and icons stay in place. Footer content should fade its texts the same way.
type SidebarValue = string | number;

interface SidebarItem {
    id: SidebarValue;
    label: string;
    icon?: string;
    badge?: SidebarValue;
    href?: string;
    external?: boolean;
}

interface SidebarGroup {
    label?: string;
    items: SidebarItem[];
}

interface SidebarBrand {
    name?: string;
    sub?: string;
    glyph?: string;
    logo?: string;
}

const props = defineProps({
    modelValue: {
        type: [String, Number] as PropType<SidebarValue>,
        default: "",
    }, // active item id
    groups: {
        type: Array as PropType<SidebarGroup[]>,
        default: () => [],
    },
    collapsed: { type: Boolean, default: false },
    // Off-canvas mode for mobile/narrow viewports. When true the sidebar is
    // positioned fixed over the content and shown/hidden via `collapsed`:
    //   mobile && !collapsed → drawer open (slid in)
    //   mobile && collapsed  → drawer hidden (slid out off-screen)
    // Desktop behaviour (mobile=false) is unchanged: collapsed = 248/74px width.
    // The host renders the backdrop; Escape inside the drawer emits
    // `update:collapsed` with true.
    mobile: { type: Boolean, default: false },
    brand: {
        type: Object as PropType<SidebarBrand>,
        default: () => ({ name: "nergous-ui-vue", sub: "Operations", glyph: "N" }),
    },
    linkAs: {
        // Element name or router link component for items with href. The old
        // default ({}) rendered an empty component, so links did not appear.
        type: [String, Object, Function] as PropType<string | Component>,
        default: "a",
    },
    // Accessible name for the <nav> landmark: prop → provided locale → English.
    navLabel: { type: String, default: undefined },
});
const lbl = useLabels(props, { navLabel: "nav.main" });
// `navigate` fires on any item activation (link or button) so the host can react
// intentionally — e.g. close a mobile off-canvas drawer — instead of relying on a
// bubbled click. Payload: the activated item.
const emit = defineEmits<{
    "update:modelValue": [value: SidebarValue];
    "update:collapsed": [collapsed: boolean];
    navigate: [item: SidebarItem];
}>();

// The mobile drawer is either fully visible or off screen, so it never gets
// narrow: its texts stay while it slides out.
const narrow = computed(() => props.collapsed && !props.mobile);
const drawerOpen = computed(() => props.mobile && !props.collapsed);

const root = ref<HTMLElement | null>(null);
let returnTo: HTMLElement | null = null;

// Focus follows the drawer: into it on opening, back to the opener on closing.
watch(drawerOpen, async (open) => {
    if (open) {
        returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        await nextTick();
        const target =
            root.value?.querySelector<HTMLElement>(".n-sb__item.on") ??
            root.value?.querySelector<HTMLElement>(".n-sb__item");
        target?.focus({ preventScroll: true });
        return;
    }
    const active = document.activeElement;
    if (!active || active === document.body || root.value?.contains(active)) {
        returnTo?.focus({ preventScroll: true });
    }
    returnTo = null;
});

function onKeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || !drawerOpen.value || event.defaultPrevented) return;
    event.preventDefault();
    emit("update:collapsed", true);
}

function onItemClick(item: SidebarItem): void {
    if (!item.href) emit("update:modelValue", item.id);
    emit("navigate", item);
}
</script>

<template>
    <aside
        ref="root"
        class="n-sb"
        :class="{ collapsed, narrow, mobile, 'mobile-open': drawerOpen }"
        :inert="(mobile && collapsed) || undefined"
        @keydown="onKeydown"
    >
        <div class="n-sb__brand">
            <NBrand
                :glyph="brand.glyph"
                :logo="brand.logo"
                :name="brand.name"
                :sub="brand.sub"
                size="md"
            />
        </div>

        <nav class="n-sb__nav" :aria-label="lbl.navLabel">
            <template v-for="(g, gi) in groups" :key="gi">
                <div v-if="g.label" class="n-sb__group">
                    <span class="n-sb__group-text">{{ g.label }}</span>
                </div>
                <component
                    :is="it.href ? (it.external ? 'a' : linkAs) : 'button'"
                    v-for="it in g.items"
                    :key="it.id"
                    :href="it.href || undefined"
                    :type="it.href ? undefined : 'button'"
                    :class="['n-sb__item', { on: modelValue === it.id }]"
                    :title="it.label"
                    :aria-label="narrow ? it.label : undefined"
                    :aria-current="modelValue === it.id ? 'page' : undefined"
                    @click="onItemClick(it)"
                >
                    <NIcon :name="it.icon || ''" :size="18" class="n-sb__icon" />
                    <span class="n-sb__label">{{ it.label }}</span>
                    <span v-if="it.badge != null" class="n-sb__badge">{{ it.badge }}</span>
                </component>
            </template>
        </nav>

        <div class="n-sb__foot">
            <slot name="footer" :collapsed="narrow" />
        </div>
    </aside>
</template>

<style scoped>
.n-sb {
    box-sizing: border-box;
    width: 248px;
    flex: none;
    display: flex;
    flex-direction: column;
    /* Clips the texts while the rail is narrower than they are. */
    overflow: hidden;
    background: var(--sidebar);
    border-right: 1px solid var(--border);
    transition: width 0.24s cubic-bezier(0.4, 0, 0.2, 1);
    height: 100%;
}
.n-sb.narrow {
    width: 74px;
}

/* --- Off-canvas (mobile) --- */
.n-sb.mobile {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    z-index: 1050;
    width: 248px;
    height: 100%;
    box-shadow: var(--shadow-lg);
    transform: translateX(0);
    transition:
        transform 0.24s cubic-bezier(0.4, 0, 0.2, 1),
        box-shadow 0.24s ease;
    will-change: transform;
}
/* In mobile mode `collapsed` means "hidden": slide the drawer off-screen. */
.n-sb.mobile.collapsed {
    transform: translateX(-100%);
    box-shadow: none;
}

/* The paddings are the same in both states and put the icons in the middle of
   the narrow rail, so nothing jumps sideways. */
.n-sb__brand {
    box-sizing: border-box;
    height: var(--header-h, 68px);
    flex: none;
    display: flex;
    align-items: center;
    overflow: hidden;
    padding: 0 20px;
    border-bottom: 1px solid var(--border);
}
.n-sb__nav {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 10px 12px;
}

/* A heading in the wide sidebar, a short divider in the narrow one. */
.n-sb__group {
    box-sizing: border-box;
    position: relative;
    display: flex;
    align-items: center;
    height: 28px;
    overflow: hidden;
    padding: 0 12px;
    white-space: nowrap;
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--text-3);
    transition: height 0.24s cubic-bezier(0.4, 0, 0.2, 1);
}
.n-sb__group::after {
    content: "";
    position: absolute;
    top: 50%;
    left: 12px;
    width: 24px;
    height: 1px;
    background: var(--border-2);
    opacity: 0;
    transition: opacity 0.2s ease;
}
.n-sb.narrow .n-sb__group {
    height: 17px;
}
.n-sb.narrow .n-sb__group::after {
    opacity: 1;
}
/* Nothing to separate above the first group. */
.n-sb.narrow .n-sb__group:first-child {
    height: 0;
}

.n-sb__item {
    box-sizing: border-box;
    position: relative;
    display: flex;
    align-items: center;
    gap: 11px;
    width: 100%;
    height: 40px;
    overflow: hidden;
    padding: 0 11px 0 15px;
    margin-bottom: 2px;
    border: none;
    border-radius: var(--radius-md);
    font-family: inherit;
    font-weight: 600;
    font-size: 13.5px;
    color: var(--text-2);
    background: transparent;
    cursor: pointer;
    transition:
        background-color 0.14s,
        color 0.14s;
    text-decoration: none;
}
.n-sb__item:hover {
    background: var(--surface-3);
    color: var(--text);
}
.n-sb__item:focus {
    outline: none;
}
.n-sb__item:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
}
.n-sb__item.on {
    background: var(--accent-soft);
    color: var(--accent-ink);
    font-weight: 700;
}
.n-sb__icon {
    color: var(--text-3);
    flex: none;
}
.n-sb__item.on .n-sb__icon {
    color: var(--accent-ink);
}
.n-sb__label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    text-align: left;
    white-space: nowrap;
}
.n-sb__badge {
    box-sizing: border-box;
    flex: none;
    min-width: 20px;
    height: 19px;
    padding: 0 6px;
    border-radius: 6px;
    background: var(--accent-soft);
    /* --accent-ink clears AA on --accent-soft; --accent reached 4.2:1 / 3:1. */
    color: var(--accent-ink);
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
}

/* Texts fade together with the width change. */
.n-sb__label,
.n-sb__badge,
.n-sb__group-text,
.n-sb__brand :deep(.n-brand__txt) {
    transition: opacity 0.2s ease;
}
.n-sb.narrow .n-sb__label,
.n-sb.narrow .n-sb__badge,
.n-sb.narrow .n-sb__group-text,
.n-sb.narrow .n-sb__brand :deep(.n-brand__txt) {
    opacity: 0;
}

.n-sb__foot {
    flex: none;
    border-top: 1px solid var(--border);
    padding: 10px 12px;
}
/* Slotted buttons draw their icons as large as the navigation items do. */
.n-sb__foot :deep(.n-btn > .n-icon) {
    width: 18px;
    height: 18px;
}
/* Visible focus for slotted footer controls (theme toggle, logout). */
.n-sb__foot :deep(button:focus) {
    outline: none;
}
.n-sb__foot :deep(button:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
}

/* Collapse/slide instantly for users who ask for reduced motion. */
@media (prefers-reduced-motion: reduce) {
    .n-sb,
    .n-sb.mobile,
    .n-sb__group,
    .n-sb__group::after,
    .n-sb__label,
    .n-sb__badge,
    .n-sb__group-text,
    .n-sb__brand :deep(.n-brand__txt) {
        transition: none;
    }
}
</style>
