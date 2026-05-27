/**
 * SafetyHook — the shape of a before/after veto hook around a tool call.
 *
 * THIS FILE DEFINES AN INTERFACE. It does not implement a safety control.
 * Implementations are responsible for their own correctness, threat model,
 * and audit trail. See ../docs/threat-model.md.
 *
 * Apache-2.0. Copyright 2026 UnboxAPI Ltd. and contributors.
 */

/**
 * The context object handed to every hook invocation.
 *
 * `args` is read-only at the type level. Implementations that need to
 * mutate must return a `sanitizedArgs` in the HookOutcome; the runtime
 * is then expected to call the downstream tool with those sanitized args.
 */
export interface ToolCallContext {
  /** Logical tool name (typically snake_case, e.g. "order_pizza"). */
  toolName: string;
  /** Tool arguments as resolved by the agent runtime. Treat as untrusted. */
  args: Readonly<Record<string, unknown>>;
  /** Optional caller identity. Free-form; runtime decides the shape. */
  caller?: Readonly<{ agentId?: string; tenantId?: string }>;
  /** Free-form implementation metadata. NOT a security boundary. */
  metadata?: Readonly<Record<string, unknown>>;
}

/**
 * The outcome of a single hook invocation.
 *
 * - `allowed: false` MUST cause the runtime to abort the tool call.
 * - `allowed: true` permits the call. The runtime MAY call subsequent
 *   hooks; an `allowed: false` from any hook is final.
 * - `sanitizedArgs` is consumed only on a `before` hook; ignored on `after`.
 * - `reason` is a short string suitable for logs and for surfacing to a
 *   downstream policy layer. Treat as untrusted user data when emitting.
 */
export interface HookOutcome {
  allowed: boolean;
  reason?: string;
  sanitizedArgs?: Record<string, unknown>;
}

/**
 * The hook interface. Implementations decide whether to run synchronously or
 * asynchronously. The agent runtime MUST time-bound each invocation; a
 * misbehaving hook implementation must not stall the tool surface. A 250 ms
 * hard timeout is suggested as a starting point; consumers tune for their
 * own latency budget.
 */
export interface SafetyHook {
  /** Called before the underlying tool executes. */
  before(ctx: ToolCallContext): Promise<HookOutcome> | HookOutcome;
  /**
   * Called after the tool executes (if `before` allowed). Implementations
   * MAY veto the response (e.g. to redact PII from a tool response).
   */
  after?(
    ctx: ToolCallContext,
    response: Readonly<unknown>,
  ): Promise<HookOutcome> | HookOutcome;
}
