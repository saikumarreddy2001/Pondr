const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// ---------------------------------------------------------------------------
// Web-bundler fix for "Uncaught SyntaxError: Cannot use 'import.meta' outside
// a module" (white screen on `npm run web` / `expo export --platform web`).
//
// Root cause: starting in Expo SDK 54, Metro enables `unstable_enablePackageExports`
// by default. Several packages — notably `zustand@4` — ship ESM `.mjs` files
// under their package.json `"exports"."import"` condition that contain top-level
// `import.meta`. Metro serves the web bundle as a classic script (not
// type="module") and does NOT transform `import.meta`, so the browser throws a
// SyntaxError at load time and React never mounts.
//
// The fix is to constrain the condition names Metro uses when resolving package
// exports so that the ESM `"import"` condition is NOT matched. The list below
// resolves zustand (and any other dual-published package) through its
// `"react-native"` / `"browser"` / `"default"` condition, all of which point at
// CommonJS files with no `import.meta`. Native builds continue to pick the
// `"react-native"` condition exactly as they did before.
// ---------------------------------------------------------------------------
config.resolver.unstable_enablePackageExports = true;
config.resolver.unstable_conditionNames = ["browser", "require", "react-native"];

module.exports = config;
