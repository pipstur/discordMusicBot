// Ucitaj .env ako postoji (Node 20.12+), inace se koriste obicne env promenljive
try {
  process.loadEnvFile(require("path").join(__dirname, "..", ".env"));
} catch (error) {}

let config;

try {
  config = require("../config.json");
} catch (error) {
  config = null;
}

const get = (key) => (config ? config[key] : process.env[key]);

exports.canModifyQueue = (member) => {
  const botChannel = member.guild.members.me.voice.channelId;
  if (member.voice.channelId !== botChannel) return;
  return true;
};

exports.TOKEN = get("TOKEN");
exports.PREFIX = get("PREFIX") || "!";
exports.MAX_PLAYLIST_SIZE = get("MAX_PLAYLIST_SIZE");
exports.PRUNING = get("PRUNING");
exports.STAY_TIME = Number(get("STAY_TIME")) || 30;
exports.DEFAULT_VOLUME = get("DEFAULT_VOLUME");
exports.LOCALE = get("LOCALE") || "en";
