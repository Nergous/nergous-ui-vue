<script setup lang="ts">
import { useLabels, useMessages } from "../../composables/useLocale.ts";
import {
    ref,
    computed,
    getCurrentInstance,
    onBeforeUnmount,
    onMounted,
    watch,
    type PropType,
} from "vue";
import NIcon from "../primitives/NIcon.vue";
import NCheckbox from "../forms/NCheckbox.vue";
import NSkeleton from "../feedback/NSkeleton.vue";
import NPagination from "./NPagination.vue";

// NDataTable — sortable, selectable data grid with optional client-side paging.
// v-model:selected = picked row keys; emits row-click and sort-change.
// v-model:page controls the client-side page (uncontrolled when omitted), so the
// app can return to page 1 after changing filters. `loading` shows skeleton rows
// (or dims the current ones) and keeps the page and the footer in place.
// Server lists: pass `total` (rows matching the filters) and v-model:allMatching
// to offer "select all N" once the whole page is picked; the app then sends its
// filters instead of ids. `stacked` turns rows into label/value cards on phones.
// The selection toolbar covers the header row, so picking a row never moves it.
// Slots: #cell-<key> (custom cell), #bulk (selection toolbar), #empty (no-data view).
// columns: [{ key, label, sortable?, width?, align? }]
//
// Locale-agnostic: all visible text comes from props with neutral English defaults;
// the app passes localized strings. Interactive cell content rendered into a
// #cell-<key> slot should call @click.stop so it doesn't trigger row-click.
type TableValue = string | number;
type SortDirection = "asc" | "desc";
type ColumnAlign = "left" | "right" | "center";
type Row = Record<string, unknown>;
type RowClass = string | string[] | Record<string, boolean>;

interface Column {
    key: string;
    label: string;
    sortable?: boolean;
    width?: string;
    align?: ColumnAlign;
}

interface SortChange {
    key: string;
    dir: SortDirection;
}

// Skeleton rows shown while loading without client-side paging, and their cap.
const SKELETON_ROWS = 5;
const SKELETON_ROWS_MAX = 25;
// Width of the stacked layout breakpoint; keep in sync with the media query below.
const NARROW_QUERY = "(max-width: 640px)";

const props = defineProps({
    columns: {
        type: Array as PropType<Column[]>,
        default: () => [],
    },
    rows: {
        type: Array as PropType<Row[]>,
        default: () => [],
    },
    rowKey: { type: String, default: "id" },
    selectable: { type: Boolean, default: false },
    selected: {
        type: Array as PropType<TableValue[]>,
        default: () => [],
    },
    pageSize: { type: Number, default: 0 },
    // Controlled client-side page (v-model:page); uncontrolled when omitted.
    page: { type: Number, default: undefined },
    // Rows are being fetched: skeleton (or dimmed) rows, page and footer kept.
    loading: { type: Boolean, default: false },
    loadingText: { type: String, default: undefined },
    hover: { type: Boolean, default: true },
    // Skip the internal client-side sort when the consumer sorts externally
    // (e.g. server-side via @sort-change); the header still shows the active arrow.
    manualSort: { type: Boolean, default: false },
    // Controlled sort: when `sortKey` is non-empty the active column/direction come
    // from props (the source of truth, e.g. server-side sort) instead of internal
    // state, keeping the header arrow / aria-sort in sync. Pair with manualSort.
    sortKey: { type: String, default: "" },
    sortDir: {
        type: String as PropType<SortDirection>,
        default: "asc",
    },
    // Localized text — app overrides these; defaults stay English (locale-agnostic).
    emptyText: { type: String, default: undefined },
    clearLabel: { type: String, default: undefined },
    selectionLabel: {
        type: Function as PropType<(count: number) => string>,
        default: undefined,
    },
    rangeLabel: {
        type: Function as PropType<
            (from: number, to: number, total: number) => string
        >,
        default: undefined,
    },
    selectAllLabel: { type: String, default: undefined },
    selectRowLabel: { type: String, default: undefined },
    selectAllMatchingLabel: {
        type: Function as PropType<(total: number) => string>,
        default: undefined,
    },
    // Rows matching the current filters across all server pages. With
    // v-model:allMatching it enables "select all N" in the bulk bar.
    total: { type: Number, default: 0 },
    allMatching: { type: Boolean, default: false },
    // Below 640px viewport width render rows as cards; each cell is labeled
    // with its column heading. The header row stays for screen readers only.
    stacked: { type: Boolean, default: false },
    // Accessible name for an interactive row (only used when @row-click is bound).
    // Returns the label for `row`; without it role="button" derives the name from
    // the row's cell text, which is usually too verbose — pass this for a clean name.
    rowLabel: {
        type: Function as unknown as PropType<
            ((row: Row) => string) | null
        >,
        default: null,
    },
    // Extra class(es) per row: (row) => string | string[] | object. Lets a consumer
    // highlight rows (e.g. unprocessed items) without the table knowing the domain.
    rowClass: {
        type: Function as unknown as PropType<
            ((row: Row) => RowClass) | null
        >,
        default: null,
    },
});
// Labels: prop → provided locale (useLocale) → English default.
const lbl = useLabels(props, {
    emptyText: "table.empty",
    loadingText: "table.loading",
    clearLabel: "table.clear",
    selectionLabel: "table.selection",
    rangeLabel: "table.range",
    selectAllLabel: "table.selectAll",
    selectRowLabel: "table.selectRow",
    selectAllMatchingLabel: "table.selectAllMatching",
});
const messages = useMessages();
const emit = defineEmits<{
    "update:selected": [keys: TableValue[]];
    "update:allMatching": [value: boolean];
    "update:page": [page: number];
    "row-click": [row: Row];
    "sort-change": [sort: SortChange];
}>();

