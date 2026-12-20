// React renderers for the Burn Kit. Each one resolves its `ref` through the
// bridge and stays in live, two-way sync with the real page element.
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { useFormName, useIsStreaming, useTriggerAction } from "@openuidev/react-lang";
import { buildKit } from "./kit-schema.js";
import { extractPrice } from "../engine/text.js";
import * as I from "./icons.jsx";

export const BurnContext = createContext(null);
const useBurn = () => useContext(BurnContext);

/** Subscribe to a ref's live state through the bridge. */
function useLive(ref, read = (b, r) => b.read(r)) {
  const { bridge } = useBurn();
  const [state, setState] = useState(() => (ref ? read(bridge, ref) : null));
  useEffect(() => {
    if (!ref) return undefined;
    setState(read(bridge, ref));
    return bridge.subscribe(ref, () => setState(read(bridge, ref)));
  }, [bridge, ref]);
  return state;
}

/** Find the ref a Button's action points at (for @Press / @Reveal). */
function refFromAction(action) {
  const steps = action?.steps ?? (Array.isArray(action) ? action : action ? [action] : []);
  for (const s of steps) {
    const ref = s?.params?.ref ?? s?.mappedProps?.ref?.v;
    if (ref) return String(ref);
  }
  return null;
}

// ---------------------------------------------------------------------------

function Screen({ props, renderNode }) {
  const streaming = useIsStreaming();
  return (
    <div className="screen">
      <header className="screen-head rise">
        <h1>{props.title}</h1>
        {props.summary ? <p className="summary">{props.summary}</p> : null}
      </header>
      <div className="stack">{renderNode(props.children)}</div>
      {streaming ? <div className="ember-loader rise" aria-label="Still building"><span /><span /><span /></div> : null}
    </div>
  );
}

function Progress({ props }) {
  const total = Math.max(1, Math.min(12, Number(props.total) || 1));
  const current = Math.max(1, Math.min(total, Number(props.current) || 1));
  return (
    <div className="progress rise">
      <div className="progress-bar">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={i < current - 1 ? "done" : i === current - 1 ? "now" : ""} />
        ))}
      </div>
      <div className="progress-label">
        Step {current} of {total}
        {props.label ? <b> · {props.label}</b> : null}
      </div>
    </div>
  );
}

function Facts({ props, renderNode }) {
  return <div className="facts rise">{renderNode(props.items)}</div>;
}

function Fact({ props }) {
  const { bridge } = useBurn();
  const isRef = typeof props.source === "string" && /^[etf]\d+$/.test(props.source.trim()) && bridge.has(props.source.trim());
  const live = useLive(isRef ? props.source.trim() : null, (b, r) => b.text(r));
  let value = isRef ? live : props.source;
  if (isRef && value) {
    // Show just the amount when the live text is a whole row ("Total $451.20").
    const price = extractPrice(value);
    if (price && value.length > price.length + 2) value = price;
  }
  const prev = useRef(value);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (prev.current !== value) {
      prev.current = value;
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 900);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [value]);
  return (
    <div className={`fact${props.emphasis ? " emphasis" : ""}${flash ? " flash" : ""}`}>
      <div className="fact-label">{props.label}</div>
      <div className="fact-value">{value || "—"}</div>
    </div>
  );
}

