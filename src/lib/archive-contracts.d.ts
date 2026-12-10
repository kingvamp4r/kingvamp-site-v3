export const FIXTURE_ID_MIN: number;
export const SUPPORTED_CONTENT_EXTENSIONS: string[];
export const ALLOWED_IMAGE_EXTENSIONS: string[];
export const ALLOWED_CATEGORIES: Set<string>;
export const RETIRED_PLACEHOLDER_SLUGS: Set<string>;
export const RESERVED_STATIC_HASH_KEYS: Set<string>;
export const PERMANENT_LAB_IDENTITIES: Map<string, string>;
export const SENSITIVE_PATTERNS: RegExp[];

export function isValidIsoDate(val: unknown): val is string;
export function isSafeInternalRoute(val: unknown): val is string;
export function isSafePublicAssetPath(val: unknown, allowedExtensions?: string[] | null): val is string;
export function isSafeHttpUrl(val: unknown): val is string;
export function isSafeContactHref(val: unknown): val is string;
export function isSafeUrl(
  val: unknown,
  options?: { allowMailto?: boolean; kind?: 'any' | 'route' | 'http' | 'asset' | 'contact' }
): val is string;
export function parseArchiveNumericId(archiveId: unknown): number | null;
export function discoverCollectionFiles(
  dir: string,
  collectionName: string
): { files: string[]; errors: string[] };
export function validateArchiveEntries(params: {
  rootDir: string;
  notesDir: string;
  projectsDir: string;
  publicDir?: string;
}): {
  errors: string[];
  entries: Array<{
    fullPath: string;
    collectionName: string;
    data: Record<string, unknown>;
    body: string;
    raw: string;
  }>;
  publicArchiveIds: Set<string>;
  publicProductionIds: Set<string>;
  publicFixtureIds: Set<string>;
  noteHashKeys: Map<string, string>;
};
export function validateLabAndCompatRegistries(params: {
  labTools: Array<Record<string, unknown>>;
  compatAccessions: Array<Record<string, unknown>>;
  preservedServices: Array<Record<string, unknown>>;
}): { errors: string[] };
export function validateEditorialConfig(params: {
  config: Record<string, unknown>;
  publicProductionIds: Set<string>;
  publicFixtureIds: Set<string>;
  brandZhSubtitle?: string;
}): { errors: string[] };
