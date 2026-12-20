// All overlay styles live inside the shadow root (adoptedStyleSheets), so the
// host page can't restyle us and we can't leak styles into it.
export const css = String.raw`
:host { all: initial; }
* { box-sizing: border-box; }
.root {
  --bg: #0c0a09; --bg-2: #120e0c; --panel: #17120f; --panel-2: #1e1814; --line: rgba(255, 236, 220, 0.08);
  --line-2: rgba(255, 236, 220, 0.14); --text: #f7efe8; --muted: #a8978a; --dim: #6f6259;
  --ember: #ff6a2b; --ember-2: #ffb547; --ember-3: #ff3d1f; --danger: #ff5d5d; --ok: #3ddc97; --info: #7fb6ff;
  --radius: 16px; --font: "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  position: fixed; inset: 0; z-index: 2147483647; font-family: var(--font); color: var(--text);
  font-size: 15px; line-height: 1.5; -webkit-font-smoothing: antialiased; text-align: left;
  pointer-events: auto;
}
.layer {
  position: absolute; inset: 0; display: flex; flex-direction: column;
  background:
    radial-gradient(1200px 500px at 50% -10%, rgba(255, 106, 43, 0.12), transparent 60%),
    radial-gradient(800px 400px at 100% 110%, rgba(255, 61, 31, 0.08), transparent 60%),
    var(--bg);
  -webkit-mask-image: linear-gradient(to top, #000 calc(var(--burn, 100%) - 3%), transparent calc(var(--burn, 100%) + 3%));
  mask-image: linear-gradient(to top, #000 calc(var(--burn, 100%) - 3%), transparent calc(var(--burn, 100%) + 3%));
  transition: opacity 0.28s ease, transform 0.28s ease;
}
.root.burnt .layer { -webkit-mask-image: none; mask-image: none; }
.root.peek { pointer-events: none; }
.root.peek .layer { opacity: 0; transform: translateY(12px); }
.root.leaving .layer { opacity: 0; transform: scale(0.985); }
.fire-canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 5; }

/* ---------- top bar ---------- */
.bar {
  flex: none; height: 58px; display: flex; align-items: center; gap: 10px; padding: 0 16px;
  border-bottom: 1px solid var(--line); background: rgba(12, 10, 9, 0.7); backdrop-filter: blur(12px);
}
.brand { display: flex; align-items: center; gap: 8px; font-weight: 700; letter-spacing: -0.01em; white-space: nowrap; }
.brand small { font-weight: 500; color: var(--muted); font-size: 12px; }
.site { display: flex; align-items: center; gap: 6px; color: var(--muted); font-size: 13px; min-width: 0; }
.site .dot-sep { opacity: 0.4; }
.site span.host { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 220px; }
.spacer { flex: 1; }
.mode {
  display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border-radius: 999px;
  border: 1px solid var(--line-2); color: var(--muted); font-size: 12px; font-weight: 600; white-space: nowrap;
}
.mode .live { width: 7px; height: 7px; border-radius: 50%; background: var(--ok); box-shadow: 0 0 10px var(--ok); }
.mode.ai .live { background: var(--ember); box-shadow: 0 0 10px var(--ember); }
.mode.busy .live { animation: pulse 1s ease-in-out infinite; }
.ask {
  display: flex; align-items: center; gap: 8px; height: 36px; width: min(380px, 34vw); padding: 0 12px;
  border-radius: 12px; background: var(--panel); border: 1px solid var(--line); color: var(--muted);
  transition: border-color 0.15s, box-shadow 0.15s;
}
.ask:focus-within { border-color: rgba(255, 106, 43, 0.6); box-shadow: 0 0 0 3px rgba(255, 106, 43, 0.15); }
.ask input { all: unset; flex: 1; min-width: 0; color: var(--text); font: inherit; font-size: 14px; }
.ask input::placeholder { color: var(--dim); }
.icon-btn {
  all: unset; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  height: 36px; min-width: 36px; padding: 0 10px; border-radius: 10px; color: var(--muted); font-size: 13px; font-weight: 600;
  transition: background 0.15s, color 0.15s;
}
.icon-btn:hover { background: var(--panel-2); color: var(--text); }
.icon-btn:focus-visible { outline: 2px solid var(--ember); outline-offset: 1px; }
.icon-btn.restore:hover { color: #fff; background: rgba(255, 93, 93, 0.16); }

/* ---------- body ---------- */
.scroll { flex: 1; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #3a2f28 transparent; }
.column { width: min(680px, 100%); margin: 0 auto; padding: 40px 20px 140px; }
.screen-head h1 { margin: 0 0 6px; font-size: 34px; line-height: 1.15; letter-spacing: -0.025em; font-weight: 750; }
.summary { margin: 0; color: var(--muted); font-size: 15.5px; }
.stack { display: flex; flex-direction: column; gap: 14px; margin-top: 26px; }

.rise { animation: rise 0.55s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
@keyframes rise { from { opacity: 0; transform: translateY(14px) scale(0.985); filter: blur(5px); } to { opacity: 1; transform: none; filter: none; } }
@keyframes pulse { 50% { opacity: 0.35; } }
@keyframes flash { 0% { background: rgba(255, 181, 71, 0.25); } 100% { background: transparent; } }
@media (prefers-reduced-motion: reduce) { .rise { animation: none; } }

/* progress */
.progress { display: flex; flex-direction: column; gap: 8px; }
.progress-bar { display: flex; gap: 6px; }
.progress-bar span { flex: 1; height: 5px; border-radius: 9px; background: var(--panel-2); }
.progress-bar span.done { background: rgba(255, 106, 43, 0.5); }
.progress-bar span.now { background: linear-gradient(90deg, var(--ember-3), var(--ember-2)); box-shadow: 0 0 12px rgba(255, 106, 43, 0.5); }
.progress-label { font-size: 13px; color: var(--muted); }
.progress-label b { color: var(--text); font-weight: 600; }

/* facts */
.facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
.fact { padding: 14px 16px; border-radius: 14px; background: var(--panel); border: 1px solid var(--line); }
.fact.flash { animation: flash 0.9s ease-out; }
.fact-label { font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); font-weight: 600; }
.fact-value { font-size: 19px; font-weight: 650; margin-top: 2px; font-variant-numeric: tabular-nums; }
.fact.emphasis { background: linear-gradient(160deg, rgba(255, 106, 43, 0.14), rgba(255, 106, 43, 0.03)); border-color: rgba(255, 106, 43, 0.3); }
.fact.emphasis .fact-value {
  font-size: 30px; letter-spacing: -0.02em;
  background: linear-gradient(90deg, #ffd27a, var(--ember)); -webkit-background-clip: text; background-clip: text; color: transparent;
}

/* sections */
.section { padding: 18px; border-radius: var(--radius); background: var(--panel); border: 1px solid var(--line); }
.section-title { margin: 0 0 12px; font-size: 13px; font-weight: 650; text-transform: uppercase; letter-spacing: 0.07em; color: var(--muted); }
.section-body { display: flex; flex-direction: column; gap: 14px; }
.section.optional { background: transparent; border-style: dashed; }
.section-toggle { all: unset; cursor: pointer; display: flex; align-items: center; gap: 10px; width: 100%; font-weight: 600; color: var(--muted); }
.section-toggle:hover { color: var(--text); }
.section.optional .section-body { margin-top: 14px; }
.pill { font-size: 11.5px; padding: 2px 8px; border-radius: 999px; background: var(--panel-2); color: var(--muted); font-weight: 600; }
.chev { margin-left: auto; transition: transform 0.2s; }
.chev.open { transform: rotate(180deg); }

/* fields */
.field { display: flex; flex-direction: column; gap: 6px; }
.field label, .field .label { font-size: 13.5px; font-weight: 600; color: #e9ddd3; }
.req { color: var(--ember); margin-left: 4px; }
.field input, .field textarea, .field select {
  all: unset; box-sizing: border-box; width: 100%; min-height: 46px; padding: 11px 14px; border-radius: 12px;
  background: var(--bg-2); border: 1px solid var(--line-2); color: var(--text); font: inherit; font-size: 15px;
  transition: border-color 0.15s, box-shadow 0.15s, background 0.15s;
}
.field textarea { min-height: 90px; white-space: pre-wrap; }
.field input::placeholder, .field textarea::placeholder { color: var(--dim); }
.field input:hover, .field textarea:hover, .field select:hover { border-color: rgba(255, 236, 220, 0.24); }
.field input:focus, .field textarea:focus, .field select:focus { border-color: rgba(255, 106, 43, 0.75); box-shadow: 0 0 0 4px rgba(255, 106, 43, 0.14); background: #15100d; }
.field input:disabled, .field select:disabled { opacity: 0.5; }
.field.has-error input, .field.has-error select, .field.has-error textarea { border-color: rgba(255, 93, 93, 0.7); }
.field-error { display: flex; align-items: center; gap: 6px; color: var(--danger); font-size: 13px; }
.hint { font-size: 12.5px; color: var(--muted); }
.hint.center { text-align: center; margin-top: 6px; }
.select-wrap { position: relative; }
.select-wrap select { padding-right: 40px; cursor: pointer; }
.select-chev { position: absolute; right: 14px; top: 50%; transform: translateY(-50%); pointer-events: none; color: var(--muted); }
.check-row { flex-direction: row; align-items: center; gap: 14px; padding: 12px 14px; border-radius: 12px; background: var(--bg-2); border: 1px solid var(--line); cursor: pointer; }
.check-text { flex: 1; pointer-events: none; }
.check-label { font-size: 14.5px; font-weight: 550; }
.switch { all: unset; flex: none; cursor: pointer; position: relative; width: 44px; height: 26px; border-radius: 99px; background: #3a302a; transition: background 0.2s; }
.switch .knob { position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: transform 0.2s cubic-bezier(0.3, 0.7, 0.3, 1); box-shadow: 0 1px 4px rgba(0,0,0,.4); }
.switch.on { background: linear-gradient(90deg, var(--ember-3), var(--ember)); }
.switch.on .knob { transform: translateX(18px); }
.switch:focus-visible { outline: 2px solid var(--ember); outline-offset: 2px; }
.choices { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; }
.choice {
  all: unset; cursor: pointer; display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 12px;
  background: var(--bg-2); border: 1px solid var(--line-2); font-size: 14.5px; transition: border-color 0.15s, background 0.15s;
}
.choice:hover { border-color: rgba(255, 236, 220, 0.28); }
.choice .dot { width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--dim); flex: none; transition: all 0.15s; }
.choice.on { border-color: rgba(255, 106, 43, 0.7); background: rgba(255, 106, 43, 0.08); }
.choice.on .dot { border-color: var(--ember); background: radial-gradient(circle, var(--ember) 45%, transparent 50%); }
.choice:focus-visible { outline: 2px solid var(--ember); outline-offset: 1px; }

/* buttons */
.btn-wrap { display: flex; flex-direction: column; }
.btn-wrap.primary { margin-top: 6px; }
.btn {
  all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 10px;
  min-height: 46px; padding: 0 18px; border-radius: 13px; font-weight: 650; font-size: 15px; text-align: center;
  transition: transform 0.12s, box-shadow 0.2s, background 0.2s, opacity 0.2s;
}
.btn:focus-visible { outline: 2px solid var(--ember-2); outline-offset: 2px; }
.btn.primary {
  min-height: 56px; font-size: 16.5px; color: #1a0b03;
  background: linear-gradient(135deg, #ffb547 0%, #ff7a2f 45%, #ff4a1c 100%);
  box-shadow: 0 14px 34px -14px rgba(255, 90, 30, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.35);
}
.btn.primary:hover { transform: translateY(-1px); box-shadow: 0 18px 40px -14px rgba(255, 90, 30, 0.95), inset 0 1px 0 rgba(255, 255, 255, 0.35); }
.btn.primary:active { transform: translateY(0); }
.btn.secondary { background: var(--panel-2); border: 1px solid var(--line-2); color: var(--text); }
.btn.secondary:hover { border-color: rgba(255, 236, 220, 0.3); }
.btn.quiet { color: var(--muted); min-height: 40px; }
.btn.quiet:hover { color: var(--text); }
.btn.small { min-height: 36px; padding: 0 12px; font-size: 13.5px; }
.btn.soft-disabled { opacity: 0.55; filter: saturate(0.6); }
.file-btn { justify-content: flex-start; }

/* traps */
.trap {
  display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 14px;
  background: linear-gradient(160deg, rgba(255, 181, 71, 0.1), rgba(255, 181, 71, 0.03)); border: 1px solid rgba(255, 181, 71, 0.28);
  transition: background 0.3s, border-color 0.3s;
}
.trap-icon { flex: none; width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; background: rgba(255, 181, 71, 0.16); color: var(--ember-2); }
.trap-body { flex: 1; min-width: 0; }
.trap-title { font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--ember-2); font-weight: 700; }
.trap-msg { font-size: 14.5px; }
.trap-action { display: flex; align-items: center; gap: 8px; }
.trap-state { font-size: 12px; color: var(--muted); font-weight: 600; width: 22px; text-align: right; }
.trap.resolved { background: rgba(61, 220, 151, 0.07); border-color: rgba(61, 220, 151, 0.3); }
.trap.resolved .trap-icon { background: rgba(61, 220, 151, 0.15); color: var(--ok); }
.trap.resolved .trap-title { color: var(--ok); }

/* links */
.links { display: flex; flex-direction: column; gap: 8px; }
.link-row {
  all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 14px;
  background: var(--panel); border: 1px solid var(--line); transition: border-color 0.15s, background 0.15s, transform 0.15s;
}
.link-row:hover { border-color: rgba(255, 106, 43, 0.5); background: var(--panel-2); transform: translateX(2px); }
.link-row:focus-visible { outline: 2px solid var(--ember); outline-offset: 1px; }
.link-text { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.link-label { font-weight: 650; font-size: 15.5px; }
.link-desc { color: var(--muted); font-size: 13.5px; }
.link-arrow { color: var(--ember); flex: none; }

/* notes, secure, suggest */
.note { display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px; border-radius: 12px; font-size: 14px; background: rgba(127, 182, 255, 0.07); border: 1px solid rgba(127, 182, 255, 0.2); color: #dce9ff; }
.note svg { flex: none; margin-top: 2px; }
.note.warning { background: rgba(255, 93, 93, 0.08); border-color: rgba(255, 93, 93, 0.28); color: #ffd9d9; }
.note.success { background: rgba(61, 220, 151, 0.08); border-color: rgba(61, 220, 151, 0.25); color: #d4ffec; }
.note.muted { background: transparent; border-color: var(--line); color: var(--muted); }
.secure { display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 14px; background: var(--bg-2); border: 1px solid var(--line-2); }
.secure-icon { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; background: rgba(61, 220, 151, 0.12); color: var(--ok); flex: none; }
.secure-body { flex: 1; }
.secure-title { font-weight: 600; }
.suggest { margin-top: 8px; }
.suggest-label { display: flex; align-items: center; gap: 6px; color: var(--muted); font-size: 13px; margin-bottom: 8px; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { all: unset; cursor: pointer; padding: 8px 14px; border-radius: 999px; border: 1px solid var(--line-2); font-size: 13.5px; font-weight: 550; color: #eadfd6; transition: all 0.15s; }
.chip:hover { border-color: rgba(255, 106, 43, 0.6); background: rgba(255, 106, 43, 0.08); color: #fff; }

/* loading */
.ember-loader { display: flex; gap: 6px; justify-content: center; padding: 18px 0; }
.ember-loader span { width: 7px; height: 7px; border-radius: 50%; background: var(--ember); animation: pulse 0.9s ease-in-out infinite; box-shadow: 0 0 10px var(--ember); }
.ember-loader span:nth-child(2) { animation-delay: 0.15s; }
.ember-loader span:nth-child(3) { animation-delay: 0.3s; }
.thinking { display: flex; flex-direction: column; gap: 14px; }
.thinking .line { height: 14px; border-radius: 8px; background: linear-gradient(90deg, var(--panel) 0%, var(--panel-2) 50%, var(--panel) 100%); background-size: 200% 100%; animation: shimmer 1.4s linear infinite; }
.thinking .block { height: 120px; border-radius: 16px; background: linear-gradient(90deg, var(--panel) 0%, var(--panel-2) 50%, var(--panel) 100%); background-size: 200% 100%; animation: shimmer 1.4s linear infinite; }
@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
.thinking-text { color: var(--muted); font-size: 14px; display: flex; align-items: center; gap: 8px; }

/* footer */
.foot {
  flex: none; height: 46px; display: flex; align-items: center; gap: 14px; padding: 0 16px; font-size: 12.5px; color: var(--muted);
  border-top: 1px solid var(--line); background: rgba(12, 10, 9, 0.75); backdrop-filter: blur(12px);
}
.foot b { color: var(--text); font-weight: 650; }
.foot .burned { display: inline-flex; align-items: center; gap: 6px; }
.foot .wired { display: inline-flex; align-items: center; gap: 6px; }
.foot .wired i { width: 6px; height: 6px; border-radius: 50%; background: var(--ok); box-shadow: 0 0 8px var(--ok); }
.foot kbd { font: inherit; font-size: 11px; padding: 1px 6px; border-radius: 5px; border: 1px solid var(--line-2); color: var(--muted); }

/* drawer: every control on the page */
.drawer-scrim { position: absolute; inset: 0; background: rgba(0, 0, 0, 0.45); animation: fade 0.2s both; }
@keyframes fade { from { opacity: 0; } }
.drawer {
  position: absolute; top: 0; right: 0; bottom: 0; width: min(440px, 92vw); background: var(--panel); border-left: 1px solid var(--line-2);
  display: flex; flex-direction: column; animation: slide 0.25s cubic-bezier(0.2, 0.8, 0.2, 1) both; box-shadow: -30px 0 60px -20px rgba(0,0,0,.6);
}
@keyframes slide { from { transform: translateX(30px); opacity: 0; } }
.drawer-head { padding: 16px; border-bottom: 1px solid var(--line); display: flex; flex-direction: column; gap: 10px; }
.drawer-head h3 { margin: 0; font-size: 16px; display: flex; align-items: center; gap: 8px; }
.drawer-head .ask { width: 100%; }
.drawer-list { flex: 1; overflow: auto; padding: 8px; }
.drawer-item { padding: 10px; border-radius: 10px; display: flex; flex-direction: column; gap: 8px; }
.drawer-item:hover { background: var(--panel-2); }
.drawer-row { display: flex; align-items: center; gap: 10px; }
.kind { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.06em; font-weight: 700; color: var(--dim); width: 58px; flex: none; }
.drawer-label { flex: 1; min-width: 0; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.drawer-ctx { color: var(--dim); font-size: 12px; }
.tag-region { font-size: 10.5px; padding: 1px 6px; border-radius: 6px; background: var(--panel-2); color: var(--muted); }

/* toasts and peek */
.toasts { position: absolute; left: 50%; bottom: 64px; transform: translateX(-50%); display: flex; flex-direction: column; gap: 8px; align-items: center; z-index: 10; pointer-events: none; }
.toast {
  pointer-events: auto; display: flex; align-items: center; gap: 10px; padding: 10px 16px; border-radius: 12px; background: #231b16; border: 1px solid var(--line-2);
  box-shadow: 0 12px 30px -10px rgba(0,0,0,.6); font-size: 14px; animation: rise 0.35s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}
.toast.warn { border-color: rgba(255, 181, 71, 0.4); }
.toast.error { border-color: rgba(255, 93, 93, 0.5); }
.peek-pill {
  position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); pointer-events: auto; z-index: 20;
  display: flex; align-items: center; gap: 10px; padding: 10px 12px 10px 16px; border-radius: 999px;
  background: rgba(18, 14, 12, 0.92); border: 1px solid rgba(255, 106, 43, 0.5); color: var(--text); font-size: 14px; font-weight: 600;
  box-shadow: 0 16px 40px -12px rgba(0,0,0,.7), 0 0 0 6px rgba(255, 106, 43, 0.08); backdrop-filter: blur(10px); animation: rise 0.3s both;
}
.peek-pill .btn { min-height: 34px; font-size: 13.5px; padding: 0 14px; }
.spotlight {
  position: fixed; pointer-events: none; border-radius: 10px; z-index: 15;
  box-shadow: 0 0 0 3px var(--ember), 0 0 0 9999px rgba(8, 6, 5, 0.55), 0 0 30px 6px rgba(255, 106, 43, 0.6);
  animation: btp-spot-in 0.25s ease both; /* position follows the element every frame, so no transition on it */
}
@keyframes btp-spot-in { from { opacity: 0; transform: scale(1.04); } }
.error-screen { text-align: center; padding: 60px 0; color: var(--muted); }
.error-screen h2 { color: var(--text); }
@media (max-width: 720px) { .ask { display: none; } .site { display: none; } .screen-head h1 { font-size: 28px; } }
`;