// A row is interactive only when the consumer actually listens for @row-click.
// Drives role/tabindex/keyboard + the pointer cursor so the affordance never lies.
const instance = getCurrentInstance();
const rowInteractive = computed(
    () => !!instance?.vnode.props?.onRowClick,
);

// Internal (uncontrolled) sort state; ignored while a `sortKey` prop is supplied.
const internalKey = ref("");
const internalDir = ref<SortDirection>("asc");
const controlled = computed(() => !!props.sortKey);
const activeKey = computed(() =>
    controlled.value ? props.sortKey : internalKey.value,
);
const activeDir = computed(() =>
    controlled.value ? props.sortDir : internalDir.value,
);

function toggleSort(col: Column): void {
    if (!col.sortable) return;
    const nextDir =
        activeKey.value === col.key && activeDir.value === "asc"
            ? "desc"
            : "asc";
    if (!controlled.value) {
        internalKey.value = col.key;
        internalDir.value = nextDir;
    }
    emit("sort-change", { key: col.key, dir: nextDir });
}

function ariaSort(
    col: Column,
): "none" | "ascending" | "descending" | undefined {
    if (!col.sortable) return undefined;
    if (activeKey.value !== col.key) return "none";
    return activeDir.value === "asc" ? "ascending" : "descending";
}

// Locale-aware text order ("ё" next to "е", "item9" before "item10"). The
// dictionary's BCP 47 tag is the only locale the library knows about.
const collator = computed(() =>
    new Intl.Collator(messages.value["datePicker.locale"], {
        numeric: true,
        sensitivity: "base",
    }),
);

// Numbers and plain decimal strings ("-5", "1.25") compare by value: a numeric
// collator alone would put "-10" after "-5" and "1.25" after "1.5".
const DECIMAL = /^\s*-?\d+(\.\d+)?\s*$/;
function asNumber(value: unknown): number | null {
    if (typeof value === "number") return value;
    return typeof value === "string" && DECIMAL.test(value)
        ? Number(value)
        : null;
}

const sorted = computed<Row[]>(() => {
    if (props.manualSort || !activeKey.value) return props.rows;
    const dir = activeDir.value === "asc" ? 1 : -1;
    const compareText = collator.value.compare;
    return [...props.rows].sort((a, b) => {
        const x = a[activeKey.value] as string | number | null | undefined;
        const y = b[activeKey.value] as string | number | null | undefined;
        // nullish values sort last regardless of direction
        if (x == null || y == null) {
            if (x == null && y == null) return 0;
            return x == null ? 1 : -1;
        }
        const left = asNumber(x);
        const right = asNumber(y);
        if (left !== null && right !== null) return (left - right) * dir;
        if (typeof x === "string" || typeof y === "string")
            return compareText(String(x), String(y)) * dir;
        return x < y ? -dir : x > y ? dir : 0;
    });
});

