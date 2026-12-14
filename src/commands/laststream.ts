import { Discord, SimpleCommand, SimpleCommandMessage } from 'discordx'

// Joke variants of the former "flaststream" command (time since Rex's last Twitch stream), which has been removed
@Discord()
class LastStream {
  @SimpleCommand({ name: 'flatstream' })
  async simpleFlat(command: SimpleCommandMessage) {
    const channel = command.message.channel
    if (channel && channel.isSendable()) {
      channel.send('🐊')
    }
  }

  @SimpleCommand({ name: 'fartstream' })
  async simpleFart(command: SimpleCommandMessage) {
    const channel = command.message.channel
    if (channel && channel.isSendable()) {
      await channel.send('💨')
    }
  }
}
