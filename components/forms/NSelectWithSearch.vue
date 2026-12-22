<script setup lang="ts">
import { useLabels } from "../../composables/useLocale.ts";
import {
    ref,
    computed,
    nextTick,
    onMounted,
    onBeforeUnmount,
    useId,
    watch,
    useAttrs,
    type ComponentPublicInstance,
    type PropType,
} from "vue";
import NIcon from "../primitives/NIcon.vue";
import { useFormField } from "../../composables/useFormField.ts";
import { useFloating, tabFromPopup } from "../../composables/useFloating.ts";
import { useDismiss } from "../../composables/useDismiss.ts";
import { scrollWithin } from "../../utils/dom.ts";

// NSelectWithSearch — single-select listbox with a client-side search box.
// Same value contract as NSelect (v-model + :options [{value,label,disabled?}]);
// adds a filter field in the popup for long option lists.
// `size` (`sm` | `md` | `lg`) matches NInput and NButton.
// Keyboard: type to filter, ↑/↓ move, Enter select, Esc close, Home/End.
type SelectValue = string | number;

interface SelectOption {
    value: SelectValue;
    label: string;
    disabled?: boolean;
}

type TemplateRef = Element | ComponentPublicInstance | null;

const props = defineProps({
    modelValue: {
        type: [String, Number] as PropType<SelectValue>,
        default: "",
    },
    options: {
        type: Array as PropType<SelectOption[]>,
        default: () => [],
    },
    placeholder: { type: String, default: undefined },
    searchPlaceholder: { type: String, default: undefined },
    noResultsText: { type: String, default: undefined },
    error: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    size: { type: String as PropType<"sm" | "md" | "lg">, default: "md" },
});
// Labels: prop → provided locale (useLocale) → English default.
const lbl = useLabels(props, {
    placeholder: "select.placeholder",
    searchPlaceholder: "select.search",
    noResultsText: "select.noResults",
});
const emit = defineEmits<{
    "update:modelValue": [value: SelectValue];
}>();

const field = useFormField();
// Native attributes (aria-label, aria-labelledby, id, listeners, data-*) belong
// on the combobox button so a standalone select gets an accessible name; only
// class and style stay on the positioning wrapper.
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const rootAttrs = computed(() => ({ class: attrs.class, style: attrs.style }));
const controlAttrs = computed(() => {
    const { class: _class, style: _style, ...rest } = attrs;
    return rest;
});
const invalid = computed(() => props.error || !!field?.invalid.value);

const sid = useId();
const listId = `${sid}-list`;
const optId = (index: number): string => `${sid}-opt-${index}`;

const open = ref(false);
const root = ref<HTMLElement | null>(null);
const triggerEl = ref<HTMLButtonElement | null>(null);
const popup = ref<HTMLElement | null>(null);
// Like NSelect, the list may be wider than a narrow control so labels stay whole.
const floating = useFloating(root, popup, open, { matchWidth: false, keepWidth: true });
const searchEl = ref<HTMLInputElement | null>(null);
const listEl = ref<HTMLElement | null>(null);
const optionEls = ref<HTMLElement[]>([]);
const activeIndex = ref(-1);
const query = ref("");

const selected = computed(
    () => props.options.find((o) => o.value === props.modelValue) || null,
);
const displayLabel = computed(() =>
    selected.value ? selected.value.label : lbl.value.placeholder,
);

// Client-side filter by a case-insensitive substring of the label.
const filtered = computed(() => {
    const q = query.value.trim().toLowerCase();
    if (!q) return props.options;
    return props.options.filter((o) =>
        String(o.label).toLowerCase().includes(q),
    );
});

const setOptionRef =
    (index: number) =>
    (element: TemplateRef): void => {
        if (element instanceof HTMLElement) {
            optionEls.value[index] = element;
        }
    };

// Index (within `filtered`) of the currently selected value, or -1.
function selectedFilteredIndex(): number {
    return filtered.value.findIndex((o) => o.value === props.modelValue);
}

function firstEnabled(): number {
    return filtered.value.findIndex((o) => !o.disabled);
}

// Next non-disabled index in `filtered`, wrapping. dir: +1 forward, -1 back.
function nextEnabled(from: number, dir: number): number {
    const n = filtered.value.length;
    if (!n) return -1;
    let i = from;
    for (let step = 0; step < n; step++) {
        i = (i + dir + n) % n;
        if (!filtered.value[i]?.disabled) return i;
    }
    return from;
}

// Scrolls the list only; scrollIntoView() would also move the page.
function scrollActiveIntoView(): void {
    scrollWithin(listEl.value, optionEls.value[activeIndex.value]);
}

function openMenu(): void {
    if (props.disabled || open.value) return;
    query.value = "";
    open.value = true;
    const cur = selectedFilteredIndex();
    activeIndex.value = cur >= 0 ? cur : firstEnabled();
    nextTick(() => {
        searchEl.value?.focus({ preventScroll: true });
        scrollActiveIntoView();
    });
}

function closeMenu(returnFocus = false): void {
    open.value = false;
    activeIndex.value = -1;
    if (returnFocus) triggerEl.value?.focus({ preventScroll: true });
}

