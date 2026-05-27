# Changelog

All notable changes to UnboxAPI-SafetyKit are recorded in this file. The
format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-05-26

### Added
- Initial public release of the SafetyKit interface skeleton.
- TypeScript declaration files: `interface/safety-hook.d.ts`,
  `interface/context-provider.d.ts`.
- Language-agnostic interface spec: `docs/interface-spec.md`.
- Threat model: `docs/threat-model.md`.
- One illustrative reference hook: `examples/logging-passthrough.ts`
  (NOT a safety control; logs and allows every call).
- README, SECURITY.md, CODEOWNERS, CI workflow, Apache-2.0 LICENSE, NOTICE.
- Sigstore-signed release tag and CycloneDX SBOM.

### Out of scope at v0.1.0
- No production rule library, no spend/quantity/allow-list defaults.
- No production context schemas (brand, rules, sales, product).
- No prompt-injection classifiers or content filters.
- No EU AI Act disclosure wrappers.
- No external contributions accepted at this tag.
