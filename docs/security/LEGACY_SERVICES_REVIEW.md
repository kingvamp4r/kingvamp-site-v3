# Legacy Services Independent Security Review Backlog

> **Status**: **OPEN SECURITY REVIEW** (Separate from V3 static archive release; do not classify preserved services as secure).

| Endpoint | Observed Boundary | Intended Policy | Unknowns / Risks | Proposed Remediation Alternatives | Studio Relationship |
|---|---|---|---|---|---|
| `/ics_admin/` | Static `/var/www/kingvamp/ics_admin/index.html` returns `200` (`HEAD` & `GET`) with no Nginx `auth_basic` or Cloudflare Access redirect. | Pending verification | Unknown whether backend/app-level auth protects underlying actions. | Gate `/ics_admin/` behind Cloudflare Access or Nginx `auth_basic`, or retire/move into private tailnet. | Candidate for future separation from public `kingvamp.asia` host. |
| `/mailtrack/` | Nginx `proxy_pass` (`127.0.0.1:8767`); `HEAD` returns `501`, `GET` returns `200` without Nginx/CF Access redirect. | Pending verification | Publicly reachable UI without edge authentication. | Add Cloudflare Access policy or restrict to Tailscale/LAN (`allow 100.64.0.0/10; deny all;`). | Keep independent from `studio.kingvamp.asia`. |
| `/monitor/` | Nginx `proxy_pass` (`127.0.0.1:8765`); `HEAD` returns `501`, `GET` returns `200` without Nginx/CF Access redirect. | Pending verification | Publicly reachable monitoring UI without edge authentication. | Restrict via Cloudflare Access or Tailscale-only ACL. | Keep independent from `studio.kingvamp.asia`. |
| `/content/` | Directory listing returns `403`, but `/content/wyse-telemetry.json` and `/content/infrastructure-status.json` are directly readable (`200`). | Pending verification | Exposes host telemetry/infrastructure JSON publicly. | Restrict `/content/` via Nginx/Cloudflare Access or remove unused V2 telemetry files after V3 cutover. | V3 does not read `/content/`; Studio will use authenticated APIs. |
