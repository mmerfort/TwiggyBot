## Set up a Discord bot for testing

To run your own copy of the bot you need a Discord application with a bot token, and a server to test in. You need the
**Manage Server** permission on that server. Never use the production token: two running copies with the same token
both answer in the production server.

### 1. Create the application
1. Open the [Discord Developer Portal](https://discord.com/developers/applications) and click **New Application**.
2. Copy the **Application ID** from **General Information**. You need it for the invite link.

### 2. Enable the intents
On the **Bot** page, under **Privileged Gateway Intents**, turn on all three:
* Presence Intent
* Server Members Intent
* Message Content Intent

If one is missing, Discord refuses the connection when the bot starts.

The **Bot Permissions** checkboxes on the same page are only a calculator for invite links. You can leave them empty.

### 3. Get the token
On the **Bot** page, click **Reset Token** and copy the token. Discord shows it only once. Put it into a `.env` file:
```
DISCORD_TOKEN=<token>
```
Docker reads this file through `--env-file .env`. `npm run start` doesn't, so export the variables in your shell instead.

Anyone with the token controls the bot, so never commit or share it. If it leaks, reset it.

These variables are optional:

| Variable | Needed for |
|---|---|
| `OPEN_WEATHER_TOKEN` | `weather` command |
| `ITAD_TOKEN` | `itad` command |
| `WOLFRAM_APP_ID` | `ask` command |
| `DISCORD_SUPER_USER_ID` | Moderator commands: your Discord user ID |
| `DISCORD_SUPER_USER_ROLE` | Moderator commands: ID of a role on your test server |

### 4. Invite the bot
Insert your Application ID into this link, open it, and select your test server:
```
https://discord.com/oauth2/authorize?client_id=<APPLICATION_ID>&scope=bot+applications.commands&permissions=1374725458944
```
Don't use the default link from the **Installation** page. It can lack the `bot` scope, which adds the slash commands
to the server but not the bot itself.

The link requests these permissions:
* View Channels, Send Messages, Send Messages in Threads, Embed Links, Attach Files, Read Message History, Use External
  Emojis
* Moderate Members (timeouts, duels), Manage Roles (colour roles), Change Nickname

Then open **Server Settings > Roles** and drag the bot's role above the roles of your test members. The bot can only time
out members and manage roles below its own role. It can never time out the server owner.

### 5. Start and test the bot
Invite the bot before you start it, because it registers its slash commands for your server only at startup. Once the log
shows `Bot started`:
1. Type `>flatstream`. The bot answers with 🐊.
2. Type `/` and check that the bot's commands are listed.

Channels, roles, users and cooldowns are configured in `config.toml`, see `config.example.toml`. Without it, commands work
in every channel and features that need a role are off.

### Troubleshooting

**Slash commands work, but `>` commands get no answer**
* Check that the bot is in the server's member list. If not, it was added without the `bot` scope: open the link from
  step 4.
* Check that the bot can see the channel. Private channels need its role under **Edit Channel > Permissions**.
* Don't put a space after the `>`. The bot ignores such messages because they look like quotes.

**Every slash command is listed twice**

The bot was started before it was in a server, so it also registered its commands globally. Delete the global ones, then
restart the bot:
```shell
curl -X PUT "https://discord.com/api/v10/applications/<APPLICATION_ID>/commands" \
  -H "Authorization: Bot $DISCORD_TOKEN" -H "Content-Type: application/json" -d '[]'
```
