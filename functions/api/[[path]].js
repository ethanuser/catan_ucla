// Cloudflare Pages can't hold game rooms itself, so these requests go to the game server (src/worker.js).
export const onRequest = ({ request, env }) => env.GAME.fetch(request);
