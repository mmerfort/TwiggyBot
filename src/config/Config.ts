import { existsSync, readFileSync } from 'fs'
import { singleton } from 'tsyringe'
import { parseConfig, type ConfigValues } from './parseConfig.js'

const CONFIG_FILE = new URL('../../config.toml', import.meta.url)

function readConfig(): string {
  if (process.env.BOT_CONFIG !== undefined) {
    return process.env.BOT_CONFIG
  }
  return existsSync(CONFIG_FILE) ? readFileSync(CONFIG_FILE, 'utf8') : ''
}

// Server specific settings: TOML from the BOT_CONFIG environment variable, or config.toml for local development
@singleton()
export class Config implements ConfigValues {
  readonly channels: ConfigValues['channels']
  readonly roles: ConfigValues['roles']
  readonly users: ConfigValues['users']
  readonly emojis: ConfigValues['emojis']
  readonly tile_game: ConfigValues['tile_game']
  readonly cooldowns: ConfigValues['cooldowns']

  constructor() {
    const values = parseConfig(readConfig())
    this.channels = values.channels
    this.roles = values.roles
    this.users = values.users
    this.emojis = values.emojis
    this.tile_game = values.tile_game
    this.cooldowns = values.cooldowns

    const { DISCORD_SUPER_USER_ID, DISCORD_SUPER_USER_ROLE } = process.env
    if (DISCORD_SUPER_USER_ID) {
      this.users.moderators.push(DISCORD_SUPER_USER_ID)
    }
    if (DISCORD_SUPER_USER_ROLE) {
      this.roles.moderators.push(DISCORD_SUPER_USER_ROLE)
    }
  }
}
