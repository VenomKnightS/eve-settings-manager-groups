# EVE Settings Manager — Groups and Screens add-ons

> **Groups are now built into EVE Settings Manager!** Get the official version, v2.1.0 or newer, here: https://github.com/mintnick/eve-settings-manager/releases/latest
> The Groups code here is the original add-on that started it, made for 2.0.7, and is kept for reference.
>
> **Screens** (below) is a separate add-on and is not part of the official app.

Add-ons for [EVE Settings Manager](https://github.com/mintnick/eve-settings-manager) by Nick Ning.

## Groups

Adds character **groups** with a designated **master**, so you can sync a whole set of characters' settings in one click, without switching profiles. Profiles still work and can be changed.

### What it does
- Put characters (and accounts) into named groups — Mining, PVP, Missions, etc.
- Mark one character in each group as the **master**.
- **Update groups** copies the master's settings to the rest of that group.
- Works inside whichever profile is selected. A full backup is made first, and it will not run while EVE is open (so the client can't write its settings back over the copy).
- Each character is in at most one group, so nobody ends up with two masters.
- **✕** hides a character you don't care about into a tray you can reopen; there's a type-to-jump search for long lists.
- In Groups, under Accounts, it can detect which character an account ID belongs to (from matching save times at log-off) and offer that as a note.

![Groups](groups-feature.png)

## Screens

For anyone who plays on more than one PC or monitor. Save your whole EVE layout as a named set for a screen size, then put the right one on whichever machine you are sitting at.

### What it does
- **Save** the current profile's settings as a named collection, tagged with the screen it was made for (1080p, 1440p, 4K, the screen you are on now, or your own text), the PC's name and the date.
- Collections are listed by screen size.
- **Apply to this PC** puts a collection's settings into the current profile. The whole profile is backed up first, and it will not run while EVE is open.
- Warns you when a collection was made for a different screen than the one you are on.
- Collections are stored next to the program folder, so they travel with it if you copy or sync it to another PC.

EVE's window positions can't be converted from one screen size to another, so this swaps whole sets and does not rescale them. Set up each screen size once, save it, and switch between them.

![Screens, with made-up PC names](screens-feature.png)

## Files
- `groups-page.js` — the Groups screen (renderer), added to the built app's page.
- `groups-main.js` — file copy, backup, and account detection (main-process handlers).
- `screens-page.js`: the Screens page (renderer).
- `screens-main.js`: saving, applying, backup and the EVE-running check (main-process handlers). `SX_BACKUP` stands for the app's own backup function.

Both were built against EVE Settings Manager 2.0.7 and have not been tried on 2.1.0. They can be dropped into the built app the same way, or adapted into the Vue/TypeScript source.

## License
MIT, the same as the original project. See LICENSE.
