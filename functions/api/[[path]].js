// Cloudflare Pages Function: serves /api/* on the lab site itself (same address, same lock as the lab).
// All the work is in lab/server/handle.js. GitHub Pages (the real app) ignores this folder's code.
import { handle } from "../../lab/server/handle.js";
export const onRequest = (ctx) => handle(ctx.request, ctx.env);
