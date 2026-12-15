# Understory

A tiling, frosted-glass desktop for your Firefox new tab, with a browser theme to match. Inspired by Hyprland setups, and adjustable down to the last pixel.

![Understory](docs/understory.png)

| Paper | Wisteria | Ember |
| --- | --- | --- |
| ![Paper](docs/paper.png) | ![Wisteria](docs/wisteria.png) | ![Ember](docs/ember.png) |

## What it does

- **Tiles:** drag to move, swap or dock, drag the gaps to resize, and spread them over up to 10 workspaces.
- **19 widgets:** pixel figure, clock, matrix rain, bonsai, quick access, media player, Discord, terminal, links, notes, to-do, calendar, timer, visualizer, system summary, pipes, Game of Life, donut and text.
- **Wallpaper:** a forest, ridges or mist drawn by the extension itself, or your own image or video. It can continue behind the Firefox tabs.
- **Looks:** 8 presets, "Surprise me", and your own saved ones.
- **Settings:** glass, colour, motion, type, bar, individual tiles and custom CSS, all live, with undo, export and import.

![Settings](docs/settings.png)

## Install

Needs Firefox 140 or newer.

**To try it:** download [`understory.xpi`](understory.xpi?raw=1) from this repository. Then open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and choose the file. Firefox removes it when it quits. If you change the code, run `sh build.sh` to make a fresh `understory.xpi`.

**To keep it:** regular Firefox only keeps extensions signed by Mozilla. You can sign your own copy for free at [addons.mozilla.org](https://addons.mozilla.org/developers/) by choosing "On your own". If that ID is already taken, change `id` in `src/manifest.json`, and the matching `allowed_extensions` entries in the helper installer.

## Shortcuts

Click the page first so it receives your keys.

| Key | Does |
| --- | --- |
| `Space` | Launcher |
| `,` | Settings |
| `N` / `X` | Add / close a tile |
| `F` | Fill the screen with a tile |
| `R` | Rotate a split |
| `1` to `9` | Switch workspace |
| `Shift` + number | Send a tile to a workspace |
| Arrows | Move focus, with `Shift` to swap tiles |
| `/` | Jump to the terminal |
| `Ctrl`/`Cmd` + `Z` | Undo |

## Desktop apps (macOS, optional)

The media player controls music sites in Firefox tabs without anything extra. To also reach the Spotify and Music apps, or to use the Discord summary, double-click **Install Understory Helper.command**. It adds five small files to your own Library folder and needs no password. **Remove Understory Helper.command** takes them out again.

Control of the real Spotify app has not been tested yet.

### Discord

Press **Connect** and sign in. No setup, and you don't need your own Discord app. The tile then shows what people are playing in your servers, for servers that have **Enable Server Widget** turned on. It only asks Discord for your name and your list of servers.

**Connect with messages and voice** (macOS) adds new messages and who is in voice. It goes through the Discord app on your Mac and needs the helper above. Discord allows this only for an application's owner and up to 50 invited testers, so there are two ways to get it:

- be invited as a tester of the Understory application, or
- choose **Use my own Discord app** in the tile: create one at [discord.com/developers/applications](https://discord.com/developers/applications), add the redirect `http://localhost` under OAuth2, and paste its Application ID.

No client secret or bot token is ever needed. Never share those.

If you change the extension's `id` in the manifest, the sign-in address changes too. Run `browser.identity.getRedirectURL()` in the extension's console and add the result as a redirect in your own application.

## Privacy

There is no analytics and no server. Settings stay in Firefox on your computer. Some features contact other services, only while you use them:

- **Quick access** loads icons from the sites you add, and asks DuckDuckGo when a site has no clear icon. This can be turned off.
- **Discord** contacts Discord, and only after you connect. Your sign-in stays in Firefox and is left out of exports. Looking up friends by ID uses [lanyard.rest](https://github.com/Phineas/lanyard). Message text is kept in memory only.
- **Restyle websites** and **Media player** ask for site access first, and are off until you allow them.

## Building

The extension is plain JavaScript with no dependencies. Run `sh build.sh` to pack `src/` into `understory.xpi`.

## License

[MIT](LICENSE)
