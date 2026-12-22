<script setup>
// Fixture for tests/browser/form-fixes.spec.js (mode=form-fixes).
import { ref } from "vue";
import * as ds from "@ds";
const {
    NButton,
    NDatePicker,
    NFormField,
    NInput,
    NModal,
    NMultiSelect,
    NRadioGroup,
    NRichText,
    NSegmented,
    NSelect,
    NSelectWithSearch,
    NTabs,
    NTextarea,
} = ds;

const sizes = ["sm", "md", "lg"];
const letters = [
    { value: "a", label: "Alpha" },
    { value: "b", label: "Beta with a much longer label" },
];
const many = Array.from({ length: 40 }, (_, i) => ({ value: i, label: "Item " + i }));
const choices = [
    { value: "a", label: "First" },
    { value: "b", label: "Second", disabled: true },
    { value: "c", label: "Third" },
];
const due = ref("2026-10-06");
const badDue = ref(false);
const submits = ref(0);
const amount = ref(0);
const title = ref("");
const loading = ref(false);
const segment = ref("a");
const radio = ref("a");
const tab = ref("a");
const chosen = ref(["gone"]);
const sort = ref("a");
const far = ref(39);
const modal = ref(false);
const html = ref("<ul><li>x</li></ul>");
window.audit = { due, badDue, submits, amount, title, loading, chosen, sort, modal, html };
</script>

<template>
    <div style="display: grid; gap: 16px; justify-items: start">
        <form style="width: 260px" @submit.prevent="submits++">
            <NDatePicker v-model="due" v-model:invalid="badDue" aria-label="Due" />
            <button type="submit">Save</button>
        </form>

        <div class="boxes" style="width: 260px">
            <NInput aria-label="Plain" />
            <NTextarea aria-label="Notes" />
            <NInput aria-label="Broken" error />
        </div>

        <div v-for="size in sizes" :key="size" :class="'row row-' + size" style="display: flex; align-items: center; gap: 8px">
            <NButton :size="size">Go</NButton>
            <NInput :size="size" aria-label="Sized text" style="width: 90px" />
            <NSelect :size="size" :options="letters" aria-label="Sized select" />
            <NSelectWithSearch :size="size" :options="letters" aria-label="Sized search" style="width: 120px" />
            <NMultiSelect :size="size" :options="letters" label="Sized multi" />
            <NDatePicker :size="size" aria-label="Sized date" style="width: 140px" />
            <NSegmented :size="size" :options="choices" aria-label="Sized segments" />
        </div>

        <NInput v-model.number="amount" aria-label="Amount" />
        <NInput v-model.trim="title" aria-label="Title" />
        <NButton class="saver" :loading="loading">Save changes</NButton>

        <NSegmented v-model="segment" :options="choices" aria-label="Segments" />
        <NRadioGroup v-model="radio" :options="choices" aria-label="Radios" />
        <NTabs v-model="tab" :tabs="choices" />

        <NMultiSelect v-model="chosen" :options="letters" label="Kept" />
        <NSelect v-model="sort" class="stable" :options="letters" aria-label="Order" />

        <button id="open-picker-modal" type="button" @click="modal = true">Open modal</button>
        <NModal v-model="modal" title="Edit">
            <NSelect :options="letters" aria-label="In modal" />
            <NSelectWithSearch :options="letters" aria-label="Searched in modal" />
        </NModal>

        <NFormField tag="div" label="Body">
            <NRichText v-model="html" />
        </NFormField>

        <div style="height: 900px" />
        <NSelect v-model="far" class="far" :options="many" aria-label="Far" />
        <div style="height: 900px" />
    </div>
</template>
