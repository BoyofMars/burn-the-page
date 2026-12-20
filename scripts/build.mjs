// Build script: bundles the extension (content script, service worker, popup,
// options) into dist/extension and the in-page demo engine into site/assets.
//
//   npm run build        one-off production build
//   npm run dev          rebuild on change
import * as esbuild from "esbuild";
import { cp, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const watch = process.argv.includes("--watch");
const out = path.join(root, "dist", "extension");

// @openuidev/react-lang can auto-mount a dev-only devtools widget that is
// fetched from a CDN. Extensions must not load remote code, so we swap the
// package for an inert stub at bundle time.
const stubDevtools = {
  name: "stub-openui-devtools",
  setup(build) {
    build.onResolve({ filter: /^@openuidev\/devtools$/ }, () => ({
      path: "openui-devtools-stub",
      namespace: "stub",
    }));
    build.onLoad({ filter: /.*/, namespace: "stub" }, () => ({
      contents:
        "export const OpenUIDevtools = () => null;\n" +
        "export function mountOpenUIDevtoolsFromCdn() { return () => {}; }\n",
      loader: "js",
    }));
  },
};

const common = {
  bundle: true,
  minify: !watch,
  sourcemap: watch ? "inline" : false,
  target: ["chrome114"],
  jsx: "automatic",
  loader: { ".js": "jsx" },
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "none",
  logLevel: "info",
  plugins: [stubDevtools],
};

const builds = [
  { entryPoints: ["src/extension/content.jsx"], outfile: path.join(out, "content.js"), format: "iife" },
  { entryPoints: ["src/extension/background.js"], outfile: path.join(out, "background.js"), format: "esm" },
  { entryPoints: ["src/extension/popup/popup.js"], outfile: path.join(out, "popup.js"), format: "iife" },
  { entryPoints: ["src/extension/options/options.js"], outfile: path.join(out, "options.js"), format: "iife" },
  { entryPoints: ["src/site/try.jsx"], outfile: path.join(root, "site", "assets", "burn.js"), format: "iife" },
];

async function copyStatic() {
  await mkdir(out, { recursive: true });
  const files = [
    ["src/extension/manifest.json", "manifest.json"],
    ["src/extension/popup/popup.html", "popup.html"],
    ["src/extension/popup/popup.css", "popup.css"],
    ["src/extension/options/options.html", "options.html"],
    ["src/extension/options/options.css", "options.css"],
  ];
  for (const [from, to] of files) await cp(path.join(root, from), path.join(out, to));
  const icons = path.join(root, "src", "extension", "icons");
  if (existsSync(icons)) await cp(icons, path.join(out, "icons"), { recursive: true });
}

process.chdir(root);
await rm(out, { recursive: true, force: true });
await copyStatic();

if (watch) {
  const contexts = await Promise.all(builds.map((b) => esbuild.context({ ...common, ...b })));
  await Promise.all(contexts.map((c) => c.watch()));
  console.log("Watching for changes… (static files are copied once; restart to recopy)");
} else {
  await Promise.all(builds.map((b) => esbuild.build({ ...common, ...b })));
  console.log(`\nExtension ready in ${path.relative(root, out)} — load it via chrome://extensions → Load unpacked.`);
}
