// Copyright (c) 2026 Syed Abdulla. All rights reserved. Source-available: see LICENSE.
/* The hub's pages. On the releases page: how much Throughline is used, then its newest releases (the rest are on GitHub). It reads GitHub's public release list, and the usage totals if they are switched on, in the visitor's browser. Nothing is stored but the theme choice.
   Every page has the Light/Dark/Auto switch; a page without the usage or releases sections simply skips them. */
import { USAGE } from './config.js';
import { cleanUsage, esc, newest, renderNotes, repoFromLocation, rows, size, SHOWN, totalDownloads, usageCards, usageConfigOk } from './lib.js';

const $ = (id) => document.getElementById(id);

/* Light, dark or the system's, remembered in this browser. */
const THEME_KEY = 'throughline-theme';
const showTheme = (t) => {
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
  else document.documentElement.removeAttribute('data-theme');
  for (const b of document.querySelectorAll('[data-theme-choice]')) b.setAttribute('aria-pressed', String(b.dataset.themeChoice === (t === 'light' || t === 'dark' ? t : 'system')));
};
let saved = 'system';
try {
  saved = localStorage.getItem(THEME_KEY) || 'system';
} catch {
  /* no storage: the choice lasts for this visit */
}
showTheme(saved);
for (const b of document.querySelectorAll('[data-theme-choice]'))
  b.addEventListener('click', () => {
    showTheme(b.dataset.themeChoice);
    try {
      localStorage.setItem(THEME_KEY, b.dataset.themeChoice);
    } catch {
      /* ignore */
    }
  });
const repo = repoFromLocation(location.hostname, location.pathname, location.search);
const num = (n) => new Intl.NumberFormat('en').format(n);

const releasesHtml = (list) =>
  `<p class="muted">${num(totalDownloads(list))} ${totalDownloads(list) === 1 ? 'download' : 'downloads'} in all. GitHub counts downloads, not people.</p>` +
  newest(list)
    .map((r, i) => {
      const z = r.zip;
      const button = z && z.url ? `<a class="btn" href="${esc(z.url)}">Download${z.size ? ` (${esc(size(z.size))})` : ''}</a>` : '<span class="muted">No zip attached.</span>';
      const count = z ? `<span class="count" title="Times this zip was downloaded">${num(z.downloads)} ${z.downloads === 1 ? 'download' : 'downloads'}</span>` : '';
      return `<article class="rel">
        <header>
          <h3 class="name">${esc(r.title)}${i === 0 ? ' <span class="tag">latest</span>' : ''}${r.pre ? ' <span class="tag">pre-release</span>' : ''}</h3>
          <p class="muted">Version ${esc(r.version)}${r.date ? ` · ${esc(r.date)}` : ''}</p>
        </header>
        ${r.notes.trim() ? `<details class="notes"><summary>Release notes</summary><div class="body">${renderNotes(r.notes)}</div></details>` : ''}
        <p class="get">${button}${count}<a href="${esc(r.page)}">On GitHub ↗</a></p>
      </article>`;
    })
    .join('') +
  (list.length > SHOWN ? `<p class="more"><a href="https://github.com/${esc(repo)}/releases">Older releases on GitHub ↗</a></p>` : '');

const usageHtml = (u) =>
  `<div class="cards">${usageCards(u)
    .map((c) => `<div class="card"><div class="n">${num(c.value)}</div><div class="l">${esc(c.label)}</div>${c.hint ? `<div class="h">${esc(c.hint)}</div>` : ''}</div>`)
    .join('')}</div>
  <details class="notes"><summary>How these are counted</summary><div class="body">
    <p>Each copy of Throughline (from version 0.3.0) shares its own running totals once a day, with a random id that is not tied to a person, a computer or an account. Only numbers and dates are shared: no names, tickets, addresses or text${u.since ? `. Counting began on ${esc(u.since)}` : ''}.</p>
    <p>The numbers come from the extension itself, so they are an estimate, not an audit. The database accepts totals only as running totals that can grow at a plausible speed, caps how many new copies can appear per hour, and keeps one row per copy per day, so a made-up figure can add only a little and would stand out. GitHub’s own download counts, shown with each release below, are an independent check.</p>
  </div></details>`;

async function showUsage() {
  const box = $('usage-body');
  if (!box) return;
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
  if (!box) return;
  if (!repo) {
    box.innerHTML = '<p class="err">This page doesn’t know which repository to read. Open it from its GitHub Pages address, or add <code>?repo=owner/name</code>.</p>';
    return;
  }
  if ($('source')) $('source').href = `https://github.com/${repo}`;
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`, { headers: { Accept: 'application/vnd.github+json' } });
    if (r.status === 403 || r.status === 429) throw new Error('GitHub is limiting requests from this network for now. Try again later.');
    if (!r.ok) throw new Error(`GitHub answered ${r.status}.`);
    const list = rows(repo, await r.json());
    box.innerHTML = list.length ? releasesHtml(list) : '<p class="muted">Nothing has been released yet.</p>';
    // The button at the top goes straight to the newest zip.
    const top = $('get-latest');
    const latest = list.length ? newest(list)[0] : null;
    if (top && latest && latest.zip && latest.zip.url) {
      top.href = latest.zip.url;
      top.textContent = `Download ${latest.version}`;
    }
  } catch (e) {
    box.innerHTML = `<p class="err">${esc(e instanceof Error ? e.message : 'Couldn’t read the releases.')}</p>`;
  }
}

void showUsage();
void showReleases();
