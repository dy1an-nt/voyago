import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

// TODO: update entries as pages get added/restructured.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        destination: fileURLToPath(new URL("./Destination.html", import.meta.url)),
        itinerary: fileURLToPath(new URL("./Itinerary.html", import.meta.url)),
        loading: fileURLToPath(new URL("./Loading.html", import.meta.url)),
        currency: fileURLToPath(new URL("./Currency.html", import.meta.url)),
      },
    },
  },
});