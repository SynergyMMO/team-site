# Security review

Review date: 2026-12-03

## Summary

The read-only review found no evidence of malicious payloads, obfuscated code, covert data exfiltration, suspicious package lifecycle hooks, or unexpected shell/process execution. The inspected analytics, API references, service-worker caching, and GitHub Actions build/deployment steps appeared consistent with the site's expected behavior.

One potential security issue was identified in the local editor servers: their write-capable APIs have no authentication, and both servers call `app.listen` without an explicit loopback host. Depending on the host's network configuration, other reachable devices may be able to modify project JSON while an editor server is running. Bind these servers to `127.0.0.1` and add access controls if network exposure is possible.

## Findings

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | `scripts/resourcesEditorServer.mjs`, `scripts/mapEditorServer.mjs` | 602, 378 | Unauthenticated editor write APIs are served by listeners without an explicit loopback bind, potentially allowing network-reachable peers to alter project data while the servers are running. | 8/10 |

## Scope and limitations

This was a static, read-only review of the repository's source, scripts, dependency lifecycle hooks, and GitHub Actions workflows. Repository code and dependencies were not executed or installed. This assessment is not a guarantee that every historical revision, external service, or runtime deployment is free of malicious behavior.
