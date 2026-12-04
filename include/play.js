const { EmbedBuilder } = require("discord.js");
const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  entersState,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  StreamType
} = require("@discordjs/voice");
const { canModifyQueue, STAY_TIME, LOCALE, PRUNING } = require("../util/Util");
const yt = require("../util/yt");
const i18n = require("i18n");
i18n.setLocale(LOCALE);

// Spaja se na voice kanal i pravi player za red; poziva se kad red tek nastaje
async function connect(message, queue) {
  const { channel } = queue;
  queue.connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: channel.guild.id,
    adapterCreator: channel.guild.voiceAdapterCreator,
    selfDeaf: true
  });

  queue.connection.on("stateChange", (o, n) => console.log(`voice: ${o.status} -> ${n.status}`));
  queue.connection.on("error", (err) => console.error("Voice greska:", err.message));
  queue.connection.on(VoiceConnectionStatus.Disconnected, async () => {
    try {
      await Promise.race([
        entersState(queue.connection, VoiceConnectionStatus.Signalling, 5000),
        entersState(queue.connection, VoiceConnectionStatus.Connecting, 5000)
      ]);
    } catch (error) {
      queue.connection.destroy();
    }
  });
  queue.connection.on(VoiceConnectionStatus.Destroyed, () => {
    if (message.client.queue.get(message.guild.id) === queue) message.client.queue.delete(message.guild.id);
    if (queue.collector) queue.collector.stop();
  });

  await entersState(queue.connection, VoiceConnectionStatus.Ready, 30000);

  queue.player = createAudioPlayer();
  queue.connection.subscribe(queue.player);

  queue.player.on("error", (err) => console.error(err));
  queue.player.on(AudioPlayerStatus.Idle, () => {
    if (queue.collector) queue.collector.stop();
    // ako je loop ukljucen pesma ide na kraj reda
    const finished = queue.songs.shift();
    if (queue.loop && finished) queue.songs.push(finished);
    module.exports.play(queue.songs[0], message);
  });
}

module.exports = {
  connect,

  async play(song, message) {
    const queue = message.client.queue.get(message.guild.id);
    if (!queue) return;

    if (!song) {
      const connection = queue.connection;
      queue.textChannel.send(i18n.__("play.queueEnded")).catch(console.error);
      message.client.queue.delete(message.guild.id);
      setTimeout(() => {
        // ako je u medjuvremenu napravljen novi red ne diraj konekciju
        if (message.client.queue.has(message.guild.id)) return;
        connection.destroy();
        queue.textChannel.send(i18n.__("play.leaveChannel")).catch(console.error);
      }, STAY_TIME * 1000);
      return;
    }

    queue.resource = createAudioResource(yt.stream(song.url), {
      inputType: StreamType.Raw,
      inlineVolume: true
    });
    queue.resource.volume.setVolumeLogarithmic(queue.volume / 100);
    queue.playing = true;
    queue.player.play(queue.resource);

    let playingMessage;
    try {
      playingMessage = await queue.textChannel.send({
        embeds: [
          new EmbedBuilder()
            .setTitle("Now Playing")
            .setURL(`${song.url}`)
            .setThumbnail(message.author.displayAvatarURL({ extension: "png" }))
            .setDescription(i18n.__mf("play.startedPlaying", { title: song.title }))
            .setFooter({ text: `Requested by ${message.author.username}` })
            .setColor("Random")
            .setTimestamp()
        ]
      });
      for (const emoji of ["⏭", "⏯", "🔇", "🔉", "🔊", "🔁", "⏹"]) await playingMessage.react(emoji);
    } catch (error) {
      console.error(error);
    }
    if (!playingMessage) return;

    const filter = (reaction, user) => user.id !== message.client.user.id;
    const collector = playingMessage.createReactionCollector({
      filter,
      time: song.duration > 0 ? song.duration * 1000 : 600000
    });
    queue.collector = collector;

    collector.on("collect", (reaction, user) => {
      const member = message.guild.members.resolve(user);
      reaction.users.remove(user).catch(console.error);
      if (!member || !canModifyQueue(member)) return;

      switch (reaction.emoji.name) {
        case "⏭":
          queue.player.stop();
          queue.textChannel.send(i18n.__mf("play.skipSong", { author: user })).catch(console.error);
          break;

        case "⏯":
          if (queue.playing) {
            queue.playing = false;
            queue.player.pause();
            queue.textChannel.send(i18n.__mf("play.pauseSong", { author: user })).catch(console.error);
          } else {
            queue.playing = true;
            queue.player.unpause();
            queue.textChannel.send(i18n.__mf("play.resumeSong", { author: user })).catch(console.error);
          }
          break;

        case "🔇":
          if (queue.volume <= 0) {
            queue.volume = 100;
            queue.textChannel.send(i18n.__mf("play.unmutedSong", { author: user })).catch(console.error);
          } else {
            queue.volume = 0;
            queue.textChannel.send(i18n.__mf("play.mutedSong", { author: user })).catch(console.error);
          }
          queue.resource.volume.setVolumeLogarithmic(queue.volume / 100);
          break;

        case "🔉":
          if (queue.volume == 0) return;
          queue.volume = Math.max(0, Number(queue.volume) - 10);
          queue.resource.volume.setVolumeLogarithmic(queue.volume / 100);
          queue.textChannel
            .send(i18n.__mf("play.decreasedVolume", { author: user, volume: queue.volume }))
            .catch(console.error);
          break;

        case "🔊":
          if (queue.volume == 100) return;
          queue.volume = Math.min(100, Number(queue.volume) + 10);
          queue.resource.volume.setVolumeLogarithmic(queue.volume / 100);
          queue.textChannel
            .send(i18n.__mf("play.increasedVolume", { author: user, volume: queue.volume }))
            .catch(console.error);
          break;

        case "🔁":
          queue.loop = !queue.loop;
          queue.textChannel
            .send(
              i18n.__mf("play.loopSong", {
                author: user,
                loop: queue.loop ? i18n.__("common.on") : i18n.__("common.off")
              })
            )
            .catch(console.error);
          break;

        case "⏹":
          queue.songs = [];
          queue.textChannel.send(i18n.__mf("play.stopSong", { author: user })).catch(console.error);
          queue.player.stop();
          break;
      }
    });

    collector.on("end", () => {
      playingMessage.reactions.removeAll().catch(console.error);
      if (PRUNING && !playingMessage.deleted) {
        setTimeout(() => playingMessage.delete().catch(console.error), 3000);
      }
    });
  }
};