const internalPage = ref(1);
const rowPages = computed(() =>
    props.pageSize > 0
        ? Math.max(1, Math.ceil(sorted.value.length / props.pageSize))
        : 1,
);
const requestedPage = computed(() => {
    const value = props.page ?? internalPage.value;
    return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1;
});
// Page count of the last settled data: while loading, rows may be missing and
// must neither move the user to page 1 nor shrink the pager.
const settledPages = ref(1);
const pages = computed(() =>
    props.loading
        ? Math.max(rowPages.value, settledPages.value, requestedPage.value)
        : rowPages.value,
);
const currentPage = computed(() => Math.min(requestedPage.value, pages.value));

function setPage(value: number): void {
    internalPage.value = value;
    if (value !== props.page) emit("update:page", value);
}

watch(
    [rowPages, () => props.loading, () => props.page],
    ([total, loading]) => {
        if (loading) return;
        settledPages.value = total;
        // A controlled page survives an empty list: the data may not be there yet.
        if (props.page !== undefined && !props.rows.length) return;
        if (requestedPage.value > total) setPage(total);
    },
    { immediate: true },
);

const paged = computed(() => {
    if (props.pageSize <= 0) return sorted.value;
    const p = Math.min(currentPage.value, rowPages.value);
    return sorted.value.slice(
        (p - 1) * props.pageSize,
        (p - 1) * props.pageSize + props.pageSize,
    );
});
const rangeText = computed(() => {
    if (props.pageSize <= 0 || sorted.value.length === 0) return "";
    const p = Math.min(currentPage.value, rowPages.value);
    const start = (p - 1) * props.pageSize;
    return lbl.value.rangeLabel(
        start + 1,
        Math.min(start + props.pageSize, sorted.value.length),
        sorted.value.length,
    );
});
const skeletonRows = computed(() =>
    !props.loading || paged.value.length
        ? 0
        : props.pageSize > 0
          ? Math.min(props.pageSize, SKELETON_ROWS_MAX)
          : SKELETON_ROWS,
);

function rowId(row: Row): TableValue {
    return row[props.rowKey] as TableValue;
}
const isSel = (row: Row): boolean =>
    props.allMatching || props.selected.includes(rowId(row));
const allSel = computed(
    () => paged.value.length > 0 && paged.value.every(isSel),
);
const someSel = computed(() => paged.value.some(isSel));
const selectionCount = computed(() =>
    props.allMatching ? props.total : props.selected.length,
);
const canSelectMatching = computed(
    () =>
        !props.allMatching &&
        allSel.value &&
        props.total > props.selected.length,
);
const bulkVisible = computed(
    () => props.selectable && (props.selected.length > 0 || props.allMatching),
);

function clearSelection(): void {
    if (props.allMatching) emit("update:allMatching", false);
    emit("update:selected", []);
}

function toggleAll(): void {
    if (props.allMatching) return clearSelection();
    const ids = paged.value.map(rowId);
    if (allSel.value)
        emit(
            "update:selected",
            props.selected.filter((id) => !ids.includes(id)),
        );
    else
        emit(
            "update:selected",
            Array.from(new Set([...props.selected, ...ids])),
        );
}
function toggleRow(row: Row): void {
    const id = rowId(row);
    if (props.allMatching) {
        // Leaving "all matching": keep the rest of the visible page picked.
        emit("update:allMatching", false);
        emit(
            "update:selected",
            paged.value.map(rowId).filter((x) => x !== id),
        );
        return;
    }
    if (props.selected.includes(id))
        emit(
            "update:selected",
            props.selected.filter((x) => x !== id),
        );
    else emit("update:selected", [...props.selected, id]);
}

// Stacked phone layout: the header row is screen-reader only there, so it must
// not keep invisible focusable controls; a visible "select all" replaces it.
const narrow = ref(false);
const cards = computed(() => props.stacked && narrow.value);
let narrowQuery: MediaQueryList | null = null;
const syncNarrow = (): void => {
    narrow.value = !!narrowQuery?.matches;
};

// The toolbar starts after the checkbox column, whose width the table decides.
const checkHead = ref<HTMLElement | null>(null);
const checkWidth = ref(0);
let checkObserver: ResizeObserver | null = null;
watch(
    checkHead,
    (el) => {
        checkObserver?.disconnect();
        checkWidth.value = el?.offsetWidth ?? 0;
        if (!el || typeof ResizeObserver === "undefined") return;
        checkObserver = new ResizeObserver(() => {
            checkWidth.value = el.offsetWidth;
        });
        checkObserver.observe(el);
    },
    { flush: "post" },
);

