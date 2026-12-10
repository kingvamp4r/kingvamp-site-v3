# kingvamp-site-v3

Personal website rebuild for **kingvamp.asia**.

## Direction (Locked)
- **Visual Style**: Editorial Monograph (`Paper` & `Noir` dual theme, serif-led long-form layout, marginalia, and subtle editorial animations).
- **Architecture**: Astro (`output: 'static'`) + Single-Page Hash Router (`#/`, `#/notes`, `#/tools`, `#/services`, `#/about`) + build-time KaTeX math rendering.
- **Infrastructure Constraints**:
  - Hosted on `wyse3040` (`480GB SSD` at `/srv/disk`).
  - Existing live routes (`/math/`, `/mathnotes/`, `/tarot/`, `/monitor/`, `/mailtrack/`, `/ics_admin/`, `ent.kingvamp.asia`) must remain preserved during deployment.
