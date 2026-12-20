import { Component, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Renderer } from "@openuidev/react-lang";
import { BurnContext, FieldRenderer, PressRow, kit } from "./kit.jsx";
import { prettyHost, relevance } from "../engine/text.js";
import * as I from "./icons.jsx";

class Boundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (this.state.error) return this.props.fallback(this.state.error);
    return this.props.children;
  }
}

function Thinking({ model, startedAt }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const secs = Math.max(0, (now - startedAt) / 1000).toFixed(1);
  return (
    <div className="thinking rise">
      <div className="thinking-text">
        <I.Flame size={16} /> Claude is reading {model?.controls.length ?? 0} controls and {model?.texts.length ?? 0} key texts… {secs}s
      </div>
      <div className="line" style={{ width: "62%", height: 30 }} />
      <div className="line" style={{ width: "44%" }} />
      <div className="block" />
      <div className="block" style={{ height: 80 }} />
    </div>
  );
}

function Drawer({ model, onClose }) {
  const [q, setQ] = useState("");
  const input = useRef(null);
  useEffect(() => input.current?.focus(), []);
  const items = useMemo(() => {
    const list = model?.controls ?? [];
    if (!q.trim()) return list;
    return list
      .map((c) => ({ c, s: relevance(q, `${c.label} ${c.context} ${c.kind}`) + (c.label.toLowerCase().includes(q.toLowerCase()) ? 3 : 0) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.c);
  }, [model, q]);
  const fieldKinds = new Set(["text", "textarea", "select", "checkbox", "radio", "file", "editable"]);
  return (
    <>
      <div className="drawer-scrim" onClick={onClose} />
      <aside className="drawer" aria-label="Every control on the page">
        <div className="drawer-head">
          <h3>
            <I.List /> Nothing is gone
            <span className="spacer" />
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <I.Close />
            </button>
          </h3>
          <div className="hint">All {model?.controls.length ?? 0} controls from the original page, still wired.</div>
          <label className="ask">
            <I.Search size={16} />
            <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a field, button or link…" />
          </label>
        </div>
        <div className="drawer-list">
          {items.slice(0, 120).map((c) => (
            <div className="drawer-item" key={c.id}>
              {fieldKinds.has(c.kind) ? (
                <>
                  <div className="drawer-row">
                    <span className="kind">{c.kind}</span>
                    {c.region !== "main" ? <span className="tag-region">{c.region}</span> : null}
                    <span className="drawer-ctx">{c.context}</span>
                  </div>
                  <FieldRenderer props={{ ref: c.id, label: c.label || "(unlabelled)" }} />
                </>
              ) : c.kind === "frame" ? null : (
                <PressRow refId={c.id} label={c.label || "(unlabelled)"} hint={`${c.kind}${c.region !== "main" ? ` · ${c.region}` : ""}${c.context ? ` · ${c.context}` : ""}`} />
              )}
            </div>
          ))}
          {!items.length ? <div className="hint" style={{ padding: 16 }}>No matches.</div> : null}
        </div>
      </aside>
    </>
  );
}

export function App({ store, actions, bridge }) {
  const s = useSyncExternalStore(store.subscribe, store.get);
  const [ask, setAsk] = useState("");
  const ctx = useMemo(() => ({ bridge, act: actions.onAction, reveal: actions.reveal }), [bridge, actions]);
  const host = prettyHost(s.model?.url ?? location.href);

  useEffect(() => setAsk(s.intent ?? ""), [s.intent]);

  const usedRefs = useMemo(() => new Set([...(s.response ?? "").matchAll(/"([etf]\d+)"/g)].map((m) => m[1])), [s.response]);
  const total = (s.model?.controls.length ?? 0) + (s.model?.texts.length ?? 0);
  const burned = Math.max(0, total - usedRefs.size);
  const busy = s.phase === "thinking" || s.phase === "streaming";

  return (
    <BurnContext.Provider value={ctx}>
      <div className="layer" ref={actions.layerRef}>
        <div className="bar">
          <div className="brand">
            <I.Flame /> Burn the Page
          </div>
          <div className="site">
            <span className="dot-sep">/</span>
            <span className="host">{host}</span>
          </div>
          <div className="spacer" />
          <form
            className="ask"
            onSubmit={(e) => {
              e.preventDefault();
              actions.burn({ intent: ask.trim(), fire: false });
            }}
          >
            <I.Target size={16} />
            <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="What are you trying to do here?" aria-label="What are you trying to do here?" />
          </form>
          <span className={`mode${s.mode === "ai" ? " ai" : ""}${busy ? " busy" : ""}`} title={s.mode === "ai" ? "Rebuilt by Claude with OpenUI" : "Instant mode: rebuilt on your device, no AI. Add an API key in settings to use Claude."}>
            <span className="live" />
            {s.mode === "ai" ? s.modelLabel : "Instant"}
          </span>
          <button type="button" className="icon-btn" title="Rebuild" aria-label="Rebuild" onClick={() => actions.burn({ intent: s.intent, fire: false })}>
            <I.Refresh />
          </button>
          <button type="button" className="icon-btn" title="Peek at the original page (Esc)" aria-label="Peek at the original page" onClick={() => actions.setPeek(true)}>
            <I.Eye />
          </button>
          <button type="button" className="icon-btn restore" title="Restore the original page" onClick={actions.restore}>
            <I.Close /> Restore
          </button>
        </div>

        <div className="scroll">
          <div className="column">
            {s.phase === "thinking" ? (
              <Thinking model={s.model} startedAt={s.startedAt} />
            ) : s.response ? (
              <Boundary
                resetKey={s.version}
                fallback={(err) => (
                  <div className="error-screen">
                    <h2>That rebuild didn't render.</h2>
                    <p>{String(err?.message ?? err)}</p>
                    <button type="button" className="btn secondary" onClick={() => actions.burn({ intent: s.intent, fire: false, instant: true })}>
                      Use instant mode
                    </button>
                  </div>
                )}
              >
                <Renderer
                  key={s.version}
                  response={s.response}
                  library={kit}
                  isStreaming={s.phase === "streaming"}
                  onAction={actions.onAction}
                  onError={actions.onRenderErrors}
                />
              </Boundary>
            ) : null}
          </div>
        </div>

        <div className="foot">
          <span className="burned">
            <I.Flame size={14} /> Burned <b>{burned}</b> of {total} things on this page
          </span>
          <span className="wired">
            <i /> Every control is wired to the real page
          </span>
          <span className="spacer" />
          <button type="button" className="icon-btn" onClick={() => actions.setDrawer(true)}>
            <I.List size={16} /> All controls
          </button>
          <span>
            <kbd>Esc</kbd> peek
          </span>
        </div>

        {s.drawer ? <Drawer model={s.model} onClose={() => actions.setDrawer(false)} /> : null}
      </div>

      <div className="toasts" aria-live="polite">
        {s.toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone ?? ""}`}>
            {t.tone === "error" || t.tone === "warn" ? <I.Alert size={16} /> : <I.Flame size={16} />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>

      {s.peek ? (
        <div className="peek-pill">
          <I.Eye size={16} /> You're looking at the original page
          <button type="button" className="btn primary small" onClick={() => actions.setPeek(false)}>
            Back to burned view
          </button>
        </div>
      ) : null}
      {s.spotlight ? <div className="spotlight" style={s.spotlight} /> : null}
    </BurnContext.Provider>
  );
}