// Escape also closes the popup when focus has left the search field, before it
// reaches a surrounding modal or drawer.
useDismiss(open, () => closeMenu(true));

// Clicks on the padding, the list or the empty state keep the search focused.
function keepSearchFocus(e: MouseEvent): void {
    if (e.target !== searchEl.value) e.preventDefault();
}

function toggle(): void {
    open.value ? closeMenu() : openMenu();
}

function move(dir: number): void {
    if (!open.value) return openMenu();
    const next = nextEnabled(activeIndex.value, dir);
    if (next >= 0) {
        activeIndex.value = next;
        nextTick(scrollActiveIntoView);
    }
}

function selectOption(opt: SelectOption | undefined): void {
    if (props.disabled || !opt || opt.disabled) return;
    if (opt.value !== props.modelValue) emit("update:modelValue", opt.value);
    closeMenu(true);
}

function onOptionHover(index: number, option: SelectOption): void {
    if (!option.disabled) activeIndex.value = index;
}

// Filtering changes the list: drop stale option refs and re-home the highlight.
watch(filtered, () => {
    optionEls.value = [];
    if (!open.value) return;
    const cur = selectedFilteredIndex();
    activeIndex.value = cur >= 0 ? cur : firstEnabled();
});

// Keys handled on the search field (which holds focus while the popup is open).
function onKeydown(e: KeyboardEvent): void {
    // Enter, Escape and arrows belong to the IME while it is composing.
    if (e.isComposing) return;
    switch (e.key) {
        case "ArrowDown":
            e.preventDefault();
            move(1);
            break;
        case "ArrowUp":
            e.preventDefault();
            move(-1);
            break;
        case "Home":
            if (open.value) {
                e.preventDefault();
                activeIndex.value = firstEnabled();
                nextTick(scrollActiveIntoView);
            }
            break;
        case "End":
            if (open.value) {
                e.preventDefault();
                activeIndex.value = nextEnabled(0, -1);
                nextTick(scrollActiveIntoView);
            }
            break;
        case "Enter":
            e.preventDefault();
            if (open.value) selectOption(filtered.value[activeIndex.value]);
            break;
        case "Escape":
            if (open.value) {
                e.preventDefault();
                closeMenu(true);
            }
            break;
        case "Tab":
            if (open.value && triggerEl.value) {
                tabFromPopup(e, triggerEl.value, popup.value);
                closeMenu();
            }
            break;
    }
}

function onTriggerKeydown(e: KeyboardEvent): void {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openMenu();
    } else if (e.key === "Tab") {
        closeMenu();
    } else if (e.key === "Escape" && open.value) {
        e.preventDefault();
        closeMenu();
    }
}

function onDocClick(e: MouseEvent): void {
    const target = e.target;
    if (!(target instanceof Node)) return;
    if (
        root.value &&
        !root.value.contains(target) &&
        !popup.value?.contains(target)
    )
        closeMenu();
}
onMounted(() => document.addEventListener("click", onDocClick));
onBeforeUnmount(() => document.removeEventListener("click", onDocClick));
watch(
    () => props.disabled,
    (disabled) => {
        if (disabled) closeMenu();
    },
);
</script>

<template>
    <div
        ref="root"
        class="n-selects"
        :class="{ open, disabled, error: invalid }"
        v-bind="rootAttrs"
    >
        <button
            ref="triggerEl"
            type="button"
            class="n-selects__control"
            :class="['n-selects__control--' + size, { placeholder: !selected }]"
            role="combobox"
            aria-haspopup="listbox"
            :aria-expanded="open"
            :aria-invalid="invalid || undefined"
            :aria-required="field?.required.value || undefined"
            :aria-labelledby="field?.labelledby.value || undefined"
            :aria-describedby="field?.describedBy.value || undefined"
            :aria-controls="listId"
            :disabled="disabled"
            @click="toggle"
            @keydown="onTriggerKeydown"
            v-bind="controlAttrs"
        >
            <span class="n-selects__value">{{ displayLabel }}</span>
            <NIcon name="chevron-down" :size="16" class="n-selects__chev" />
        </button>

        <Teleport :to="floating.target.value">
            <Transition name="n-selects-pop">
                <div
                    v-if="open"
                    ref="popup"
                    :style="floating.style.value"
                    class="n-selects__pop"
                    @mousedown="keepSearchFocus"
                >
                    <div class="n-selects__search-wrap">
                        <NIcon
                            name="search"
                            :size="15"
                            class="n-selects__search-icon"
                        />
                        <input
                            ref="searchEl"
                            v-model="query"
                            type="text"
                            class="n-selects__search"
                            :placeholder="lbl.searchPlaceholder"
                            role="combobox"
                            aria-expanded="true"
                            aria-autocomplete="list"
                            :aria-label="lbl.searchPlaceholder"
                            :aria-activedescendant="
                                activeIndex >= 0
                                    ? optId(activeIndex)
                                    : undefined
                            "
                            :aria-controls="listId"
                            autocomplete="off"
                            @keydown="onKeydown"
                        />
                    </div>

                    <ul
                        :id="listId"
                        ref="listEl"
                        class="n-selects__list"
                        role="listbox"
                        :aria-label="lbl.searchPlaceholder"
                    >
                        <li
                            v-for="(opt, i) in filtered"
                            :key="opt.value"
                            :id="optId(i)"
                            :ref="setOptionRef(i)"
                            class="n-selects__opt"
                            :class="{
                                active: i === activeIndex,
                                selected: opt.value === modelValue,
                                disabled: opt.disabled,
                            }"
                            role="option"
                            :aria-selected="opt.value === modelValue"
                            :aria-disabled="opt.disabled || undefined"
                            @click.stop.prevent="selectOption(opt)"
                            @mousemove="onOptionHover(i, opt)"
                        >
                            <span class="n-selects__opt-label">{{
                                opt.label
                            }}</span>
                            <span
                                v-if="opt.value === modelValue"
                                class="n-selects__opt-check"
                            >
                                <NIcon name="check" :size="11" />
                            </span>
                        </li>
                        <li v-if="!filtered.length" class="n-selects__empty">
                            {{ lbl.noResultsText }}
                        </li>
                    </ul>
                </div>
            </Transition>
        </Teleport>
    </div>