onMounted(() => {
    narrowQuery = window.matchMedia?.(NARROW_QUERY) ?? null;
    narrowQuery?.addEventListener("change", syncNarrow);
    syncNarrow();
});
onBeforeUnmount(() => {
    narrowQuery?.removeEventListener("change", syncNarrow);
    checkObserver?.disconnect();
});
</script>

<template>
    <div class="n-table-wrap" :class="{ 'n-table-wrap--stacked': stacked }">
        <div class="n-table__main">
            <!-- bulk bar: laid over the header row, so rows never move -->
            <div
                v-if="bulkVisible"
                class="n-table__bulk"
                :style="
                    !cards && checkWidth
                        ? { left: checkWidth + 'px' }
                        : undefined
                "
            >
                <span class="n-table__bulk-count">{{
                    lbl.selectionLabel(selectionCount)
                }}</span>
                <button
                    v-if="canSelectMatching"
                    type="button"
                    class="n-table__bulk-all"
                    @click="emit('update:allMatching', true)"
                >
                    {{ lbl.selectAllMatchingLabel(total) }}
                </button>
                <span class="n-table__bulk-sep" />
                <slot
                    name="bulk"
                    :selected="selected"
                    :all-matching="allMatching"
                    :count="selectionCount"
                    :clear="clearSelection"
                />
                <div class="n-table__bulk-spacer" />
                <button
                    type="button"
                    class="n-table__bulk-clear"
                    @click="clearSelection"
                >
                    {{ lbl.clearLabel }}
                </button>
            </div>

            <div v-if="selectable && cards" class="n-table__stack-head">
                <NCheckbox
                    :model-value="allSel"
                    :indeterminate="someSel && !allSel"
                    @update:model-value="toggleAll"
                    >{{ lbl.selectAllLabel }}</NCheckbox
                >
            </div>

            <div class="n-table-scroll">
                <table class="n-table" :aria-busy="loading || undefined">
                    <thead>
                        <tr>
                            <th
                                v-if="selectable"
                                ref="checkHead"
                                class="n-table__check"
                                scope="col"
                            >
                                <NCheckbox
                                    v-if="!cards"
                                    :model-value="allSel"
                                    :indeterminate="someSel && !allSel"
                                    :aria-label="lbl.selectAllLabel"
                                    @update:model-value="toggleAll"
                                />
                            </th>
                            <th
                                v-for="col in columns"
                                :key="col.key"
                                scope="col"
                                :style="{
                                    width: col.width,
                                    textAlign: col.align || 'left',
                                }"
                                :class="{ sortable: col.sortable }"
                                :aria-sort="ariaSort(col)"
                            >
                                <!-- covered by the bulk bar: out of the Tab order -->
                                <button
                                    v-if="col.sortable && !cards"
                                    type="button"
                                    class="n-table__th n-table__sort"
                                    :class="{
                                        'n-table__sort--end':
                                            col.align === 'right',
                                    }"
                                    :tabindex="bulkVisible ? -1 : undefined"
                                    @click="toggleSort(col)"
                                >
                                    <span
                                        class="n-table__label"
                                        :data-sizer="col.label"
                                        >{{ col.label }}</span
                                    >
                                    <!-- always rendered: sorting never resizes columns -->
                                    <NIcon
                                        :name="
                                            activeKey === col.key &&
                                            activeDir === 'desc'
                                                ? 'arrow-down'
                                                : 'arrow-up'
                                        "
                                        :size="13"
                                        class="n-table__sort-icon"
                                        :class="{
                                            'n-table__sort-icon--idle':
                                                activeKey !== col.key,
                                        }"
                                    />
                                </button>
                                <span v-else class="n-table__th">{{
                                    col.label
                                }}</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody :class="{ 'n-table__body--busy': loading }">
                        <tr
                            v-for="row in paged"
                            :key="rowId(row)"
                            :class="[
                                {
                                    on: isSel(row),
                                    hoverable: hover,
                                    interactive: rowInteractive,
                                },
                                rowClass ? rowClass(row) : null,
                            ]"
                            :role="rowInteractive ? 'button' : undefined"
                            :tabindex="rowInteractive ? 0 : undefined"
                            :aria-label="
                                rowInteractive && rowLabel
                                    ? rowLabel(row)
                                    : undefined
                            "
                            @click="emit('row-click', row)"
                            @keydown.enter.self.prevent="
                                rowInteractive && emit('row-click', row)
                            "
                            @keydown.space.self.prevent="
                                rowInteractive && emit('row-click', row)
                            "
                        >
                            <td
                                v-if="selectable"
                                class="n-table__check"
                                @click.stop
                            >
                                <NCheckbox
                                    :model-value="isSel(row)"
                                    :aria-label="lbl.selectRowLabel"
                                    @update:model-value="toggleRow(row)"
                                />
                            </td>
                            <td
                                v-for="col in columns"
                                :key="col.key"
                                :data-label="col.label"
                                :style="{ textAlign: col.align || 'left' }"
                            >
                                <!-- one box per cell: a single grid item in cards -->
                                <div class="n-table__cell">
                                    <slot
                                        :name="'cell-' + col.key"
                                        :row="row"
                                        :value="row[col.key]"
                                        >{{ row[col.key] }}</slot
                                    >
                                </div>
                            </td>
                        </tr>
                        <tr
                            v-for="n in skeletonRows"
                            :key="'skeleton-' + n"
                            class="n-table__skeleton-row"
                            aria-hidden="true"
                        >
                            <td v-if="selectable" class="n-table__check">
                                <NSkeleton width="20px" height="20px" />
                            </td>
                            <td
                                v-for="col in columns"
                                :key="col.key"
                                :data-label="col.label"
                            >
                                <NSkeleton width="70%" />
                            </td>
                        </tr>
                        <tr
                            v-if="!paged.length && !loading"
                            class="n-table__empty-row"
                        >
                            <td
                                :colspan="columns.length + (selectable ? 1 : 0)"
                            >
                                <slot name="empty"
                                    ><div class="n-table__empty">
                                        {{ lbl.emptyText }}
                                    </div></slot
                                >
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <span class="n-table__status" role="status">{{
            loading ? lbl.loadingText : ""
        }}</span>

        <div
            v-if="pageSize > 0 && (sorted.length || loading)"
            class="n-table__foot"
        >
            <span class="n-table__range">{{ rangeText }}</span>
            <NPagination
                :page="currentPage"
                :pages="pages"
                @update:page="setPage"
            />
        </div>
    </div>
