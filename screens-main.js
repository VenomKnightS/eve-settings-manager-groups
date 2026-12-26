// ── Screen-size settings collections ──
// Save the current profile's core_*.dat as a named collection tagged with the system and screen it was made for, kept next to the program folder so it travels with the folder.
// Apply = copy a collection's core_*.dat over a profile (whole profile backed up first; EVE must be closed). EVE's settings can't be auto-scaled, so this labels and swaps whole sets.
import { execFile as sxExec } from "node:child_process";
import * as sxFs from "node:fs/promises";
import { hostname as sxHost } from "node:os";
var sxFile = () => process.env.ESM_SCREENS_FILE || s.join(s.dirname(process.execPath), "..", "eve-settings-screens.json");
var sxDir = () => s.join(s.dirname(sxFile()), "eve-settings-screens");
var sxDat = f => /^core_(char|user)_\d+\.dat$/.test(f);
var sxRunning = () => new Promise((ok, no) => process.platform === "win32" ? sxExec("tasklist", ["/FI", "IMAGENAME eq exefile.exe", "/FO", "CSV", "/NH"], { windowsHide: true }, (e, out) => e ? no(e) : ok(/exefile\.exe/i.test(out))) : ok(false));
var sxRead = async () => { try { const d = JSON.parse(await sxFs.readFile(sxFile(), "utf8")); d.items ||= []; return d; } catch (e) { if (e.code === "ENOENT") return { items: [] }; throw e; } };
var sxWrite = async d => { const f = sxFile(), t = f + ".tmp"; await sxFs.writeFile(t, JSON.stringify(d, null, 1), "utf8"); await sxFs.rename(t, f); };
r.handle("screens:load", async () => {
	try { return await sxRead(); } catch (e) { throw new Error("The collections file can't be read: " + e.message); }
});
r.handle("screens:save", async (_e, profile, meta) => {
	let l; try { l = (await sxFs.readdir(profile, { withFileTypes: true })).filter(e => e.isFile() && sxDat(e.name)).map(e => e.name); } catch (e) { return { err: "Can't read the settings folder: " + e.message }; }
	if (!l.length) return { err: "No settings files here to save." };
	const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), dir = s.join(sxDir(), id);
	await sxFs.mkdir(dir, { recursive: true });
	try {
		for (const f of l) { const src = await sxFs.readFile(s.join(profile, f)), st = await sxFs.stat(s.join(profile, f)); await sxFs.writeFile(s.join(dir, f), src); await sxFs.utimes(s.join(dir, f), st.mtime, st.mtime); if (!(await sxFs.readFile(s.join(dir, f))).equals(src)) throw new Error("copy of " + f + " differs"); }
	} catch (e) { await sxFs.rm(dir, { recursive: true, force: true }).catch(() => {}); return { err: "The collection wasn't saved cleanly: " + e.message }; }
	const item = { id, label: String(meta?.label || "").slice(0, 60).trim() || "Collection", screen: String(meta?.screen || "").slice(0, 40).trim(), system: sxHost(), when: Date.now(), files: l.length };
	const d = await sxRead(); d.items.push(item); await sxWrite(d);
	return { item };
});
r.handle("screens:apply", async (_e, profile, id) => {
	let on; try { on = await sxRunning(); } catch { return { err: "Couldn't check whether EVE is running, so nothing was applied." }; }
	if (on) return { err: "EVE is still running. Close every EVE window first, or the game writes its own settings back. Nothing was applied." };
	const dir = s.join(sxDir(), id);
	let l; try { l = (await sxFs.readdir(dir)).filter(sxDat); } catch { return { err: "This collection's files are missing." }; }
	if (!l.length) return { err: "This collection has no settings files." };
	// which target files already exist (these must be in the backup before we overwrite them)
	const have = [];
	for (const f of l) try { await sxFs.access(s.join(profile, f)); have.push(f); } catch {}
	const d = new Date(), p = n => String(n).padStart(2, "0"), name = `Before collection ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
	const bk = await SX_BACKUP(profile, name);
	for (const f of have) if (!(await sxFs.readFile(s.join(bk.path, f))).equals(await sxFs.readFile(s.join(profile, f)))) return { err: "The backup isn't complete, so nothing was applied." };
	let n = 0; const bad = [];
	for (const f of l) {
		const src = await sxFs.readFile(s.join(dir, f)), st = await sxFs.stat(s.join(dir, f)), to = s.join(profile, f), t = to + ".tmp";
		try { await sxFs.writeFile(t, src); await sxFs.utimes(t, st.mtime, st.mtime); await sxFs.rename(t, to); if (!(await sxFs.readFile(to)).equals(src)) throw new Error("differs"); n++; }
		catch (e) { bad.push(f); await sxFs.rm(t, { force: true }).catch(() => {}); }
	}
	return { n, bad, backup: name };
});
r.handle("screens:delete", async (_e, id) => {
	const d = await sxRead(); d.items = d.items.filter(x => x.id !== id); await sxWrite(d);
	await sxFs.rm(s.join(sxDir(), id), { recursive: true, force: true }).catch(() => {});
	return { ok: 1 };
});
