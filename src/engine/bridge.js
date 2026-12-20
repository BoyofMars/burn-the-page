// The bridge is the wiring between the rebuilt screen and the real page.
// Every value typed, box ticked or button pressed in Burn the Page is replayed
// on the original element, with the events frameworks (React, Vue, Angular…)
// listen for. Changes made by the page itself flow back the other way.
import { clean } from "./text.js";

const POLL_MS = 400;

function nativeSetter(el) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  return Object.getOwnPropertyDescriptor(proto, "value")?.set;
}

function fire(el, type, init = {}) {
  const Ctor = type.startsWith("pointer") ? PointerEvent : type.startsWith("mouse") || type === "click" ? MouseEvent : type.startsWith("key") ? KeyboardEvent : type === "input" ? InputEvent : type.startsWith("focus") || type === "blur" ? FocusEvent : Event;
  el.dispatchEvent(new Ctor(type, { bubbles: type !== "blur" && type !== "focus", cancelable: true, composed: true, ...init }));
}

/** Set a form control's value the way a person typing would. */
export function setValue(el, value) {
  if (el.isContentEditable) {
    el.textContent = value;
    fire(el, "input");
    return;
  }
  const setter = nativeSetter(el);
  if (setter) setter.call(el, value);
  else el.value = value;
  fire(el, "input", { inputType: "insertText", data: String(value) });
  fire(el, "change");
}

/** Click like a person: pointer + mouse sequence, then click. */
export function press(el) {
  const native = el instanceof HTMLButtonElement || el instanceof HTMLAnchorElement || el instanceof HTMLInputElement;
  if (!native) {
    fire(el, "pointerdown");
    fire(el, "mousedown");
    fire(el, "pointerup");
    fire(el, "mouseup");
  }
  el.click();
}

function errorFor(el) {
  if (!el || !(el instanceof Element)) return "";
  const describedby = el.getAttribute("aria-describedby") || el.getAttribute("aria-errormessage");
  if (el.getAttribute("aria-invalid") === "true") {
    if (describedby) {
      const t = describedby
        .split(/\s+/)
        .map((id) => el.getRootNode().getElementById?.(id) ?? document.getElementById(id))
        .filter(Boolean)
        .map((n) => clean(n.textContent))
        .join(" ");
      if (t) return t;
    }
    // Look for a nearby error message the page rendered.
    const near = el.closest("div,fieldset,li,p")?.querySelector(".error,.invalid-feedback,[role=alert],.field-error,.help-block.error");
    if (near) return clean(near.textContent);
    return "Check this field";
  }
  return "";
}

/** Live snapshot of a registered element's state. */
function readEntry(entry) {
  const { kind, el, els } = entry;
  if (kind === "radio") {
    const checked = els.find((r) => r.checked || r.getAttribute("aria-checked") === "true");
    return {
      kind,
      value: checked ? checked.value || String(els.indexOf(checked)) : "",
      disabled: els.every((r) => r.disabled),
      options: els.map((r, i) => ({
        value: r.value || String(i),
        label: entry.options?.[i]?.label || r.value || `Option ${i + 1}`,
        disabled: r.disabled,
      })),
      required: els.some((r) => r.required),
    };
  }
  if (kind === "text" || kind === "textarea" || kind === "select" || kind === "editable") {
    return {
      kind,
      type: kind === "text" ? (el.getAttribute("type") || "text").toLowerCase() : kind,
      value: kind === "editable" ? clean(el.textContent) : (el.value ?? ""),
      disabled: !!el.disabled || el.readOnly === true,
      required: !!el.required || el.getAttribute("aria-required") === "true",
      error: errorFor(el),
      options:
        kind === "select"
          ? [...el.options].map((o) => ({ value: o.value, label: clean(o.label || o.textContent) || o.value, disabled: o.disabled }))
          : undefined,
      attrs: {
        autocomplete: el.getAttribute("autocomplete") || undefined,
        inputMode: el.getAttribute("inputmode") || undefined,
        min: el.getAttribute("min") || undefined,
        max: el.getAttribute("max") || undefined,
        step: el.getAttribute("step") || undefined,
        maxLength: el.maxLength > 0 ? el.maxLength : undefined,
        pattern: el.getAttribute("pattern") || undefined,
        placeholder: el.getAttribute("placeholder") || undefined,
        multiple: el.multiple || undefined,
      },
    };
  }
  if (kind === "checkbox") {
    return {
      kind,
      checked: el.checked ?? el.getAttribute("aria-checked") === "true",
      disabled: !!el.disabled || el.getAttribute("aria-disabled") === "true",
      required: !!el.required,
    };
  }
  if (kind === "button" || kind === "link") {
    return { kind, disabled: !!el.disabled || el.getAttribute("aria-disabled") === "true", text: clean(el.innerText || el.value) };
  }
  if (kind === "file") {
    return { kind, files: [...(el.files ?? [])].map((f) => f.name), disabled: !!el.disabled, accept: el.getAttribute("accept") };
  }
  return { kind, text: clean(el.innerText ?? el.textContent) };
}

