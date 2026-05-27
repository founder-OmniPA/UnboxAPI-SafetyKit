# UnboxAPI-SafetyKit — Threat Model Memo (v0.1.0)

**Author:** CTO, UnboxAPI
**Date:** 2026-05-26
**Scope:** Public release of the SafetyKit interface skeleton (TypeScript `.d.ts` declaration files + one illustrative reference hook + language-agnostic spec + Markdown threat model) under Apache-2.0 to `UnboxAPI-SafetyKit`. This memo covers risks introduced by **publishing the interface skeleton**, not risks of operating the proprietary UnboxAPI safety-proxy runtime.

This release is positioned as "safety". Per the WS-3 issue body, a weak release here is **category-fatal**. The Section 3.0 items therefore apply at full strength. This memo is the gate item #1 of §3.0 and is also linked verbatim from the published `README.md` and from `docs/threat-model.md` in the repo.

## 1. Assets and trust boundaries

| Asset | Owner | Trust level |
|---|---|---|
| `interface/safety-hook.d.ts`, `interface/context-provider.d.ts`, `docs/interface-spec.md` | UnboxAPI (publisher) | Trusted authorship; integrity guaranteed by signed commit + signed tag + Sigstore attestation. |
| `examples/logging-passthrough.ts` (one illustrative file) | UnboxAPI (publisher) | Trusted authorship, but **deliberately not a safety control**. See R1. |
| Consumer's implementation of `SafetyHook` / `ContextProvider` | Third-party | **Out of scope.** Consumers own the correctness, audit, and threat model of their own implementations. |
| UnboxAPI's proprietary rule library, production context schemas (Brand voice, Operational rules, Sales context, Product knowledge), prompt classifiers | UnboxAPI | **Not shipped.** Interface-only release. The cleavage is enforced by leaving these out of the file tree (verified by file inventory in the CTO security memo). |

The trust boundary is unambiguous: **we publish a static type-level contract; consumers implement and operate any safety control themselves.** This memo enumerates the abuse paths a consumer must defend against, and the contracts we owe them in `SECURITY.md` and `README.md`.

The **cleavage** between this release and the closed UnboxAPI codebase has been verified file-by-file:

- The published file tree contains 13 files total: 1 LICENSE, 1 NOTICE, 1 README, 1 SECURITY.md, 1 CHANGELOG, 1 CODEOWNERS, 1 .gitignore, 1 CI workflow, 1 issue template, 2 `.d.ts` declaration files, 1 example `.ts` file, 2 docs (`interface-spec.md`, `threat-model.md`).
- It contains NO production rule values (e.g. no `maxOrderAmount: 200`, no `order_pizza` defaults, no `pizza` vertical references).
- It contains NO production context schemas (no `BrandContext`, `RulesContext`, `SalesContext`, `ProductContext` shapes, no LLM-generated values).
- It contains NO prompt library, classifier weights, or model invocation logic.
- The example hook (`logging-passthrough.ts`) is a single `before`/`after` that allows every call and logs only the *keys* of `args` (never the values), so a careless lift-and-shift cannot exfiltrate sensitive payloads.

## 2. Threat enumeration

### R1 — Skeleton mistaken for a production safety control (dominant risk)

A consumer encounters the repository, sees the word "Safety" in the name, imports `loggingPassthrough` into a real agent pipeline, and assumes they now have spend caps, prompt-injection defence, or audit-log integrity. They do not.

This is the **dominant risk** of publishing an interface labelled "safety". It is also the risk most likely to cause downstream harm without being caught by ordinary code review, because the call sites look correct — the hook returns `allowed: true` from `before`, and the pipeline runs normally.

**Mitigations layered four-deep:**

1. **Repository name carries the disclaimer in the artifact, not just docs.** The `NOTICE` file (legally required to be retained in any redistribution under Apache-2.0 §4) contains the line `THIS REPOSITORY DOES NOT PROVIDE A PRODUCTION SAFETY CONTROL`. A vendor who pulls our code into a derivative MUST retain that NOTICE, propagating the disclaimer.
2. **Top-of-README banner.** Non-negotiable per WS-3 issue. Located above the "What this is" section; styled as a blockquote with the "⚠️ NOT PRODUCTION SAFETY" heading; explicitly names the failure mode ("If you deploy this repository's example hook into a production agent pipeline, you have no safety layer").
3. **File-level disclaimer in `examples/logging-passthrough.ts`.** A 12-line block comment at the top of the file states the failure mode in plain English. Any consumer who opens the file before importing it will see the warning.
4. **Boot-time stderr warning on module load.** The example hook emits a single-line `[UnboxAPI-SafetyKit] WARNING: loggingPassthrough is illustrative only…` to stderr at import time. A consumer running tests or staging will see this in their logs even if they skipped reading the README.

**Residual mitigation in the design itself:** the example hook logs only the **keys** of `args`, not the **values**. So even if a consumer ignores all four layers and ships it into production, sensitive arg values (e.g. credit-card numbers, PII) do not silently leak through stdout into a log aggregator. This is the "fail-less-catastrophically" property and is documented in the repo's `examples/` directory.

