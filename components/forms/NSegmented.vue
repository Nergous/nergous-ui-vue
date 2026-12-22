<script setup lang="ts">
import type { PropType } from "vue";
import NIcon from "../primitives/NIcon.vue";
import { useRovingRadio } from "../../composables/useRovingRadio.ts";
import { useFormField } from "../../composables/useFormField.ts";

type SegmentedValue = string | number;

type SegmentedOption = {
    value: SegmentedValue;
    label: string;
    icon?: string;
    disabled?: boolean;
};

// NSegmented — single-choice segmented control. Semantically a radio group,
// visually an inline button group. v-model holds the selected value.
// options: [{ value, label, disabled? }] or [{ value, icon, label }] — for
// icon-only options `label` is still used as the accessible name. `disabled`
// locks the whole group. `size` (`sm` | `md` | `lg`) gives the control the
// height of NInput and NButton. Give the group an `aria-label`.
//
// Keyboard (WAI-ARIA radiogroup) lives in useRovingRadio: ←/↑/→/↓ + Home/End,
// selection follows focus, and the group is a single Tab stop.
const props = defineProps({
    modelValue: { type: [String, Number] as PropType<SegmentedValue>, default: "" },
    options: { type: Array as PropType<SegmentedOption[]>, default: () => [] },
    disabled: { type: Boolean, default: false },
    size: { type: String as PropType<"sm" | "md" | "lg">, default: "md" },
});

const emit = defineEmits<{"update:modelValue": [value: SegmentedValue]}>();

const { setBtnRef, tabStop, select, onKeydown } = useRovingRadio(
    () => props.options,
    () => props.modelValue,
    (v) => emit("update:modelValue", v),
    () => props.disabled,
);

// Surrounding NFormField (if any) names the group and supplies invalid/required.
const field = useFormField();
</script>

<template>
    <div
        class="n-seg"
        :class="'n-seg--' + size"
        role="radiogroup"
        :aria-labelledby="field?.labelledby.value || undefined"
        :aria-describedby="field?.describedBy.value || undefined"
        :aria-invalid="field?.invalid.value || undefined"
        :aria-required="field?.required.value || undefined"
        :aria-disabled="disabled || undefined"
        @keydown="onKeydown"
    >
        <button
            v-for="(o, i) in options"
            :key="o.value"
            :ref="setBtnRef(i)"
            type="button"
            class="n-seg__btn"
            :class="{ on: modelValue === o.value, icon: !!o.icon }"
            role="radio"
            :aria-checked="modelValue === o.value"
            :disabled="disabled || o.disabled"
            :aria-label="o.icon ? o.label || undefined : undefined"
            :tabindex="i === tabStop ? 0 : -1"
            @click="select(i)"
        >
            <NIcon v-if="o.icon" :name="o.icon" :size="16" />
            <template v-else>{{ o.label }}</template>
        </button>
    </div>
</template>

<style scoped>
.n-seg {
    /* Segment height; the track adds 3px on each side. */
    --n-seg-h: calc(var(--control-h) - 6px);
    display: inline-flex;
    gap: 3px;
    padding: 3px;
    border-radius: var(--radius-md);
    background: var(--surface-3);
}
.n-seg--sm {
    --n-seg-h: 26px;
    border-radius: var(--radius-sm);
}
.n-seg--lg {
    --n-seg-h: var(--control-h);
}
.n-seg__btn {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    height: var(--n-seg-h);
    padding: 0 13px;
    border: none;
    border-radius: calc(var(--radius-md) - 3px);
    background: transparent;
    color: var(--text-3);
    font-family: inherit;
    font-weight: 700;
    font-size: 12.5px;
    cursor: pointer;
    transition:
        background-color 0.18s,
        color 0.18s,
        box-shadow 0.18s;
}
.n-seg__btn.icon {
    width: var(--n-seg-h);
    padding: 0;
}
.n-seg__btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
}
.n-seg__btn:not(.on, :disabled):hover {
    color: var(--text-2);
}
.n-seg__btn.on {
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow-sm);
}
.n-seg__btn:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
}
</style>
