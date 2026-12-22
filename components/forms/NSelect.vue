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
import { useFloating } from "../../composables/useFloating.ts";
import { useDismiss } from "../../composables/useDismiss.ts";
import { scrollWithin } from "../../utils/dom.ts";

// NSelect — custom listbox styled to the design system (replaces the native
// <select> popup, which can't be themed cross-browser).
// v-model holds the chosen value; pass choices via :options.
// options: [{ value, label, disabled? }]. `placeholder` shows when the value
// matches no option. `size` (`sm` | `md` | `lg`) matches NInput and NButton.
// The control is as wide as its longest label, so choosing does not resize it.
// Keyboard: ↑/↓ move, Enter/Space select, Esc close, Home/End.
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
    error: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    size: { type: String as PropType<"sm" | "md" | "lg">, default: "md" },
});
// Labels: prop → provided locale (useLocale) → English default.
const lbl = useLabels(props, {
    placeholder: "select.placeholder",
});
const emit = defineEmits<{
    "update:modelValue": [value: SelectValue];
}>();

// Surrounding NFormField (if any) supplies invalid/required/described-by/label.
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

// useId() gives each instance stable, unique ids for ARIA wiring (matches the
// rest of the DS; SSR-safe vs. a module counter).
const sid = useId();
const listId = `${sid}-list`;
const optId = (index: number): string => `${sid}-opt-${index}`;

const open = ref(false);
const root = ref<HTMLElement | null>(null);
const control = ref<HTMLButtonElement | null>(null);
const popup = ref<HTMLElement | null>(null);
const floating = useFloating(root, popup, open, { matchWidth: false });
const optionEls = ref<HTMLElement[]>([]);
const activeIndex = ref(-1);

const selected = computed(
    () => props.options.find((o) => o.value === props.modelValue) || null,
);
const displayLabel = computed(() =>
    selected.value ? selected.value.label : lbl.value.placeholder,
);
// Every text the control can show; an invisible copy reserves the widest one.
const sizer = computed(() =>
    [lbl.value.placeholder, ...props.options.map((o) => o.label)].join("\n"),
);

const setOptionRef =
    (index: number) =>
    (element: TemplateRef): void => {
        if (element instanceof HTMLElement) {
            optionEls.value[index] = element;
        }
    };

function indexOfValue(): number {
    return props.options.findIndex((o) => o.value === props.modelValue);
}

// Next non-disabled option index, wrapping around. dir: +1 forward, -1 back.
function nextEnabled(from: number, dir: number): number {
    const n = props.options.length;
    if (!n) return -1;
    let i = from;
    for (let step = 0; step < n; step++) {
        i = (i + dir + n) % n;
        if (!props.options[i]?.disabled) return i;
    }
    return from;
}

// Scrolls the list only; scrollIntoView() would also move the page.
function scrollActiveIntoView(): void {
    scrollWithin(popup.value, optionEls.value[activeIndex.value]);
}

function openMenu(): void {
    if (props.disabled || open.value) return;
    open.value = true;
    const cur = indexOfValue();
    activeIndex.value = cur >= 0 ? cur : nextEnabled(-1, 1);
    nextTick(scrollActiveIntoView);
}

function closeMenu(): void {
    open.value = false;
    activeIndex.value = -1;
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
    closeMenu();
    control.value?.focus({ preventScroll: true });
}

// Escape also closes the list when focus is not on the control, before it
// reaches a surrounding modal or drawer.
useDismiss(open, () => {
    closeMenu();
    control.value?.focus({ preventScroll: true });
});

function onOptionHover(index: number, option: SelectOption): void {
    if (!option.disabled) activeIndex.value = index;
}

