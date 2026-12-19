export function checkLogin(name, output) {
  if (name === 'codex' && /^Logged in using ChatGPT\s*$/m.test(output)) return 'ChatGPT'
  if (name === 'claude') {
    const info = JSON.parse(output)
    if (info.loggedIn && info.authMethod === 'claude.ai' && info.apiProvider === 'firstParty' &&
        ['pro', 'max', 'ultra'].includes(info.subscriptionType)) return 'Claude ' + info.subscriptionType
  }
  throw Error('Subscription login could not be verified.')
}
