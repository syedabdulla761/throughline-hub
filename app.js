// Copyright (c) 2026 Syed Abdulla. All rights reserved. Source-available: see LICENSE.
/* The releases page: reads GitHub's public release list in the visitor's browser and draws it. Nothing is stored and nothing is sent anywhere else. */
import { esc, repoFromLocation, rows, size, tracker } from './lib.js';

const $ = (id) => document.getElementById(id);
const repo = repoFromLocation(location.hostname, location.pathname, location.search);

const releasesHtml = (list) =>
  list
    .map((r, i) => {
      const zip = r.zip && r.zip.url ? `<a class="btn" href="${esc(r.zip.url)}">Download ${esc(r.zip.name)}${r.zip.size ? ` (${esc(size(r.zip.size))})` : ''}</a>` : '<span class="muted">No zip attached.</span>';
      return `<article class="rel">
        <h2>${esc(r.title)}${i === 0 ? ' <span class="tag">latest</span>' : ''}${r.pre ? ' <span class="tag">pre-release</span>' : ''}</h2>
        <p class="muted">Version ${esc(r.version)}${r.date ? ` · ${esc(r.date)}` : ''}</p>
        ${r.notes ? `<p class="notes">${esc(r.notes)}</p>` : ''}
        <p>${zip} <a href="${esc(r.page)}">On GitHub ↗</a></p>
      </article>`;
    })
    .join('');

const trackerHtml = (t) =>
  `<p class="big">${t.total}<span class="muted"> downloads of the zip, all versions</span></p>` +
  t.versions
    .map((v) => `<div class="bar"><span class="v">${esc(v.version)}</span><span class="fill" style="width:${Math.max(2, Math.round(v.share * 100))}%"></span><span class="n">${v.downloads}</span></div>`)
    .join('') +
  '<p class="muted">These are GitHub’s own counts of how often each zip was downloaded. They count downloads, not people: one person may download twice, and an update done from Settings counts as a download too.</p>';

function tab(name) {
  for (const t of ['releases', 'tracker']) {
    $(`tab-${t}`).setAttribute('aria-selected', String(t === name));
    $(t).hidden = t !== name;
  }
  history.replaceState(null, '', `#${name}`);
}

async function main() {
  $('tab-releases').onclick = () => tab('releases');
  $('tab-tracker').onclick = () => tab('tracker');
  tab(location.hash === '#tracker' ? 'tracker' : 'releases');
  if (!repo) {
    $('releases').innerHTML = '<p class="err">This page doesn’t know which repository to read. Open it from its GitHub Pages address, or add <code>?repo=owner/name</code>.</p>';
    $('tracker').innerHTML = $('releases').innerHTML;
    return;
  }
  $('source').href = `https://github.com/${repo}`;
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`, { headers: { Accept: 'application/vnd.github+json' } });
    if (r.status === 403 || r.status === 429) throw new Error('GitHub is limiting requests from this network for now. Try again later.');
    if (!r.ok) throw new Error(`GitHub answered ${r.status}.`);
    const list = rows(repo, await r.json());
    $('releases').innerHTML = list.length ? releasesHtml(list) : '<p class="muted">Nothing has been released yet.</p>';
    $('tracker').innerHTML = list.length ? trackerHtml(tracker(list)) : '<p class="muted">Nothing has been released yet.</p>';
  } catch (e) {
    const m = `<p class="err">${esc(e instanceof Error ? e.message : 'Couldn’t read the releases.')}</p>`;
    $('releases').innerHTML = m;
    $('tracker').innerHTML = m;
  }
}

void main();
