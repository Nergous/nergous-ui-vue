<script setup lang="ts">
import { useLabels } from "../../composables/useLocale.ts";
// NLightbox — fullscreen image viewer overlay. Dialog semantics with focus trap,
// scroll lock and Escape/Arrow keys. Presentation-only: pass items + v-model:index.
import { ref, watch, nextTick, onUnmounted, type PropType } from "vue";
import NIcon from "../primitives/NIcon.vue";
import { useFocusTrap } from "../../composables/useFocusTrap.ts";
import { useScrollLock } from "../../composables/useScrollLock.ts";
import { useDismiss } from "../../composables/useDismiss.ts";
import { useInert } from "../../composables/useInert.ts";
import { useBackdropClick } from "../../composables/useBackdropClick.ts";

interface LightboxItem {
    url: string;
    caption?: string;
}

const props = defineProps({
    // [{ url, caption }] — caption doubles as the image alt text.
    items: {
        type: Array as PropType<LightboxItem[]>,
        default: () => [],
    },
    // Current item index; -1 = closed. Use with v-model:index.
    index: { type: Number, default: -1 },
    // Accessible labels — English defaults; pass localized strings at the call site.
    dialogLabel: { type: String, default: undefined },
    closeLabel: { type: String, default: undefined },
    prevLabel: { type: String, default: undefined },
    nextLabel: { type: String, default: undefined },
});
// Labels: prop → provided locale (useLocale) → English default.
const lbl = useLabels(props, {
    dialogLabel: "lightbox.label",
    closeLabel: "dialog.close",
    prevLabel: "lightbox.prev",
    nextLabel: "lightbox.next",
});
const emit = defineEmits<{
    "update:index": [index: number];
}>();

const root = ref<HTMLElement | null>(null);
const isOpen = (): boolean =>
    props.index >= 0 && !!props.items[props.index];

function close(): void {
    emit("update:index", -1);
}
const backdrop = useBackdropClick(close);
function prev(): void {
    if (props.index > 0) emit("update:index", props.index - 1);
}
function next(): void {
    if (props.index < props.items.length - 1)
        emit("update:index", props.index + 1);
}

// Arrow navigation. Escape is handled by useDismiss (topmost-overlay-only),
// Tab cycling and focus return by useFocusTrap.
function onKey(e: KeyboardEvent): void {
    if (!isOpen() || !isTop()) return;
    if (e.key === "ArrowLeft") prev();
    else if (e.key === "ArrowRight") next();
}
watch(
    isOpen,
    (open) => {
        if (typeof window === "undefined") return;
        if (open) window.addEventListener("keydown", onKey);
        else window.removeEventListener("keydown", onKey);
    },
    { immediate: true },
);
onUnmounted(() => window.removeEventListener("keydown", onKey));

// Before useFocusTrap so inert is released before focus returns to the trigger.
const { layer, isTop } = useInert(isOpen, [root]);
useFocusTrap(root, isOpen);
useScrollLock(isOpen);
// Escape closes only the topmost overlay (shared dismiss stack), not the whole stack.
useDismiss(isOpen, close);

// The focused arrow disappears on the first and last image: keep focus inside.
watch(
    () => props.index,
    () =>
        nextTick(() => {
            const el = root.value;
            if (!isOpen() || !isTop() || !el) return;
            if (el.contains(document.activeElement)) return;
            // The remaining arrow first, so keyboard browsing goes on.
            (
                el.querySelector<HTMLElement>(".n-lb__prev, .n-lb__next") ??
                el.querySelector<HTMLElement>(".n-lb__x")
            )?.focus();
        }),
);
</script>

<template>
    <Teleport to="body">
        <Transition name="n-lb-fade">
            <div
                v-if="index >= 0 && items[index]"
                ref="root"
                class="n-lb"
                :style="{ zIndex: layer }"
                data-overlay
                role="dialog"
                aria-modal="true"
                :aria-label="lbl.dialogLabel"
                @pointerdown.capture="backdrop.onPointerdown"
                @pointerup.capture="backdrop.onPointerup"
                @click="backdrop.onClick"
            >
                <button
                    type="button"
                    class="n-lb__btn n-lb__x"
                    :aria-label="lbl.closeLabel"
                    @click="close"
                >
                    <NIcon name="x" :size="22" />
                </button>
                <button
                    v-if="index > 0"
                    type="button"
                    class="n-lb__btn n-lb__prev"
                    :aria-label="lbl.prevLabel"
                    @click="prev"
                >
                    <NIcon name="chevron-left" :size="26" />
                </button>
                <img
                    class="n-lb__img"
                    :src="items[index].url"
                    :alt="items[index].caption || ''"
                />
                <button
                    v-if="index < items.length - 1"
                    type="button"
                    class="n-lb__btn n-lb__next"
                    :aria-label="lbl.nextLabel"
                    @click="next"
                >
                    <NIcon name="chevron-right" :size="26" />
                </button>
                <div v-if="items[index].caption" class="n-lb__caption">
                    {{ items[index].caption }}
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

<style scoped>
.n-lb {
    position: fixed;
    inset: 0;
    z-index: 1100;
    display: flex;
    align-items: center;
    justify-content: center;
    /* Dark in both themes: the buttons and caption are white, and the page
       must not compete with the photo. */
    background: var(--lightbox-bg, rgba(8, 9, 12, 0.9));
    backdrop-filter: blur(3px);
    padding: 40px;
}
.n-lb__img {
    min-width: 0;
    max-width: min(90vw, 100%);
    max-height: 82vh;
    object-fit: contain;
    border-radius: 10px;
    box-shadow: var(--shadow-lg);
}
.n-lb__btn {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: none;
    background: rgba(255, 255, 255, 0.16);
    color: #fff;
    cursor: pointer;
}
.n-lb__btn:hover {
    background: rgba(255, 255, 255, 0.28);
}
.n-lb__btn:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
}
.n-lb__x {
    top: 20px;
    right: 20px;
}
.n-lb__prev {
    left: 20px;
}
.n-lb__next {
    right: 20px;
}
.n-lb__caption {
    position: absolute;
    bottom: 18px;
    left: 0;
    right: 0;
    text-align: center;
    color: #fff;
    font-size: 13px;
    opacity: 0.85;
}
.n-lb-fade-enter-active,
.n-lb-fade-leave-active {
    transition: opacity 0.18s;
}
.n-lb-fade-enter-from,
.n-lb-fade-leave-to {
    opacity: 0;
}
</style>
