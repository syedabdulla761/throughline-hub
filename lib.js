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

/* What GitHub itself counts: how often each version's zip was downloaded. It counts downloads, not people. */
export function tracker(list) {
  const withZip = list.filter((r) => r.zip);
  const total = withZip.reduce((n, r) => n + r.zip.downloads, 0);
  const most = Math.max(1, ...withZip.map((r) => r.zip.downloads));
  return {
    total,
    latest: list[0]?.version ?? '',
    versions: withZip.map((r) => ({ version: r.version, date: r.date, downloads: r.zip.downloads, share: r.zip.downloads / most })),
  };
}

export const size = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : bytes >= 1024 ? `${Math.round(bytes / 1024)} KB` : bytes ? `${bytes} B` : '');
