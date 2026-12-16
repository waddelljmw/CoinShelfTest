// Cloudflare Pages only: runs before every request on the Cloudflare address (pages, files and /api).
// GitHub Pages (the old address) never runs this folder, so the same repo works there unchanged.
import { gate } from "../gate/gate.js";

export async function onRequest(ctx) {
  const blocked = await gate(ctx.request, ctx.env);
  if (blocked) return blocked;
  const res = await ctx.next();
  const out = new Response(res.body, res);
  out.headers.set("X-Robots-Tag", "noindex"); // keep search engines off the private copy
  return out;
}