export function createBridge(registry) {
  const watchers = new Map(); // id -> { sig, listeners: Set<fn>, unbind }
  let timer = null;

  const signature = (id) => {
    const entry = registry.get(id);
    if (!entry) return "∅";
    return JSON.stringify(entry.kind === "text-block" ? clean(entry.el.textContent) : readEntry(entry));
  };

  const tick = () => {
    for (const [id, w] of watchers) {
      const sig = signature(id);
      if (sig !== w.sig) {
        w.sig = sig;
        for (const fn of w.listeners) fn();
      }
    }
  };

  const ensureTimer = () => {
    if (!timer && watchers.size) timer = setInterval(tick, POLL_MS);
    if (timer && !watchers.size) {
      clearInterval(timer);
      timer = null;
    }
  };

  const bridge = {
    has: (id) => registry.has(id),
    entry: (id) => registry.get(id),

    /** Current state of a control, or null when it no longer exists. */
    read(id) {
      const entry = registry.get(id);
      if (!entry) return null;
      return readEntry(entry);
    },

    /** Live text of any registered element (used for facts like totals). */
    text(id) {
      const entry = registry.get(id);
      if (!entry) return null;
      return clean(entry.el.innerText ?? entry.el.textContent);
    },

    write(id, value) {
      const entry = registry.get(id);
      if (!entry) return false;
      if (entry.kind === "radio") {
        const target = entry.els.find((r, i) => (r.value || String(i)) === String(value));
        if (target && !target.checked) press(target);
        return !!target;
      }
      if (entry.kind === "checkbox") {
        const now = entry.el.checked ?? entry.el.getAttribute("aria-checked") === "true";
        if (Boolean(value) !== now) press(entry.el);
        return true;
      }
      setValue(entry.el, value);
      return true;
    },

    /** Fire focus/blur so pages that validate "on blur" show their errors. */
    touch(id, phase = "blur") {
      const entry = registry.get(id);
      if (!entry?.el) return;
      if (phase === "focus") {
        fire(entry.el, "focus");
        fire(entry.el, "focusin");
      } else {
        fire(entry.el, "blur");
        fire(entry.el, "focusout");
      }
    },

    press(id) {
      const entry = registry.get(id);
      if (!entry) return { ok: false, reason: "missing" };
      const el = entry.el;
      if (el.disabled || el.getAttribute?.("aria-disabled") === "true") return { ok: false, reason: "disabled" };
      press(el);
      return { ok: true };
    },

    /** The real DOM node, for "show me where this is". */
    element(id) {
      return registry.get(id)?.el ?? null;
    },

    subscribe(id, fn) {
      let w = watchers.get(id);
      if (!w) {
        w = { sig: signature(id), listeners: new Set(), unbind: () => {} };
        const entry = registry.get(id);
        const els = entry ? (entry.els ?? [entry.el]) : [];
        const onEvent = () => {
          const sig = signature(id);
          if (sig !== w.sig) {
            w.sig = sig;
            for (const l of w.listeners) l();
          }
        };
        for (const el of els) {
          el.addEventListener("input", onEvent);
          el.addEventListener("change", onEvent);
        }
        w.unbind = () => els.forEach((el) => (el.removeEventListener("input", onEvent), el.removeEventListener("change", onEvent)));
        watchers.set(id, w);
      }
      w.listeners.add(fn);
      ensureTimer();
      return () => {
        w.listeners.delete(fn);
        if (!w.listeners.size) {
          w.unbind();
          watchers.delete(id);
          ensureTimer();
        }
      };
    },

    dispose() {
      for (const w of watchers.values()) w.unbind();
      watchers.clear();
      ensureTimer();
    },
  };
  return bridge;
}
