import { defineConfig, PluginOption } from "vite";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const plugins: PluginOption[] = [];

  try {
    const { enterProdPlugin, enterDevPlugin } = require('vite-plugin-enter-dev');
    plugins.push(...enterProdPlugin());
    if (mode === 'development') {
      plugins.push(...enterDevPlugin());
    }
  } catch {
    // Optional plugin not installed; continue without it.
  }

  return {
    server: {
      host: "::",
      port: 8080,
    },
    plugins: plugins.filter(Boolean) as PluginOption[],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    base: '/',
    build: {
      outDir: 'dist',
    }
  };
});