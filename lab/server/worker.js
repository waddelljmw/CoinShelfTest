// Same server as a stand-alone Cloudflare Worker (the other way to run it; see README.md).
import { handle } from "./handle.js";
export default { fetch: (request, env) => handle(request, env) };
