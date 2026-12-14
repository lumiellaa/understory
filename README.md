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

**To try it:** run `build.sh` to create `understory.xpi`, or download it from Releases if there is one. Then open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and choose the file. Firefox removes it when it quits.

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

The widget summarises new messages, who is in voice, and games people are playing in servers that have the Server Widget turned on. It talks to the Discord app on your Mac.

1. Create an application at [discord.com/developers/applications](https://discord.com/developers/applications).
2. Under OAuth2, add the redirect `http://localhost`.
3. Paste the Application ID into the widget, press Connect, and approve it in Discord.

Discord limits this access to an app's owner and testers, so each person needs their own application. No client secret or bot token is needed; never share those.

## Privacy

There is no analytics and no server. Settings stay in Firefox on your computer. Some features contact other services, only while you use them:

- **Quick access** loads icons from the sites you add, and asks DuckDuckGo when a site has no clear icon. This can be turned off.
- **Discord** contacts Discord. Looking up friends by ID uses [lanyard.rest](https://github.com/Phineas/lanyard). Message text is kept in memory only.
- **Restyle websites** and **Media player** ask for site access first, and are off until you allow them.

## Building

The extension is plain JavaScript with no dependencies. Run `sh build.sh` to pack `src/` into `understory.xpi`.

## License

[MIT](LICENSE)
