import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL(".", import.meta.url));

// Directories (relative to this file) that hold buildable pages.
const PAGE_DIRS = [".", "Info_html"];

// Every .html page is a build entry. These are discovered rather than
// hand-listed: the previous hand-maintained list silently fell behind as pages
// were added, so most of the site was missing from `npm run build` output.
function htmlEntries() {
  const entries = {};
  for (const dir of PAGE_DIRS) {
    for (const file of readdirSync(path.join(root, dir))) {
      if (!file.endsWith(".html")) continue;
      // "./Home.html" -> "Home", "Info_html/FAQ.html" -> "Info_html/FAQ"
      const name = path.posix.join(dir === "." ? "" : dir, path.basename(file, ".html"));
      entries[name] = path.join(root, dir, file);
    }
  }
  return entries;
}

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: htmlEntries(),
    },
  },
});
