import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";

async function diagnose(target: string, dir: string) {
  const proc = Bun.spawn([process.execPath, "src/diagnose.ts", target], {
    env: { UNIX_SOCKET: join(dir, "addon.sock"), CACHE_DIR: dir },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [code, out, err] = await Promise.all([proc.exited, proc.stdout.text(), proc.stderr.text()]);
  return { code, out, err };
}

test("Actions check the local addon and report only status and cache space", async () => {
  const dir = await mkdtemp("/tmp/addon-");
  const paths: string[] = [];
  const server = Bun.serve({
    unix: join(dir, "addon.sock"),
    fetch(request) {
      const path = new URL(request.url).pathname;
      paths.push(path);
      if (path === "/configure") return new Response(Bun.file("src/configure.html"));
      return Response.json({
        id: "community.subtitle-translator",
        resources: ["subtitles"],
        types: ["movie"],
        behaviorHints: { configurable: true, configurationRequired: true },
        extra: "private",
      }, { headers: { "Access-Control-Allow-Origin": "*" } });
    },
  });
  try {
    for (const target of ["manifest", "configure"]) {
      expect(await diagnose(target, dir)).toEqual({ code: 0, out: JSON.stringify({ target, status: 200 }) + "\n", err: "" });
    }
    const cache = await diagnose("cache", dir);
    expect(cache.code).toBe(0);
    expect(JSON.parse(cache.out)).toEqual({ target: "cache", availableBytes: expect.any(Number), capacityBytes: expect.any(Number) });
    expect((await diagnose("/api/options", dir)).code).toBe(1);
    expect(paths).toEqual(["/manifest.json", "/configure"]);
  } finally {
    await server.stop(true);
    await rm(dir, { recursive: true });
  }
});

test("a wrong manifest, redirect or dead socket fails without logging the response or path", async () => {
  const dir = await mkdtemp("/tmp/addon-");
  const server = Bun.serve({
    unix: join(dir, "addon.sock"),
    fetch: (request) => new URL(request.url).pathname === "/configure"
      ? Response.redirect("/private")
      : Response.json({ id: "private" }, { headers: { "Access-Control-Allow-Origin": "*" } }),
  });
  const failure = (message: string) => ({ code: 1, out: "", err: message + "\n" });
  try {
    expect(await diagnose("manifest", dir)).toEqual(failure("Invalid subtitle manifest"));
    expect(await diagnose("configure", dir)).toEqual(failure("Addon returned HTTP 302"));
  } finally {
    await server.stop(true);
    await rm(dir, { recursive: true });
  }
  expect(await diagnose("manifest", dir)).toEqual(failure("Cannot reach the addon socket"));
});