function onKeydown(e: KeyboardEvent): void {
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
                activeIndex.value = nextEnabled(-1, 1);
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
        case " ":
            e.preventDefault();
            open.value
                ? selectOption(props.options[activeIndex.value])
                : openMenu();
            break;
        case "Escape":
            if (open.value) {
                e.preventDefault();
                closeMenu();
            }
            break;
        case "Tab":
            if (open.value) closeMenu();
            break;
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
watch(
    () => props.options,
    () => {
        // Keep the highlighted row when the parent passes an equal new list.
        const current = props.options[activeIndex.value];
        if (open.value && (!current || current.disabled))
            activeIndex.value = props.options.findIndex((o) => !o.disabled);
    },
    { deep: true },
);
</script>

<template>
    <div
        ref="root"
        class="n-select"
        :class="{ open, disabled, error: invalid }"
        v-bind="rootAttrs"
    >
        <button
            ref="control"
            type="button"
            class="n-select__control"
            :class="['n-select__control--' + size, { placeholder: !selected }]"
            role="combobox"
            aria-haspopup="listbox"
            :aria-expanded="open"
            :aria-invalid="invalid || undefined"
            :aria-required="field?.required.value || undefined"
            :aria-labelledby="field?.labelledby.value || undefined"
            :aria-describedby="field?.describedBy.value || undefined"
            :aria-controls="listId"
            :aria-activedescendant="
                open && activeIndex >= 0 ? optId(activeIndex) : undefined
            "
            :disabled="disabled"
            @click="toggle"
            @keydown="onKeydown"
            v-bind="controlAttrs"
        >
            <span class="n-select__value" :data-sizer="sizer">
                <span class="n-select__value-text">{{ displayLabel }}</span>
            </span>
            <NIcon name="chevron-down" :size="16" class="n-select__chev" />
        </button>

        <Teleport :to="floating.target.value">
            <Transition name="n-select-pop">
                <ul
                    v-if="open"
                    ref="popup"
                    :style="floating.style.value"
                    :id="listId"
                    class="n-select__list"
                    role="listbox"
                    :aria-label="displayLabel"
                    @mousedown.prevent
                >
                    <li
                        v-for="(opt, i) in options"
                        :key="opt.value"
                        :id="optId(i)"
                        :ref="setOptionRef(i)"
                        class="n-select__opt"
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
                        <span class="n-select__opt-label">{{ opt.label }}</span>
                        <span
                            v-if="opt.value === modelValue"
                            class="n-select__opt-check"
                        >
                            <NIcon name="check" :size="11" />
                        </span>
                    </li>
                </ul>
            </Transition>
        </Teleport>
    </div>
</template>

<style scoped>
.n-select {
    position: relative;
    display: inline-flex;
    max-width: 100%;
}
.n-select__control {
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
.n-select__control:hover:not(:disabled) {
    border-color: var(--border-2);
}
.n-select.open .n-select__control,
.n-select__control:focus-visible {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px var(--accent);
}
.n-select.error .n-select__control {
    border-color: var(--danger);
    border-width: 1.5px;
}
.n-select.error.open .n-select__control,
.n-select.error .n-select__control:focus-visible {
    border-color: var(--danger);
    box-shadow: 0 0 0 2px var(--danger);
}
.n-select__control.n-select__control--sm {
    height: 32px;
    border-radius: var(--radius-sm);
    font-size: 12.5px;
}
.n-select__control.n-select__control--lg {
    height: calc(var(--control-h) + 6px);
    font-size: calc(var(--fs) + 0.5px);
}
.n-select__control:disabled {
    background: var(--surface-3);
    color: var(--text-3);
    cursor: not-allowed;
}
.n-select__control.placeholder {
    color: var(--text-3);
    font-weight: 500;
}
.n-select__value {
    flex: 1;
    min-width: 0;
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
}
/* The text takes the reserved width instead of defining it. */
.n-select__value-text {
    display: block;
    width: 0;
    min-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
}
.n-select__value::after {
    content: attr(data-sizer);
    content: attr(data-sizer) / "";
    display: block;
    max-width: 32ch;
    height: 0;
    overflow: hidden;
    visibility: hidden;
    white-space: pre;
    font-weight: 600;
}
.n-select__chev {
    flex: none;
    color: var(--text-3);
    transition: transform 0.16s;
}
.n-select.open .n-select__chev {
    transform: rotate(180deg);
}
.n-select__list {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    z-index: 1200;
    margin: 0;
    padding: 6px;
    box-sizing: border-box;
    max-height: 280px;
    overflow-y: auto;
    list-style: none;
    background: var(--surface);
    border: 1px solid var(--border-2);
    border-radius: 12px;
    box-shadow: var(--shadow-lg);
}
.n-select__opt {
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
/* The list grows with its labels up to this measure, then they wrap. */
.n-select__opt-label {
    flex: 1;
    min-width: 0;
    max-width: 48ch;
    white-space: normal;
    overflow-wrap: anywhere;
}
.n-select__opt-check {
    margin-left: auto;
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
.n-select__opt.active {
    background: var(--accent-soft);
    color: var(--accent-ink);
}
.n-select__opt.disabled {
    color: var(--text-3);
    cursor: not-allowed;
}
.n-select__opt.disabled.active {
    background: transparent;
}
.n-select-pop-enter-active,
.n-select-pop-leave-active {
    transition:
        opacity 0.14s ease,
        transform 0.14s ease;
}
.n-select-pop-enter-from,
.n-select-pop-leave-to {
    opacity: 0;
    transform: translateY(-6px);
}
</style>
