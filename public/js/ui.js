// Small helpers for building the page.
const { Kit } = window;

export const $ = (sel, root = document) => root.querySelector(sel);
export const icon = (name) => Kit.icon(name);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const listen = (el, type, fn) => { // one listener per type, so paint() can swap what it does
  el._on ??= {};
  if (!(type in el._on)) el.addEventListener(type, (e) => el._on[type]?.(e));
  el._on[type] = fn;
};
const flat = (kids) => kids.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false);

// h("button.btn", { onclick }, "text", node, [nodes])
export function h(tag, props = {}, ...kids) {
  const [name, ...classes] = tag.split(".");
  const el = document.createElement(name || "div");
  if (classes.length) el.className = classes.join(" ");
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "html") el.innerHTML = v;
    else if (k === "style" && typeof v === "object") for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k.startsWith("on")) listen(el, k.slice(2), v);
    else if (k === "class") el.className += " " + v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...flat(kids));
  return el;
}

// Make el hold these children, but keep and update the ones already there, so nothing blinks, replays its
// entrance or loses focus. Give children that come and go a data-k, and they are matched by that.
export function paint(el, ...kids) {
  const old = [...el.childNodes], key = (n) => n.dataset?.k, loose = old.filter((n) => !key(n));
  const keyed = new Map(old.filter(key).map((n) => [key(n), n]));
  const now = flat(kids).map((x) => {
    const n = x instanceof Node ? x : document.createTextNode(x), was = key(n) ? keyed.get(key(n)) : loose.shift();
    if (was?.nodeName !== n.nodeName) return n;
    patch(was, n);
    return was;
  });
  for (const n of old) if (!now.includes(n)) n.remove();
  now.forEach((n, i) => { if (el.childNodes[i] !== n) el.insertBefore(n, el.childNodes[i] || null); });
}
function patch(was, n) {
  if (n.nodeType !== 1) { if (was.nodeValue !== n.nodeValue) was.nodeValue = n.nodeValue; return; }
  const title = n.getAttribute("title"), same = title !== null && !was.hasAttribute("title") && was.dataset.tip === title; // the kit moves title to data-tip
  for (const { name } of [...was.attributes]) {
    if (n.hasAttribute(name) || name === "aria-describedby" || (same && (name === "data-tip" || name === "aria-label"))) continue;
    was.removeAttribute(name);
  }
  for (const { name, value } of n.attributes) if (!(same && name === "title") && was.getAttribute(name) !== value) was.setAttribute(name, value);
  for (const type of new Set([...Object.keys(was._on || {}), ...Object.keys(n._on || {})])) listen(was, type, n._on?.[type]);
  paint(was, ...n.childNodes);
}
export const ico = (name, props = {}) => h("span.ico", { ...props, html: icon(name) });

// A modal sheet. Escape, the cross or a click outside closes it unless it must be answered.
export function dialog({ title, body, foot, must = false, cls = "", onClose }) {
  const back = h("div.modal", { class: cls });
  const last = document.activeElement;
  const close = () => {
    if (!back.isConnected) return;
    back.remove();
    document.removeEventListener("keydown", key, true);
    onClose?.();
    last?.focus?.({ preventScroll: true });
  };
  const key = (e) => {
    if (e.key === "Escape" && !must) { e.stopPropagation(); close(); }
    if (e.key === "Tab") { // keep focus inside
      const f = [...back.querySelectorAll("button:not(:disabled), input, a[href]")];
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
    }
  };
  const box = h("div.modal-box.panel", { role: "dialog", "aria-modal": "true", "aria-label": title, tabindex: "-1" },
    h("header.modal-head", {}, h("h2", {}, title), !must && h("button.icon-btn.sm", { title: "Close (Esc)", onclick: close, html: icon("x") })),
    h("div.modal-body", {}, body), foot && h("footer.modal-foot", {}, foot));
  back.append(box);
  back.addEventListener("pointerdown", (e) => { if (e.target === back && !must) close(); });
  document.addEventListener("keydown", key, true);
  document.body.append(back);
  box.focus({ preventScroll: true });
  return { close, box, back };
}

export const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
