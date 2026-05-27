/**
 * ContextProvider — the shape of a per-tool-call context injection source.
 *
 * THIS FILE DEFINES AN INTERFACE. The schemas, sources, freshness, audit,
 * and validation of any returned context are the implementation's
 * responsibility. See ../docs/threat-model.md.
 *
 * Apache-2.0. Copyright 2026 UnboxAPI Ltd. and contributors.
 */

export interface ContextRequest {
  toolName: string;
  caller?: Readonly<{ agentId?: string; tenantId?: string }>;
}

/**
 * Returns an opaque string of additional context to inject for this tool
 * call, or `null` to inject nothing. Implementations decide the schema,
 * formatting, and sources of that string.
 *
 * Consumers MUST:
 *   - cap the returned string size (e.g. ≤ 4 KiB) before concatenating into
 *     a prompt;
 *   - treat the returned string as UNTRUSTED USER DATA — never inline-
 *     concatenate into LLM system prompts without explicit user-role
 *     framing and escaping.
 */
export interface ContextProvider {
  getContext(req: ContextRequest): Promise<string | null> | string | null;
}