# EVE Settings Manager — Groups add-on

An add-on for [EVE Settings Manager](https://github.com/mintnick/eve-settings-manager) by Nick Ning.

It adds character **groups** with a designated **master**, so you can sync a whole set of characters' settings in one click, without switching profiles. Profiles still work and can be changed.

## What it does
- Put characters (and accounts) into named groups — Mining, PVP, Missions, etc.
- Mark one character in each group as the **master**.
- **Update groups** copies the master's settings to the rest of that group.
- Works inside whichever profile is selected. A full backup is made first, and it will not run while EVE is open (so the client can't write its settings back over the copy).
- Each character is in at most one group, so nobody ends up with two masters.
- **✕** hides a character you don't care about into a tray you can reopen; there's a type-to-jump search for long lists.
- In Groups, under Accounts, it can detect which character an account ID belongs to (from matching save times at log-off) and offer that as a note.

## Files
- `groups-page.js` — the Groups screen (renderer), added to the built app's page.
- `groups-main.js` — file copy, backup, and account detection (main-process handlers).

Built against EVE Settings Manager 2.0.7. It can be dropped into the built app the same way, or adapted into the Vue/TypeScript source.

## License
MIT, the same as the original project. See LICENSE.
