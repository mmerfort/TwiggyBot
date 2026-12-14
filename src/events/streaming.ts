import { ActivityType, Presence } from 'discord.js'
import type { ArgsOf } from 'discordx'
import { Discord, On } from 'discordx'
import { injectable } from 'tsyringe'
import { Config } from '../config/Config.js'

@Discord()
@injectable()
export class AppDiscord {
  constructor(private config: Config) {}

  private isStreaming(presence: Presence): boolean {
    return presence.activities.some((activity) => activity.type === ActivityType.Streaming)
  }

  @On({ event: 'presenceUpdate' })
  async onUpdate([oldPresence, newPresence]: ArgsOf<'presenceUpdate'>) {
    const role = newPresence.guild?.roles.cache.get(this.config.roles.streaming ?? '')
    if (!role) {
      return
    }

    // User is streaming, it doesn't matter if we add the role multiple times
    if (this.isStreaming(newPresence)) {
      return await newPresence.member?.roles.add(role).catch(console.error)
    }

    // User is not longer streaming
    if (oldPresence && this.isStreaming(oldPresence)) {
      return await newPresence.member?.roles.remove(role).catch(console.error)
    }
  }
}
