/**
 * Node 25 removed `SlowBuffer`. The firebase-admin JWT stack still loads
 * `buffer-equal-constant-time`, which reads `SlowBuffer.prototype` at import
 * time and crashes 42 sign-in. Alias it to Buffer before that package loads.
 *
 * Must mutate the CommonJS `buffer` export object that that package `require`s,
 * so this file intentionally uses `require`.
 */
// oxlint-disable-next-line typescript/no-require-imports, typescript/no-var-requires -- CJS interop for SlowBuffer polyfill
const bufferModule = require("buffer") as {
  Buffer: typeof Buffer;
  SlowBuffer?: typeof Buffer;
};

bufferModule.SlowBuffer ??= bufferModule.Buffer;
