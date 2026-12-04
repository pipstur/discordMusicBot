# discordMusicBot

A Discord music bot (discord.js 14 + `@discordjs/voice`) that plays audio from YouTube, SoundCloud and anything else [yt-dlp](https://github.com/yt-dlp/yt-dlp) supports. No YouTube API key needed.

Originally a faculty project; logging played songs to a local Postgres database is optional.

## Requirements

- Node.js 20.12 or newer (22 recommended)
- [ffmpeg](https://ffmpeg.org/) on your `PATH`
- [yt-dlp](https://github.com/yt-dlp/yt-dlp) on your `PATH` — keep it up to date, YouTube changes often

## Setup

1. Create an application at the [Discord Developer Portal](https://discord.com/developers/applications), open **Bot**, reset the token and copy it.
2. On the same page, enable **Message Content Intent** (under Privileged Gateway Intents). Without it the bot can't read commands.
3. Install and configure:
   ```
   npm install
   cp .env.example .env
   ```
   Edit `.env` and set at least `TOKEN`.
4. Start it:
   ```
   npm start
   ```

### Inviting the bot

Replace `CLIENT_ID` with your application's ID (General Information page):

```
https://discord.com/oauth2/authorize?client_id=CLIENT_ID&scope=bot&permissions=3238976
```

That permission set is: View Channels, Send Messages, Manage Messages, Embed Links, Read Message History, Add Reactions, Connect, Speak. Manage Messages is only used to clear reactions after you press a control button. To let others add the bot, turn on **Public Bot** on the Bot page.

## Configuration

Settings are read from `.env` (or normal environment variables):

| Variable | Default | Description |
| --- | --- | --- |
| `TOKEN` | – | Discord bot token (required) |
| `PREFIX` | `!` | Command prefix |
| `LOCALE` | `en` | `en` or `sr` |
| `DEFAULT_VOLUME` | `100` | Starting volume, 0–100 |
| `STAY_TIME` | `30` | Seconds to stay in voice after the queue ends |
| `MAX_PLAYLIST_SIZE` | `10` | Max songs loaded from a playlist |
| `PRUNING` | off | Delete the "Now Playing" message after the song |
| `DATABASE_URL` | off | Postgres URL; if set, played songs are logged to `botina.lista_pesmica` |
| `YTDLP_PATH` | `yt-dlp` | Path to the yt-dlp binary |
| `FFMPEG_PATH` | `ffmpeg` | Path to the ffmpeg binary |

## Commands

Use `!help` in Discord for the full list with aliases. The main ones: `play` (`p`), `playlist` (`pl`), `search`, `queue` (`q`), `skip` (`s`), `pause`, `resume` (`r`), `stop`, `loop` (`l`), `volume` (`v`), `np`, `ping`, `uptime`.

The "Now Playing" message also has reaction buttons for skip, pause/resume, mute, volume, loop and stop.

## Running it permanently on a Linux machine

Without root, using a systemd user service. Run only **one** copy of the bot per token — two copies will fight over voice connections.

1. Copy the project to the machine (without `node_modules`) and run `npm install --omit=dev`. If the system Node is too old, unpack a Node tarball from nodejs.org into the project folder (e.g. `.node/`) and use that.
2. If the packaged yt-dlp is old, download the latest standalone `yt-dlp_linux` binary and set `YTDLP_PATH` in `.env` to it.
3. Create `~/.config/systemd/user/discordbot.service`:
   ```
   [Unit]
   Description=Discord music bot
   After=network-online.target

   [Service]
   WorkingDirectory=%h/discordMusicBot
   Environment=PATH=%h/discordMusicBot/.node/bin:/usr/local/bin:/usr/bin:/bin
   ExecStart=%h/discordMusicBot/.node/bin/node index.js
   Restart=always
   RestartSec=10

   [Install]
   WantedBy=default.target
   ```
4. Enable and start it, and keep it running after logout:
   ```
   systemctl --user daemon-reload
   systemctl --user enable --now discordbot.service
   loginctl enable-linger $USER
   ```

Useful commands:

```
systemctl --user status discordbot
systemctl --user restart discordbot
journalctl --user -u discordbot -f
```

## Troubleshooting

- **Songs stop playing, bot still online:** update yt-dlp (`yt-dlp -U`, or re-download the binary, or `pip install -U "yt-dlp[default]"`).
- **Bot doesn't react to commands:** Message Content Intent is off, or the bot can't see/send in that channel.
- **`Missing Permissions` in the log:** the bot lacks Manage Messages in that channel (playback still works).
- **Doubled replies or voice errors:** a second copy of the bot is running somewhere with the same token.
- **YouTube asks to "sign in to confirm you're not a bot":** common on cloud/datacenter IPs; run from a home or office connection or pass cookies to yt-dlp.
