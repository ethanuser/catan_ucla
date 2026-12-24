// The site password. Everything except plain files (public/_routes.json) passes through here: people who have signed
// in carry a signed cookie, everyone else gets the sign-in page. Set two secrets on the Pages project:
// SITE_PASSWORD, and SESSION_SECRET (a long random string). "npm run dev" has no password.
const COOKIE = "__Host-westwood", AGE = 180 * 86400; // six months on each device
const encoder = new TextEncoder();
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function sign(text, secret) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(text)));
}
function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
const tidy = (s) => String(s || "").trim().toLowerCase(); // capitals and stray spaces don't matter
const headers = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

const page = (error = "") => `<!doctype html>
<html lang="en" data-hue="245">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Westwood</title>
<meta name="theme-color" content="#0b2a4a">
<meta property="og:title" content="Westwood"><meta property="og:description" content="Settle the campus. Trade swipes for coffee. Blame the Trojan.">
<link rel="icon" href="/img/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/vendor/ui-kit/kit.css">
<script src="/vendor/ui-kit/kit.js" data-app="westwood"></script>
<link rel="stylesheet" href="/css/style.css">
</head>
<body>
<div class="home" id="app">
  <main class="home-main">
    <div class="home-title"><h1>Westwood</h1><p>Settle the campus. Trade swipes for coffee. Blame the Trojan.</p></div>
    <form class="home-card panel" method="post" action="/__login">
      <input class="input" name="password" type="password" placeholder="Password" aria-label="Password" autocomplete="current-password" required autofocus>
      <button class="btn primary big" type="submit">Enter</button>
      <p class="muted" role="alert"${error ? "" : " hidden"}>${error || "That's not it. Try again."}</p>
    </form>
  </main>
</div>
<script>
  // Signing in without leaving the page keeps the room code at the end of an invite link.
  document.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const box = e.target.password, note = document.querySelector("[role=alert]");
    const r = await fetch("/__login", { method: "POST", body: new URLSearchParams({ password: box.value }) }).catch(() => null);
    if (r?.ok) return location.reload();
    note.textContent = r ? "That's not it. Try again." : "Couldn't reach the server. Try again.";
    note.hidden = false;
    window.Kit?.replay(box, "shake");
    box.select();
  });
</script>
</body>
</html>`;

export async function onRequest({ request, env, next }) {
  const { SITE_PASSWORD: password, SESSION_SECRET: secret } = env;
  if (!password || !secret) return new Response("The site password is not set up yet.", { status: 503, headers });
  const url = new URL(request.url), now = Math.floor(Date.now() / 1000);
  const seal = (until) => sign(`${until}:${tidy(password)}`, secret); // a new password signs everyone out
  if (url.pathname === "/__login" && request.method === "POST") {
    if (request.headers.get("Origin") !== url.origin) return new Response("Forbidden", { status: 403, headers });
    if (Number(request.headers.get("Content-Length") || 0) > 4096) return new Response("Too large", { status: 413, headers });
    const tried = new URLSearchParams(await request.text()).get("password");
    if (!same(await sign(tidy(tried), secret), await sign(tidy(password), secret))) return new Response(page("That's not it. Try again."), { status: 401, headers });
    const until = String(now + AGE);
    // Lax, so someone who is signed in can open an invite link straight from a chat.
    return new Response(null, { status: 303, headers: { ...headers, Location: "/", "Set-Cookie": `${COOKIE}=${until}.${await seal(until)}; Path=/; Max-Age=${AGE}; HttpOnly; Secure; SameSite=Lax` } });
  }
  const saved = (request.headers.get("Cookie") || "").split(";").map((s) => s.trim()).find((s) => s.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1) || "";
  const [until, seen = ""] = saved.split(".");
  if (/^\d+$/.test(until) && Number(until) > now && same(seen, await seal(until))) return next();
  if (/^\/(api|ws)\//.test(url.pathname)) return new Response("Password required.", { status: 401, headers });
  return new Response(page(), { status: 401, headers });
}