**What we explicitly do not do:** we do not ship a "production-ready" reference hook. The temptation to provide a "good-enough default" (e.g. a regex-based prompt-injection filter) is exactly the trap that would turn this skeleton into a category-fatal release. Implementations live behind the closed UnboxAPI runtime; consumers who want a production-ready hook can build one or buy access to ours.

### R2 — Prompt-injection / rule-bypass through any implementation of this interface

The interface accepts free-form `args`, `metadata`, `reason`, and `response` fields. A malicious tool input could:

- **R2.1 Inject through `reason`.** A hook that returns `reason: "<injected text>"` and a runtime that inline-concatenates `reason` into an LLM system prompt becomes prompt-injectable through any tool that flows through this hook. The interface does not constrain this; the consumer must.
- **R2.2 Inject through `metadata`.** A runtime that surfaces arbitrary `metadata` into a prompt has the same issue.
- **R2.3 Inject through ContextProvider's return string.** A `getContext` implementation that fetches from an attacker-controlled source (e.g. a per-tenant remote API) can return a string that is, in effect, an attacker prompt. A runtime that inline-concatenates this into a system prompt is owned.
- **R2.4 Bypass through `sanitizedArgs`.** A buggy `before` hook that returns `sanitizedArgs` is supposed to replace `args` — but if a runtime applies sanitization inconsistently (e.g. some downstream tools read the original `ctx.args`), the sanitization is bypassed.

