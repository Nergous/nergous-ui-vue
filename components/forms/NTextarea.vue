<script setup lang="ts">
// NTextarea — multi-line text field. v-model holds the value; rows sets the height.
// Mirrors NInput: `error` paints the invalid state (red border + aria-invalid).
// Fallthrough attrs (name, id, maxlength, required, aria-*) land on the inner
// <textarea> automatically — it is the single root element, no wrapper.
import { computed, type PropType } from "vue";
import { useFormField } from "../../composables/useFormField.ts";
import { useTextDraft } from "../../composables/useTextDraft.ts";

type TextareaValue = string | number;

interface TextareaModifiers {
    trim?: boolean;
}

const props = defineProps({
    modelValue: { type: [String, Number] as PropType<TextareaValue>, default: "" },
    placeholder: { type: String, default: "" },
    rows: { type: [Number, String] as PropType<number | string>, default: 3 },
    error: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    // v-model.trim modifier arrives here for custom components.
    modelModifiers: { type: Object as PropType<TextareaModifiers>, default: () => ({}) },
});

const emit = defineEmits<{"update:modelValue": [value: string]}>();

// Surrounding NFormField (if any) supplies invalid/required/described-by/label.
const field = useFormField();
const invalid = computed(() => props.error || !!field?.invalid.value);

// While typing, .trim leaves the typed text alone (so a space before the next
// word survives); change/blur show the model again (like native v-model).
const draft = useTextDraft<TextareaValue>(
    () => props.modelValue,
    (raw) => (props.modelModifiers.trim ? raw.trim() : raw),
);

function onInput(e: Event) {
    const target = e.target;
    if (!(target instanceof HTMLTextAreaElement)) return;
    emit("update:modelValue", String(draft.type(target.value)));
}
</script>

<template>
    <textarea
        class="n-textarea"
        :class="{ 'n-textarea--error': invalid }"
        :rows="rows"
        :value="draft.display.value"
        :placeholder="placeholder"
        :disabled="disabled"
        :aria-invalid="invalid || undefined"
        :aria-required="field?.required.value || undefined"
        :aria-labelledby="field?.labelledby.value || undefined"
        :aria-describedby="field?.describedBy.value || undefined"
        @input="onInput"
        @change="draft.reset"
        @blur="draft.reset"
    />
</template>

<style scoped>
.n-textarea {
    box-sizing: border-box;
    width: 100%;
    min-height: 74px;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface);
    color: var(--text);
    font-family: inherit;
    font-size: var(--fs);
    line-height: 1.5;
    outline: none;
    resize: vertical;
    transition: 0.14s;
}
.n-textarea::placeholder {
    color: var(--text-3);
}
.n-textarea:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px var(--accent);
}
.n-textarea--error {
    border-color: var(--danger);
    border-width: 1.5px;
}
.n-textarea--error:focus {
    border-color: var(--danger);
    box-shadow: 0 0 0 2px var(--danger);
}
.n-textarea:disabled {
    background: var(--surface-3);
    color: var(--text-3);
    cursor: not-allowed;
}
</style>