</template>

<style scoped>
.n-selects {
    position: relative;
    display: flex;
    width: 100%;
}
.n-selects__control {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    height: var(--control-h);
    padding: 0 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface);
    color: var(--text-2);
    font-family: inherit;
    font-weight: 600;
    font-size: var(--fs);
    cursor: pointer;
    outline: none;
    transition:
        border-color 0.14s,
        box-shadow 0.14s;
}
.n-selects__control:hover:not(:disabled) {
    border-color: var(--border-2);
}
.n-selects.open .n-selects__control,
.n-selects__control:focus-visible {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px var(--accent);
}
.n-selects.error .n-selects__control {
    border-color: var(--danger);
    border-width: 1.5px;
}
.n-selects.error.open .n-selects__control,
.n-selects.error .n-selects__control:focus-visible {
    border-color: var(--danger);
    box-shadow: 0 0 0 2px var(--danger);
}
.n-selects__control.n-selects__control--sm {
    height: 32px;
    border-radius: var(--radius-sm);
    font-size: 12.5px;
}
.n-selects__control.n-selects__control--lg {
    height: calc(var(--control-h) + 6px);
    font-size: calc(var(--fs) + 0.5px);
}
.n-selects__control:disabled {
    background: var(--surface-3);
    color: var(--text-3);
    cursor: not-allowed;
}
.n-selects__control.placeholder {
    color: var(--text-3);
    font-weight: 500;
}
.n-selects__value {
    flex: 1;
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.n-selects__chev {
    flex: none;
    color: var(--text-3);
    transition: transform 0.16s;
}
.n-selects.open .n-selects__chev {
    transform: rotate(180deg);
}

/* popup: search box + scrollable list, capped to the control width */
.n-selects__pop {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    z-index: 1200;
    min-width: 100%;
    max-width: 100%;
    box-sizing: border-box;
    padding: 6px;
    background: var(--surface);
    border: 1px solid var(--border-2);
    border-radius: 12px;
    box-shadow: var(--shadow-lg);
}
.n-selects__search-wrap {
    flex: none;
    position: relative;
    display: flex;
    align-items: center;
    margin-bottom: 6px;
}
.n-selects__search-icon {
    position: absolute;
    left: 9px;
    color: var(--text-3);
    pointer-events: none;
}
.n-selects__search {
    width: 100%;
    box-sizing: border-box;
    height: 34px;
    padding: 0 10px 0 30px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--surface-2);
    color: var(--text);
    font-family: inherit;
    font-size: 13.5px;
    outline: none;
}
.n-selects__search:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px var(--accent);
}
.n-selects__list {
    min-height: 0;
    margin: 0;
    padding: 0;
    max-height: 240px;
    overflow-y: auto;
    list-style: none;
}
.n-selects__opt {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 11px;
    border-radius: 8px;
    color: var(--text);
    font-weight: 600;
    font-size: 13.5px;
    cursor: pointer;
    user-select: none;
}
.n-selects__opt.active {
    background: var(--surface-3);
}
.n-selects__opt.selected {
    color: var(--accent-ink);
}
.n-selects__opt.disabled {
    color: var(--text-3);
    cursor: not-allowed;
}
.n-selects__opt-label {
    flex: 1;
    min-width: 0;
    white-space: normal;
    overflow-wrap: anywhere;
}
.n-selects__opt-check {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 15px;
    height: 15px;
    border-radius: 5px;
    border: 1.6px solid var(--accent);
    background: var(--accent);
    color: #fff;
}
.n-selects__empty {
    padding: 12px 11px;
    color: var(--text-3);
    font-size: 13px;
    text-align: center;
}

/* popup transition */
.n-selects-pop-enter-active,
.n-selects-pop-leave-active {
    transition:
        opacity 0.14s ease,
        transform 0.14s ease;
}
.n-selects-pop-enter-from,
.n-selects-pop-leave-to {
    opacity: 0;
    transform: translateY(-4px);
}
</style>
