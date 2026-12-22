<script setup lang="ts">
import { useLabels } from "../../composables/useLocale.ts";
import { computed, ref, type PropType } from "vue";
import NIcon from "../primitives/NIcon.vue";
import { useFormField } from "../../composables/useFormField.ts";
import { useTextDraft } from "../../composables/useTextDraft.ts";

type InputValue = string | number;
type InputSize = "sm" | "md" | "lg";

interface InputModifiers {
    number?: boolean;
    trim?: boolean;
}

// NInput — single-line text field. v-model holds the value.
// Props: type, placeholder, icon (leading), error (red invalid state), disabled,
//        size (`sm` | `md` | `lg`; `md` = default density, unchanged).
// A `type="password"` field gets a trailing show/hide toggle automatically;
// pass revealLabel / hideLabel to localize its accessible name.
// Extra fallthrough attrs (autocomplete, name, id, required, aria-*) are
// forwarded to the inner <input>, not the wrapper — see inheritAttrs:false.
const props = defineProps({
    modelValue: { type: [String, Number] as PropType<InputValue>, default: "" },
    type: { type: String, default: "text" },
    placeholder: { type: String, default: "" },
    icon: { type: String, default: "" },
    error: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    size: { type: String as PropType<InputSize>, default: "md" },
    // Accessible names for the password reveal toggle (English defaults; app localizes).
    revealLabel: { type: String, default: undefined },
    hideLabel: { type: String, default: undefined },
    // v-model modifiers (.number / .trim) arrive here for custom components.
    modelModifiers: { type: Object as PropType<InputModifiers>, default: () => ({}) },
});
// Labels: prop → provided locale (useLocale) → English default.
const lbl = useLabels(props, {
    revealLabel: "input.reveal",
    hideLabel: "input.hide",
});
const emit = defineEmits < { "update:modelValue": [value: InputValue] }>();

// Surrounding NFormField (if any) supplies invalid/required/described-by/label.
const field = useFormField();
const invalid = computed(() => props.error || !!field?.invalid.value);

// Password reveal: a trailing eye toggle swaps the input type to "text" while held on.
const revealed = ref(false);
const isPassword = computed(() => props.type === "password");
const effectiveType = computed(() =>
    isPassword.value && revealed.value ? "text" : props.type,
);

// Native <input>.value is ALWAYS a string. Coerce on the way out so v-model
// holds the right JS type: number/range -> Number; everything else (incl. date,
// which emits an ISO "2026-06-24" string) stays a string. Mirrors Vue's
// built-in .number — empty input stays an empty string.
function cast(raw: string): InputValue {
    const value = props.modelModifiers.trim ? raw.trim() : raw;
    if (
        props.modelModifiers.number ||
        props.type === "number" ||
        props.type === "range"
    ) {
        const n = Number.parseFloat(value);
        return Number.isNaN(n) ? value : n;
    }
    return value;
}

// While typing, the field keeps the typed text even though the model holds the
// cast value; change/blur show the model again (like native v-model).
const draft = useTextDraft<InputValue>(() => props.modelValue, cast);

function onInput(e: Event) {
    const target = e.target;
    if (!(target instanceof HTMLInputElement)) return;
    emit("update:modelValue", draft.type(target.value));
}

defineOptions({
    inheritAttrs: false
})
</script>

<template>
    <div
        class="n-input-wrap"
        :class="{ 'has-icon': icon, 'has-reveal': isPassword }"
    >
        <span v-if="icon" class="n-input__icon"
            ><NIcon :name="icon" :size="16"
        /></span>
        <input
            class="n-input"
            :class="['n-input--' + size, { 'n-input--error': invalid }]"
            :type="effectiveType"
            :value="draft.display.value"
            :placeholder="placeholder"
            :disabled="disabled"
            v-bind="$attrs"
            :aria-invalid="invalid || undefined"
            :aria-required="field?.required.value || undefined"
            :aria-labelledby="field?.labelledby.value || undefined"
            :aria-describedby="field?.describedBy.value || undefined"
            @input="onInput"
            @change="draft.reset"
            @blur="draft.reset"
        />
        <button
            v-if="isPassword"
            type="button"
            class="n-input__reveal"
            :aria-label="revealed ? lbl.hideLabel : lbl.revealLabel"
            :aria-pressed="revealed"
            :disabled="disabled"
            @click="revealed = !revealed"
        >
            <NIcon :name="revealed ? 'eye-off' : 'eye'" :size="16" />
        </button>
    </div>
</template>

<style scoped>
.n-input-wrap {
    position: relative;
    display: block;
}
.n-input__icon {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--text-3);
    display: flex;
    pointer-events: none;
}
.n-input {
    box-sizing: border-box;
    width: 100%;
    height: var(--control-h);
    padding: 0 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface);
    color: var(--text);
    font-family: inherit;
    font-size: var(--fs);
    outline: none;
    transition: 0.14s;
}
.has-icon .n-input {
    padding-left: 38px;
}
.has-reveal .n-input {
    padding-right: 40px;
}
.n-input__reveal {
    position: absolute;
    right: 6px;
    top: 50%;
    transform: translateY(-50%);
    width: 30px;
    height: 30px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: none;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-3);
    cursor: pointer;
}
.n-input__reveal:hover:not(:disabled) {
    color: var(--text-2);
}
.n-input__reveal:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
}
.n-input__reveal:disabled {
    cursor: not-allowed;
}
.n-input--lg {
    height: calc(var(--control-h) + 6px);
    font-size: calc(var(--fs) + 0.5px);
}
.n-input--sm {
    height: 32px;
    border-radius: var(--radius-sm);
    font-size: 12.5px;
}
.n-input::placeholder {
    color: var(--text-3);
}
.n-input:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px var(--accent);
}
.n-input--error {
    border-color: var(--danger);
    border-width: 1.5px;
}
.n-input--error:focus {
    border-color: var(--danger);
    box-shadow: 0 0 0 2px var(--danger);
}
.n-input:disabled {
    background: var(--surface-3);
    color: var(--text-3);
    cursor: not-allowed;
}
</style>
