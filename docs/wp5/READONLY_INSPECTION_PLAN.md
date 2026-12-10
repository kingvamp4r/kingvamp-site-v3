# Kingvamp.asia v3 — Narrow Read-Only Production Inspection Plan (WP5 Gate D)

> **Execution Status**: **PLAN ONLY — NOT EXECUTED**.
> Do **not** execute any SSH/remote inspection command or connect to the production host without explicit separate Owner authorization.

---

## 1. Target Host & Scope

- **Target Host Identity**: `wyse3040` (Tailscale SSH alias `wyse-ts` per personal infrastructure inventory; never exposed in public site output).
- **Authorization Mode**: Strictly read-only commands (`nginx -T`, `ls`, `stat`, `df`, `curl -I`). Zero file writes, zero `chmod`/`chown`, zero service restarts/reloads, zero secret dumps.

---

## 2. Narrow Read-Only Commands & Expected Outputs

### 2.1 Reverse Proxy & Route Precedence
```sh
ssh wyse-ts 'sudo nginx -T 2>/dev/null'
```
- **What to inspect**: `server_name`, `root`, `alias`, `location` precedence blocks for `/`, `/math/`, `/mathnotes/`, `/tarot/`, `/api/`, `/content/`, `/test/typeofpsnlty/`, `/ics_admin/`, `/mailtrack/`, `/monitor/`, and `disable_symlinks` / `try_files` directives.
- **Expected output**: Confirmed location match order proving preserved apps and auth-gated admin endpoints do NOT fall through to any catch-all rewrite.
- **Redaction rules**: Omit private key paths/contents, inline tokens, basic-auth password hashes, internal upstream IPs/ports if sensitive, and personal email addresses before committing any summary to `docs/`.

### 2.2 Document Root, Symlink Switch Prerequisites & Disk Space
```sh
ssh wyse-ts 'ls -ld /var/www /var/www/* /opt/kingvamp-site* 2>/dev/null; df -h /var/www /opt /tmp; stat -f -c "%T %i" /var/www 2>/dev/null || df -T /var/www'
```
- **What to inspect**: Current live document root owner/permissions, whether `mv -Tf` (GNU coreutils) is supported, available free space (`>= 3x` new `dist/` + backup archive), and whether temp symlink + `current` share the same filesystem mount.

### 2.3 Legacy Lab Directory Inventory (Optional Future Migration Check)
```sh
ssh wyse-ts 'ls -la /opt/kingvamp-site-v2/v2/lab/ 2>/dev/null'
```
- **What to inspect**: Top-level directory names and file types only, confirming static vs backend dependencies (`resume-builder`, `poem-index`, `hitman-wiki`, `exif-editor`).
- **Redaction rules**: Do **not** print `.env`, config files, database dumps, or user data.

### 2.4 Safe HTTP Baseline Checks (`HEAD` Only)
```sh
for path in / /math/ /mathnotes/ /tarot/ /ics_admin/ /mailtrack/ /monitor/ /nonexistent-wp5-check/; do
  printf "%s -> " "$path"
  curl -sS -o /dev/null -w "%{http_code}\n" -I "https://kingvamp.asia${path}"
done
```
- **Expected output**: Preserved routes return `200`/`301`/`302`; `/ics_admin/`, `/mailtrack/`, `/monitor/` return `401` or `403` (or tailnet-blocked timeout); unknown path status documented before cutover.

---

## 3. Sensitive-Data Redaction Checklist

Before recording any inspection result in this repository:
1. Redact host IPs, Tailscale hostnames/IPs, SSH user/ports, upstream ports, and internal service tokens.
2. Never include HTTP response bodies from authenticated or private endpoints.
3. Never copy `.htpasswd`, `.env`, TLS private keys, or backup archives into the repo.