</template>

<style scoped>
.n-table-wrap {
    /* header row and the selection toolbar over it; fits a control in any density */
    --n-table-head-h: max(46px, calc(var(--control-h) + 2px));
    position: relative;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-sm);
    /* clip keeps rounded corners while allowing the inner X-scroll */
    overflow: hidden;
}
.n-table__main {
    position: relative;
}
.n-table-scroll {
    overflow-x: auto;
}
.n-table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--fs);
}
.n-table thead th {
    box-sizing: border-box;
    height: var(--n-table-head-h);
    padding: 0 16px;
    background: var(--surface-2);
    border-bottom: 1px solid var(--border);
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--text-3);
    white-space: nowrap;
}
.n-table__th {
    display: inline-flex;
    align-items: center;
    gap: 5px;
}
/* sort control — native button reset to inherit the header cell's typography */
.n-table__sort {
    font: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
    color: inherit;
    background: none;
    border: 0;
    border-radius: 4px;
    padding: 0;
    margin: 0;
    cursor: pointer;
    user-select: none;
}
/* right-aligned columns: the arrow goes first, the text stays over the values */
.n-table__sort--end {
    flex-direction: row-reverse;
}
.n-table__sort-icon--idle {
    visibility: hidden;
}
.n-table__sort:hover {
    color: var(--text-2);
}
/* the sorted column: heavier and darker than the other headings */
.n-table th[aria-sort="ascending"] .n-table__sort,
.n-table th[aria-sort="descending"] .n-table__sort {
    color: var(--text);
    font-weight: 800;
}
/* the heavy label always takes its room: sorting never resizes columns */
.n-table__label {
    display: inline-grid;
    justify-items: start;
}
.n-table__sort--end .n-table__label {
    justify-items: end;
}
.n-table__label::after {
    content: attr(data-sizer);
    content: attr(data-sizer) / "";
    height: 0;
    overflow: hidden;
    visibility: hidden;
    font-weight: 800;
}
.n-table__sort:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
}
.n-table tbody td {
    min-height: var(--row-h);
    height: var(--row-h);
    padding: 0 16px;
    border-bottom: 1px solid var(--border);
    color: var(--text);
    transition:
        height 0.18s ease,
        padding 0.18s ease;
}
.n-table tbody tr.hoverable {
    transition: background 0.12s;
}
.n-table tbody tr.hoverable:hover {
    background: var(--surface-2);
}
/* Pointer + focus ring only when the row is actually clickable (@row-click bound). */
.n-table tbody tr.interactive {
    cursor: pointer;
}
.n-table tbody tr.interactive:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
}
/* selection outranks hover */
.n-table tbody tr.on,
.n-table tbody tr.on.hoverable:hover {
    background: var(--accent-soft);
}
.n-table tbody.n-table__body--busy {
    opacity: 0.6;
    pointer-events: none;
}
.n-table__check {
    width: 46px;
    text-align: center;
}
.n-table__check :deep(.n-check) {
    justify-content: center;
}
.n-table__check .n-skeleton {
    margin: 0 auto;
}
.n-table__empty {
    padding: 48px 16px;
    text-align: center;
    color: var(--text-3);
    font-size: var(--fs);
}
.n-table__status {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
}
.n-table__foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--sp-2) var(--sp-3);
    padding: 12px 16px;
    font-size: 12.5px;
    color: var(--text-3);
}
/* One line of the header's height; long action lists scroll sideways instead of
   wrapping over the first rows. */
