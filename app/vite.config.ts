import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
// @ts-expect-error type error without @types/node package
import process from "node:process";
import { contentSecurityPolicy, targetOf } from "./src/lib/csp";
const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
/** Puts the Content-Security-Policy into index.html for builds only (the dev server needs eval and a websocket). */
function csp(mode: string): Plugin {
  return {
    name: "metamorph-csp",
    apply: "build",
    transformIndexHtml(html) {
      const apiUrl = loadEnv(mode, process.cwd(), "VITE_").VITE_API_URL ?? "";
      const policy = contentSecurityPolicy(targetOf(mode), apiUrl);
      return html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), csp(mode)],

  // What is shown at the bottom of the You tab, so a deploy is visible: the version from package.json, and the
  // commit CI built from (GitHub Actions sets GITHUB_SHA; a build on a laptop has none and says so).
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? "0.0.0"),
    __BUILD_COMMIT__: JSON.stringify(process.env.GITHUB_SHA?.slice(0, 7) ?? ""),
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
