import { ref, computed, type ComponentPublicInstance, type ComputedRef } from "vue";

interface RovingOption<T> {
    value: T;
    disabled?: boolean;
}

type TemplateRef = Element | ComponentPublicInstance | null;

export interface RovingRadioResult {
    setBtnRef(index: number): (element: TemplateRef) => void;
    selectedIndex: ComputedRef<number>;
    tabStop: ComputedRef<number>;
    select(index: number): void;
    onKeydown(event: KeyboardEvent): void;
}


/**
 * useRovingRadio — shared WAI-ARIA radio group behaviour for single-choice
 * button groups (NSegmented, NRadioGroup, NTabs). It manages a roving tabindex
 * (the group is one Tab stop) and arrow-key navigation where selection follows
 * focus, exactly like native radios. Disabled options are skipped.
 *
 * Pass reactive getters (not snapshots) so the composable tracks prop changes.
 *
 * @param {() => Array}      getOptions reactive getter for the options ([{ value, disabled? }])
 * @param {() => *}          getValue   reactive getter for the current v-model value
 * @param {(value) => void}  onSelect   called with the chosen option's value
 * @param {() => boolean}    isDisabled reactive getter disabling the whole group
 * @returns {{ setBtnRef, selectedIndex, tabStop, select, onKeydown }}
 */
export function useRovingRadio<T>(
    getOptions: () => readonly RovingOption<T>[],
    getValue: () => T,
    onSelect: (value: T) => void,
    isDisabled: () => boolean = () => false,
): RovingRadioResult {
    // Collect each option's button element by index, so we can move focus.
    const btns = ref<HTMLButtonElement[]>([]);

    const setBtnRef = (i: number) => (el: TemplateRef) => {
        if (el instanceof HTMLButtonElement) btns.value[i] = el;
    };

    const enabled = (i: number): boolean => {
        const option = getOptions()[i];
        return !!option && !option.disabled && !isDisabled();
    };

    // Next enabled index after `from` in direction `dir`, wrapping; -1 if none.
    function step(from: number, dir: number): number {
        const n = getOptions().length;
        for (let k = 1; k <= n; k++) {
            const i = (((from + dir * k) % n) + n) % n;
            if (enabled(i)) return i;
        }
        return -1;
    }

    const selectedIndex = computed(() =>
        getOptions().findIndex((o) => o.value === getValue()),
    );
    // The selected option is the tab stop; if it cannot take focus (nothing is
    // selected, or it is disabled), the first enabled one is, so the group stays
    // reachable from the keyboard.
    const tabStop = computed(() =>
        enabled(selectedIndex.value) ? selectedIndex.value : step(-1, 1),
    );

    // Select the option at index i (no-op if unchanged) and move focus to it.
    function select(i: number) {
        const opt = getOptions()[i];
        if (!opt || !enabled(i)) return;
        if (opt.value !== getValue()) onSelect(opt.value);
        btns.value[i]?.focus();
    }

    // Arrow/Home/End navigation; selection follows focus.
    function onKeydown(e: KeyboardEvent) {
        const n = getOptions().length;
        if (!n) return;

        const focused =
            e.target instanceof HTMLButtonElement ? btns.value.indexOf(e.target) : -1;
        const cur = focused >= 0 ? focused : Math.max(0, tabStop.value);
        let next: number;
        switch (e.key) {
            case "ArrowRight":
            case "ArrowDown":
                next = step(cur, 1);
                break;
            case "ArrowLeft":
            case "ArrowUp":
                next = step(cur, -1);
                break;
            case "Home":
                next = step(-1, 1);
                break;
            case "End":
                next = step(n, -1);
                break;
            default:
                return;
        }
        e.preventDefault();
        select(next);
    }

    return { setBtnRef, selectedIndex, tabStop, select, onKeydown };
}