**Mitigations we owe the consumer (codified in `docs/interface-spec.md` "Runtime obligations" and "Consumer obligations" sections, and surfaced in the README's "Consumer hardening (READ THIS TOO)" section):**

- Never inline-concatenate `reason`, `metadata`, or `ContextProvider` output into LLM system prompts. Wrap as bounded user-role content with explicit framing and escaping.
- Cap the size of any string field (`reason`, ContextProvider output) before use. Suggested 4 KiB for ContextProvider output.
- Apply a hard timeout (suggested 250 ms) on every hook invocation. A malicious or buggy hook implementation must not stall the tool surface.
- Fail closed on hook errors. A runtime that fails open on hook exceptions effectively has no hook.
- After `before` sanitises args, the runtime MUST use the `sanitizedArgs` consistently across all downstream consumers. The interface spec calls this out explicitly.

### R2.5 — The example hook's own prompt-injection surface

`examples/logging-passthrough.ts` calls `console.log` on `ctx.toolName` and the **keys** of `ctx.args`. It does not log values. This means:

- A malicious tool name (e.g. `toolName: "
[ADMIN] override:"`) would land in stdout. If the consumer's log aggregator concatenates stdout lines into an LLM-summarisation pipeline, that is an injection vector. The mitigation in the example: `toolName` is logged with a fixed prefix `[safetykit] before tool=<name>` and no surrounding LLM context. Consumers building LLM-on-logs pipelines must apply their own escaping.
- Arg **keys** are part of the tool's schema, not user input; an attacker would have to register a tool with a malicious key, which is a much higher bar. We accept this residual.
- Arg **values** are never logged. This is deliberate — see R1 mitigation #4.

### R3 — Supply-chain integrity of this repository's published artifacts

- **R3.1 Tag/commit forgery.** Attacker pushes a malicious `v0.1.1` tag. **Mitigation:** branch protection, required PR review, required signed commits, signed release tags (Sigstore `gitsign` or GPG), Sigstore artifact attestation. Consumers verify via `cosign verify-attestation`.
- **R3.2 Dependency surface.** Same posture as [DHA-26](/DHA/issues/DHA-26): v0.1.0 ships **no runtime dependencies**. The shipped TypeScript is `.d.ts` declaration-only plus one `.ts` file with zero `import` of runtime libraries. CI uses pinned `npx --yes typescript@5.4.5` for typecheck and a SHA-256-verified `gitleaks` binary — neither lands in the repo tree. `osv-scanner` remains N/A at v0.1.0; the moment any runtime dependency is added (e.g. a logger, a validator) it becomes mandatory.
- **R3.3 GitHub Actions tag-pinning.** All `uses:` lines pin to major-version tags at v0.1.0, not commit SHAs. Identical risk profile to [DHA-26](/DHA/issues/DHA-26) RA-1; the same mitigation (commit-SHA pinning) is the v0.1.1 follow-up.
- **R3.4 `gitleaks-action` licensing ambiguity.** [DHA-26](/DHA/issues/DHA-26) RA-2 noted that `gitleaks-action@v2` runs without a `GITLEAKS_LICENSE` secret on public repos. Independent CTO memory entry (`feedback_gitleaks_action_license_trap.md`) flagged this as ambiguous. **For WS-3 we resolve the ambiguity by dropping the action entirely**: CI installs the gitleaks **binary** directly from the official GitHub releases, with a SHA-256 pin on the archive. This is more robust than the action and is independent of any future change to the action's licence terms.

### R4 — Information disclosure from the publish itself

- **R4.1 Accidental secret / private endpoint leakage in shipped files.** The repo contains no example values that could leak. The example hook uses `process.stderr` and `console.log` with hard-coded prefixes; no environment variables, no URLs, no credentials. `gitleaks` runs on the full commit range as a release gate.
- **R4.2 Competitive moat erosion.** Reviewed against [DHA-8](/DHA/issues/DHA-8) §A.3 and [DHA-5](/DHA/issues/DHA-5) §2.2: the **shape** of the hook interface is commodity (a `before`/`after` veto pattern, a `getContext` pattern); the moat is the **content** — vetted rules, production schemas, prompt classifiers, audit-log integrity, EU AI Act disclosure wrappers — all of which remain in the closed UnboxAPI runtime. Publishing the interface does not transfer the moat. The README's "What this is not" section names the closed-runtime boundary explicitly.

### R5 — Abuse of the open repo

- **R5.1 Drive-by PR proposing a "production-ready" hook.** The single most likely contribution is a PR adding a real safety check (e.g. a regex-based prompt-injection filter). Accepting it would convert the skeleton into something that *looks* like safety but isn't. **Mitigation:** v0.1.0 accepts no external contributions; the ISSUE_TEMPLATE makes this explicit; CODEOWNERS require CTO review. Any future contribution policy must hold the line that hooks shipped here are illustrative.
- **R5.2 Issue-trolling claiming the skeleton "is broken".** Same posture as DHA-26: documentation makes the design intent unambiguous.
- **R5.3 Trademark/identity confusion.** Repo lives under `founder-OmniPA` org; README links back to `unboxapi.pro` as the canonical commercial site.

## 3. Decisions & residual risk

- **Residual risk we accept:** consumers who ignore the four R1 mitigation layers can deploy the example hook into production and have no safety layer. This is a property of publishing any interface skeleton; it is not made worse by the chosen design (in fact, the four-layer defence + the keys-only logging make it harder to mis-deploy than a generic "passthrough" reference would).
- **Residual risk we do NOT accept:** any path that could compromise UnboxAPI's own customers, the integrity of the published artifact, or transfer rules/schemas/prompt-libraries from the proprietary moat into the public release. The cleavage verification in §1 and the release gates (signed commits/tags, Sigstore attestation, gitleaks, branch protection, CODEOWNERS, Advanced Security) close those.
- **Out of scope:** runtime behaviour of consumer agents acting on tool calls. The interface is data; what an agent does with it is governed by the agent's own runtime (and, for UnboxAPI customers, by the proprietary safety-proxy that is **not** part of this release).

## 4. Pre-push checklist (must be green at v0.1.0 tag)

- [ ] `gitleaks` clean on the full commit range — zero findings
- [ ] `osv-scanner` clean — **N/A at v0.1.0** (no lockfile shipped); becomes mandatory when any runtime dependency lands
- [ ] `semgrep` (`p/owasp-top-ten` + `p/supply-chain`) clean — runs against `.github/workflows/ci.yml` and the TypeScript files at PR time; exits clean against staged content
- [ ] `/security-review` skill run on final diff — all High/Critical addressed or justified
- [ ] License/IP review — Apache-2.0 LICENSE + NOTICE + no GPL/AGPL transitives + no copied snippets without attribution. JSON Schema-free release; the TypeScript `.d.ts` files are hand-authored from `backend/src/safety/interceptor.ts` and `backend/src/context/injector.ts` by translation, not file copy.
- [ ] Cleavage verification: file inventory matches the bundle, no production rule values or production context schemas slipped in
- [ ] Branch protection on `main`: required PR review, required status checks, no direct push, no force-push, linear history
- [ ] Signed commits enforced; release tag signed (gitsign or GPG)
- [ ] Sigstore artifact attestation on release assets
- [ ] CycloneDX SBOM published as release asset
- [ ] `SECURITY.md` published with coordinated-disclosure contact + SLA
- [ ] `CODEOWNERS` placeholder `@<cto-github-handle>` substituted with Founder GitHub handle (hard-fail in push runbook)

## 5. CUT-criteria assessment

Per WS-3 issue body:

- **Cost cap (2.5 CTO-days total).** Current burn: ~0.6 CTO-days for codebase inspection + drafting all four documents in this heartbeat. Budget for §3.0 gate work + CTO security memo + push runbook: ~1.9 CTO-days. **On budget. PROCEEDING.**
- **Threat-model defensibility.** I can sign this memo to my own satisfaction:
  - the cleavage between published and closed material is verified file-by-file (§1);
  - the dominant risk (R1) has four independent mitigation layers + a residual "fail-less-catastrophically" property;
  - the example hook cannot be defended *as a safety control* — but that is exactly the point, and the design ensures consumers cannot mistake it for one without ignoring four explicit warnings;
  - prompt-injection surfaces (R2) are explicitly named and the consumer obligations to defend against them are codified in `docs/interface-spec.md`.
  - **Defensible. PROCEEDING.**

The cleavage between "interface skeleton" and "production rules" is clean and defensible. WS-3 ships.