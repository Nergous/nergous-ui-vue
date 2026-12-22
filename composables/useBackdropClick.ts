// useBackdropClick — dismiss on a click that both started and ended on the
// backdrop. A `click` alone is not enough: selecting text inside a dialog and
// releasing outside it dispatches the click on their common ancestor, the
// backdrop, and would throw the form away.

export interface BackdropClickHandlers {
    /** Bind in the capture phase so content cannot hide the press. */
    onPointerdown(event: PointerEvent): void;
    onPointerup(event: PointerEvent): void;
    onClick(event: MouseEvent): void;
}

const onSelf = (event: Event): boolean => event.target === event.currentTarget;

export function useBackdropClick(onDismiss: () => void): BackdropClickHandlers {
    // True by default: a click without pointer events (a script) still counts.
    let pressed = true;
    let released = true;

    return {
        onPointerdown(event) {
            pressed = onSelf(event);
            released = true;
        },
        onPointerup(event) {
            released = onSelf(event);
        },
        onClick(event) {
            const dismiss = onSelf(event) && pressed && released;
            pressed = released = true;
            if (dismiss) onDismiss();
        },
    };
}
