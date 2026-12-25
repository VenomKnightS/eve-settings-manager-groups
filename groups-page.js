// Groups with a master. A page over the lists: tick characters or accounts, add them to a group, pick its master, copy the master to the rest.
(() => {
  const ipc = window.ipcRenderer, esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const COL = ['#40c8c8', '#c8a84b', '#60c060', '#9060c0', '#4090d0', '#d07030', '#c86a9a', '#8fa0b4'];
  let D = { groups: [] }, tick = new Set(), q = '', cur = '', WHO = {}, showIgn = false, page = null, dlg = null, msg = '', bad = false, ok = false;
  const store = n => document.querySelector('#app')?.__vue_app__?.config.globalProperties.$pinia?._s.get(n);
  const files = () => { const s = store('settings'); return s ? [...s.charFiles, ...s.userFiles] : []; };
  // ignored characters / accounts are hidden from the lists and from the search, but kept in any group they are already in
  const shown = () => { const h = new Set(D.ignore || []); return files().filter(f => !h.has(f.filename)); };
  const label = (f, id) => { const s = store('settings'), note = s?.descriptions?.[id]; return f?.type === 'char' || id.startsWith('core_char_') ? f?.charName || s?.charNames?.[id.match(/\d+/)[0]] || id.match(/\d+/)[0] : note || 'Account ' + id.match(/\d+/)[0]; };
  // a name for an account number, only while it has no note of its own
  const guess = f => { const s = store('settings'); return f.type !== 'user' || !s || s.descriptions?.[f.filename] ? '' : (WHO[f.id] || []).map(c => s.charNames?.[c] || s.charFiles.find(x => x.id === c)?.charName).filter(Boolean).slice(0, 3).join(', '); };
  const who = async () => { const p = store('server')?.activeServer?.path; if (p) try { WHO = await ipc.invoke('groups:accounts', p); } catch { WHO = {}; } if (page && !page.querySelector('.gx-dlg')) draw(); };
  const isChar = id => id.startsWith('core_char_'), K = id => isChar(id) ? 'master' : 'masterAcc', of = id => D.groups.findIndex(g => g.m.includes(id));
  const save = async () => { try { await ipc.invoke('groups:save', D); } catch (e) { say("The groups couldn't be saved: " + e.message, true); } };
  const say = (t, b) => { msg = t; bad = !!b; draw(); };
  // what a group would copy right now: only files that are in this profile
  const jobs = g => { const have = new Set(files().map(f => f.filename)); return ['master', 'masterAcc'].map(k => { const from = g[k], to = g.m.filter(x => K(x) === k && x !== from && have.has(x)); return from && have.has(from) && to.length ? { from, to } : null; }).filter(Boolean); };
  const why = g => { const have = new Set(files().map(f => f.filename)); for (const k of ['master', 'masterAcc']) { const l = g.m.filter(x => K(x) === k); if (l.length > 1 && !g[k]) return k === 'master' ? 'Click the ☆ of the master character.' : 'Click the ☆ of the master account.'; if (g[k] && !have.has(g[k])) return 'The master isn\'t in this profile.'; } return jobs(g).length ? '' : 'Add at least two characters.'; };

  // the drawer of ignored names at the foot of the list
  function ignDrawer() {
    const h = new Set(D.ignore || []), l = files().filter(f => h.has(f.filename)).sort((a, b) => label(a, a.filename).localeCompare(label(b, b.filename), undefined, { numeric: true }));
    if (!l.length) return '';
    return `<div class="gx-igwrap"><button class="gx-igtog" data-igtog>${showIgn ? '▾' : '▸'} Ignored (${l.length})</button>${showIgn ? l.map(f => `<div class="gx-igrow"><span class="gx-n gx-dim">${esc(label(f, f.filename))}</span><button class="gx-b gx-igback" data-unign="${f.filename}">show</button></div>`).join('') : ''}</div>`;
  }
  function draw() {
    if (!page) return; const F = files(), by = new Map(F.map(f => [f.filename, f])), top = page.querySelector('.gx-list')?.scrollTop || 0, gt = page.querySelector('.gx-groups')?.scrollTop || 0, prof = store('profile')?.activeProfile?.name;
    const line = f => { const i = of(f.filename); return `<label class="gx-row ${f.filename === cur ? 'gx-cur' : ''}" data-row="${f.filename}"><input type="checkbox" data-t="${f.filename}" ${tick.has(f.filename) ? 'checked' : ''}><span class="gx-n">${esc(label(f, f.filename))}</span>${guess(f) ? `<button class="gx-sug" data-note="${f.filename}" title="Saved at the same moment as this character. Click to keep it as the note of this account">${esc(guess(f))}? ✓</button>` : ''}${i >= 0 ? `<span class="gx-tag" style="--c:${COL[i % 8]}">${D.groups[i][K(f.filename)] === f.filename ? '★ ' : ''}${esc(D.groups[i].name)}</span>` : ''}<button class="gx-ign" data-ign="${f.filename}" title="Hide this one. Bring it back from “Ignored” at the bottom">✕</button></label>`; };
    const list = t => shown().filter(f => f.type === t).sort((a, b) => label(a, a.filename).localeCompare(label(b, b.filename), undefined, { numeric: true })).map(line).join('') || '<div class="gx-dim">None</div>';
    const mem = (g, i) => ['master', 'masterAcc'].map(k => { const l = g.m.filter(x => K(x) === k).sort((a, b) => (b === g[k]) - (a === g[k]) || label(by.get(a), a).localeCompare(label(by.get(b), b))); return l.length ? `<div class="gx-kind">${k === 'master' ? 'Characters' : 'Accounts'}</div>` + l.map(x => `<div class="gx-mem ${x === g[k] ? 'gx-m' : ''} ${by.has(x) ? '' : 'gx-gone'}"><button data-star="${i}|${x}" title="${x === g[k] ? 'This is the master: its settings go to the others' : 'Make this one the master'}">${x === g[k] ? '★' : '☆'}</button><span class="gx-n">${esc(label(by.get(x), x))}</span>${x === g[k] ? '<span class="gx-ms">master</span>' : by.has(x) ? '' : '<span class="gx-dim">not in this profile</span>'}<button data-out="${i}|${x}" title="Take out of this group">✕</button></div>`).join('') : ''; }).join('');
    page.innerHTML = `<div class="gx-head"><b>Groups</b><span class="gx-dim">Profile: ${esc(prof || 'none')}</span><span class="gx-sp"></span><button class="gx-b gx-go" data-all ${D.groups.some(g => !why(g)) ? '' : 'disabled'}>Update groups</button><button class="gx-b" data-close>Close</button></div>${msg ? `<div class="gx-msg ${bad ? 'gx-bad' : ''}">${esc(msg)}</div>` : ''}
      <div class="gx-cols"><div class="gx-left"><input class="gx-q" placeholder="Type the start of a name" title="↓ and ↑ go to the next and previous match, Enter ticks" value="${esc(q)}"><div class="gx-hint gx-dim">↓ next match · Enter ticks it</div><div class="gx-list"><h4>Characters</h4>${list('char')}<h4>Accounts <span class="gx-dim">(optional: EVE keeps some settings per account)</span></h4>${shown().some(guess) ? `<div class="gx-dim gx-sugs">Names with a “?” are a guess: saved at the same moment. <button class="gx-sug" data-notes>Keep all ${shown().filter(guess).length} as notes</button></div>` : ''}${list('user')}${ignDrawer()}</div></div>
      <div class="gx-right"><div class="gx-bar"><button class="gx-b" data-new>＋ New group${tick.size ? ` with ${tick.size} ticked` : ''}</button>${tick.size ? '<button class="gx-b gx-x" data-untick>Untick all</button>' : ''}</div><div class="gx-groups">${D.groups.map((g, i) => { const w = why(g); return `<div class="gx-card" style="--c:${COL[i % 8]}"><div class="gx-ch"><input data-name="${i}" value="${esc(g.name)}" maxlength="40"><button data-del="${i}" title="Delete this group. Nobody's settings change">🗑</button></div>${mem(g, i) || '<div class="gx-dim">Empty. Tick characters on the left, then press Add.</div>'}<div class="gx-foot"><button class="gx-b" data-add="${i}" ${tick.size ? '' : 'disabled'}>Add ticked${tick.size ? ` (${tick.size})` : ''}</button><button class="gx-b gx-go" data-up="${i}" ${w ? 'disabled' : ''}>Update this group</button></div>${w && g.m.length ? `<div class="gx-why">${esc(w)}</div>` : ''}</div>`; }).join('') || '<div class="gx-dim gx-big">No groups yet. Tick the characters that should look the same, press “New group”, then click the ☆ of the one that is set up right.</div>'}</div></div></div>`;
    page.querySelector('.gx-list').scrollTop = top; page.querySelector('.gx-groups').scrollTop = gt;
  }
  // like Explorer: jump to the first name that starts with what is typed, else to a later word that does. The list stays whole
  const hits = () => { const l = [...page.querySelectorAll('[data-row]')].map(e => ({ id: e.dataset.row, n: e.querySelector('.gx-n').textContent.toLowerCase() })), s = l.filter(x => x.n.startsWith(q)); return !q ? [] : s.length ? s : l.filter(x => x.n.includes(' ' + q)); };
  function jump(step) {
    const h = hits(), i = h.findIndex(x => x.id === cur); cur = h.length ? h[step ? (i + step + h.length) % h.length : 0].id : '';
    for (const e of page.querySelectorAll('[data-row]')) e.classList.toggle('gx-cur', e.dataset.row === cur);
    page.querySelector('.gx-cur')?.scrollIntoView({ block: 'nearest' }); page.querySelector('.gx-hint').textContent = !q ? '↓ next match · Enter ticks it' : h.length ? `${h.findIndex(x => x.id === cur) + 1} of ${h.length} · ↓ next · Enter ticks it` : 'No name starts with that';
  }
  // adding somebody takes them out of their old group: one group each, so nobody gets two masters
  const put = g => { for (const id of tick) { for (const o of D.groups) if (o !== g && o.m.includes(id)) { o.m = o.m.filter(x => x !== id); if (o[K(id)] === id) delete o[K(id)]; } if (!g.m.includes(id)) g.m.push(id); } tick.clear(); };
  function ask(gs) {
    const F = new Map(files().map(f => [f.filename, f])), go = gs.filter(g => !why(g)), skip = gs.filter(g => why(g)), all = go.flatMap(jobs), n = all.reduce((s, j) => s + j.to.length, 0);
    dlg = document.createElement('div'); dlg.className = 'gx-dlg';
    dlg.innerHTML = `<div class="gx-box"><h3>Copy settings?</h3><div class="gx-sum">${go.map(g => `<p><b>${esc(g.name)}</b>${jobs(g).map(j => `<br>★ ${esc(label(F.get(j.from), j.from))} <span class="gx-dim">→</span> ${j.to.map(x => esc(label(F.get(x), x))).join(', ')}`).join('')}</p>`).join('')}${skip.length ? `<p class="gx-warn">Skipped, not ready: ${skip.map(g => esc(g.name)).join(', ')}</p>` : ''}</div><p class="gx-warn">This replaces the settings of ${n} ${n === 1 ? 'file' : 'files'}. The whole profile is backed up first. Close EVE before you go on.</p><div class="gx-foot"><button class="gx-b" data-no>Cancel</button><button class="gx-b gx-go" data-yes>Back up and copy</button></div></div>`;
    page.append(dlg);
    dlg.onclick = async e => {
      e.stopPropagation(); if (e.target.closest('[data-no]')) return dlg.remove(); const y = e.target.closest('[data-yes]'); if (!y || y.disabled) return; y.disabled = true; y.textContent = 'Copying…';
      const path = store('profile')?.activeProfile?.path; let r; try { r = await ipc.invoke('groups:update', path, all); } catch (x) { r = { err: 'Something went wrong: ' + x.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, '') }; }
      dlg.remove(); await store('backup')?.loadBackups?.(); await store('settings')?.loadSettings?.();
      if (r.err) say(r.err, true); else say(`${r.n} updated.${r.bad.length ? ` Not updated: ${r.bad.map(x => label(F.get(x), x)).join(', ')}.` : ''} To undo, put back “${r.backup}” in the list of backups on the left.`, r.bad.length > 0);
    };
  }
  async function open() {
    if (page) return shut(); try { D = await ipc.invoke('groups:load'); D.groups ||= []; D.ignore ||= []; ok = true; msg = ''; bad = false; } catch (e) { ok = false; D = { groups: [], ignore: [] }; msg = e.message; bad = true; }
    const host = document.querySelector('.right-panel'); page = document.createElement('div'); page.className = 'gx'; host.style.position = 'relative'; page.style.bottom = (document.querySelector('.action-bar')?.offsetHeight || 53) + 'px'; host.append(page);
    page.oninput = e => { if (e.target.matches('.gx-q')) { q = e.target.value.trimStart().toLowerCase(); jump(0); } };
    page.onkeydown = e => {
      if (page.querySelector('.gx-dlg')) return; const f = page.querySelector('.gx-q');
      if (e.target !== f) { if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.target.matches('input:not([type=checkbox])')) f.select(), f.focus(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); jump(e.key === 'ArrowDown' ? 1 : -1); }
      else if (e.key === 'Enter' && cur && q) { tick.has(cur) ? tick.delete(cur) : tick.add(cur); draw(); const n = page.querySelector('.gx-q'); n.focus(); n.select(); }
    };
    page.onchange = e => { const t = e.target.dataset; if (t.t) { e.target.checked ? tick.add(t.t) : tick.delete(t.t); draw(); } else if (t.name !== undefined) { D.groups[+t.name].name = e.target.value.trim() || 'Group'; save(); draw(); } };
    page.onclick = e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return; const t = b.dataset; if ('close' in t) return shut(); if (!ok) return;
      if (t.ign) { e.preventDefault(); (D.ignore ||= []).push(t.ign); tick.delete(t.ign); if (cur === t.ign) cur = ''; save(); draw(); }
      else if (t.unign) { D.ignore = (D.ignore || []).filter(x => x !== t.unign); save(); draw(); }
      else if ('igtog' in t) { showIgn = !showIgn; draw(); }
      else if (t.note || 'notes' in t) { e.preventDefault(); const s = store('settings'); (async () => { for (const f of shown().filter(f => guess(f) && (!t.note || f.filename === t.note)).map(f => [f.filename, guess(f)])) await s.setDescription(...f); draw(); })(); }
      else if ('new' in t) { const g = { name: 'Group ' + (D.groups.length + 1), m: [] }; D.groups.push(g); put(g); save(); draw(); page.querySelector(`[data-name="${D.groups.length - 1}"]`)?.select(); }
      else if ('untick' in t) { tick.clear(); draw(); }
      else if (t.add) { put(D.groups[+t.add]); save(); draw(); }
      else if (t.star || t.out) { const [i, id] = (t.star || t.out).split('|'), g = D.groups[+i]; if (t.star) g[K(id)] = id; else { g.m = g.m.filter(x => x !== id); if (g[K(id)] === id) delete g[K(id)]; } msg = ''; save(); draw(); }
      else if (t.del) { if (b.dataset.sure || !D.groups[+t.del].m.length) { D.groups.splice(+t.del, 1); save(); draw(); } else { b.dataset.sure = 1; b.textContent = 'Delete group?'; b.classList.add('gx-sure'); } }
      else if (t.up) ask([D.groups[+t.up]]); else if ('all' in t) ask(D.groups.filter(g => g.m.length));
    };
    draw(); watch(); who(); page.querySelector('.gx-q').focus();
  }
  const shut = () => { page?.remove(); page = null; tick.clear(); q = cur = ''; };
  // names arrive a moment later, and the profile can change underneath: draw again then
  let sub = false; function watch() { if (sub) return; const a = store('settings'), b = store('profile'); if (!a || !b) return; sub = true; let t; const f = () => { clearTimeout(t); t = setTimeout(() => { if (page && !page.contains(document.activeElement?.closest?.('input[data-name]')) && !page.querySelector('.gx-dlg')) draw(); }, 150); }; a.$subscribe(f); b.$subscribe(() => { tick.clear(); f(); }); }
  const button = () => { const bar = document.querySelector('.action-bar'); if (!bar || bar.querySelector('.gx-open')) return; const b = document.createElement('button'); b.className = 'el-button gx-open'; b.type = 'button'; b.textContent = '👥 Groups'; b.onclick = open; bar.insertBefore(b, bar.querySelector('.action-bar-right')); setTimeout(who, 1500); };
  new MutationObserver(button).observe(document.documentElement, { childList: true, subtree: true });
  const st = document.createElement('style'); st.textContent = `
.gx{position:absolute;inset:0 0 53px 0;z-index:20;background:#0f1520;color:#c8d8e8;display:flex;flex-direction:column;font:14px 'Segoe UI',Arial,sans-serif;padding:12px;gap:10px}
.gx *{box-sizing:border-box}.gx button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}.gx input{font:inherit;color:#c8d8e8;background:#131c2a;border:1px solid #1e3050;border-radius:6px;padding:6px 9px;outline:none}.gx input:focus{border-color:#40c8c8}.gx input[type=checkbox]{accent-color:#40c8c8;width:16px;height:16px;flex:none}
.gx-head,.gx-bar,.gx-foot,.gx-ch{display:flex;align-items:center;gap:8px}.gx-head b{color:#c8a84b;font-size:17px;letter-spacing:.5px}.gx-sp{flex:1}.gx-dim{color:#8fa0b4;font-size:12.5px;font-weight:400}
.gx .gx-b{border:1px solid #1e3050;border-radius:6px;padding:6px 12px;background:#131c2a}.gx .gx-b:hover:not(:disabled){border-color:#40c8c8}.gx .gx-b:disabled{opacity:.4;cursor:default}.gx .gx-go{background:#1a3a1e;border-color:#3f7f3f}.gx .gx-go:hover:not(:disabled){border-color:#60c060}
.gx-msg{border:1px solid #3f7f3f;border-radius:6px;padding:8px 10px;color:#8fd08f}.gx-bad{border-color:#1e3050;color:#e06060}
.gx-cols{flex:1;min-height:0;display:grid;grid-template-columns:minmax(260px,2fr) 3fr;gap:12px}.gx-left,.gx-right{display:flex;flex-direction:column;gap:8px;min-height:0}.gx-list{overflow:auto;flex:1;background:#131c2a;border-radius:6px;padding:4px 8px}.gx h4{margin:10px 0 4px;color:#c8a84b;font-size:13px}
.gx-row{display:flex;align-items:center;gap:8px;padding:5px 4px;border-radius:4px;cursor:pointer}.gx-row:hover{background:#182539}.gx .gx-sug{color:#8fa0b4;font-size:12.5px;font-style:italic;padding:1px 6px;border:1px dashed #2a4068;border-radius:10px;max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gx .gx-sug:hover{color:#40c8c8;border-color:#40c8c8}.gx-sugs{padding:2px 4px 6px;line-height:1.9}.gx-cur{background:#143a44!important;box-shadow:inset 3px 0 0 #40c8c8}.gx-n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gx .gx-ign{flex:none;color:#4a5a6c;font-size:13px;padding:0 5px;border-radius:4px}.gx .gx-ign:hover{color:#d07030;background:#231a16}
.gx-igwrap{margin-top:12px;border-top:1px solid #1e3050;padding-top:6px}.gx-igtog{color:#8fa0b4;font-size:12.5px;padding:5px 4px;width:100%;text-align:left}.gx-igtog:hover{color:#40c8c8}.gx-igrow{display:flex;align-items:center;gap:8px;padding:3px 4px 3px 16px}.gx .gx-igback{padding:2px 9px;font-size:12px}.gx-tag{font-size:12px;border:1px solid var(--c);color:var(--c);border-radius:10px;padding:1px 8px;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gx-groups{overflow:auto;flex:1;display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px;align-content:start}.gx-card{background:#131c2a;border:1px solid #1e3050;border-left:4px solid var(--c);border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:3px}.gx-ch input{flex:1;min-width:0;font-weight:600;background:transparent;border-color:transparent;padding:4px 6px}.gx-ch input:hover{border-color:#1e3050}
.gx-kind{color:#8fa0b4;font-size:12px;margin-top:6px}.gx-mem{display:flex;align-items:center;gap:6px;padding:2px 4px;border-radius:4px}.gx-mem:hover{background:#182539}.gx-m{color:#c8a84b;font-weight:600}.gx-ms{font-size:12px}.gx-gone{opacity:.5}.gx .gx-mem button{padding:0 3px;font-size:15px;color:#8fa0b4}.gx .gx-m button:first-child{color:#c8a84b}.gx .gx-mem button:hover{color:#40c8c8}
.gx-foot{margin-top:8px;flex-wrap:wrap}.gx-why,.gx-warn{color:#d07030;font-size:13px}.gx .gx-sure{color:#e06060}.gx-big{font-size:14px;line-height:1.6;grid-column:1/-1;padding:20px}
.gx-dlg{position:fixed;inset:0;background:#0a0e14cc;display:flex;align-items:center;justify-content:center;z-index:30}.gx-box{background:#0f1520;border:1px solid #1e3050;border-radius:8px;padding:18px;width:min(620px,90vw);max-height:85vh;display:flex;flex-direction:column}.gx-box h3{margin:0 0 8px;color:#c8a84b}.gx-box .gx-foot{justify-content:flex-end}.gx-sum{overflow:auto;line-height:1.6}.gx-sum p{margin:0 0 8px}
`; document.head.append(st); button();
})();
