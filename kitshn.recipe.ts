import { action, compose, defineApp, param } from "kitshn";

// kitshn v3: a public Compose app on a machine labelled "docker".
// Stremio fetches the addon without a login, so the card sits in a Room open to everyone on the kitshn map. Pull
// request previews stay private.
export default defineApp(
  compose({
    hostname: "stremio-subtitles",
    previews: true,
    actions: {
      health: action({
        title: "Check the subtitle manifest",
        level: "use",
        service: "app",
        timeoutMs: 10_000,
        run: () => ["bun", "src/diagnose.ts", "manifest"],
      }),
      diagnose: action({
        title: "Check the install page or cache space",
        level: "control",
        service: "app",
        timeoutMs: 10_000,
        params: { target: param.oneOf(["configure", "cache"]) },
        run: ({ target }) => ["bun", "src/diagnose.ts", String(target)],
      }),
    },
  }),
);
