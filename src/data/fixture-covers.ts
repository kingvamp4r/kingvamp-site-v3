export interface FixtureSvgPlate {
  viewBox: string;
  width: number;
  height: number;
  svgInner: string;
}

export const FIXTURE_SVG_PLATES: Record<'landscape-grid' | 'portrait-arch', FixtureSvgPlate> = {
  'landscape-grid': {
    viewBox: '0 0 600 400',
    width: 600,
    height: 400,
    svgInner: `
      <rect width="600" height="400" fill="var(--color-surface)" />
      <rect x="36" y="36" width="528" height="328" fill="none" stroke="var(--color-rule)" stroke-width="1.5" />
      <line x1="372" y1="36" x2="372" y2="364" stroke="var(--color-border)" stroke-width="1" />
      <line x1="36" y1="220" x2="564" y2="220" stroke="var(--color-border)" stroke-width="1" />
      <circle cx="204" cy="200" r="96" fill="none" stroke="var(--color-accent)" stroke-width="2" />
      <line x1="108" y1="200" x2="300" y2="200" stroke="var(--color-muted)" stroke-width="1" stroke-dasharray="4 4" />
      <text x="58" y="76" fill="var(--color-text)" font-family="Georgia, serif" font-size="20">Monograph Plate · 3:2</text>
      <text x="394" y="252" fill="var(--color-muted)" font-family="monospace" font-size="12">SPECIMEN LANDSCAPE</text>
    `,
  },
  'portrait-arch': {
    viewBox: '0 0 360 480',
    width: 360,
    height: 480,
    svgInner: `
      <rect width="360" height="480" fill="var(--color-surface)" />
      <rect x="28" y="28" width="304" height="424" fill="none" stroke="var(--color-rule)" stroke-width="1.5" />
      <path d="M 92 452 L 92 190 A 88 88 0 0 1 268 190 L 268 452" fill="none" stroke="var(--color-accent)" stroke-width="2" />
      <line x1="28" y1="336" x2="332" y2="336" stroke="var(--color-border)" stroke-width="1" />
      <text x="48" y="64" fill="var(--color-text)" font-family="Georgia, serif" font-size="18">Archive Folio · 3:4</text>
      <text x="48" y="368" fill="var(--color-muted)" font-family="monospace" font-size="12">SPECIMEN PORTRAIT</text>
    `,
  },
};
