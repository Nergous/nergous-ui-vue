// useTextDraft — keeps what the user is typing in a text control whose v-model
// casts the text (.trim, .number). Binding the model value straight back would
// rewrite the field mid-typing ("1.0" → "1", "word " → "word"). Like native
// v-model, the field is normalised on change/blur.
import { computed, ref, type ComputedRef } from "vue";

export interface TextDraft<T> {
    /** Value to bind to the control. */
    display: ComputedRef<T | string>;
    /** Record the typed text and return the value to emit. */
    type(raw: string): T | string;
    /** Drop the draft so the control shows the model value again. */
    reset(): void;
}

/**
 * @param getModel - Reactive getter of the v-model value.
 * @param cast - Turns the control text into the emitted value.
 */
export function useTextDraft<T>(
    getModel: () => T,
    cast: (raw: string) => T | string,
): TextDraft<T> {
    const draft = ref<string | null>(null);

    // The draft wins only while it still reads as the model value; an outside
    // change (reset, clamp, loaded record) replaces it.
    const display = computed<T | string>(() =>
        draft.value !== null && cast(draft.value) === getModel()
            ? draft.value
            : getModel(),
    );

    return {
        display,
        type(raw) {
            draft.value = raw;
            return cast(raw);
        },
        reset() {
            draft.value = null;
        },
    };
}
