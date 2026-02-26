import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// IMPORTANTE (GitHub Pages):
// Si tu repo se llama "LivequizV1" -> base: "/LivequizV1/"
// Si se llama distinto, cambia este valor.
export default defineConfig({
  plugins: [react()],
  base: "/LivequizV1/"
});