.n-table__bulk {
    box-sizing: border-box;
    position: absolute;
    top: 0;
    right: 0;
    left: 52px;
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 16px;
    height: var(--n-table-head-h);
    overflow-x: auto;
    overflow-y: hidden;
    white-space: nowrap;
    background: var(--accent-soft);
}
.n-table__bulk > :deep(*) {
    flex: none;
}
.n-table__bulk-count {
    font-weight: 700;
    font-size: 13px;
    /* --accent-ink: --accent on --accent-soft misses AA (4.5:1). */
    color: var(--accent-ink);
}
.n-table__bulk-sep {
    width: 1px;
    height: 18px;
    background: var(--border-2);
}
.n-table__bulk > .n-table__bulk-spacer {
    flex: 1;
}
.n-table__bulk-clear {
    height: 32px;
    padding: 0 10px;
    border: none;
    background: transparent;
    color: var(--text-2);
    font-family: inherit;
    font-weight: 600;
    font-size: 12.5px;
    cursor: pointer;
}
.n-table__bulk-clear:hover {
    color: var(--text);
}
.n-table__bulk-all {
    height: 30px;
    padding: 0 8px;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--accent-ink);
    font-family: inherit;
    font-weight: 700;
    font-size: 12.5px;
    text-decoration: underline;
    cursor: pointer;
}
.n-table__bulk-all:focus-visible,
.n-table__bulk-clear:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
}
.n-table__stack-head {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    height: var(--n-table-head-h);
    padding: 0 16px;
    background: var(--surface-2);
    border-bottom: 1px solid var(--border);
}
/* Stacked (phone) layout: each row becomes a card of label/value lines. Sorting
   is a desktop feature; the header row is kept for screen readers only. */
@media (max-width: 640px) {
    .n-table-wrap--stacked .n-table thead {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;
    }
    .n-table-wrap--stacked .n-table,
    .n-table-wrap--stacked .n-table tbody,
    .n-table-wrap--stacked .n-table tr {
        display: block;
        width: 100%;
    }
    .n-table-wrap--stacked .n-table tbody tr {
        box-sizing: border-box;
        padding: 8px 0;
        border-bottom: 1px solid var(--border);
    }
    .n-table-wrap--stacked .n-table tbody tr:last-child {
        border-bottom: 0;
    }
    .n-table-wrap--stacked .n-table tbody td {
        display: grid;
        grid-template-columns: minmax(84px, 34%) minmax(0, 1fr);
        align-items: center;
        gap: 10px;
        width: auto;
        height: auto;
        min-height: 0;
        padding: 5px 14px;
        border-bottom: 0;
        text-align: left !important;
        overflow-wrap: anywhere;
    }
    .n-table-wrap--stacked .n-table tbody td::before {
        content: attr(data-label);
        color: var(--text-3);
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.02em;
        text-transform: uppercase;
    }
    .n-table-wrap--stacked .n-table tbody td[data-label=""],
    .n-table-wrap--stacked .n-table tbody td:not([data-label]) {
        grid-template-columns: minmax(0, 1fr);
        justify-items: start;
    }
    .n-table-wrap--stacked .n-table tbody td[data-label=""]::before,
    .n-table-wrap--stacked .n-table tbody td:not([data-label])::before {
        content: none;
    }
    /* the empty view keeps its own (centred) layout */
    .n-table-wrap--stacked .n-table tbody tr.n-table__empty-row td {
        display: block;
    }
}
</style>
