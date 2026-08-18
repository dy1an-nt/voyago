import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// One entry: index.html loads src/main.jsx and React Router owns every route
// below it. This used to auto-discover every .html in the project because the
// legacy multi-page site was built alongside the SPA; those pages are gone.
export default defineConfig({
  plugins: [react()],
});
