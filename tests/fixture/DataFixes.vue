<script setup>
// Fixture for tests/browser/data-fixes.spec.js (mode=data).
import { ref } from "vue";
import * as ds from "@ds";

const { NDataTable, NPagination, NIconTooltip, NTooltip, NProgress } = ds;

const names = ["Яблоко", "item10", "Ёж", "item9", "Апельсин", "Жук"];
const many = Array.from({ length: 30 }, (_, i) => ({
    id: i + 1,
    name: "Record " + (i + 1),
}));

const sortRows = names.map((name, i) => ({ id: i + 1, name }));
const picked = ref([]);
const rows = ref(many);
const loading = ref(false);
const page = ref(1);
const pager = ref(1);

window.dataAudit = { rows, loading, page, pager, many };
</script>

<template>
    <!-- at the top: hovering these must not scroll, scrolling hides the tooltip -->
    <NIconTooltip :delay="0" />
    <div style="display: flex; justify-content: flex-end; margin-right: -16px">
        <button id="edge-icon" type="button" aria-label="Delete the selected records">
            <span aria-hidden="true">×</span>
        </button>
    </div>
    <div style="display: flex; justify-content: flex-end">
        <NTooltip content="A rather long explanation of this value">
            <span id="edge-tip">?</span>
        </NTooltip>
    </div>
    <div id="sort-table">
        <NDataTable
            v-model:selected="picked"
            selectable
            stacked
            :rows="sortRows"
            :columns="[
                { key: 'name', label: 'Name', sortable: true },
                { key: 'id', label: 'ID' },
            ]"
        />
    </div>
    <div id="paged-table">
        <NDataTable
            v-model:page="page"
            :rows="rows"
            :loading="loading"
            :page-size="3"
            :columns="[{ key: 'name', label: 'Name' }]"
        />
    </div>
    <div id="empty-table">
        <NDataTable stacked :rows="[]" :columns="[{ key: 'name', label: 'Name' }]" />
    </div>
    <div id="pager">
        <NPagination v-model:page="pager" :pages="20" />
    </div>
    <NProgress :value="100 / 3" show-value aria-label="Storage used" />
</template>
