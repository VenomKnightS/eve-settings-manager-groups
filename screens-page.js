// Screen collections. Save the current settings tagged with the system and screen they were made for; keep one collection per screen; apply the matching one on each machine.
// EVE's core_*.dat can't be auto-scaled to a new resolution, so this labels and swaps whole sets rather than converting them.
(() => {
  const ipc = window.ipcRenderer, esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let items = [], page = null, dlg = null, msg = '', bad = false, ok = false, scr = '', lbl = '';
  const store = n => document.querySelector('#app')?.__vue_app__?.config.globalProperties.$pinia?._s.get(n);
  const prof = () => store('profile')?.activeProfile;
  const phys = () => ({ w: Math.round(screen.width * (window.devicePixelRatio || 1)), h: Math.round(screen.height * (window.devicePixelRatio || 1)) });
  const sizeName = (w, h) => w >= 3840 ? '4K' : w >= 2560 ? '1440p' : w >= 1920 ? '1080p' : (w + '×' + h);
  const detected = () => { const { w, h } = phys(); return `${sizeName(w, h)} (${w}×${h})`; };
  const PRESETS = ['1080p (1920×1080)', '1440p / 2K (2560×1440)', '4K (3840×2160)'];
  const when = t => { try { return new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); } catch { return ''; } };
  const say = (t, b) => { msg = t; bad = !!b; draw(); };
  const load = async () => { try { const d = await ipc.invoke('screens:load'); items = d.items || []; ok = true; } catch (e) { items = []; ok = false; msg = e.message; bad = true; } };

  function card(it) {
    return `<div class="sx-card"><div class="sx-ch"><b class="sx-n">${esc(it.label)}</b><button class="sx-del" data-del="${it.id}" title="Delete this collection">🗑</button></div>
      <div class="sx-meta">from <b>${esc(it.system || '?')}</b> · ${esc(it.screen || 'screen not set')} · ${it.files} file${it.files === 1 ? '' : 's'} · ${esc(when(it.when))}</div>
      <div class="sx-foot"><button class="sx-b sx-go" data-apply="${it.id}">Apply to this PC</button></div></div>`;
  }
  function draw() {
    if (!page) return;
    const p = prof(), ls = page.querySelector('.sx-list')?.scrollTop || 0;
    const groups = {};
    for (const it of items) (groups[it.screen || 'Screen not set'] ||= []).push(it);
    const keys = Object.keys(groups).sort();
    const presetBtns = PRESETS.map(v => `<button class="sx-pill ${scr === v ? 'sx-on' : ''}" data-scr="${esc(v)}">${esc(v)}</button>`).join('') +
      `<button class="sx-pill ${scr === detected() ? 'sx-on' : ''}" data-scr="${esc(detected())}" title="What this monitor reports now">This screen: ${esc(detected())}</button>`;
    page.innerHTML = `<div class="sx-head"><b>Screen collections</b><span class="sx-dim">Profile: ${esc(p?.name || 'none')}</span><span class="sx-sp"></span><button class="sx-b" data-close>Close</button></div>
      ${msg ? `<div class="sx-msg ${bad ? 'sx-bad' : ''}">${esc(msg)}</div>` : ''}
      <div class="sx-save"><div class="sx-dim">This PC's screen reads <b>${esc(detected())}</b>. Save the current settings as a collection so you can apply them on a machine with the same screen.</div>
        <div class="sx-field"><label>Name</label><input class="sx-lbl" placeholder="e.g. Main 4K layout" value="${esc(lbl)}" maxlength="60"></div>
        <div class="sx-field"><label>Screen</label><div class="sx-pills">${presetBtns}</div></div>
        <div class="sx-field"><label>or type</label><input class="sx-cust" placeholder="custom, e.g. 3440×1440 ultrawide" value="${esc(PRESETS.includes(scr) || scr === detected() ? '' : scr)}" maxlength="40"></div>
        <div class="sx-foot"><button class="sx-b sx-go" data-save ${p && scr ? '' : 'disabled'}>Save current settings${scr ? ` as “${esc(scr)}”` : ''}</button>${p ? '' : '<span class="sx-why">Pick a profile on the left first.</span>'}${p && !scr ? '<span class="sx-why">Pick or type a screen.</span>' : ''}</div></div>
      <div class="sx-list">${keys.length ? keys.map(k => `<div class="sx-grp"><div class="sx-gh">${esc(k)}</div>${groups[k].map(card).join('')}</div>`).join('') : '<div class="sx-dim sx-big">No collections yet. Set up EVE the way you like for this screen, then save it above. Do the same on your other machine for its screen.</div>'}</div>`;
    const el = page.querySelector('.sx-list'); if (el) el.scrollTop = ls;
  }
  function ask(it) {
    const d = detected();
    dlg = document.createElement('div'); dlg.className = 'sx-dlg';
    dlg.innerHTML = `<div class="sx-box"><h3>Apply this collection?</h3>
      <p><b>${esc(it.label)}</b><br><span class="sx-dim">made on ${esc(it.system || '?')} for ${esc(it.screen || 'an unset screen')}</span></p>
      ${it.screen && it.screen !== d && !it.screen.includes(d) ? `<p class="sx-warn">Heads up: this collection is for ${esc(it.screen)}, but this PC's screen reads ${esc(d)}. EVE window positions won't rescale, so some windows may sit off to the side until you nudge them.</p>` : ''}
      <p class="sx-warn">This replaces up to ${it.files} settings file${it.files === 1 ? '' : 's'} in the current profile. The whole profile is backed up first. Close every EVE window before you go on.</p>
      <div class="sx-foot"><button class="sx-b" data-no>Cancel</button><button class="sx-b sx-go" data-yes="${it.id}">Back up and apply</button></div></div>`;
    page.append(dlg);
    dlg.onclick = async e => {
      e.stopPropagation(); if (e.target.closest('[data-no]')) return dlg.remove();
      const y = e.target.closest('[data-yes]'); if (!y || y.disabled) return; y.disabled = true; y.textContent = 'Applying…';
      const path = prof()?.path; let r;
      try { r = await ipc.invoke('screens:apply', path, y.dataset.yes); } catch (x) { r = { err: 'Something went wrong: ' + x.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, '') }; }
      dlg.remove(); await store('backup')?.loadBackups?.(); await store('settings')?.loadSettings?.();
      if (r.err) say(r.err, true); else say(`${r.n} file${r.n === 1 ? '' : 's'} applied.${r.bad?.length ? ` Not applied: ${r.bad.join(', ')}.` : ''} To undo, put back “${r.backup}” in the list of backups on the left.`, r.bad?.length > 0);
    };
  }
  async function open() {
    if (page) return shut();
    await load(); msg = msg || ''; if (!lbl) lbl = detected(); if (!scr) scr = detected();
    const host = document.querySelector('.right-panel'); if (!host) return;
    page = document.createElement('div'); page.className = 'sx'; host.style.position = 'relative';
    page.style.bottom = (document.querySelector('.action-bar')?.offsetHeight || 53) + 'px'; host.append(page);
    page.oninput = e => { if (e.target.matches('.sx-lbl')) lbl = e.target.value; else if (e.target.matches('.sx-cust')) { scr = e.target.value.trim(); page.querySelector('[data-save]')?.toggleAttribute('disabled', !(prof() && scr)); page.querySelectorAll('.sx-pill').forEach(b => b.classList.remove('sx-on')); } };
    page.onclick = async e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return; const t = b.dataset;
      if ('close' in t) return shut(); if (!ok) return;
      if (t.scr !== undefined) { scr = t.scr; draw(); }
      else if ('save' in t) {
        const path = prof()?.path; if (!path || !scr) return;
        b.disabled = true; b.textContent = 'Saving…';
        let r; try { r = await ipc.invoke('screens:save', path, { label: lbl.trim() || scr, screen: scr }); } catch (x) { r = { err: x.message }; }
        if (r.err) say(r.err, true); else { lbl = ''; await load(); say(`Saved “${r.item.label}” for ${r.item.screen}.`); }
      }
      else if (t.apply) { const it = items.find(x => x.id === t.apply); if (it) ask(it); }
      else if (t.del) { if (b.dataset.sure) { try { await ipc.invoke('screens:delete', t.del); } catch {} await load(); draw(); } else { b.dataset.sure = 1; b.textContent = 'Delete?'; b.classList.add('sx-sure'); } }
    };
    draw(); page.querySelector('.sx-lbl')?.focus();
  }
  const shut = () => { page?.remove(); page = null; };
  const button = () => { const bar = document.querySelector('.action-bar'); if (!bar || bar.querySelector('.sx-open')) return; const b = document.createElement('button'); b.className = 'el-button sx-open'; b.type = 'button'; b.textContent = '🖥 Screens'; b.onclick = open; bar.insertBefore(b, bar.querySelector('.action-bar-right')); };
  new MutationObserver(button).observe(document.documentElement, { childList: true, subtree: true });
  const st = document.createElement('style'); st.textContent = `
.sx{position:absolute;inset:0 0 53px 0;z-index:20;background:#0f1520;color:#c8d8e8;display:flex;flex-direction:column;font:14px 'Segoe UI',Arial,sans-serif;padding:12px;gap:10px}
.sx *{box-sizing:border-box}.sx button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}.sx input{font:inherit;color:#c8d8e8;background:#131c2a;border:1px solid #1e3050;border-radius:6px;padding:6px 9px;outline:none;width:100%}.sx input:focus{border-color:#40c8c8}
.sx-head,.sx-foot,.sx-ch{display:flex;align-items:center;gap:8px}.sx-head b{color:#c8a84b;font-size:17px;letter-spacing:.5px}.sx-sp{flex:1}.sx-dim{color:#8fa0b4;font-size:12.5px;font-weight:400;line-height:1.5}
.sx .sx-b{border:1px solid #1e3050;border-radius:6px;padding:6px 12px;background:#131c2a}.sx .sx-b:hover:not(:disabled){border-color:#40c8c8}.sx .sx-b:disabled{opacity:.4;cursor:default}.sx .sx-go{background:#1a3a1e;border-color:#3f7f3f}.sx .sx-go:hover:not(:disabled){border-color:#60c060}
.sx-msg{border:1px solid #3f7f3f;border-radius:6px;padding:8px 10px;color:#8fd08f}.sx-bad{border-color:#1e3050;color:#e06060}
.sx-save{background:#131c2a;border:1px solid #1e3050;border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:8px}
.sx-field{display:flex;align-items:center;gap:10px}.sx-field>label{color:#8fa0b4;font-size:12.5px;width:56px;flex:none}.sx-pills{display:flex;gap:6px;flex-wrap:wrap;flex:1}
.sx .sx-pill{border:1px solid #1e3050;border-radius:14px;padding:4px 11px;background:#0f1520;font-size:12.5px;color:#8fa0b4}.sx .sx-pill:hover{border-color:#40c8c8;color:#c8d8e8}.sx .sx-on{border-color:#40c8c8;color:#40c8c8;background:#143a44}
.sx-list{overflow:auto;flex:1;display:flex;flex-direction:column;gap:12px}.sx-grp{display:flex;flex-direction:column;gap:8px}.sx-gh{color:#c8a84b;font-size:13px;letter-spacing:.5px;border-bottom:1px solid #1e3050;padding-bottom:3px}
.sx-card{background:#131c2a;border:1px solid #1e3050;border-left:4px solid #40c8c8;border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:6px}.sx-ch{align-items:baseline}.sx-n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sx-meta{color:#8fa0b4;font-size:12.5px}.sx .sx-del{flex:none;color:#4a5a6c;font-size:13px;padding:2px 6px;border-radius:4px}.sx .sx-del:hover{color:#d07030;background:#231a16}.sx .sx-sure{color:#e06060}
.sx-why,.sx-warn{color:#d07030;font-size:13px}.sx-big{font-size:14px;line-height:1.6;padding:20px;text-align:center}
.sx-dlg{position:fixed;inset:0;background:#0a0e14cc;display:flex;align-items:center;justify-content:center;z-index:30}.sx-box{background:#0f1520;border:1px solid #1e3050;border-radius:8px;padding:18px;width:min(560px,90vw);max-height:85vh;display:flex;flex-direction:column;gap:4px}.sx-box h3{margin:0 0 4px;color:#c8a84b}.sx-box p{margin:4px 0;line-height:1.5}.sx-box .sx-foot{justify-content:flex-end;margin-top:8px}
`; document.head.append(st); button();
})();