function Section({ props, renderNode }) {
  const [open, setOpen] = useState(!props.optional);
  const count = Array.isArray(props.children) ? props.children.length : 0;
  return (
    <section className={`section rise${props.optional ? " optional" : ""}`}>
      {props.optional ? (
        <button type="button" className="section-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span>{props.title}</span>
          <span className="pill">{count} optional</span>
          <I.Chevron className={open ? "chev open" : "chev"} />
        </button>
      ) : (
        <h2 className="section-title">{props.title}</h2>
      )}
      {open ? <div className="section-body">{renderNode(props.children)}</div> : null}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Field: one component, every control type.

function TextLike({ refId, state, label, hint }) {
  const { bridge } = useBurn();
  const id = useId();
  const focused = useRef(false);
  const lastWritten = useRef(null);
  const [value, setValue] = useState(state.value ?? "");
  useEffect(() => {
    // Accept page-side changes (autofill, formatting) unless they are just our own echo.
    if (!focused.current || state.value !== lastWritten.current) setValue(state.value ?? "");
  }, [state.value]);
  const onChange = (e) => {
    const v = e.target.value;
    setValue(v);
    lastWritten.current = v;
    bridge.write(refId, v);
  };
  const a = state.attrs ?? {};
  const common = {
    id,
    value,
    onChange,
    disabled: state.disabled,
    required: state.required,
    autoComplete: a.autocomplete,
    inputMode: a.inputMode,
    maxLength: a.maxLength,
    placeholder: a.placeholder,
    "aria-invalid": state.error ? true : undefined,
    onFocus: () => {
      focused.current = true;
      bridge.touch(refId, "focus");
    },
    onBlur: () => {
      focused.current = false;
      bridge.touch(refId, "blur");
    },
  };
  return (
    <div className={`field${state.error ? " has-error" : ""}`}>
      <label htmlFor={id}>
        {label}
        {state.required ? <span className="req" title="Required">•</span> : null}
      </label>
      {state.kind === "textarea" || state.kind === "editable" ? (
        <textarea {...common} rows={3} />
      ) : (
        <input {...common} type={state.type === "text" ? "text" : state.type} min={a.min} max={a.max} step={a.step} pattern={a.pattern} />
      )}
      {state.error ? <div className="field-error"><I.Alert size={14} /> {state.error}</div> : hint ? <div className="hint">{hint}</div> : null}
    </div>
  );
}

function SelectField({ refId, state, label, hint }) {
  const { bridge } = useBurn();
  const id = useId();
  return (
    <div className={`field${state.error ? " has-error" : ""}`}>
      <label htmlFor={id}>
        {label}
        {state.required ? <span className="req" title="Required">•</span> : null}
      </label>
      <div className="select-wrap">
        <select id={id} value={state.value} disabled={state.disabled} onChange={(e) => bridge.write(refId, e.target.value)} onBlur={() => bridge.touch(refId, "blur")}>
          {(state.options ?? []).map((o) => (
            <option key={o.value + o.label} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
        <I.Chevron className="select-chev" />
      </div>
      {state.error ? <div className="field-error"><I.Alert size={14} /> {state.error}</div> : hint ? <div className="hint">{hint}</div> : null}
    </div>
  );
}

function Switch({ checked, onChange, disabled, label }) {
  return (
    <button type="button" role="switch" aria-checked={!!checked} aria-label={label} disabled={disabled} className={`switch${checked ? " on" : ""}`} onClick={() => onChange(!checked)}>
      <span className="knob" />
    </button>
  );
}

function CheckboxField({ refId, state, label, hint }) {
  const { bridge } = useBurn();
  return (
    <div className="field check-row" onClick={(e) => e.target === e.currentTarget && bridge.write(refId, !state.checked)}>
      <div className="check-text">
        <div className="check-label">
          {label}
          {state.required ? <span className="req" title="Required">•</span> : null}
        </div>
        {hint ? <div className="hint">{hint}</div> : null}
      </div>
      <Switch checked={state.checked} disabled={state.disabled} label={label} onChange={(v) => bridge.write(refId, v)} />
    </div>
  );
}

function RadioField({ refId, state, label, hint }) {
  const { bridge } = useBurn();
  return (
    <div className="field" role="radiogroup" aria-label={label}>
      <div className="label">
        {label}
        {state.required ? <span className="req" title="Required">•</span> : null}
      </div>
      <div className="choices">
        {state.options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={state.value === o.value}
            disabled={o.disabled}
            className={`choice${state.value === o.value ? " on" : ""}`}
            onClick={() => bridge.write(refId, o.value)}
          >
            <span className="dot" />
            <span>{o.label}</span>
          </button>
        ))}
      </div>
      {hint ? <div className="hint">{hint}</div> : null}
    </div>
  );
}

function FileField({ refId, state, label, hint }) {
  const { bridge } = useBurn();
  return (
    <div className="field">
      <div className="label">{label}</div>
      <button type="button" className="btn secondary file-btn" disabled={state.disabled} onClick={() => bridge.press(refId)}>
        <I.Upload size={16} /> {state.files?.length ? state.files.join(", ") : "Choose file…"}
      </button>
      {hint ? <div className="hint">{hint}</div> : null}
    </div>
  );
}

function Field({ props }) {
  const ref = String(props.ref ?? "").trim();
  const state = useLive(ref);
  if (!state) return null; // unknown ref: never show a control that isn't wired
  const p = { refId: ref, state, label: props.label, hint: props.hint };
  let body;
  if (state.kind === "select") body = <SelectField {...p} />;
  else if (state.kind === "checkbox") body = <CheckboxField {...p} />;
  else if (state.kind === "radio") body = <RadioField {...p} />;
  else if (state.kind === "file") body = <FileField {...p} />;
  else if (state.kind === "button" || state.kind === "link") body = <PressRow refId={ref} label={props.label} hint={props.hint} />;
  else if (state.kind === "text" || state.kind === "textarea" || state.kind === "editable") body = <TextLike {...p} />;
  else return null;
  return <div className="rise">{body}</div>;
}

function PressRow({ refId, label, hint }) {
  const { act } = useBurn();
  return (
    <button type="button" className="link-row" onClick={() => act({ type: "Press", params: { ref: refId }, humanFriendlyMessage: label })}>
      <span className="link-text">
        <span className="link-label">{label}</span>
        {hint ? <span className="link-desc">{hint}</span> : null}
      </span>
      <I.Arrow className="link-arrow" />
    </button>
  );
}

// ---------------------------------------------------------------------------

function Button({ props }) {
  const trigger = useTriggerAction();
  const formName = useFormName();
  const ref = refFromAction(props.action);
  const live = useLive(ref);
  const variant = props.variant ?? "secondary";
  const disabledOnPage = !!live?.disabled;
  return (
    <div className={`btn-wrap rise ${variant}`}>
      <button
        type="button"
        className={`btn ${variant}${disabledOnPage ? " soft-disabled" : ""}`}
        title={disabledOnPage ? "This button is disabled on the real page — something still needs filling in." : undefined}
        onClick={() => trigger(props.label, formName, props.action)}
      >
        <span>{props.label}</span>
        {variant === "primary" ? <I.Arrow size={18} /> : null}
      </button>
      {variant === "primary" && disabledOnPage ? <div className="hint center">Not ready yet — the page still wants something above.</div> : null}
    </div>
  );
}

const TRAP_META = {
  prechecked: { icon: I.Tag, title: "Pre-ticked add-on" },
  urgency: { icon: I.Clock, title: "Pressure tactic" },
  "hidden-fee": { icon: I.Alert, title: "Hidden fee" },
  confirmshaming: { icon: I.Frown, title: "Guilt-trip wording" },
  upsell: { icon: I.Tag, title: "Upsell" },
  other: { icon: I.Alert, title: "Heads up" },
};

function Trap({ props }) {
  const { bridge } = useBurn();
  const ref = props.ref ? String(props.ref).trim() : null;
  const live = useLive(ref);
  const meta = TRAP_META[props.kind] ?? TRAP_META.other;
  const Icon = meta.icon;
  const toggle = live?.kind === "checkbox";
  const resolved = toggle && !live.checked;
  return (
    <div className={`trap rise${resolved ? " resolved" : ""}`}>
      <div className="trap-icon">{resolved ? <I.Check /> : <Icon />}</div>
      <div className="trap-body">
        <div className="trap-title">{resolved ? "Removed" : meta.title}</div>
        <div className="trap-msg">{props.message}</div>
      </div>
      {toggle ? (
        <div className="trap-action">
          <span className="trap-state">{live.checked ? "On" : "Off"}</span>
          <Switch checked={live.checked} onChange={(v) => bridge.write(ref, v)} label={props.message} />
        </div>
      ) : null}
    </div>
  );
}

function Links({ props, renderNode }) {
  return <div className="links rise">{renderNode(props.items)}</div>;
}

function Link({ props }) {
  const { bridge, act } = useBurn();
  const ref = String(props.ref ?? "").trim();
  if (!bridge.has(ref)) return null;
  return (
    <button type="button" className="link-row" onClick={() => act({ type: "Press", params: { ref }, humanFriendlyMessage: props.label })}>
      <span className="link-text">
        <span className="link-label">{props.label}</span>
        {props.description ? <span className="link-desc">{props.description}</span> : null}
      </span>
      <I.Arrow className="link-arrow" />
    </button>
  );
}

function Note({ props }) {
  const tone = props.tone ?? "info";
  const Icon = tone === "warning" ? I.Alert : tone === "success" ? I.Check : I.Info;
  return (
    <div className={`note rise ${tone}`}>
      <Icon size={16} />
      <span>{props.text}</span>
    </div>
  );
}

function Secure({ props }) {
  const { reveal, bridge } = useBurn();
  const ref = String(props.ref ?? "").trim();
  if (!bridge.has(ref)) return null;
  return (
    <div className="secure rise">
      <div className="secure-icon"><I.Lock /></div>
      <div className="secure-body">
        <div className="secure-title">{props.label}</div>
        <div className="hint">Lives in a secure frame we can't (and shouldn't) copy.</div>
      </div>
      <button type="button" className="btn secondary small" onClick={() => reveal(ref)}>
        Fill on page
      </button>
    </div>
  );
}

function Suggest({ props }) {
  const trigger = useTriggerAction();
  const prompts = Array.isArray(props.prompts) ? props.prompts.filter(Boolean).slice(0, 4) : [];
  if (!prompts.length) return null;
  return (
    <div className="suggest rise">
      <div className="suggest-label"><I.Sparkle size={14} /> Something else?</div>
      <div className="chips">
        {prompts.map((p) => (
          <button key={p} type="button" className="chip" onClick={() => trigger(p)}>
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

export const kit = buildKit({ Screen, Progress, Facts, Fact, Section, Field, Button, Trap, Links, Link, Note, Secure, Suggest });
export { Field as FieldRenderer, PressRow };
