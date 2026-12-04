const { play, connect } = require("../include/play");
const yt = require("../util/yt");
const { DEFAULT_VOLUME, LOCALE } = require("../util/Util");
const i18n = require("i18n");
const { Client } = require("pg");

i18n.setLocale(LOCALE);

// Opciono: belezi pesmu u bazu samo ako je DATABASE_URL podesen
async function logSong(song) {
  if (!process.env.DATABASE_URL) return;
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 3000
  });
  try {
    await client.connect();
    await client.query("INSERT INTO botina.lista_pesmica(ime, url, duzina) VALUES($1, $2, $3)", [
      song.title,
      song.url,
      song.duration
    ]);
    console.log("Nova pesma dodata u bazu:", song);
  } catch (error) {
    console.error("Uhhh nesto nije moglo:", error.message);
  } finally {
    await client.end().catch(() => {});
  }
}

module.exports = {
  name: "play",
  cooldown: 3,
  aliases: ["p"],
  description: i18n.__("play.description"),
  async execute(message, args) {
    const { channel } = message.member.voice;

    const serverQueue = message.client.queue.get(message.guild.id);
    if (!channel) return message.reply(i18n.__("play.errorNotChannel")).catch(console.error);

    if (!args.length)
      return message
        .reply(i18n.__mf("play.usageReply", { prefix: message.client.prefix }))
        .catch(console.error);

    const permissions = channel.permissionsFor(message.client.user);
    if (!permissions.has("Connect")) return message.reply(i18n.__("play.missingPermissionConnect"));
    if (!permissions.has("Speak")) return message.reply(i18n.__("play.missingPermissionSpeak"));

    const url = args[0];
    const isUrl = /^https?:\/\//i.test(url);

    // playlista: youtube link sa list= ali bez v=, ili soundcloud /sets/
    if (isUrl && ((/[?&]list=/.test(url) && !/[?&]v=/.test(url)) || /\/playlist\?|\/sets\//.test(url))) {
      return message.client.commands.get("playlist").execute(message, args);
    }

    let song;
    try {
      if (isUrl) song = await yt.getInfo(url);
      else song = (await yt.search(args.join(" "), 1))[0];
      if (!song) return message.reply("Nista nije pronadjeno").catch(console.error);
    } catch (error) {
      console.error(error);
      return message.reply(error.message).catch(console.error);
    }

    await logSong(song);

    if (serverQueue) {
      serverQueue.songs.push(song);
      return serverQueue.textChannel
        .send(i18n.__mf("play.queueAdded", { title: song.title, author: message.author }))
        .catch(console.error);
    }

    const queueConstruct = {
      textChannel: message.channel,
      channel,
      connection: null,
      player: null,
      resource: null,
      collector: null,
      songs: [song],
      loop: false,
      volume: Number(DEFAULT_VOLUME) || 100,
      playing: true
    };
    message.client.queue.set(message.guild.id, queueConstruct);

    try {
      await connect(message, queueConstruct);
      play(queueConstruct.songs[0], message);
    } catch (error) {
      console.error(error);
      message.client.queue.delete(message.guild.id);
      if (queueConstruct.connection) queueConstruct.connection.destroy();
      return message.channel.send(i18n.__mf("play.cantJoinChannel", { error: error.message })).catch(console.error);
    }
  }
};
