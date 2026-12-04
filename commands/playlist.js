const { EmbedBuilder } = require("discord.js");
const { play, connect } = require("../include/play");
const yt = require("../util/yt");
const { MAX_PLAYLIST_SIZE, DEFAULT_VOLUME, LOCALE } = require("../util/Util");
const i18n = require("i18n");

i18n.setLocale(LOCALE);

module.exports = {
  name: "playlist",
  cooldown: 5,
  aliases: ["pl"],
  description: i18n.__("playlist.description"),
  async execute(message, args) {
    const { channel } = message.member.voice;
    const serverQueue = message.client.queue.get(message.guild.id);

    if (!args.length)
      return message
        .reply(i18n.__mf("playlist.usageReply", { prefix: message.client.prefix }))
        .catch(console.error);
    if (!channel) return message.reply(i18n.__("playlist.errorNotChannel")).catch(console.error);

    const permissions = channel.permissionsFor(message.client.user);
    if (!permissions.has("Connect")) return message.reply(i18n.__("playlist.missingPermissionConnect"));
    if (!permissions.has("Speak")) return message.reply(i18n.__("playlist.missingPermissionSpeak"));

    if (serverQueue && channel !== message.guild.members.me.voice.channel)
      return message
        .reply(i18n.__mf("play.errorNotInSameChannel", { user: message.client.user }))
        .catch(console.error);

    const search = args.join(" ");
    const url = args[0];
    const isUrl = /^https?:\/\//i.test(url);

    const queueConstruct = {
      textChannel: message.channel,
      channel,
      connection: null,
      player: null,
      resource: null,
      collector: null,
      songs: [],
      loop: false,
      volume: Number(DEFAULT_VOLUME) || 100,
      playing: true
    };

    let playlist = null;

    try {
      message.channel.send(i18n.__("playlist.fetchingPlaylist")).catch(console.error);
      const playlistUrl = isUrl ? url : await yt.searchPlaylistUrl(search);
      playlist = await yt.getPlaylist(playlistUrl, Number(MAX_PLAYLIST_SIZE) || 10);
    } catch (error) {
      console.error(error);
      return message.reply(i18n.__("playlist.errorNotFoundPlaylist")).catch(console.error);
    }

    const newSongs = playlist.songs.filter(
      (video) => video.title != "[Private video]" && video.title != "[Deleted video]"
    );
    if (!newSongs.length) return message.reply(i18n.__("playlist.errorNotFoundPlaylist")).catch(console.error);

    serverQueue ? serverQueue.songs.push(...newSongs) : queueConstruct.songs.push(...newSongs);

    let description = newSongs.map((song, index) => `${index + 1}. ${song.title}`).join("\n");
    if (description.length >= 2048)
      description = description.substr(0, 2007) + i18n.__("playlist.playlistCharLimit");

    const playlistEmbed = new EmbedBuilder()
      .setTitle(`${playlist.title}`)
      .setDescription(description)
      .setURL(playlist.url)
      .setColor("#F8AA2A")
      .setTimestamp();

    message.channel.send({
      content: i18n.__mf("playlist.startedPlaylist", { author: message.author }),
      embeds: [playlistEmbed]
    });

    if (!serverQueue) {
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
  }
};
