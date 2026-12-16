// Copyright (c) 2026 Syed Abdulla. All rights reserved. Source-available: see LICENSE.
/* The page's logic without the page: which repository to read, how to turn GitHub's answer into rows, and how to keep text from becoming markup. */

const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export const repoOk = (repo) => REPO.test(String(repo)) && !String(repo).split('/').includes('..');

/* The repository comes from the address (owner.github.io/name) or, for trying it elsewhere, ?repo=owner/name. */
export function repoFromLocation(hostname, pathname, search) {
  const q = new URLSearchParams(search).get('repo');
  if (q) return repoOk(q) ? q : '';
  const m = /^([a-z0-9-]+)\.github\.io$/i.exec(hostname);
  const name = String(pathname).split('/').filter(Boolean)[0];
  const repo = m && name ? `${m[1]}/${name}` : '';
  return repoOk(repo) ? repo : '';
}

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* Only addresses inside the repository's own releases are linked. */
export const safeAsset = (repo, url) => (typeof url === 'string' && url.startsWith(`https://github.com/${repo}/releases/download/`) ? url : '');
export const safePage = (repo, url) => (typeof url === 'string' && url.startsWith(`https://github.com/${repo}/releases/`) ? url : `https://github.com/${repo}/releases`);

const versionOf = (tag) => String(tag ?? '').replace(/^v/i, '');
const compareVersions = (a, b) => {
  const pa = a.split('.').map((n) => Number(n) || 0);
  const pb = b.split('.').map((n) => Number(n) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
};

/* GitHub's list of releases as rows, newest version first. Drafts are never shown. */
export function rows(repo, releases) {
  return (Array.isArray(releases) ? releases : [])
    .filter((r) => r && !r.draft && typeof r.tag_name === 'string')
    .map((r) => {
      const version = versionOf(r.tag_name);
      const zip = (Array.isArray(r.assets) ? r.assets : []).find((a) => a && a.name === `throughline-${version}.zip`);
      return {
        version,
        title: typeof r.name === 'string' && r.name ? r.name : `Throughline ${version}`,
        date: typeof r.published_at === 'string' ? r.published_at.slice(0, 10) : '',
        notes: typeof r.body === 'string' ? r.body : '',
        pre: !!r.prerelease,
        page: safePage(repo, r.html_url),
        zip: zip ? { name: zip.name, url: safeAsset(repo, zip.browser_download_url), size: Number(zip.size) || 0, downloads: Number(zip.download_count) || 0 } : null,
      };
    })
    .sort((a, b) => compareVersions(b.version, a.version));
}

/* The releases the page lists: the newest few. The rest stay on GitHub. */
export const SHOWN = 3;
export const newest = (list, n = SHOWN) => list.slice(0, n);

/* All the downloads of every version's zip, as GitHub counts them. It counts downloads, not people. */
export const totalDownloads = (list) => list.reduce((n, r) => n + (r.zip ? r.zip.downloads : 0), 0);

/* Release notes are written in a small subset of Markdown (## headings, - lists, **bold**, `code`, paragraphs). Everything is escaped first, so notes can never add markup. */
const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
export function renderNotes(text) {
  const out = [];
  let list = false;
  let para = [];
  const flush = () => {
    if (para.length) out.push(`<p>${para.join(' ')}</p>`);
    para = [];
  };
  const close = () => {
    if (list) out.push('</ul>');
    list = false;
  };
  for (const raw of String(text ?? '').replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    const item = /^[-*] +(.*)$/.exec(line);
    const head = /^#{1,6} +(.*)$/.exec(line);
    if (!line) {
      flush();
      close();
    } else if (head) {
      flush();
      close();
      out.push(`<h3>${inline(head[1])}</h3>`);
    } else if (item) {
      flush();
      if (!list) out.push('<ul>');
      list = true;
      out.push(`<li>${inline(item[1])}</li>`);
    } else {
      close();
      para.push(inline(line));
    }
  }
  flush();
  close();
  return out.join('');
}

/* Where the shared usage counts are read from: a Supabase project's address and its public (anon) key. Anything else is ignored. */
export const usageConfigOk = (c) => !!c && /^https:\/\/[a-z0-9]{10,40}\.supabase\.co$/.test(String(c.url)) && typeof c.key === 'string' && c.key.length > 20 && !/\s/.test(c.key);

const whole = (n) => (Number.isFinite(Number(n)) && Number(n) > 0 ? Math.floor(Number(n)) : 0);

/* The totals the database function returns, as whole non-negative numbers (a missing or odd value counts as 0); null when there is no answer at all. */
export function cleanUsage(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const u = {};
  for (const k of ['people', 'active7', 'active30', 'opens', 'manager', 'briefs', 'reports', 'exports']) u[k] = whole(raw[k]);
  u.since = typeof raw.since === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw.since) ? raw.since.slice(0, 10) : '';
  return u;
}

/* The figures the page shows, the same ones as "Your use of Throughline" in Settings, added up over everybody who opted in. */
export const usageCards = (u) => [
  { label: 'People who have used it', value: u.people, hint: 'All time. Counted by install, so one person on two browsers counts twice.' },
  { label: 'Active in the last 7 days', value: u.active7 },
  { label: 'Active in the last 30 days', value: u.active30 },
  { label: 'Times opened', value: u.opens },
  { label: 'Manager page visits', value: u.manager },
  { label: 'Ticket briefs asked for', value: u.briefs },
  { label: 'Team reports sent', value: u.reports },
  { label: 'Summaries and CSVs exported', value: u.exports },
];

export const size = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : bytes >= 1024 ? `${Math.round(bytes / 1024)} KB` : bytes ? `${bytes} B` : '');
