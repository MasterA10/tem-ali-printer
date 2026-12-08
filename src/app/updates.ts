/**
 * Update checks use the latest public GitHub Release for Tem Ali. Publishing a
 * version is driven by a Git tag; GitHub Actions builds the Windows installer
 * and attaches it to the release. The operator downloads it manually.
 *
 * Checks happen only when someone clicks "Check for updates". There is no
 * background polling or telemetry.
 */

import { VERSION } from './identity';

export const GITHUB_LATEST_URL = 'https://api.github.com/repos/MasterA10/tem-ali-printer/releases/latest';

const MAX_MANIFEST_BYTES = 256 * 1024;
const FETCH_TIMEOUT_MS = 20_000;
const MAX_DOWNLOAD_BYTES = 512 * 1024 * 1024;

// ── Versions ──────────────────────────────────────────────────────────────────

const VERSION_RE = /^(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-([0-9A-Za-z.-]{1,32}))?$/;

export function isValidVersion(value: unknown): value is string {
  return typeof value === 'string' && VERSION_RE.test(value);
}

/** Major, minor, patch; a release outranks its prereleases. */
export function compareVersions(a: string, b: string): number {
  const ma = VERSION_RE.exec(a);
  const mb = VERSION_RE.exec(b);
  if (!ma || !mb) throw new Error(`Not a version: ${!ma ? a : b}`);
  for (let i = 1; i <= 3; i++) {
    const d = Number(ma[i]) - Number(mb[i]);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  const pa = ma[4];
  const pb = mb[4];
  if (pa === pb) return 0;
  if (!pa) return 1;
  if (!pb) return -1;
  return pa > pb ? 1 : -1;
}

export function isNewer(candidate: string, installed: string): boolean {
  return compareVersions(candidate, installed) > 0;
}

// ── Manifest ──────────────────────────────────────────────────────────────────

export interface UpdateFile {
  url: string;
  sha256: string;
  sizeBytes: number;
}

export interface UpdateInfo extends UpdateFile {
  version: string;
  releasedAt?: string;
  notes?: string;
  /** The portable exe for the same release, when published. */
  portable?: UpdateFile;
  source: 'manifest' | 'github';
}

export class ManifestError extends Error {
  constructor(message: string, readonly unreachable = false) {
    super(message);
  }
}

/** https only; plain http is allowed for loopback so a test server works. */
function isAcceptableUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:') return true;
    return url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  } catch {
    return false;
  }
}

function parseFile(raw: Record<string, unknown>, label: string): UpdateFile {
  if (!isAcceptableUrl(raw.url)) throw new ManifestError(`${label}: url must be https`);
  if (typeof raw.sha256 !== 'string' || !/^[0-9a-f]{64}$/i.test(raw.sha256)) {
    throw new ManifestError(`${label}: sha256 must be 64 hex characters`);
  }
  const size = raw.sizeBytes;
  if (typeof size !== 'number' || !Number.isInteger(size) || size <= 0 || size > MAX_DOWNLOAD_BYTES) {
    throw new ManifestError(`${label}: sizeBytes is missing or out of range`);
  }
  return { url: raw.url, sha256: raw.sha256.toLowerCase(), sizeBytes: size };
}

/** Validate one channel of a schema-1 manifest. */
export function parseManifest(root: unknown, channel: string): UpdateInfo {
  const doc = root as { schema?: unknown; channels?: Record<string, unknown> } | null;
  if (doc?.schema !== 1) throw new ManifestError(`Unsupported manifest schema ${String(doc?.schema)}`);
  const entry = doc.channels?.[channel] as Record<string, unknown> | undefined;
  if (!entry || typeof entry !== 'object') throw new ManifestError(`The manifest has no "${channel}" channel`);
  if (!isValidVersion(entry.version)) throw new ManifestError('The manifest version is not valid');

  const info: UpdateInfo = {
    ...parseFile(entry, channel),
    version: entry.version,
    releasedAt: typeof entry.releasedAt === 'string' ? entry.releasedAt : undefined,
    notes: typeof entry.notes === 'string' ? entry.notes : undefined,
    source: 'manifest'
  };
  if (entry.portable && typeof entry.portable === 'object') {
    info.portable = parseFile(entry.portable as Record<string, unknown>, `${channel}.portable`);
  }
  return info;
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal, redirect: 'follow' });
  } finally {
    clearTimeout(timer);
  }
}

async function readCapped(res: Response, maxBytes: number): Promise<string> {
  const text = await res.text();
  if (Buffer.byteLength(text) > maxBytes) throw new ManifestError('The response is too large');
  return text.replace(/^\uFEFF/, '');
}

