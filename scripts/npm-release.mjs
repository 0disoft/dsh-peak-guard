import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { appendFileSync, readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'

const name = '@0disoft/dsh-peak-guard'
const { VERSION: version, EXPECTED_INTEGRITY, GITHUB_OUTPUT } = process.env
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
assert.match(version, stable)
assert.equal(pkg.name, name)
assert.equal(pkg.version, version)
assert.equal(pkg.repository.url, 'git+https://github.com/0disoft/dsh-peak-guard.git')
const command = process.argv[2]
if (command === 'check') process.exit(0)

const archive = readFileSync('0disoft-dsh-peak-guard-' + version + '.tgz')
const integrity = 'sha512-' + createHash('sha512').update(archive).digest('base64')
function output(line) {
  console.log(line)
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, line + '\n')
}
if (command === 'pack') {
  output('integrity=' + integrity)
  process.exit(0)
}
assert.equal(integrity, EXPECTED_INTEGRITY, 'Downloaded archive differs from tested archive')

async function registry() {
  const res = await fetch('https://registry.npmjs.org/@0disoft%2fdsh-peak-guard', {
    signal: AbortSignal.timeout(10000), headers: { 'Cache-Control': 'no-cache' },
  })
  if (!res.ok) throw Error('npm registry HTTP ' + res.status)
  const data = await res.json()
  assert.equal(data.name, name)
  const latest = data['dist-tags'].latest
  assert.match(latest, stable)
  const published = data.versions[version]
  if (published) assert.equal(published.dist.integrity, integrity, 'Version already exists with different contents')
  return { latest, published }
}

if (command === 'oidc') {
  const url = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL)
  url.searchParams.set('audience', 'npm:registry.npmjs.org')
  const request = async (target, method, bearer) => {
    assert.ok(typeof bearer === 'string' && bearer.length, 'Missing OIDC credential')
    const response = await fetch(target, {
      method, redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { Authorization: 'Bearer ' + bearer, Accept: 'application/json' },
    })
    if (!response.ok) throw Error(target.hostname + ' OIDC HTTP ' + response.status)
    return response.json()
  }
  const { value } = await request(url, 'GET', process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN)
  const exchange = new URL('/-/npm/v1/oidc/token/exchange/package/' + name.replace('/', '%2f'), 'https://registry.npmjs.org')
  const { token } = await request(exchange, 'POST', value)
  assert.ok(typeof token === 'string' && token.length, 'npm did not issue a token')
  console.log('npm accepted GitHub OIDC for ' + name + '. No publication requested.')
} else if (command === 'preflight') {
  const { latest, published } = await registry()
  if (published) {
    console.log('Already published with matching integrity. Current latest is ' + latest)
    output('publish=false')
  } else {
    const current = latest.split('.').map(Number)
    const difference = version.split('.').map((n, i) => Number(n) - current[i]).find(n => n !== 0)
    assert.ok(difference > 0, 'Refusing to replace latest ' + latest + ' with ' + version)
    output('publish=true')
  }
} else if (command === 'verify') {
  // Poll only the registry, never repeat the publish request.
  for (let attempt = 1; ; attempt++) {
    try {
      const { latest, published } = await registry()
      assert.ok(published, 'Release is not visible yet')
      assert.equal(latest, version)
      console.log(name + '@' + latest + ' verified as latest with matching SHA-512')
      break
    } catch (error) {
      if (attempt === 8) throw error
      await delay(5000)
    }
  }
} else throw Error('Unknown release command')
