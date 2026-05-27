/**
 * logging-passthrough — illustrative SafetyHook implementation.
 *
 * ============================================================================
 *  ⚠️  NOT A PRODUCTION SAFETY CONTROL.
 *
 *  This hook ALLOWS EVERY CALL and writes the call signature to stdout.
 *  It performs no validation, no spend caps, no authorization checks, no
 *  prompt-injection defence, no audit-log integrity, and no PII redaction.
 *
 *  It exists to show the shape of the SafetyHook interface.
 *
 *  DO NOT DEPLOY THIS FILE INTO AN AGENT PIPELINE THAT REQUIRES A SAFETY
 *  LAYER. If you do, you have no safety layer.
 * ============================================================================
 *
 * Apache-2.0. Copyright 2026 UnboxAPI Ltd. and contributors.
 */

import type { SafetyHook } from "../interface/safety-hook";

// Self-warn on import so a casual `import { loggingPassthrough }` in a real
// app surfaces the disclaimer at boot. The warning is emitted exactly once
// at module-load time.
if (typeof process !== "undefined" && process.stderr && typeof process.stderr.write === "function") {
  process.stderr.write(
    "[UnboxAPI-SafetyKit] WARNING: loggingPassthrough is illustrative only. " +
      "It is NOT a production safety control. See README.md.
",
  );
}

export const loggingPassthrough: SafetyHook = {
  before(ctx) {
    // eslint-disable-next-line no-console
    console.log(
      `[safetykit] before tool=${ctx.toolName} args_keys=${Object.keys(ctx.args).join(",")}`,
    );
    return { allowed: true };
  },
  after(ctx, _response) {
    // eslint-disable-next-line no-console
    console.log(`[safetykit] after tool=${ctx.toolName}`);
    return { allowed: true };
  },
};