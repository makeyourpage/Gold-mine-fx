import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  // GitHub Pages serves a project site from /<repo-name>/
  base: process.env["BASE_PATH"] || "/",
  plugins: [tsconfigPaths(), tailwindcss(), react()],
});
