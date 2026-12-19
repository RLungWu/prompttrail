import test from 'node:test'
import assert from 'node:assert/strict'
import { checkLogin } from '../cli/login.mjs'

test('require the official subscription login before a live turn', () => {
  assert.equal(checkLogin('codex', 'Logged in using ChatGPT\n'), 'ChatGPT')
  assert.throws(() => checkLogin('codex', 'Logged in using an API key'))
  const account = { authMethod: 'claude.ai', apiProvider: 'firstParty', loggedIn: true, subscriptionType: 'pro' }
  assert.equal(checkLogin('claude', JSON.stringify(account)), 'Claude pro')
  assert.throws(() => checkLogin('claude', JSON.stringify({ ...account, loggedIn: false })))
  assert.throws(() => checkLogin('claude', JSON.stringify({ ...account, authMethod: 'api_key' })))
})
