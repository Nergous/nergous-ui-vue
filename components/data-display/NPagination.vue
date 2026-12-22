<script setup lang="ts">
import { useLabels } from "../../composables/useLocale.ts";
import { computed, ref, useId, watch, type PropType } from "vue";
import NButton from "../forms/NButton.vue";
import NSelect from "../forms/NSelect.vue";
import NIcon from "../primitives/NIcon.vue";
import { provideFormField } from "../../composables/useFormField.ts";

// NPagination — page navigation. v-model:page is the current page; pages = total count.
// Optional v-model:pageSize with pageSizes shows a rows-per-page selector; the
// consumer reloads its data when the size changes.
// Locale-agnostic: all visible and accessible labels come from props (English
// defaults). The app may also pass an `aria-label` for the <nav> landmark.
const props = defineProps({
    page: { type: Number, default: 1 },
    pages: { type: Number, default: 1 },
    prevLabel: { type: String, default: undefined },
    nextLabel: { type: String, default: undefined },
    jumpable: { type: Boolean, default: false },
    jumpLabel: { type: String, default: undefined },
    jumpButtonLabel: { type: String, default: undefined },
    totalLabel: { type: String, default: undefined },
    jumpErrorLabel: { type: String, default: undefined },
    pageSize: { type: Number, default: 0 },
    pageSizes: {
        type: Array as PropType<number[]>,
        default: () => [],
    },
    pageSizeLabel: { type: String, default: undefined },
    // Accessible name of the <nav> landmark; an aria-label attribute still wins.
    navLabel: { type: String, default: undefined },
    // Render nothing while there is a single page. With pageSizes, the pager stays
    // while `total` exceeds the smallest size, so a larger size can be undone.
    hideOnSinglePage: { type: Boolean, default: false },
    // Total item count; only used by hideOnSinglePage together with pageSizes.
    total: { type: Number, default: 0 },
});
// Labels: prop → provided locale (useLocale) → English default.
const lbl = useLabels(props, {
    prevLabel: "pagination.prev",
    nextLabel: "pagination.next",
    jumpLabel: "pagination.jump",
    jumpButtonLabel: "pagination.jumpButton",
    totalLabel: "pagination.of",
    jumpErrorLabel: "pagination.jumpError",
    pageSizeLabel: "pagination.pageSize",
    navLabel: "pagination.label",
});
const emit = defineEmits<{
    "update:page": [page: number];
    "update:pageSize": [pageSize: number];
}>();
const totalPages = computed(() =>
    Number.isFinite(props.pages) ? Math.max(1, Math.floor(props.pages)) : 1,
);
const currentPage = computed(() =>
    Number.isFinite(props.page)
        ? Math.min(Math.max(1, Math.floor(props.page)), totalPages.value)
        : 1,
);
const jumpInputId = `n-pg-jump-${useId()}`;
const jumpErrorId = `${jumpInputId}-error`;
const sizeLabelId = `n-pg-size-${useId()}`;

const visible = computed(() => {
    if (!props.hideOnSinglePage || totalPages.value > 1) return true;
    const sizes = props.pageSizes.filter((s) => Number.isInteger(s) && s > 0);
    return sizes.length > 0 && props.total > Math.min(...sizes);
});

// Positive whole sizes, deduplicated and sorted; the current size is kept
// selectable even when the consumer omits it from pageSizes.
const sizeOptions = computed(() => {
    const sizes = new Set(
        props.pageSizes.filter((size) => Number.isInteger(size) && size > 0),
    );
    if (sizes.size && Number.isInteger(props.pageSize) && props.pageSize > 0)
        sizes.add(props.pageSize);
    return [...sizes]
        .sort((a, b) => a - b)
        .map((size) => ({ value: size, label: String(size) }));
});

// Name the nested NSelect through the same contract NFormField uses.
provideFormField({
    labelledby: computed(() => sizeLabelId),
    describedBy: computed(() => undefined),
    invalid: computed(() => false),
    required: computed(() => false),
});

function changePageSize(value: string | number): void {
    const size = Number(value);
    if (Number.isInteger(size) && size > 0 && size !== props.pageSize)
        emit("update:pageSize", size);
}
const targetPage = ref<number | string>(currentPage.value);
const normalizedTarget = computed(() => {
    if (targetPage.value === "") return null;

    const page = Number(targetPage.value);
    if (!Number.isInteger(page) || page < 1 || page > totalPages.value) {
        return null;
    }

    return page;
});
const targetInvalid = computed(
    () => targetPage.value !== "" && normalizedTarget.value === null,
);
const canJump = computed(
    () =>
        normalizedTarget.value !== null &&
        normalizedTarget.value !== currentPage.value,
);
watch(
    [() => props.page, totalPages],
    () => {
        if (props.page !== currentPage.value)
            emit("update:page", currentPage.value);
        targetPage.value = currentPage.value;
    },
    { immediate: true },
);
function go(p: number | string): void {
    if (typeof p !== "number") return;
    if (p >= 1 && p <= totalPages.value && p !== currentPage.value)
        emit("update:page", p);
}
function jumpToPage(): void {
    if (!canJump.value || normalizedTarget.value === null) return;

    targetPage.value = normalizedTarget.value;
    emit("update:page", normalizedTarget.value);
}

// Windowed page list with ellipses: first/last always shown. Above 7 pages the
// list always has 7 entries, so prev/next stay under the pointer while paging.
const items = computed<Array<number | string>>(() => {
    const total = totalPages.value;
    const cur = currentPage.value;
    const run = (from: number, length: number): number[] =>
        Array.from({ length }, (_, i) => from + i);
    if (total <= 7) return run(1, total);
    if (cur <= 4) return [...run(1, 5), "…", total];
    if (cur >= total - 3) return [1, "…", ...run(total - 4, 5)];
    return [1, "…", ...run(cur - 1, 3), "…", total];
});
</script>

