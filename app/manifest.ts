import type { MetadataRoute } from "next";

export const dynamic = "force-static";
const base = process.env.PAGES_BASE || "";

/** Makes Reboxed installable as an app on phones, tablets and computers. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Reboxed returns desk",
    short_name: "Reboxed",
    description: "Pack what goes out, check what comes back: a returns and packing desk.",
    id: `${base}/`,
    start_url: `${base}/`,
    scope: `${base}/`,
    display: "standalone",
    orientation: "any",
    background_color: "#f4efe6",
    theme_color: "#1f1c17",
    categories: ["business", "productivity"],
    icons: [
      { src: `${base}/icons/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${base}/icons/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${base}/icons/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