export async function fetchManifest(url: string, channel: string): Promise<UpdateInfo> {
  let res: Response;
  try {
    // Node's fetch keeps no HTTP cache; the header asks the CDN not to serve a stale copy.
    res = await fetchWithTimeout(url, { headers: { accept: 'application/json', 'cache-control': 'no-cache' } });
  } catch (error) {
    throw new ManifestError(`The update server could not be reached: ${(error as Error).message}`, true);
  }
  if (!res.ok) {
    throw new ManifestError(`The update server answered HTTP ${res.status}`, res.status >= 500 || res.status === 404);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readCapped(res, MAX_MANIFEST_BYTES));
  } catch (error) {
    if (error instanceof ManifestError) throw error;
    throw new ManifestError('The update manifest is not valid JSON');
  }
  return parseManifest(parsed, channel);
}

/** Read SHA256SUMS.txt ("<hash>  <file>" per line, as sha256sum writes it). */
export function parseSha256Sums(text: string): Map<string, string> {
  const sums = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const m = /^([0-9a-f]{64})\s+\*?(.+)$/i.exec(line.trim());
    if (m) sums.set(m[2].trim(), m[1].toLowerCase());
  }
  return sums;
}

interface GithubAsset {
  name: string;
  size: number;
  browser_download_url: string;
}

/** The fallback: the latest GitHub release, hashes from its SHA256SUMS.txt. */
export async function fetchGithubLatest(): Promise<UpdateInfo> {
  const headers = { accept: 'application/vnd.github+json', 'user-agent': `ThermalBridge/${VERSION}` };
  const res = await fetchWithTimeout(GITHUB_LATEST_URL, { headers });
  if (!res.ok) throw new ManifestError(`GitHub answered HTTP ${res.status}`, true);
  const release = JSON.parse(await readCapped(res, 4 * MAX_MANIFEST_BYTES)) as {
    tag_name?: string;
    body?: string;
    published_at?: string;
    assets?: GithubAsset[];
  };

  const version = String(release.tag_name ?? '').replace(/^v/, '');
  if (!isValidVersion(version)) throw new ManifestError('The latest GitHub release has no usable version tag');

  const assets = release.assets ?? [];
  const find = (name: string) => assets.find((a) => a.name === name);
  const sumsAsset = find('SHA256SUMS.txt');
  if (!sumsAsset) throw new ManifestError('The latest GitHub release has no SHA256SUMS.txt');
  const sumsRes = await fetchWithTimeout(sumsAsset.browser_download_url, { headers });
  if (!sumsRes.ok) throw new ManifestError(`Could not read SHA256SUMS.txt (HTTP ${sumsRes.status})`);
  const sums = parseSha256Sums(await readCapped(sumsRes, MAX_MANIFEST_BYTES));

  const toFile = (name: string): UpdateFile | undefined => {
    const asset = find(name);
    const sha256 = sums.get(name);
    if (!asset || !sha256) return undefined;
    return { url: asset.browser_download_url, sha256, sizeBytes: asset.size };
  };

  const setup = toFile(`ThermalBridge-Setup-${version}.exe`) ?? toFile('ThermalBridge-Setup.exe');
  if (!setup) throw new ManifestError('The latest GitHub release has no verifiable installer');

  return {
    ...setup,
    version,
    releasedAt: release.published_at,
    notes: release.body?.slice(0, 2000),
    portable: toFile(`ThermalBridge-Portable-${version}.exe`),
    source: 'github'
  };
}

// ── Manual release check ──────────────────────────────────────────────────────

export interface UpdateStatus {
  currentVersion: string;
  checking: boolean;
  checkedAt: string | null;
  available: boolean;
  latest: UpdateInfo | null;
  error: string | null;
}

export class UpdateManager {
  private status: UpdateStatus = {
    currentVersion: VERSION,
    checking: false,
    checkedAt: null,
    available: false,
    latest: null,
    error: null
  };

  getStatus(): UpdateStatus {
    return this.status;
  }

  async check(): Promise<UpdateStatus> {
    if (this.status.checking) return this.status;
    this.status = { ...this.status, checking: true, error: null };
    try {
      const latest = await fetchGithubLatest();
      this.status = {
        ...this.status,
        latest,
        available: isNewer(latest.version, VERSION),
        checkedAt: new Date().toISOString()
      };
    } catch (error) {
      this.status = { ...this.status, error: (error as Error).message, checkedAt: new Date().toISOString() };
    } finally {
      this.status = { ...this.status, checking: false };
    }
    return this.status;
  }
}