<template>
    <nav v-if="visible" class="n-pg" :aria-label="lbl.navLabel">
        <div v-if="sizeOptions.length" class="n-pg__size">
            <span :id="sizeLabelId" class="n-pg__jump-label">
                {{ lbl.pageSizeLabel }}
            </span>
            <NSelect
                class="n-pg__size-select"
                :model-value="pageSize"
                :options="sizeOptions"
                @update:model-value="changePageSize"
            />
        </div>

        <div class="n-pg__pages">
            <button
                type="button"
                class="n-pg__nav"
                :disabled="currentPage <= 1"
                :aria-label="lbl.prevLabel"
                @click="go(currentPage - 1)"
            >
                <NIcon name="chevron-left" :size="15" />
            </button>
            <template
                v-for="(it, i) in items"
                :key="it === '…' ? (i === 1 ? 'gap-start' : 'gap-end') : it"
            >
                <span v-if="it === '…'" class="n-pg__gap" aria-hidden="true"
                    >…</span
                >
                <button
                    v-else
                    type="button"
                    class="n-pg__pg"
                    :class="{ on: it === currentPage }"
                    :aria-current="it === currentPage ? 'page' : undefined"
                    @click="go(it)"
                >
                    {{ it }}
                </button>
            </template>
            <button
                type="button"
                class="n-pg__nav"
                :disabled="currentPage >= totalPages"
                :aria-label="lbl.nextLabel"
                @click="go(currentPage + 1)"
            >
                <NIcon name="chevron-right" :size="15" />
            </button>
        </div>

        <div
            v-if="jumpable"
            class="n-pg__jump"
        >
            <label :for="jumpInputId" class="n-pg__jump-label">
                {{ lbl.jumpLabel }}
            </label>
            <input
                :id="jumpInputId"
                v-model="targetPage"
                class="n-pg__jump-input"
                :class="{ 'n-pg__jump-input--error': targetInvalid }"
                type="number"
                inputmode="numeric"
                :min="1"
                :max="totalPages"
                :aria-invalid="targetInvalid || undefined"
                :aria-describedby="targetInvalid ? jumpErrorId : undefined"
                @keydown.enter.prevent="jumpToPage"
            />
            <span class="n-pg__jump-total" aria-hidden="true">
                {{ lbl.totalLabel }} {{ totalPages }}
            </span>
            <NButton
                type="button"
                variant="secondary"
                :disabled="!canJump"
                @click="jumpToPage"
            >
                {{ lbl.jumpButtonLabel }}
            </NButton>
            <span
                v-if="targetInvalid"
                :id="jumpErrorId"
                class="n-pg__jump-error"
                role="alert"
            >
                {{ lbl.jumpErrorLabel }}
            </span>
        </div>
    </nav>
</template>

<style scoped>
.n-pg {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--sp-3);
}
.n-pg__pages,
.n-pg__jump,
.n-pg__size {
    display: inline-flex;
    align-items: center;
}
.n-pg__pages {
    gap: 6px;
    flex-wrap: wrap;
    max-width: 100%;
}
.n-pg__jump,
.n-pg__size {
    gap: var(--sp-2);
}
.n-pg__size-select {
    min-width: 9ch;
}
.n-pg__jump-label,
.n-pg__jump-total {
    color: var(--text-2);
    font-size: var(--fs);
    white-space: nowrap;
}
.n-pg__jump-input {
    box-sizing: border-box;
    width: 10ch;
    height: var(--control-h);
    padding: 0 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface);
    color: var(--text);
    font-family: inherit;
    font-size: var(--fs);
    outline: none;
    transition:
        border-color 0.14s ease,
        box-shadow 0.14s ease;
}
.n-pg__jump-input:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px var(--accent);
}
.n-pg__jump-input--error {
    border-color: var(--danger);
    border-width: 1.5px;
}
.n-pg__jump-error {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
}
.n-pg__nav,
.n-pg__pg {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: var(--control-h);
    height: var(--control-h);
    padding: 0 10px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface);
    color: var(--text-2);
    font-family: inherit;
    font-weight: 700;
    font-size: 13px;
    cursor: pointer;
    transition:
        background-color 0.14s ease,
        border-color 0.14s ease,
        color 0.14s ease,
        box-shadow 0.14s ease;
}
.n-pg__nav {
    padding: 0;
}
.n-pg__nav:hover:not(:disabled),
.n-pg__pg:not(.on):hover {
    background: var(--surface-3);
    border-color: var(--text-3);
}
.n-pg__pg.on {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-on);
}
.n-pg__nav:focus,
.n-pg__pg:focus {
    outline: none;
}
.n-pg__nav:focus-visible,
.n-pg__pg:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
}
.n-pg__nav:disabled {
    opacity: 0.45;
    cursor: not-allowed;
}
.n-pg__gap {
    /* as wide as a page button: the row keeps its width with one gap or two */
    min-width: var(--control-h);
    text-align: center;
    color: var(--text-3);
    font-size: 13px;
    font-weight: 700;
    user-select: none;
}
/* Phones: prev, 7 entries and next fit one line of a padded card. */
@media (max-width: 640px) {
    .n-pg__pages {
        gap: 3px;
    }
    .n-pg__nav,
    .n-pg__pg {
        min-width: 32px;
        padding: 0 3px;
    }
    .n-pg__gap {
        min-width: 32px;
    }
}
</style>
