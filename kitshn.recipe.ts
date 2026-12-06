import { compose, defineApp } from "kitshn";

// kitshn v3: a public Compose app on a machine labelled "docker".
// Stremio fetches the addon without a login, so the card sits in a Room open to everyone on the kitshn map. Pull
// request previews stay private.
export default defineApp(
  compose({
    hostname: "stremio-subtitles",
    previews: true,
  }),
);
