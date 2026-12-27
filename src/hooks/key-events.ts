/** Whether a person pressed a key. Picking a suggestion in a text box sends such an event too, but without a key. */
export const isKeyPress = (event: Event): event is KeyboardEvent => event instanceof KeyboardEvent;

/** The page behind a dialog must not change by keys that are meant for the dialog. */
export const isDialogOpen = () => document.querySelector('dialog[open]') !== null;
