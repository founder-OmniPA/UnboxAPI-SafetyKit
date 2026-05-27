# UnboxAPI SafetyKit — Interface Spec (language-agnostic)

This document defines the **contract** for a SafetyHook and a
ContextProvider, independent of any specific programming language. The
TypeScript declaration files in `interface/` are a binding of this contract;
implementations in other languages should follow the same shape.

## SafetyHook

A SafetyHook is invoked by an agent runtime around every tool call.

### Inputs

- `toolName: string` — logical name of the tool being called. Typically
  snake_case.
- `args: map<string, opaque>` — tool arguments. **Untrusted.**
- `caller: optional { agentId?, tenantId? }` — caller identity.
- `metadata: optional map<string, opaque>` — implementation-defined
  free-form metadata. **NOT a security boundary.**

### Outputs

A `HookOutcome`:

- `allowed: boolean` (REQUIRED). `false` MUST cause the runtime to abort
  the tool call.
- `reason: optional string` — short, log-suitable. **Untrusted on emit.**
- `sanitizedArgs: optional map<string, opaque>` — replaces `args` if
  returned from a `before` hook. Ignored on `after`.

### Hook lifecycle

| Phase    | Required | Receives                          | Effect                                 |
|----------|----------|-----------------------------------|----------------------------------------|
| `before` | yes      | `ctx`                             | Approve / deny / sanitise before call. |
| `after`  | no       | `ctx`, `response`                 | Approve / deny / redact after call.    |

### Runtime obligations

A runtime that hosts hooks MUST:

1. Treat `allowed: false` from any hook as final and abort the call.
2. Apply a hard timeout to each hook invocation. 250 ms is a suggested
   starting point.
3. Surface hook errors as `allowed: false` with a stable failure mode (fail
   closed by default, not fail open).
4. Not concatenate `reason` strings into LLM system prompts without
   user-role framing and escaping.
5. Audit-log every hook outcome. The hook interface does not provide an
   audit log; the runtime owns this.

## ContextProvider

A ContextProvider is invoked by an agent runtime to fetch per-tool-call
context to inject into the prompt.

### Inputs

- `toolName: string`
- `caller: optional { agentId?, tenantId? }`

### Output

- A string (the context to inject) or `null` (inject nothing).

### Consumer obligations

A runtime that consumes a ContextProvider MUST:

1. Cap the returned string size before concatenating into a prompt. 4 KiB
   is a suggested starting point.
2. Treat the returned string as UNTRUSTED USER DATA. Never inline-
   concatenate into LLM system prompts; use bounded user-role framing.
3. Apply its own freshness / staleness policy. The interface does not
   require providers to be transactional or strongly consistent.

## What this spec does NOT define

- The *content* of any rule, schema, or context payload.
- The validation strategy applied to `args`.
- Audit-log integrity guarantees.
- Prompt-injection defences.
- EU AI Act disclosure wrappers.
- Multi-tenant isolation models.

These are implementation concerns. The proprietary UnboxAPI runtime ships
its own answers to each; consumers who roll their own must answer them
independently.

## Versioning

This spec is **v0.1.0**. The shape of `SafetyHook`, `HookOutcome`,
`ToolCallContext`, `ContextProvider`, and `ContextRequest` is stable for
v0.x. Breaking changes will bump the minor version pre-1.0 and the major
version post-1.0.
