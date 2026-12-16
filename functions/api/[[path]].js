// Cloudflare Pages Function: serves /api/* on the same address as the app. All the work is in server/handle.js.
import { handle } from "../../server/handle.js";
export const onRequest = (ctx) => handle(ctx.request, ctx.env);
