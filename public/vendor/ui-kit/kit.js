/* ui-kit: shared behaviour for Ethan's static web apps. Plain script, no build, no modules.
   Load it in <head> (not deferred) so the saved theme paints on the first frame:
     <script src="ui-kit/kit.js" data-app="myapp"></script>
   data-app namespaces what is saved in localStorage (myapp.look, myapp.sound).
   Everything lives on window.Kit. DOM parts start on DOMContentLoaded by themselves:
   icons ([data-icon]), tooltips (title / data-tip), sliding segmented highlights (.seg),
   range fills (input[type=range]) and switches (.switch).                              */
(function () {
  "use strict";
  const script = document.currentScript;
  const APP = (script && script.dataset.app) || "kit";
  const root = document.documentElement;
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const load = (k) => { try { return JSON.parse(localStorage.getItem(`${APP}.${k}`)) || {}; } catch { return {}; } };
  const save = (k, v) => { try { localStorage.setItem(`${APP}.${k}`, JSON.stringify(v)); } catch {} };
  const ready = (fn) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", fn, { once: true }) : fn());
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

  /* ---------- icons: Lucide 1.87.0 (https://lucide.dev, ISC License, Copyright (c) 2026 Lucide Icons
     and Contributors), a 24px stroke family. `hue` is the kit's own. Add more from lucide.dev the same way. ---------- */
  const ICONS = {
    check: '<path d="M20 6 9 17l-5-5" pathLength="1"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "chevron-up": '<path d="m18 15-6-6-6 6"/>',
    "chevron-left": '<path d="m15 18-6-6 6-6"/>',
    "chevron-right": '<path d="m9 18 6-6-6-6"/>',
    back: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5 5.5 5.5 0 0 0 9.5 20H13"/>',
    reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
    pause: '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
    settings: '<path d="M10 8h4"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M17 16h4"/><path d="M19 12V3"/><path d="M19 21v-5"/><path d="M3 14h4"/><path d="M5 10V3"/><path d="M5 21v-7"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5"/><path d="M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    error: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    trash: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    link: '<path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13"/><path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11"/><path d="m9 15 6-6"/>',
    external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
    upload: '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
    list: '<path d="M3 5h.01"/><path d="M3 12h.01"/><path d="M3 19h.01"/><path d="M8 5h13"/><path d="M8 12h13"/><path d="M8 19h13"/>',
    grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    sort: '<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M11 4h10"/><path d="M11 8h7"/><path d="M11 12h4"/>',
    filter: '<path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    calendar: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
    "eye-off": '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
    fullscreen: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
    zoomin: '<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="11" x2="11" y1="8" y2="14"/><line x1="8" x2="14" y1="11" y2="11"/>',
    zoomout: '<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="8" x2="14" y1="11" y2="11"/>',
    // look
    monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
    palette: '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>',
    hue: '<circle cx="12" cy="12" r="10"/><path class="f" d="M12 2a10 10 0 0 1 0 20z"/>',
    type: '<path d="M12 4v16"/><path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2"/><path d="M9 20h6"/>',
    "volume-high": '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
    "volume-low": '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/>',
    "volume-off": '<path d="M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z"/><path d="m16.5 14.5 5-5"/><path d="m16.5 9.5 5 5"/>',
    bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
    motion: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" pathLength="1"/>',
  };
  const icon = (name, cls = "") => `<svg class="icon${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-glyph="${name}">${ICONS[name] || ""}</svg>`;
  const iconEl = (name) => { const t = document.createElement("template"); t.innerHTML = icon(name); return t.content.firstChild; };
  // <i data-icon="sun"></i> becomes the svg
  const hydrateIcons = (scope = document) => scope.querySelectorAll("[data-icon]").forEach((n) => { n.outerHTML = icon(n.dataset.icon, n.className); });
  // Icon motion (kit.css): a click marks its control .is-clicked for a moment, so the icon can show what changed.
  document.addEventListener("click", (e) => {
    const t = e.target.closest?.("button, a, [role='button'], [role='radio']");
    if (!t || !t.querySelector("svg[data-glyph]")) return;
    t.classList.remove("is-clicked"); void t.offsetWidth; t.classList.add("is-clicked");
    clearTimeout(t._kitClick); t._kitClick = setTimeout(() => t.classList.remove("is-clicked"), 700);
  }, true);

  /* ---------- theme: mode (auto/light/dark), hue and font, saved per device ---------- */
  const THEMES = [
    { id: "rose", name: "Rose", hue: 5 }, { id: "hearth", name: "Hearth", hue: 45 }, { id: "amber", name: "Amber", hue: 75 },
    { id: "moss", name: "Moss", hue: 135 }, { id: "tide", name: "Tide", hue: 205 }, { id: "slate", name: "Slate", hue: 255 }, { id: "dusk", name: "Dusk", hue: 305 },
  ];
  const MODES = [{ value: "auto", label: "Auto", icon: "monitor" }, { value: "light", label: "Light", icon: "sun" }, { value: "dark", label: "Dark", icon: "moon" }];
  const FONTS = [{ value: "sans", label: "Sans", text: "Aa" }, { value: "book", label: "Book", text: "Aa", style: "font-family:var(--font-serif)" }, { value: "plain", label: "Plain", text: "Aa", style: "font-family:var(--font-plain)" }];
  const Theme = (function () {
    const system = matchMedia("(prefers-color-scheme: dark)");
    const pref = load("look");
    // an app sets its own default hue with <html data-hue="205">
    let hue = typeof pref.hue === "number" ? pref.hue : root.dataset.hue != null ? +root.dataset.hue : null;
    let mode = MODES.some((m) => m.value === pref.mode) ? pref.mode : "auto";
    let font = FONTS.some((f) => f.value === pref.font) ? pref.font : "sans";
    let motion = pref.motion === "calm" ? "calm" : root.dataset.motion === "calm" ? "calm" : "lively"; // an app can default to calm with <html data-motion="calm">
    const listeners = [];
    const isDark = () => (mode === "auto" ? system.matches : mode === "dark");
    function apply() {
      if (hue != null) root.style.setProperty("--h", hue);
      if (mode === "auto") delete root.dataset.theme; else root.dataset.theme = mode;
      root.dataset.mode = isDark() ? "dark" : "light"; // the resolved mode, for app CSS and canvas code
      if (font === "sans") delete root.dataset.font; else root.dataset.font = font;
      root.dataset.motion = motion;
    }
    const persist = () => save("look", { hue, mode, font, motion });
    function changed() { fade(apply); persist(); listeners.forEach((fn) => fn()); }
    // crossfade the whole page through a view transition, when the browser has it
    function fade(change) {
      if (!document.startViewTransition || reduced() || !document.body) { change(); return; }
      document.startViewTransition(change).ready.catch(() => {});
    }
    system.addEventListener("change", () => { if (mode === "auto") { apply(); listeners.forEach((fn) => fn()); } });
    apply();
    return {
      THEMES, MODES, FONTS, fade,
      onChange(fn) { listeners.push(fn); },
      get dark() { return isDark(); },
      get hue() { return hue ?? +getComputedStyle(root).getPropertyValue("--h"); },
      set hue(v) { hue = Math.round(v); apply(); persist(); listeners.forEach((fn) => fn()); }, // no fade: sliders change it every step
      get mode() { return mode; }, set mode(v) { mode = v; changed(); },
      // flip what is showing now; auto stops following the system from here on
      toggle() { mode = isDark() ? "light" : "dark"; changed(); return mode; },
      get font() { return font; }, set font(v) { font = v; changed(); },
      get motion() { return motion; }, set motion(v) { motion = v === "calm" ? "calm" : "lively"; apply(); persist(); listeners.forEach((fn) => fn()); },
    };
  })();

  /* ---------- sound: tiny synthesized UI sounds, quiet on purpose ---------- */
  const Sound = (function () {
    let ctx = null, master = null;
    const pref = load("sound");
    let on = pref.on !== false;
    let volume = typeof pref.volume === "number" ? pref.volume : 0.6;
    const listeners = [];
    const persist = () => { save("sound", { on, volume }); root.dataset.sound = on ? "on" : "off"; listeners.forEach((fn) => fn()); };
    root.dataset.sound = on ? "on" : "off";
    function audio() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = volume * 0.5;
        master.connect(ctx.destination);
      }
      // iOS leaves the context "suspended" until a touch, and "interrupted" after the app is backgrounded
      if (ctx.state !== "running") ctx.resume().catch(() => {});
      return ctx;
    }
    // iOS only starts audio inside a touch handler: on the first touch, start the context and play one silent sample
    let unlocked = false;
    function unlock() {
      if (!on) return;
      const c = audio();
      if (!c || unlocked) return;
      const src = c.createBufferSource();
      src.buffer = c.createBuffer(1, 1, 22050);
      src.connect(c.destination); src.start(0);
      unlocked = true;
    }
    ["touchend", "pointerup", "click", "keydown"].forEach((t) => addEventListener(t, unlock, { capture: true, passive: true }));
    document.addEventListener("visibilitychange", () => { if (!document.hidden && ctx && ctx.state !== "running") ctx.resume().catch(() => {}); });
    function note(freq, start, dur, { type = "sine", gain = 0.25, attack = 0.005 } = {}) {
      const t = ctx.currentTime + start, osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(master); osc.start(t); osc.stop(t + dur + 0.02);
    }
    function glide(from, to, dur, gain = 0.18) {
      const t = ctx.currentTime, osc = ctx.createOscillator(), g = ctx.createGain();
      osc.frequency.setValueAtTime(from, t); osc.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(master); osc.start(t); osc.stop(t + dur + 0.02);
    }
    const SOUNDS = {
      select: () => note(1320, 0, 0.045, { gain: 0.07 }),                                        // moving around
      toggle: () => { note(880, 0, 0.05, { gain: 0.08 }); note(1175, 0.035, 0.06, { gain: 0.06 }); }, // switches, segments
      open: () => note(990, 0, 0.07, { gain: 0.07, type: "triangle" }),
      close: () => note(740, 0, 0.07, { gain: 0.06, type: "triangle" }),
      limit: () => note(196, 0, 0.1, { gain: 0.14, type: "triangle" }),                           // hit an end
      start: () => glide(520, 820, 0.12),
      pause: () => glide(820, 520, 0.12),
      confirm: () => { note(784, 0, 0.12, { gain: 0.12 }); note(1047, 0.06, 0.16, { gain: 0.1 }); },
      done: () => { [523.25, 659.25, 783.99].forEach((f, i) => note(f, i * 0.07, 0.45, { gain: 0.16 })); note(1567.98, 0.21, 0.5, { gain: 0.05, type: "triangle" }); },
      milestone: () => {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(f, i * 0.08, 0.9, { gain: 0.15 }));
        [1318.5, 1567.98].forEach((f, i) => note(f, 0.36 + i * 0.07, 0.8, { gain: 0.05, type: "triangle" }));
      },
      error: () => { note(220, 0, 0.14, { gain: 0.14, type: "triangle" }); note(185, 0.08, 0.18, { gain: 0.1, type: "triangle" }); },
      // the theme button: rising into light, settling into dark (from ethanuser.github.io)
      light: () => { glide(520, 780, 0.12, 0.16); setTimeout(() => ctx && glide(780, 1040, 0.18, 0.12), 70); },
      dark: () => { glide(620, 420, 0.14, 0.16); setTimeout(() => ctx && glide(420, 300, 0.22, 0.12), 80); },
    };
    return {
      SOUNDS,
      play(name) { if (!on || !SOUNDS[name] || !audio()) return; try { SOUNDS[name](); } catch (e) { console.warn("sound", e); } },
      get on() { return on; }, set on(v) { on = !!v; persist(); },
      toggle() { if (on) play("close"); on = !on; persist(); if (on) play("toggle"); return on; },
      onChange(fn) { listeners.push(fn); },
      get volume() { return volume; },
      set volume(v) { volume = Math.max(0, Math.min(1, v)); if (master) master.gain.value = volume * 0.5; persist(); },
    };
  })();
  const play = (name) => Sound.play(name);

  /* ---------- tooltips ----------
     Anything with title or data-tip. title moves to data-tip on first hover, so code can keep setting
     title. A trailing key in brackets, "Undo (⌘Z)", shows as a key cap. "a\tb" lines show as rows.
     data-clip: only when the text is cut off. data-tip-side: top, bottom or left.
     On a touch screen (Westwood): a tap shows the tip of anything that isn't a working button, disabled
     buttons too, and holding a working button shows its tip without pressing it. data-tip-touch holds a
     longer text for touch. data-tip-first="Tap again to ..." makes a button explain itself before it acts.
     data-tip-mouse keeps a tip off touch screens. */
  const KEY = /\s*\(([^()]{1,12})\)$/;
  const isKey = (k) => k.length <= 3 || /^(Esc|Enter|Space|Home|End|Tab|Shift|Ctrl|Alt|⌘|⇧|⌥)/.test(k);
  // title moves to data-tip (no browser bubble), and an icon-only control gets it as its name, without the key
  const textOf = (n) => {
    const t = n.getAttribute("title");
    if (t != null) {
      n.removeAttribute("title");
      if (t) { n.dataset.tip = t; if (!n.getAttribute("aria-label") && !n.textContent.trim()) n.setAttribute("aria-label", t.replace(KEY, "")); }
    }
    return n.dataset.tip || "";
  };
  const adoptTitles = (scope = document) => scope.querySelectorAll("[title]").forEach(textOf);
  function initTooltips() {
    if (document.querySelector(".tip[role=tooltip]")) return;
    const tip = el("div", { className: "tip", id: "kit-tip", hidden: true });
    tip.setAttribute("role", "tooltip");
    document.body.append(tip);
    let target = null, showT = 0, hideT = 0, lastHide = 0, shownAt = 0, last = null;
    const find = (node) => {
      const n = node?.closest?.("[title], [data-tip]");
      if (!n || !textOf(n)) return null;
      if ("clip" in n.dataset && n.scrollWidth <= n.clientWidth + 1) return null;
      return n;
    };
    const say = (t) => window.Kit.tipPart?.(t) || el("span", { textContent: t }); // Westwood: an app can draw part of a tooltip itself
    function render(text, touch) {
      tip.replaceChildren();
      tip.classList.toggle("touch", !!touch);
      if (touch) text = text.split("\n").map((l, i) => { const m = !i && l.match(KEY); return m && isKey(m[1]) ? l.replace(KEY, "") : l; }).join("\n"); // no keyboard, no key caps
      if (text.includes("\n")) {
        text.split("\n").forEach((line, i) => {
          const m = !i && line.match(KEY), key = m && isKey(m[1]), cells = (key ? line.replace(KEY, "") : line).split("\t").map(say); // the first line is the title, so its key is a key cap too
          if (key) cells.push(el("kbd", { textContent: m[1] }));
          tip.append(el("div", { className: "tip-row" }, ...cells));
        });
        return;
      }
      const m = text.match(KEY), key = m && isKey(m[1]);
      tip.append(say(key ? text.replace(KEY, "") : text));
      if (key) tip.append(el("kbd", { textContent: m[1] }));
    }
    function place(n) {
      const r = n.getBoundingClientRect(), t = tip.getBoundingClientRect(), gap = 8;
      const side = n.dataset.tipSide || (r.right > innerWidth - 110 && r.left > t.width + 16 ? "left" : r.bottom + gap + t.height > innerHeight - 6 ? "top" : "bottom");
      let x, y;
      if (side === "left") { x = r.left - t.width - gap; y = r.top + (r.height - t.height) / 2; }
      else if (side === "right") { x = r.right + gap; y = r.top + (r.height - t.height) / 2; }
      else { x = r.left + (r.width - t.width) / 2; y = side === "top" ? r.top - t.height - gap : r.bottom + gap; }
      tip.dataset.side = side;
      tip.style.left = `${Math.round(Math.max(6, Math.min(innerWidth - t.width - 6, x)))}px`;
      tip.style.top = `${Math.round(Math.max(6, Math.min(innerHeight - t.height - 6, y)))}px`;
    }
    function show(n, touch) {
      if (!n.isConnected) return;
      render(touch ? [n.dataset.tipTouch || n.dataset.tip, n.dataset.tipFirst].filter(Boolean).join("\n") : n.dataset.tip, touch);
      (document.fullscreenElement || document.body).append(tip); // or it vanishes in fullscreen
      tip.hidden = false; tip.classList.remove("on");
      place(n);
      void tip.offsetWidth; tip.classList.add("on");
      target = n; shownAt = performance.now(); n.setAttribute("aria-describedby", tip.id);
    }
    function hide(now = false) {
      clearTimeout(showT); clearTimeout(hideT);
      if (!target) return;
      const done = () => { last = target; tip.classList.remove("on"); tip.hidden = true; target?.removeAttribute("aria-describedby"); target = null; lastHide = performance.now(); };
      if (now) done(); else hideT = setTimeout(done, 90); // linger briefly
    }
    document.addEventListener("pointerover", (e) => {
      if (e.pointerType === "touch") return;
      const n = find(e.target);
      if (!n) { if (target && !target.contains(e.target)) hide(); return; }
      if (n === target) { clearTimeout(hideT); return; }
      clearTimeout(showT); clearTimeout(hideT);
      const warm = target || performance.now() - lastHide < 500; // moving along a toolbar: no wait
      if (target) hide(true);
      showT = setTimeout(() => show(n), warm ? 0 : 450);
    });
    document.addEventListener("pointerout", (e) => {
      if (e.pointerType === "touch") return; // lifting the finger counts as leaving, and a held tip has to outlast it
      if (target && !target.contains(e.relatedTarget)) hide();
      else if (!target && !find(e.relatedTarget)) clearTimeout(showT);
    });
    for (const ev of ["pointerdown", "wheel", "keydown"]) document.addEventListener(ev, () => hide(true), true);
    /* touch */
    let tap = null, holdT = 0, held = false, swallow = false, touched = 0;
    const LIVE = "button:not(:disabled), a[href], input, select, textarea, label, [role=radio], [role=button]";
    const near = (x, y, t) => { const at = document.elementFromPoint(x, y) || t, n = at?.closest?.("[data-tip-touch]") || find(at), live = at?.closest?.(LIVE); return { n: n && "tipMouse" in n.dataset ? null : n, live }; };
    document.addEventListener("touchstart", (e) => {
      clearTimeout(holdT); held = swallow = false; touched = performance.now();
      if (e.touches.length > 1) { tap = null; return; }
      const { clientX: x, clientY: y } = e.touches[0], { n, live } = near(x, y, e.target);
      const again = n && ((target === n) || (last === n && performance.now() - lastHide < 80)); // the press itself has just put it away
      tap = { x, y, n, live, again };
      if (target) hide(true);
      if (n && live) holdT = setTimeout(() => { if (tap) { held = swallow = true; show(n, true); } }, 420);
    }, { capture: true, passive: true });
    document.addEventListener("touchmove", (e) => {
      const t = e.touches[0];
      if (tap && !held && Math.hypot(t.clientX - tap.x, t.clientY - tap.y) > 10) { tap = null; clearTimeout(holdT); }
    }, { capture: true, passive: true });
    document.addEventListener("touchcancel", () => { tap = null; clearTimeout(holdT); }, true);
    document.addEventListener("touchend", () => {
      clearTimeout(holdT); touched = performance.now();
      const t = tap; tap = null;
      if (!t?.n || held) return;
      const first = t.live === t.n && "tipFirst" in t.n.dataset;
      if (first) { if (!t.again) { swallow = true; show(t.n, true); } return; }
      if (!t.again && (!t.live || (t.live === t.n && "tipTouch" in t.n.dataset))) show(t.n, true);
    }, { capture: true, passive: true });
    document.addEventListener("click", (e) => {
      if (swallow) { swallow = false; e.preventDefault(); e.stopImmediatePropagation(); return; }
      if (performance.now() - touched < 900) return;
      const n = e.target.closest?.("[data-tip-tap]"); // a mouse click shows these at once
      if (n && find(e.target) === n) { hide(true); show(n); }
    }, true);
    document.addEventListener("contextmenu", (e) => { if (held || (tap?.n && performance.now() - touched < 1500)) e.preventDefault(); });
    document.addEventListener("scroll", () => { if (!tip.classList.contains("touch") || performance.now() - shownAt > 400) hide(true); }, true); // a tap may redraw a list and put its scroll back
    addEventListener("blur", () => hide(true));
    document.addEventListener("focusin", (e) => {
      if (!e.target.matches?.(":focus-visible")) return;
      const n = find(e.target);
      if (n) { hide(true); show(n); }
    });
    document.addEventListener("focusout", () => hide(true));
  }

  /* ---------- segmented control: one highlight slides to the chosen option ----------
     Any .seg whose buttons carry role="radio" aria-checked gets a measured thumb, so options can differ
     in width. Arrow keys move the choice. Build one from data with new Kit.Segmented(el, {...}).      */
  function initSegments(scope = document) {
    for (const seg of scope.querySelectorAll(".seg")) {
      if (seg._kitSeg) continue;
      seg._kitSeg = true;
      if (!seg.hasAttribute("role")) seg.setAttribute("role", "radiogroup");
      const thumb = el("span", { className: "seg-thumb" });
      thumb.setAttribute("aria-hidden", "true");
      seg.prepend(thumb);
      const move = () => {
        const on = seg.querySelector(':scope > [aria-checked="true"]');
        if (!on || !on.offsetParent) { thumb.style.opacity = "0"; return; }
        thumb.style.opacity = "1";
        thumb.style.width = `${on.offsetWidth}px`; thumb.style.height = `${on.offsetHeight}px`;
        thumb.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
      };
      move();
      requestAnimationFrame(() => requestAnimationFrame(() => seg.classList.add("ready"))); // no slide on first placement
      new MutationObserver(move).observe(seg, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-checked", "hidden"] });
      // When the control itself changes size, the highlight goes with it at once. It only slides between choices.
      const snap = () => { thumb.style.transition = "none"; move(); void thumb.offsetWidth; thumb.style.transition = ""; };
      const sized = new ResizeObserver(snap); sized.observe(seg);
      seg.querySelectorAll(':scope > [role="radio"]').forEach((b) => sized.observe(b));
      // roving focus: only the chosen option is a tab stop
      const sync = () => seg.querySelectorAll(':scope > [role="radio"]').forEach((b) => (b.tabIndex = b.getAttribute("aria-checked") === "true" ? 0 : -1));
      sync(); new MutationObserver(sync).observe(seg, { subtree: true, attributes: true, attributeFilter: ["aria-checked"] });
      seg.addEventListener("keydown", (e) => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d) return;
        const bs = [...seg.querySelectorAll(':scope > [role="radio"]:not(:disabled)')];
        const i = bs.findIndex((b) => b.getAttribute("aria-checked") === "true");
        const next = bs[(i + d + bs.length) % bs.length];
        e.preventDefault(); next.focus(); next.click();
      });
      // plain markup without a Segmented instance: clicking a radio checks it
      if (!seg._kitOwned) seg.addEventListener("click", (e) => {
        const b = e.target.closest('[role="radio"]');
        if (!b || b.parentElement !== seg || b.getAttribute("aria-checked") === "true") return;
        seg.querySelectorAll(':scope > [role="radio"]').forEach((x) => x.setAttribute("aria-checked", x === b));
        play("toggle");
        seg.dispatchEvent(new CustomEvent("change", { detail: b.dataset.value, bubbles: true }));
      });
    }
  }
  // options: [{ value, label, icon?, text?, style? }]. With an icon and no text, the label becomes the tooltip.
  class Segmented {
    constructor(host, { options, value, onChange = () => {}, label } = {}) {
      this.el = host; this.options = options;
      host.classList.add("seg"); host.setAttribute("role", "radiogroup");
      if (label) host.setAttribute("aria-label", label);
      host._kitOwned = true;
      host.replaceChildren(...options.map((o) => {
        const b = el("button", { type: "button" });
        b.setAttribute("role", "radio"); b.dataset.value = o.value; b.setAttribute("aria-label", o.label);
        if (o.style) b.style.cssText = o.style;
        if (o.icon) b.append(iconEl(o.icon));
        if (o.text || !o.icon) b.append(el("span", { textContent: o.text || o.label }));
        if ((o.icon && !o.text) || o.tip || (o.text && o.text !== o.label)) b.dataset.tip = o.tip || o.label;
        return b;
      }));
      host.addEventListener("click", (e) => {
        const b = e.target.closest('[role="radio"]');
        if (b && b.dataset.value !== this.value) { this.set(b.dataset.value); play("toggle"); onChange(this.value); }
      });
      this.set(value ?? options[0].value);
      initSegments(host.parentElement || document);
    }
    set(v) { this.value = String(v); this.el.querySelectorAll(':scope > [role="radio"]').forEach((b) => b.setAttribute("aria-checked", b.dataset.value === this.value)); }
    setValue(v) { this.set(v); } // the name vidanki and lastdone use
  }

  /* ---------- dropdown: replaces native <select>. Arrows move, Enter picks, Escape closes ----------
     options: [{ value, label, icon?, sep?, action? }]. sep draws a divider above; action runs
     onChange without becoming the shown value.                                                       */
  class Dropdown {
    constructor(host, { options = [], value = null, onChange = () => {}, label } = {}) {
      this.el = host; this.onChange = onChange;
      host.classList.add("dd");
      host.innerHTML = '<button type="button" class="dd-btn" aria-haspopup="listbox" aria-expanded="false"><span class="dd-label"></span><span class="dd-caret"></span></button><div class="dd-menu" role="listbox" hidden></div>';
      this.btn = host.querySelector(".dd-btn"); this.menu = host.querySelector(".dd-menu");
      if (label) this.btn.setAttribute("aria-label", label);
      this.btn.addEventListener("click", (e) => { e.stopPropagation(); this.menu.hidden ? this.open() : this.close(); });
      this.menu.addEventListener("click", (e) => { const li = e.target.closest(".dd-item"); if (li) { e.stopPropagation(); this.pick(li.dataset.value); } });
      this.btn.addEventListener("keydown", (e) => this.key(e));
      this.menu.addEventListener("keydown", (e) => this.key(e));
      document.addEventListener("click", (e) => { if (!host.contains(e.target)) this.close(); });
      this.setOptions(options, value);
    }
    setOptions(options, value = this.value) {
      this.options = options.map((o) => (typeof o === "object" ? o : { value: String(o), label: String(o) }));
      this.menu.replaceChildren();
      for (const o of this.options) {
        if (o.sep) this.menu.append(el("hr"));
        const li = el("div", { className: "dd-item" + (o.action ? " act" : ""), tabIndex: -1 });
        li.setAttribute("role", "option"); li.dataset.value = o.value;
        if (o.icon) li.append(iconEl(o.icon));
        li.append(el("span", { textContent: o.label })); // as text, so a name like "<b>" stays a name
        this.menu.append(li);
      }
      this.set(value);
    }
    set(v) {
      this.value = v == null ? null : String(v);
      const o = this.options.find((x) => String(x.value) === this.value);
      const lab = this.el.querySelector(".dd-label");
      lab.textContent = o ? o.short || o.label : ""; lab.dataset.tip = lab.textContent; lab.dataset.clip = "";
      this.menu.querySelectorAll(".dd-item").forEach((li) => { const s = li.dataset.value === this.value; li.classList.toggle("sel", s); li.setAttribute("aria-selected", s); });
    }
    setValue(v) { this.set(v); } // the name vidanki and lastdone use
    pick(v) {
      this.close(true); this.btn.focus();
      const o = this.options.find((x) => String(x.value) === v);
      if (o?.action) { this.onChange(v); return; }
      if (v !== this.value) { this.set(v); play("toggle"); this.onChange(v); }
    }
    open() {
      document.querySelectorAll(".dd.open").forEach((d) => d !== this.el && d._kitDd?.close(true));
      this.el._kitDd = this; play("open");
      this.menu.hidden = false; this.el.classList.add("open"); this.btn.setAttribute("aria-expanded", "true");
      (this.menu.querySelector(".sel") || this.menu.querySelector(".dd-item"))?.focus();
    }
    close(silent = false) {
      if (this.menu.hidden) return;
      if (!silent) play("close");
      this.menu.hidden = true; this.el.classList.remove("open"); this.btn.setAttribute("aria-expanded", "false");
    }
    key(e) {
      const items = [...this.menu.querySelectorAll(".dd-item")], i = items.indexOf(document.activeElement);
      if (e.key === "Escape" && !this.menu.hidden) { this.close(); this.btn.focus(); }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (this.menu.hidden) this.open();
        else items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
      } else if ((e.key === "Enter" || e.key === " ") && !this.menu.hidden && i >= 0) this.pick(items[i].dataset.value);
      else if (e.key === "Tab") { this.close(true); return; }
      else return;
      e.preventDefault(); e.stopPropagation();
    }
  }

  /* ---------- feedback: toasts, button confirmation, busy, progress line ---------- */
  const TOAST_ICON = { good: "check", bad: "error", warn: "alert", info: "info" };
  let stack = null;
  // toast("Saved", "good") or toast("Deleted", { kind: "info", action: { label: "Undo", run } })
  function toast(message, opts = {}) {
    if (typeof opts === "string") opts = { kind: opts };
    const kind = opts.kind || "info";
    const duration = opts.duration ?? (kind === "bad" ? 6000 : opts.action ? 5000 : 2600);
    if (!stack) { stack = el("div", { className: "toasts" }); stack.setAttribute("role", "status"); stack.setAttribute("aria-live", "polite"); }
    (document.querySelector("dialog[open]") || document.fullscreenElement || document.body).append(stack);
    const note = el("div", { className: `toast ${kind}` });
    note.append(iconEl(TOAST_ICON[kind] || "info"), el("span", { textContent: message }));
    const close = () => { if (note.classList.contains("leaving")) return; note.classList.add("leaving"); setTimeout(() => note.remove(), reduced() ? 0 : 160); };
    if (opts.action) {
      const b = el("button", { type: "button", className: "toast-act", textContent: opts.action.label });
      b.addEventListener("click", (e) => { e.stopPropagation(); opts.action.run(); close(); });
      note.append(b);
    }
    stack.append(note);
    while (stack.children.length > 3) stack.firstChild.remove();
    let t = setTimeout(close, duration);
    note.addEventListener("pointerenter", () => clearTimeout(t)); // reading it keeps it
    note.addEventListener("pointerleave", () => { t = setTimeout(close, 1200); });
    note.addEventListener("click", close);
    if (kind === "bad") play("error");
    return close;
  }
  // Shows a result on the button that caused it, then restores it.
  function confirm(button, text = "Done") {
    if (!button) return;
    clearTimeout(button._kitT);
    button._kitLabel ??= button.innerHTML;
    button.classList.add("is-confirmed");
    button.innerHTML = icon("check") + (text ? `<span>${text}</span>` : "");
    play("confirm");
    button._kitT = setTimeout(() => { button.classList.remove("is-confirmed"); button.innerHTML = button._kitLabel; button._kitLabel = null; }, 1600);
  }
  function busy(button, active) { button?.classList.toggle("is-busy", active); button?.setAttribute("aria-busy", String(active)); }
  let line = null, lineT = 0, loads = 0;
  function progress(active) {
    loads = Math.max(0, loads + (active ? 1 : -1));
    line ||= document.body.appendChild(el("div", { className: "progress-line" }));
    clearTimeout(lineT);
    if (loads) lineT = setTimeout(() => line.classList.add("on"), 140); else line.classList.remove("on");
  }
  // Restarts a one-shot animation class such as "shake" or "press".
  function replay(node, cls) { node?.classList.remove(cls); void node?.offsetWidth; node?.classList.add(cls); }

  /* ---------- range fill and switches ---------- */
  const fill = (r) => { const min = +r.min || 0, max = r.max === "" ? 100 : +r.max; r.style.setProperty("--fill", `${((r.value - min) / (max - min || 1)) * 100}%`); };
  function initControls(scope = document) {
    scope.querySelectorAll("input[type=range]").forEach(fill);
    scope.querySelectorAll(".switch:not([role])").forEach((s) => s.setAttribute("role", "switch"));
  }
  document.addEventListener("input", (e) => { if (e.target.matches?.("input[type=range]")) fill(e.target); });
  document.addEventListener("click", (e) => {
    const s = e.target.closest?.(".switch");
    if (!s || s.disabled || s._kitOwned) return;
    s.setAttribute("aria-checked", s.getAttribute("aria-checked") !== "true");
    play("toggle");
    s.dispatchEvent(new CustomEvent("change", { detail: s.getAttribute("aria-checked") === "true", bubbles: true }));
  });

  /* ---------- theme and sound toggles: one button each, the icon morphs between states ----------
     <button class="icon-btn" data-theme-toggle></button>   sun becomes moon; click flips light and dark
     <button class="icon-btn" data-sound-toggle></button>   waves fold away and a cross draws in
     Until the theme button is used the page follows the system. Kit.toggles() wires new ones.      */
  let maskN = 0;
  const THEME_SVG = () => {
    const id = `kit-moon-${++maskN}`;
    return `<svg class="icon theme-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><mask id="${id}"><rect width="24" height="24" fill="#fff"/>`
      + `<circle class="theme-icon__bite" cx="18" cy="7" r="7" fill="#000"/></mask><g mask="url(#${id})"><circle class="theme-icon__core" cx="12" cy="12" r="5" fill="currentColor" stroke="none"/></g>`
      + `<g class="theme-icon__rays"><path d="M12 2v1.5M12 20.5v1.5M2 12h1.5M20.5 12h1.5M4.9 4.9l1.1 1.1M18 18l1.1 1.1M4.9 19.1l1.1-1.1M18 6l1.1-1.1"/></g></svg>`;
  };
  const SOUND_SVG = '<svg class="icon sound-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 15H4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h2l3.5-4.5a.8.8 0 0 1 1.5.5v14a.8.8 0 0 1-1.5.5L6 15"/>'
    + '<path class="sound-icon__wave" d="M15 8a5 5 0 0 1 0 8"/><path class="sound-icon__wave sound-icon__wave--far" d="M17.7 5a9 9 0 0 1 0 14"/><path class="sound-icon__mute" d="M16 10l4 4m0-4l-4 4"/></svg>';
  function labelToggles() {
    document.querySelectorAll("[data-theme-toggle]").forEach((b) => {
      b.setAttribute("aria-pressed", Theme.dark);
      b.setAttribute("aria-label", "Dark mode");
      b.dataset.tip = (Theme.dark ? "Switch to light" : "Switch to dark") + (b.dataset.key ? ` (${b.dataset.key})` : "");
    });
    document.querySelectorAll("[data-sound-toggle]").forEach((b) => {
      b.setAttribute("aria-pressed", Sound.on);
      b.setAttribute("aria-label", "Sounds");
      b.dataset.tip = (Sound.on ? "Mute sounds" : "Turn on sounds") + (b.dataset.key ? ` (${b.dataset.key})` : "");
    });
  }
  function toggles(scope = document) {
    scope.querySelectorAll("[data-theme-toggle]:not(:has(svg))").forEach((b) => (b.innerHTML = THEME_SVG()));
    scope.querySelectorAll("[data-sound-toggle]:not(:has(svg))").forEach((b) => (b.innerHTML = SOUND_SVG));
    labelToggles();
  }
  const makeToggle = (kind) => { const b = el("button", { type: "button", className: "icon-btn" }); b.setAttribute(`data-${kind}-toggle`, ""); toggles(el("div", {}, b)); return b; };
  document.addEventListener("click", (e) => {
    const t = e.target.closest?.("[data-theme-toggle], [data-sound-toggle]");
    if (!t) return;
    if (t.hasAttribute("data-theme-toggle")) play(Theme.toggle());
    else Sound.toggle();
  });
  Theme.onChange(labelToggles);
  Sound.onChange(labelToggles);
  // keep a tooltip that is showing up to date after a click
  const refreshTip = () => { const tip = document.getElementById("kit-tip"), n = document.querySelector("[aria-describedby=kit-tip]"); if (tip && n && !tip.hidden) { tip.firstChild.textContent = n.dataset.tip.replace(KEY, ""); } };
  Theme.onChange(refreshTip); Sound.onChange(refreshTip);

  /* ---------- settings panel ----------
     Kit.settings({ button, title, groups: [{ title, rows: [row, ...] }], look: true, sound: true })
     A row is { icon, label, then one of:
       seg: { options, value, onChange }          a Segmented control
       range: { min, max, step, value, onInput }  a square slider
       toggle: { value, onChange }                a square switch
       select: { options, value, onChange }       a Dropdown
       el: Node                                   anything else }
     The icon carries the label as its tooltip; text: true shows the label as words too.
     look adds mode, hue and font rows; sound adds a sound switch and volume.            */
  function settings({ button, title = "Settings", groups = [], look = true, sound = true } = {}) {
    const panel = el("section", { className: "settings", hidden: true });
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", title);
    const scrim = el("div", { className: "scrim", hidden: true });
    const closeBtn = el("button", { type: "button", className: "icon-btn sm", title: "Close (Esc)" });
    closeBtn.innerHTML = icon("x");
    panel.append(el("header", { className: "settings-head" }, el("h2", { textContent: title }), closeBtn));
    const all = [...groups];
    if (look) all.push({ title: "Look", rows: lookRows() });
    if (sound) all.push({ title: "Sound", rows: soundRows() });
    for (const g of all) {
      const box = el("div", { className: "set-group" });
      if (g.title) box.append(el("h3", { textContent: g.title }));
      for (const r of g.rows) box.append(row(r));
      panel.append(box);
    }
    document.body.append(scrim, panel);
    adoptTitles(panel); initSegments(panel); initControls(panel);
    let opener = null;
    const api = {
      el: panel,
      get open() { return !panel.hidden; },
      show() {
        if (!panel.hidden) return;
        opener = document.activeElement; panel.hidden = false; scrim.hidden = false;
        button?.setAttribute("aria-expanded", "true"); play("open");
        (panel.querySelector('.set-ctl [tabindex="0"], .set-ctl button, .set-ctl input') || closeBtn).focus({ preventScroll: true });
      },
      hide() {
        if (panel.hidden) return;
        panel.hidden = true; scrim.hidden = true; button?.setAttribute("aria-expanded", "false"); play("close");
        if (opener?.isConnected) opener.focus({ preventScroll: true });
      },
      toggle() { panel.hidden ? api.show() : api.hide(); },
    };
    closeBtn.addEventListener("click", api.hide);
    scrim.addEventListener("click", api.hide);
    panel.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.querySelector(".dd.open")) { e.stopPropagation(); api.hide(); } });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") api.hide(); });
    if (button) { button.setAttribute("aria-haspopup", "dialog"); button.setAttribute("aria-expanded", "false"); button.addEventListener("click", (e) => { e.stopPropagation(); api.toggle(); }); }
    return api;
  }
  function row(r) {
    const line = el("div", { className: "set-row" });
    const ico = el("span", { className: "set-ico" });
    if (r.icon) { ico.innerHTML = icon(r.icon); ico.dataset.tip = r.label; ico.dataset.tipSide = "top"; }
    line.append(ico);
    if (r.text) line.append(el("span", { className: "set-text", textContent: r.label }));
    const ctl = el("div", { className: "set-ctl" });
    if (r.seg) { const host = el("div"); ctl.append(host); new Segmented(host, { ...r.seg, label: r.label }); }
    else if (r.range) {
      const { min = 0, max = 100, step = 1, value = 50, onInput = () => {}, cls = "" } = r.range;
      const inp = el("input", { type: "range", min, max, step, value, className: cls });
      inp.setAttribute("aria-label", r.label);
      inp.addEventListener("input", () => onInput(+inp.value));
      ctl.append(inp);
    } else if (r.toggle) {
      const s = el("button", { type: "button", className: "switch" });
      s._kitOwned = true; s.setAttribute("role", "switch"); s.setAttribute("aria-label", r.label); s.setAttribute("aria-checked", !!r.toggle.value);
      s.addEventListener("click", () => { const v = s.getAttribute("aria-checked") !== "true"; s.setAttribute("aria-checked", v); play("toggle"); r.toggle.onChange?.(v); });
      ctl.append(s);
    } else if (r.select) { const host = el("div"); ctl.append(host); new Dropdown(host, { ...r.select, label: r.label }); }
    else if (r.el) ctl.append(r.el);
    line.append(ctl);
    return line;
  }
  function lookRows() {
    const sw = el("div", { className: "swatches", role: "radiogroup" });
    sw.setAttribute("aria-label", "Theme");
    const paint = () => sw.querySelectorAll(".swatch").forEach((b) => b.setAttribute("aria-checked", +b.dataset.hue === Theme.hue));
    for (const t of THEMES) {
      const b = el("button", { type: "button", className: "swatch", title: t.name });
      b.setAttribute("role", "radio"); b.dataset.hue = t.hue; b.style.setProperty("--sh", t.hue);
      b.addEventListener("click", () => { Theme.fade(() => (Theme.hue = t.hue)); hue.value = t.hue; fill(hue); paint(); play("toggle"); });
      sw.append(b);
    }
    const hue = el("input", { type: "range", min: 0, max: 359, step: 1, value: Theme.hue, className: "hue" });
    hue.setAttribute("aria-label", "Hue");
    hue.addEventListener("input", () => { Theme.hue = +hue.value; paint(); });
    paint();
    Theme.onChange(paint); // stays right when the app changes the theme elsewhere
    return [
      { label: "Light or dark", text: true, el: makeToggle("theme") },
      { icon: "palette", label: "Theme", el: sw },
      { icon: "hue", label: "Hue", el: hue },
      { icon: "type", label: "Font", seg: { options: FONTS, value: Theme.font, onChange: (v) => (Theme.font = v) } },
      { icon: "motion", label: "Playful icon motion", toggle: { value: Theme.motion !== "calm", onChange: (v) => (Theme.motion = v ? "lively" : "calm") } },
    ];
  }
  function soundRows() {
    return [
      { label: "Sounds", text: true, el: makeToggle("sound") },
      { icon: "volume-low", label: "Volume", range: { min: 0, max: 100, value: Math.round(Sound.volume * 100), onInput: (v) => { Sound.volume = v / 100; } } },
    ];
  }

  /* ---------- start ---------- */
  function init(scope = document) { hydrateIcons(scope); toggles(scope); adoptTitles(scope); initSegments(scope); initControls(scope); }
  ready(() => { init(); initTooltips(); });

  window.Kit = {
    app: APP, icon, iconEl, ICONS, hydrateIcons, init, initSegments,
    Theme, Sound, play, Segmented, Dropdown, settings, toggles,
    toast, confirm, busy, progress, replay,
  };
})();
