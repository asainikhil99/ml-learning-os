import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base must match the GitHub repo name for GitHub Pages.
// If you rename the repo, change this to "/<your-repo-name>/".
export default defineConfig({
  plugins: [react()],
  base: "/ml-learning-os/",
});
