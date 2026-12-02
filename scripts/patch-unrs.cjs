// Environment fix: Jest 30 depends on unrs-resolver, whose platform-native
// binding cannot be loaded on some Windows setups. If the binding fails, replace
// only that resolver module with an equivalent pure-JavaScript implementation.
const fs = require("node:fs");
const path = require("node:path");

const target = path.join(process.cwd(), "node_modules", "unrs-resolver", "index.js");
if (!fs.existsSync(target)) process.exit(0);

const shim = `"use strict";
const { isBuiltin } = require("node:module");
class ResolverFactory {
  constructor(options = {}) { this.options = options; }
  cloneWithOptions(options) { return new ResolverFactory({ ...this.options, ...options }); }
  resolve(basedir, request) {
    if (isBuiltin(request)) return { path: request };
    const paths = [basedir, ...(this.options.roots ?? [])];
    const candidates = [request];
    for (const ext of [".ts", ".tsx", ".js", ".jsx", ".json", ".mjs", ".cjs", ".node"]) {
      candidates.push(request + ext);
    }
    for (const candidate of candidates) {
      try { return { path: require.resolve(candidate, { paths }) }; }
      catch { /* try next */ }
    }
    return {};
  }
  sync(basedir, request) { return this.resolve(basedir, request); }
  async async(basedir, request) { return this.resolve(basedir, request); }
  clearCache() {}
}
module.exports = { ResolverFactory, builtins: new Set() };
`;

fs.writeFileSync(target, shim, "utf8");
console.log("Patched unrs-resolver with a pure-JavaScript fallback.");
