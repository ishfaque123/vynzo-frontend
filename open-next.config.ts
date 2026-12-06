// Speed fix (2026-12-06, step 1a): the Next.js Data Cache needs a real
// backend on Cloudflare Workers. With the default config (no overrides)
// @opennextjs/cloudflare 1.20.6 resolves the incremental cache to
// "dummy", so `fetch(..., { next: { revalidate: 60 } })` would silently
// NOT cache across requests — the guest-feed API wait would stay on the
// critical path. The R2 incremental cache below makes time-based
// revalidation work. It needs the NEXT_INC_CACHE_R2_BUCKET binding
// (wrangler.jsonc) and the bucket `vynzo-frontend-opennext-cache` must
// exist BEFORE deploy:
//   npx wrangler r2 bucket create vynzo-frontend-opennext-cache
// (one-time, free tier; NOT created yet — see the push package.)
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";

export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
});
