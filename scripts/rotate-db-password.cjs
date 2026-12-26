// Give the app's Postgres user a new random password, and update .env and the
// saved tenant database addresses with it. Run from the app folder:
//
//   node scripts/rotate-db-password.cjs            # check only, changes nothing
//   node scripts/rotate-db-password.cjs --apply    # change it, then restart the app
//
// Stops without changing anything if another app or file uses the same password.
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto'), pg = require('pg')
const apply = process.argv.includes('--apply'), envFile = path.resolve('.env')
const stop = m => { console.log('\nSTOP - nothing was changed. ' + m); process.exit(1) }
const connect = async url => { const c = new pg.Client({ connectionString: url, connectionTimeoutMillis: 8000 }); await c.connect(); return c }
const works = async url => { try { await (await connect(url)).end(); return true } catch { return false } }
const at = u => { const x = new URL(u); return { user: decodeURIComponent(x.username), host: x.hostname === '127.0.0.1' ? 'localhost' : x.hostname, port: x.port || '5432', db: x.pathname.slice(1) } }
;(async () => {
  const env = fs.readFileSync(envFile, 'utf8')
  const line = env.split(/\r?\n/).find(l => l.startsWith('SUPERADMIN_DATABASE_URL='))
  if (!line) stop('SUPERADMIN_DATABASE_URL is not in ' + envFile)
  const saUrl = line.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, ''), me = at(saUrl)
  const oldPw = new URL(saUrl).password
  const same = u => { try { const x = at(u); return x.user === me.user && x.host === me.host && x.port === me.port } catch { return false } }
  const withPw = (u, p) => u.replace(/^(\w+:\/\/[^:@/]+)(:[^@/]*)?@/, `$1:${p}@`)
  const sa = await connect(saUrl)
  const tenants = (await sa.query('select id, slug, "dbUrl" from "Tenant" order by slug')).rows
  const envUrls = env.match(/postgres(?:ql)?:\/\/[^\s"']+/g) || []
  console.log('Postgres user:', me.user, '| server:', me.host + ':' + me.port, '| listens on:', (await sa.query('show listen_addresses')).rows[0].listen_addresses)
  for (const t of tenants) console.log('tenant', t.slug, '-> database', at(t.dbUrl).db, same(t.dbUrl) ? '(will be updated)' : `(uses ${at(t.dbUrl).user}, will NOT be updated)`)
  if (await works(withPw(saUrl, 'wrong' + Date.now()))) console.log('NOTE: Postgres accepts any password from this machine (trust in pg_hba.conf)')

  const raw = decodeURIComponent(oldPw), words = raw.length >= 8 ? [oldPw, raw] : [`:${oldPw}@`, `:${raw}@`]
  const dirs = (process.env.SEARCH_DIRS || '/home /root /etc /opt /srv /var/www').split(' ').filter(d => fs.existsSync(d))
  const found = cp.spawnSync('grep', ['-rlIF', '-f', '-', '--exclude-dir=node_modules', '--exclude-dir=.git', '--exclude-dir=.next', ...dirs], { input: [...new Set(words)].join('\n') + '\n', encoding: 'utf8', maxBuffer: 1e8 })
  if (found.error) stop('Could not search for other users of the password: ' + found.error.message)
  const files = found.stdout.split('\n').filter(f => f && path.resolve(f) !== envFile)
  const harmless = f => /\.(log|sql|dump|md|bak)$|\.env.*(bak|backup|old|before)/i.test(f)
  files.filter(harmless).forEach(f => console.log('old copy (not a problem):', f))
  const others = files.filter(f => !harmless(f))
  try {
    const out = cp.execSync('pm2 jlist', { encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] })
    for (const p of JSON.parse(out.slice(out.search(/\[(\{|\])/)))) if (words.some(w => JSON.stringify(p.pm2_env).includes(w))) others.push('PM2 settings of ' + p.name)
  } catch { console.log('NOTE: could not read the PM2 list') }
  const known = [...envUrls, ...tenants.map(t => t.dbUrl)].filter(same).map(u => at(u).db)
  for (const r of (await sa.query('select distinct datname from pg_stat_activity where usename = $1 and datname is not null', [me.user])).rows) if (!known.includes(r.datname)) others.push('something connected to database ' + r.datname)
  if (!tenants.some(t => t.slug === 'voltcore' && same(t.dbUrl))) stop('voltcore signs in to Postgres as a different user.')
  if (others.length) { others.forEach(o => console.log('ALSO USES THIS PASSWORD:', o)); stop('These would lose their database.') }
  if (!apply) { console.log('\nREADY - nothing else uses this password. Nothing was changed yet.'); return sa.end() }

  const pw = crypto.randomBytes(24).toString('hex'), backup = `${envFile}.before-password-${Date.now()}`
  fs.writeFileSync(backup, env, { mode: 0o600 })
  try {
    await sa.query('begin')
    for (const t of tenants.filter(t => same(t.dbUrl))) await sa.query('update "Tenant" set "dbUrl" = $1 where id = $2', [withPw(t.dbUrl, pw), t.id])
    await sa.query(`alter role ${sa.escapeIdentifier(me.user)} password '${pw}'`)
    fs.writeFileSync(envFile, env.replace(/postgres(?:ql)?:\/\/[^\s"']+/g, u => same(u) ? withPw(u, pw) : u))
    await sa.query('commit')
  } catch (e) {
    await sa.query('rollback').catch(() => {})
    fs.writeFileSync(envFile, env)
    stop(e.message)
  }
  await sa.end()
  const check = await connect(withPw(saUrl, pw)), now = (await check.query('select slug, "dbUrl" from "Tenant" order by slug')).rows
  await check.end()
  let ok = true
  for (const t of now.filter(t => same(t.dbUrl))) { const w = await works(t.dbUrl); ok = ok && w; console.log('new password,', t.slug + ':', w ? 'works' : 'FAILED') }
  console.log('old password:', await works(saUrl) ? 'STILL ACCEPTED' : 'refused', '| .env backup:', backup)
  console.log(ok ? '\nDONE - restart the app now.' : '\nCHANGED, but a tenant failed. Restart the app.')
})().catch(e => stop(e.message))
