// ── Groups with a master ──
// Groups are kept in one file next to the program folder. Copying only ever touches existing core_char_<id>.dat / core_user_<id>.dat files of one profile.
import { execFile as gxExec } from "node:child_process";
import * as gxFs from "node:fs/promises";
var gxFile = () => process.env.ESM_GROUPS_FILE || s.join(s.dirname(process.execPath), "..", "eve-settings-groups.json");
var gxRunning = () => new Promise((ok, no) => process.platform === "win32" ? gxExec("tasklist", ["/FI", "IMAGENAME eq exefile.exe", "/FO", "CSV", "/NH"], { windowsHide: true }, (e, out) => e ? no(e) : ok(/exefile\.exe/i.test(out))) : ok(false));
r.handle("groups:load", async () => {
	try { return JSON.parse(await gxFs.readFile(gxFile(), "utf8")); }
	catch (e) { if (e.code === "ENOENT") return { groups: [] }; throw new Error("The groups file can't be read: " + e.message); }
});
r.handle("groups:save", async (_e, data) => {
	const f = gxFile(), t = f + ".tmp";
	await gxFs.writeFile(t, JSON.stringify(data, null, 1), "utf8"); await gxFs.rename(t, f);
});
r.handle("groups:update", async (_e, profile, jobs) => {
	let on; try { on = await gxRunning(); } catch { return { err: "Couldn't check whether EVE is running, so nothing was copied." }; }
	if (on) return { err: "EVE is still running. Close every EVE window first, or the game writes its own settings back. Nothing was copied." };
	const kind = f => /^core_(char|user)_\d+\.dat$/.exec(f)?.[1], seen = new Set(), src = new Map(), st = new Map();
	for (const j of jobs) {
		const k = kind(j.from); if (!k) throw new Error("Not a settings file: " + j.from);
		const b = await gxFs.readFile(s.join(profile, j.from)); if (!b.length) return { err: j.from + " is empty, so nothing was copied." }; src.set(j.from, b); st.set(j.from, (await gxFs.stat(s.join(profile, j.from))).mtime);
		for (const f of j.to) {
			if (kind(f) !== k || f === j.from) throw new Error("Can't copy " + j.from + " to " + f);
			if (seen.has(f)) return { err: f + " is in two groups, so nothing was copied." }; seen.add(f);
			await gxFs.access(s.join(profile, f));
		}
	}
	if (jobs.some(j => seen.has(j.from))) return { err: "A master is also a member of another group, so nothing was copied." };
	if (!seen.size) return { err: "Nothing to copy." };
	const d = new Date(), p = n => String(n).padStart(2, "0"), name = `Before groups ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
	const bk = await GX_BACKUP(profile, name);
	for (const f of seen) if (!(await gxFs.readFile(s.join(bk.path, f))).equals(await gxFs.readFile(s.join(profile, f)))) return { err: "The backup isn't complete, so nothing was copied." };
	let n = 0; const bad = [];
	for (const j of jobs) for (const f of j.to) {
		const to = s.join(profile, f), t = to + ".tmp";
		try { await gxFs.writeFile(t, src.get(j.from)); await gxFs.utimes(t, st.get(j.from), st.get(j.from)); await gxFs.rename(t, to); if (!(await gxFs.readFile(to)).equals(src.get(j.from))) throw new Error("differs"); n++; }
		catch (e) { bad.push(f); await gxFs.rm(t, { force: true }).catch(() => {}); }
	}
	return { n, bad, backup: name };
});
// Who is on which account? EVE writes no name in the account file, but saves it together with the character's file at log-off.
// One character and one account saved within 20 seconds, and nobody else around that time = they belong together. What was seen is remembered.
r.handle("groups:accounts", async (_e, serverPath) => {
	const file = s.join(s.dirname(gxFile()), "eve-settings-accounts.json"), NEAR = 20000; let seen = {}, dirs = 0;
	try { seen = JSON.parse(await gxFs.readFile(file, "utf8")); } catch (e) { if (e.code !== "ENOENT") return {}; }
	const before = JSON.stringify(seen), look = async (dir, deep) => {
		if (++dirs > 400) return; let l; try { l = await gxFs.readdir(dir, { withFileTypes: true }); } catch { return; }
		const c = [], u = [];
		for (const e of l) { const m = e.isFile() && /^core_(char|user)_(\d+)\.dat$/.exec(e.name); if (m) (m[1] === "char" ? c : u).push([m[2], Math.round((await gxFs.stat(s.join(dir, e.name))).mtimeMs)]); }
		for (const [id, t] of u) {
			const a = c.filter(x => Math.abs(x[1] - t) <= NEAR); if (a.length !== 1 || u.filter(x => Math.abs(x[1] - a[0][1]) <= NEAR).length !== 1) continue;
			const w = (seen[id] ||= {})[a[0][0]] ||= []; if (!w.some(x => Math.abs(x - t) < 2000)) { w.push(t); w.splice(0, w.length - 20); }
		}
		if (deep) for (const e of l) if (e.isDirectory() && !/^(cache|browser|logs)$/i.test(e.name)) await look(s.join(dir, e.name), deep - 1);
	};
	await look(s.dirname(serverPath), 5); await look(s.join(Q.getPath("userData"), "backups"), 1);
	if (JSON.stringify(seen) !== before) { await gxFs.writeFile(file + ".tmp", JSON.stringify(seen), "utf8"); await gxFs.rename(file + ".tmp", file); }
	// a character is on one account: where it was seen most. Equal = not known
	const best = {}, out = {}; for (const [u, l] of Object.entries(seen)) for (const [c, t] of Object.entries(l)) { const b = best[c]; if (!b || t.length > b.n) best[c] = { u, n: t.length }; else if (t.length === b.n) b.u = null; }
	for (const [c, b] of Object.entries(best)) if (b.u) (out[b.u] ||= []).push(c);
	return out;
});
