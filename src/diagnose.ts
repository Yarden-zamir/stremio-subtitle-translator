import { statfs } from "node:fs/promises";
import { z } from "zod";

const manifest = z.object({
  id: z.literal("community.subtitle-translator"),
  resources: z.array(z.string()).refine((resources) => resources.includes("subtitles")),
  types: z.array(z.string()).nonempty(),
  behaviorHints: z.object({ configurable: z.literal(true), configurationRequired: z.literal(true) }),
});

// Only fixed messages go into the Job log. Errors can include paths or response bodies.
function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function check(target: string | undefined) {
  if (target === "cache") {
    const dir = process.env.CACHE_DIR;
    if (!dir) fail("CACHE_DIR is unset");
    const { bsize, blocks, bavail } = await statfs(dir).catch(() => fail("Cannot read cache capacity"));
    if (!bavail) fail("Cache filesystem is full");
    return { target, availableBytes: bsize * bavail, capacityBytes: bsize * blocks };
  }

  const unix = process.env.UNIX_SOCKET;
  if (target !== "manifest" && target !== "configure") fail("Unknown diagnostic");
  if (!unix) fail("UNIX_SOCKET is unset");
  const path = target === "manifest" ? "/manifest.json" : "/configure";
  const response = await fetch(`http://localhost${path}`, {
    unix,
    redirect: "manual",
    signal: AbortSignal.timeout(5_000),
  }).catch(() => fail("Cannot reach the addon socket"));
  if (response.status !== 200) fail(`Addon returned HTTP ${response.status}`);
  if (target === "manifest") {
    const body = await response.json().catch(() => null);
    if (!manifest.safeParse(body).success) fail("Invalid subtitle manifest");
    if (response.headers.get("access-control-allow-origin") !== "*") fail("Manifest lacks public CORS");
  } else {
    const html = await response.text().catch(() => "");
    if (!html.includes('id="install"')) fail("Install button is absent");
  }
  return { target, status: response.status };
}

console.log(JSON.stringify(await check(Bun.argv[2])));
