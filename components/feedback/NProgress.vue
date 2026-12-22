<script setup lang="ts">
import { computed, useAttrs, useId, type PropType } from "vue";

type ProgressTone = "accent" | "ok" | "warn" | "danger";

const COLORS: Record<ProgressTone, string> = {
    accent: "var(--accent)",
    ok: "var(--ok)",
    warn: "var(--warn)",
    danger: "var(--danger)",
};

// NProgress — horizontal determinate progress bar. Props: label, showValue
// (print the %), tone (accent | ok | warn | danger). Exposes the WAI-ARIA
// progressbar role with aria-valuenow so screen readers track progress.
const props = defineProps({
    value: { type: Number, default: 0 }, // 0..100
    label: { type: String, default: "" },
    showValue: { type: Boolean, default: false },
    tone: {
        type: String as PropType<ProgressTone>,
        default: "accent",
        validator: (v: string) => ["accent", "ok", "warn", "danger"].includes(v),
    },
});

const pct = computed(() =>
    Number.isFinite(props.value)
        ? Math.round(Math.max(0, Math.min(100, props.value)))
        : 0,
);
const color = computed(
    () =>
    COLORS[props.tone] || "var(--accent)",
);

const labelId = useId();

// aria-label / aria-labelledby name the progressbar itself, not the wrapper.
// Plain functions called from the template: `attrs` is not reactive, so a
// computed would keep the first values.
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const naming = () => ({
    "aria-label": attrs["aria-label"] as string | undefined,
    "aria-labelledby": (attrs["aria-labelledby"] ??
        (props.label ? labelId : undefined)) as string | undefined,
});
const rootAttrs = () =>
    Object.fromEntries(
        Object.entries(attrs).filter(
            ([key]) => key !== "aria-label" && key !== "aria-labelledby",
        ),
    );
</script>

<template>
    <div class="n-progress" v-bind="rootAttrs()">
        <div v-if="label || showValue" class="n-progress__head">
            <span :id="labelId" class="n-progress__label">{{ label }}</span>
            <span v-if="showValue" class="n-progress__value">{{ pct }}%</span>
        </div>
        <div
            class="n-progress__track"
            role="progressbar"
            :aria-valuenow="pct"
            aria-valuemin="0"
            aria-valuemax="100"
            v-bind="naming()"
        >
            <div
                class="n-progress__bar"
                :style="{ width: pct + '%', background: color }"
            />
        </div>
    </div>
</template>

<style scoped>
.n-progress {
    width: 100%;
}
.n-progress__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--text-2);
    margin-bottom: 7px;
}
.n-progress__value {
    font-family: var(--font-mono);
    color: var(--text-3);
}
.n-progress__track {
    height: 7px;
    border-radius: 999px;
    background: var(--surface-3);
    overflow: hidden;
}
.n-progress__bar {
    height: 100%;
    border-radius: 999px;
    transition: width 0.3s ease;
}
</style>
