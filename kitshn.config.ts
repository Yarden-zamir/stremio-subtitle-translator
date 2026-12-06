import { defineApp } from "kitshn";

// kitshn v3: a public Compose app on a machine labelled "docker".
// Stremio fetches the addon without a login, so the card sits in a Room open to everyone on the kitshn map. Pull
// request previews stay private.
export default defineApp({
  compose: { file: "compose.yaml", hostname: "stremio-subtitles.yarden-zamir.com", runsOn: ["docker"] },
  previews: { hostname: "stremio-subtitle-translator-pr-{pr}.yarden-zamir.com" },
});
