// Copyright (c) 2026 Syed Abdulla. All rights reserved. Source-available: see LICENSE.
/* The page: how much Throughline is used (first), then its releases. It reads GitHub's public release list, and the usage totals if they are switched on, in the visitor's browser. Nothing is stored. */
import { USAGE } from './config.js';
import { cleanUsage, esc, renderNotes, repoFromLocation, rows, size, totalDownloads, usageCards, usageConfigOk } from './lib.js';

const $ = (id) => document.getElementById(id);
const repo = repoFromLocation(location.hostname, location.pathname, location.search);
const num = (n) => new Intl.NumberFormat('en').format(n);

const releasesHtml = (list) =>
  `<p class="muted">${num(totalDownloads(list))} ${totalDownloads(list) === 1 ? 'download' : 'downloads'} in all. GitHub counts downloads, not people.</p>` +
  list
    .map((r, i) => {
      const z = r.zip;
      const button = z && z.url ? `<a class="btn" href="${esc(z.url)}">Download${z.size ? ` (${esc(size(z.size))})` : ''}</a>` : '<span class="muted">No zip attached.</span>';
      const count = z ? `<span class="count" title="Times this zip was downloaded">${num(z.downloads)} ${z.downloads === 1 ? 'download' : 'downloads'}</span>` : '';
      return `<article class="rel">
        <header>
          <h3 class="name">${esc(r.title)}${i === 0 ? ' <span class="tag">latest</span>' : ''}${r.pre ? ' <span class="tag">pre-release</span>' : ''}</h3>
          <p class="muted">Version ${esc(r.version)}${r.date ? ` · ${esc(r.date)}` : ''}</p>
        </header>
        <div class="notes">${r.notes ? renderNotes(r.notes) : '<p class="muted">No notes for this release.</p>'}</div>
        <p class="get">${button}${count}<a href="${esc(r.page)}">On GitHub ↗</a></p>
      </article>`;
    })
    .join('');

const usageHtml = (u) =>
  `<div class="cards">${usageCards(u)
    .map((c) => `<div class="card"><div class="n">${num(c.value)}</div><div class="l">${esc(c.label)}</div>${c.hint ? `<div class="h">${esc(c.hint)}</div>` : ''}</div>`)
    .join('')}</div>
  <p class="muted">Added up over the people who chose to share their counts${u.since ? ` since ${esc(u.since)}` : ''}. Only numbers and dates are shared: no names, tickets, addresses or text.</p>`;

async function showUsage() {
  const box = $('usage-body');
  if (!usageConfigOk(USAGE)) {
    box.innerHTML = '<p class="muted">Usage counts are not switched on yet.</p>';
    return;
  }
  try {
    const r = await fetch(`${USAGE.url}/rest/v1/rpc/usage_totals`, { method: 'POST', headers: { apikey: USAGE.key, 'Content-Type': 'application/json' }, body: '{}' });
    if (!r.ok) throw new Error(`The usage counts answered ${r.status}.`);
    const u = cleanUsage(await r.json());
    if (!u) throw new Error('The usage counts came back in a form this page doesn’t know.');
    box.innerHTML = usageHtml(u);
  } catch (e) {
    box.innerHTML = `<p class="err">${esc(e instanceof Error ? e.message : 'Couldn’t read the usage counts.')}</p>`;
  }
}

async function showReleases() {
  const box = $('releases-body');
  if (!repo) {
    box.innerHTML = '<p class="err">This page doesn’t know which repository to read. Open it from its GitHub Pages address, or add <code>?repo=owner/name</code>.</p>';
    return;
  }
  $('source').href = `https://github.com/${repo}`;
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`, { headers: { Accept: 'application/vnd.github+json' } });
    if (r.status === 403 || r.status === 429) throw new Error('GitHub is limiting requests from this network for now. Try again later.');
    if (!r.ok) throw new Error(`GitHub answered ${r.status}.`);
    const list = rows(repo, await r.json());
    box.innerHTML = list.length ? releasesHtml(list) : '<p class="muted">Nothing has been released yet.</p>';
  } catch (e) {
    box.innerHTML = `<p class="err">${esc(e instanceof Error ? e.message : 'Couldn’t read the releases.')}</p>`;
  }
}

void showUsage();
void showReleases();
