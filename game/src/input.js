// Keyboard and pointer input. Every letter key types into the word — even H, P and R,
// which is why the controls that are not letters use other keys: Escape pauses, Shift+H
// asks for a hint, Space or Enter confirms and submits. One-shot presses are queued as
// bit flags and taken once by the loop, so a press between two frames is never lost and
// never counted twice. Clicks are reported with their canvas position so the loop can
// test them against the buttons the renderer drew.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HINT = 4;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['Escape']);

export function createInput(target, onLetter, onBackspace) {
  let actions = 0;
  let pointer = null;

  window.addEventListener('keydown', (event) => {
    // A hint is Shift+H: a plain H is a letter and must reach the word.
    if (event.shiftKey && event.code === 'KeyH') {
      if (!event.repeat) actions |= ACTION_HINT;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (event.code.startsWith('Key') && event.code.length === 4) {
      onLetter(event.code[3].toLowerCase());
      event.preventDefault();
    } else if (event.code === 'Backspace') {
      onBackspace();
      event.preventDefault();
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    }
  });
  // A key released while the tab is hidden never sends keyup: nothing here is held, so
  // there is nothing to let go of.
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click's canvas position, or null; cleared once taken. */
    takePointer() {
      const taken = pointer;
      pointer = null;
      return taken;
    },
  };
}
