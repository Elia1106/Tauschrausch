// From Uiverse.io by adamgiebl - https://uiverse.io/adamgiebl/good-mouse-67
// MIT License, Copyright (c) adamgiebl (Adam Giebl)
(() => {
  const controls = 'button, .cta, [role="button"], a:is(.primary,.action,.create,.outline,.bell)';
  const pending = new Map();

  function reset(id, delay = 0) {
    const entry = pending.get(id);
    if (!entry) return;
    clearTimeout(entry.timer);
    const clear = () => {
      entry.button.removeAttribute("data-swaply-pressed");
      pending.delete(id);
    };
    if (delay) entry.timer = setTimeout(clear, delay);
    else clear();
  }

  // Show short taps without delaying the click or interfering with scrolling.
  document.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const button = event.target.closest(controls);
    if (!button || button.matches(':disabled, [aria-disabled="true"]')) return;
    for (const [id, entry] of pending) {
      if (entry.button === button || id === event.pointerId) reset(id);
    }
    button.setAttribute("data-swaply-pressed", "");
    pending.set(event.pointerId, { button });
  }, true);
  window.addEventListener("pointerup", (event) => {
    reset(event.pointerId, event.pointerType === "mouse" ? 0 : 180);
  }, true);
  window.addEventListener("pointercancel", (event) => reset(event.pointerId), true);
  window.addEventListener("blur", () => {
    for (const id of pending.keys()) reset(id);
  });
})();
