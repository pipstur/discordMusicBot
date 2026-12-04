// Tanki wrapper oko yt-dlp (nema potrebe za YouTube API kljucem).
const { spawn, execFile } = require("child_process");

const YTDLP = process.env.YTDLP_PATH || "yt-dlp";
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const BASE_ARGS = ["--js-runtimes", "node", "--no-warnings", "--no-update"];

function runJson(args) {
  return new Promise((resolve, reject) => {
    execFile(
      YTDLP,
      [...BASE_ARGS, "-J", ...args],
      { maxBuffer: 1 << 26, windowsHide: true },
      (error, stdout, stderr) => {
        if (error) {
          const lastLine = String(stderr || error.message).trim().split("\n").pop();
          return reject(new Error(lastLine));
        }
        try {
          resolve(JSON.parse(stdout));
        } catch (e) {
          reject(e);
        }
      }
    );
  });
}

const toSong = (v) => ({
  title: v.title,
  url: v.webpage_url || v.url || `https://www.youtube.com/watch?v=${v.id}`,
  duration: Math.round(v.duration || 0)
});

exports.getInfo = async (url) => toSong(await runJson(["--no-playlist", url]));

exports.search = async (query, count = 1) => {
  const data = await runJson(["--flat-playlist", `ytsearch${count}:${query}`]);
  return (data.entries || []).map(toSong);
};

exports.getPlaylist = async (url, max = 10) => {
  const data = await runJson(["--flat-playlist", "--playlist-end", String(max), url]);
  return {
    title: data.title,
    url: data.webpage_url || url,
    songs: (data.entries || []).filter((e) => e && e.title).map(toSong)
  };
};

// Vraca readable stream sa sirovim PCM zvukom (s16le, 48kHz, stereo).
// ffmpeg pokrecemo sami jer prism-media FFmpeg wrapper ne radi na novijem Node-u.
exports.stream = (url) => {
  const dl = spawn(
    YTDLP,
    [...BASE_ARGS, "-q", "--no-playlist", "-f", "bestaudio/best", "-o", "-", url],
    { stdio: ["ignore", "pipe", "pipe"], windowsHide: true }
  );
  const ff = spawn(
    FFMPEG,
    ["-loglevel", "error", "-i", "pipe:0", "-vn", "-f", "s16le", "-ar", "48000", "-ac", "2", "pipe:1"],
    { stdio: ["pipe", "pipe", "pipe"], windowsHide: true }
  );

  let err = "";
  dl.stderr.on("data", (d) => (err += d));
  ff.stderr.on("data", (d) => (err += d));
  dl.on("close", (code) => {
    if (code) console.error(`yt-dlp izasao sa ${code}: ${err.trim().split("\n").pop()}`);
  });

  dl.stdout.on("error", () => {});
  ff.stdin.on("error", () => {}); // EPIPE kad se pesma preskoci
  dl.stdout.pipe(ff.stdin);

  const cleanup = () => {
    dl.kill();
    ff.kill();
  };
  ff.stdout.on("close", cleanup);
  return ff.stdout;
};

// Trazi playlistu po imenu i vraca njen url
exports.searchPlaylistUrl = async (query) => {
  const data = await runJson([
    "--flat-playlist",
    "--playlist-end",
    "1",
    `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAw%253D%253D`
  ]);
  const first = (data.entries || [])[0];
  if (!first) throw new Error("Playlist nije pronadjena");
  return first.url;
};
