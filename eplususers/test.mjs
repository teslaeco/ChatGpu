import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, copyFileSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { request as httpRequest } from 'node:http'
import { Invitations, InputError, sampleCsv, ttl } from './invitations.mjs'
import { records, validEmail, validPhone, capacity, maxBytes, InputError as CsvInputError } from './public/contacts.mjs'
import { createDemo } from './server.mjs'

test('shared CSV module supports E-mail aliases with only browser globals', () => {
  const csv = 'Imię;Nazwisko;E-mail;telefon\nŁucja;Przykład;A@EXAMPLE.TEST;+48 000 000 000'
  assert.equal(CsvInputError, InputError)
  assert.equal(capacity, 2500)
  assert.equal(maxBytes, 2 * 1024 * 1024)
  assert.equal(validEmail('a@example.test'), true)
  assert.equal(validEmail('a@bad..test'), false)
  assert.equal(validPhone('000-000-000'), true)
  assert.equal(validPhone('1234abc'), false)
  assert.equal(records(csv)[0].email, 'a@example.test')
  assert.equal(records('name,e-mail\nTest,b@example.test')[0].role, 'student')
  assert.throws(() => records('firstName,lastName,email,e-mail\nTest,User,a@example.test,b@example.test'), InputError)
  assert.throws(() => records('ą'.repeat(maxBytes / 2 + 1)), /Limit pliku/)

  // Run the standalone bundle without Node globals, including Buffer and process.
  const source = readFileSync(new URL('./public/contacts.mjs', import.meta.url), 'utf8')
  const inline = source.replace(/^export /gm, '') + '\nJSON.stringify(records(csv))'
  assert.equal(runInNewContext(inline, { csv, TextEncoder }), JSON.stringify(records(csv)))
})

test('one CSV operation generates 2,500 unique individual invitations, including 100 teams', t => {
  const db = new Invitations()
  t.after(() => db.close())
  const csv = sampleCsv()
  const batch = db.importCsv(csv, true)
  assert.equal(batch.created, 2500)
  const { entries, counts } = db.snapshot()
  assert.equal(counts.pending, 2500)
  assert.equal(counts.accepted, 0)
  assert.equal(new Set(entries.map(row => row.team)).size, 100)
  const tokens = new Set(), addresses = new Set()
  for (const { id } of entries) {
    const message = db.message(id)
    tokens.add(message.token)
    addresses.add(message.email)
  }
  assert.equal(tokens.size, 2500)
  assert.equal(addresses.size, 2500)
  const duplicate = db.importCsv(csv, true)
  assert.equal(duplicate.created, 0)
  assert.equal(duplicate.duplicates, 2500)
  t.diagnostic(`Generated 2500 in ${batch.elapsedMs} ms, duplicate import in ${duplicate.elapsedMs} ms`)
})

test('CSV supports BOM, quotes, semicolons, optional groups and normalized addresses', t => {
  const db = new Invitations()
  t.after(() => db.close())
  const csv = '\uFEFFname;email;role;school;group\r\n"Osoba ""A"""; A@EXAMPLE.test ;teacher;"Szkoła; 1";7A\r\nInna;a@example.test;student;Inna;7B'
  const result = db.importCsv(csv, true)
  assert.equal(result.created, 1)
  assert.equal(result.duplicates, 1)
  const msg = db.message(1)
  assert.equal(msg.role, 'teacher')
  assert.equal(msg.school, 'Szkoła; 1')
  assert.equal(msg.team, '7A')
  assert.equal(msg.fullname, 'Osoba "A"')
  db.importCsv('name,email\nTest,z@example.test', true)
  assert.equal(db.message(2).role, 'student')
  assert.equal(db.message(2).team, '')
})

test('Polish and English contact lists keep names and optional phones private across restarts', t => {
  const dir = mkdtempSync(join(import.meta.dirname, '.tmp-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, 'trial.sqlite')
  const db = new Invitations(path)
  const phone = '+48 000 000 111'
  const csv = `\uFEFFImię;Nazwisko;Email;Telefon\r\nAnna Maria;Żółć-Kruk; A@EXAMPLE.TEST ;${phone}\r\nAleks;Testowy;b@example.test;`
  try {
    assert.equal(db.importCsv(csv, true).created, 2)
    assert.equal(db.importCsv('firstName,lastName,email\nAda,O’Neil,c@example.test', true).created, 1)
    assert.equal(db.importCsv('imię,nazwisko,email\nZoë,Max,d@example.test', true).created, 1)
    const alternate = 'email,firstName,lastName,phone\na@example.test,Inna,Osoba,000000099'
    assert.equal(db.importCsv(alternate, true).duplicates, 1)
    assert.equal(db.importCsv('name,email\nOsoba,a@example.test', true).duplicates, 1)
    const message = db.message(1)
    assert.equal(message.fullname, 'Anna Maria Żółć-Kruk')
    assert.equal(message.role, 'member')
    assert.equal(message.school, '')
    assert.equal(message.team, '')
    assert.doesNotMatch(JSON.stringify([message, db.snapshot()]), /phone|telefon|000 000 111/i)
    assert.equal(db.accept(message.email, message.token, true), true)
  } finally { db.close() }
  const reopened = new Invitations(path)
  try {
    assert.equal(reopened.snapshot().counts.accepted, 1)
    assert.equal(reopened.message(3).fullname, 'Ada O’Neil')
  } finally { reopened.close() }
  const reader = new DatabaseSync(path, { readOnly: true })
  try {
    const contacts = reader.prepare('SELECT first_name,last_name,phone FROM invite_contacts ORDER BY id').all()
    assert.deepEqual(contacts.map(row => [row.first_name, row.last_name, row.phone]), [
      ['Anna Maria', 'Żółć-Kruk', phone], ['Aleks', 'Testowy', null], ['Ada', 'O’Neil', null], ['Zoë', 'Max', null],
    ])
  } finally { reader.close() }
})

test('invalid split contacts reject the entire file and disclose no contact details', t => {
  const db = new Invitations()
  t.after(() => db.close())
  const prefix = 'firstName,lastName,email,phone\nTest,Osoba,one@example.test,000000000\n'
  for (const invalid of [
    ',Osoba,two@example.test,', 'Test,,two@example.test,', 'Test,Osoba,two@example.test',
    'Test,Osoba,missingdomain,', 'Test,Osoba,two@example.test,+4812',
    'Test,Osoba,two@example.test,+481234567890123456', 'Test,Osoba,two@example.test,abc000000000',
    'Test,Osoba,two@example.test,123+456789', 'Test,Osoba,two@example.test,1234567,extra',
    'Test,' + 'a'.repeat(120) + ',two@example.test,',
  ]) assert.throws(() => db.importCsv(prefix + invalid, true), error =>
    error instanceof InputError && error.message === 'Nieprawidłowe dane w wierszu 3.')
  for (const header of ['imię,nazwisko,telefon', 'firstName,email,phone', 'imię,nazwisko,email,email'])
    assert.throws(() => db.importCsv(header + '\nTest,Osoba,a@example.test,', true), InputError)
  assert.equal(db.snapshot().entries.length, 0)
})

test('one full neutral contact batch preserves the 2500-person limit', t => {
  const db = new Invitations()
  t.after(() => db.close())
  const lines = Array.from({ length: 2500 }, (_, i) => `Test,Osoba,group-${i}@example.test,000000000`)
  const csv = 'firstName,lastName,email,phone\n' + lines.join('\n')
  assert.throws(() => db.importCsv(csv + '\nTest,Osoba,extra@example.test,', true), InputError)
  const result = db.importCsv(csv, true)
  assert.equal(result.created, 2500)
  assert.ok(db.snapshot().entries.every(row => row.role === 'member' && row.state === 'pending'))
  t.diagnostic(`Imported 2500 split contacts in ${result.elapsedMs} ms`)
})

test('invalid CSV, missing permission, and too many records never partially import', t => {
  const db = new Invitations()
  t.after(() => db.close())
  const csv = 'name,email\nPróba,user@example.test'
  assert.throws(() => db.importCsv(csv, false), InputError)
  for (const invalid of [
    csv + '\nOsoba,niepoprawny', csv + '\n"Niedomknięty,a@example.test',
    'name,email,role,school\na,a@example.test,admin,X',
    'name,email,role,school\na,a@example.test,toString,X',
    sampleCsv() + '\nTest,limit@example.test,student,Szkola,1',
  ]) {
    assert.throws(() => db.importCsv(invalid, true), error => error instanceof InputError && !error.message.includes('@'))
  }
  assert.equal(db.snapshot().entries.length, 0)
})

test('separate consent, email binding, one use, revocation, and exact 7-day cutoff', t => {
  let clock = 1000
  const db = new Invitations(':memory:', () => clock)
  t.after(() => db.close())
  const csv = 'name,email\nA,a@example.test\nB,b@example.test\nC,c@example.test'
  db.importCsv(csv, true)
  const [a, b, c] = [1, 2, 3].map(id => db.message(id))
  assert.throws(() => db.accept(a.email, a.token, false), InputError)
  assert.equal(db.accept(b.email, a.token, true), false)
  assert.equal(db.accept(a.email, a.token, true), true)
  assert.equal(db.accept(a.email, a.token, true), false)
  assert.equal(db.message(1), undefined)
  assert.equal(db.revoke(1), false)
  assert.equal(db.revoke(2), true)
  assert.equal(db.message(2), undefined)
  assert.equal(db.accept(b.email, b.token, true), false)
  clock += ttl
  assert.equal(db.message(3), undefined)
  assert.equal(db.accept(c.email, c.token, true), false)
  assert.equal(db.importCsv(csv, true).created, 0)
  assert.deepEqual(db.snapshot().counts, { pending: 0, accepted: 1, revoked: 1, expired: 1 })
})

test('private CLI persists records and consumes a single envelope without logging its contents', t => {
  const dir = mkdtempSync(join(import.meta.dirname, '.tmp-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'public'))
  for (const file of ['cli.mjs', 'invitations.mjs', 'public/contacts.mjs'])
    copyFileSync(join(import.meta.dirname, file), join(dir, file))
  const run = (args, input, expected = 0) => {
    const result = spawnSync(process.execPath, ['cli.mjs', ...args], { cwd: dir, encoding: 'utf8', input })
    assert.equal(result.status, expected)
    const output = result.stdout + result.stderr
    assert.doesNotMatch(output, /example\.test|Osoba Testowa|000-123-000/)
    return output
  }
  run(['sample'])
  run(['import', '.local/sample.csv', '--authorized'])
  run(['message', '1'])
  const path = join(dir, '.local/1.json')
  assert.equal(statSync(path).mode & 0o077, 0)
  assert.equal(statSync(join(dir, '.local/invitations.sqlite')).mode & 0o077, 0)
  const input = readFileSync(path, 'utf8')
  assert.equal(run(['accept', '--consent'], input).includes(JSON.parse(input).token), false)
  run(['accept', '--consent'], input, 1)
  run(['revoke', '2'])
  assert.match(run(['stats']), /accepted: 1, revoked: 1/)
  writeFileSync(join(dir, 'contacts.csv'), 'firstName,lastName,email,phone\nOsoba,Testowa,member@example.test,000-123-000')
  run(['import', 'contacts.csv', '--authorized'])
  run(['message', '2501'])
  const envelope = readFileSync(join(dir, '.local/2501.json'), 'utf8')
  assert.doesNotMatch(envelope, /phone|telefon|000-123-000/i)
  assert.equal(JSON.parse(envelope).role, 'member')
})

test('demo HTTP routes isolate private files, use synthetic data and enforce origin and individual consent', async t => {
  const server = createDemo()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const origin = 'http://127.0.0.1:' + server.address().port
  const post = (route, body, source = origin) => fetch(origin + '/api/' + route, {
    method: 'POST', headers: { Origin: source, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  })
  assert.match(await (await fetch(origin)).text(), /Panel lidera/)
  for (const name of ['app.js', 'style.css', 'plususers.mjs', 'contacts.mjs', 'plususers.css']) assert.equal((await fetch(origin + '/' + name)).status, 200)
  for (const path of ['/.local/invitations.sqlite', '/.local/1.json', '/api/state?data=1', '/api/confirm'])
    assert.equal((await fetch(origin + path)).status, 404)
  const wrongHost = httpRequest(origin, { headers: { Host: 'untrusted.example.test' } })
  wrongHost.end()
  const [response] = await once(wrongHost, 'response')
  assert.equal(response.statusCode, 403)
  response.resume()
  assert.equal((await post('prepare', { authorized: true }, 'https://example.test')).status, 403)
  assert.equal((await post('prepare', { authorized: false })).status, 400)
  const batch = await (await post('prepare', { authorized: true })).json()
  assert.equal(batch.created, 2500)
  assert.equal((await post('confirm', { id: 1, consent: false })).status, 400)
  assert.equal((await post('confirm', { id: 1, consent: true })).status, 200)
  assert.equal((await post('confirm', { id: 1, consent: true })).status, 409)
  assert.equal((await post('revoke', { id: 2 })).status, 200)
  assert.equal((await post('confirm', { id: 2, consent: true })).status, 409)
  const data = await (await fetch(origin + '/api/state')).text()
  assert.doesNotMatch(data, /token|email|fullname|Osoba Testowa|example\.test|phone|telefon|first_name|last_name/i)
  assert.deepEqual(JSON.parse(data).counts, { pending: 2498, accepted: 1, revoked: 1, expired: 0 })
})

import { eventPlan } from './event-plan.mjs'
test('an invitation never authorizes an event, release or payment', () => {
  const entries = Array.from({ length:1000 }, (_, i) => ({ id:i+1, state:'accepted' }))
  const offer = { event:'synthetic-tournament',version:'v1',termsVerified:true,opens:500,closes:1000,
    currency:'USD',maxSeats:1000,priceCents:3000,budgetCents:3000000,channel:'group' }
  const replies = entries.map(({id})=>({id, event:offer.event, version:'v1', optIn:true,validUntil:2000}))
  const plan = (changes = {}, time = 500) => eventPlan({entries},replies,{...offer,...changes},time)
  assert.equal(eventPlan({entries},[],offer,500).status,'NO_PARTICIPANTS')
  assert.equal(plan({termsVerified:false}).status,'TERMS_REQUIRED')
  assert.equal(plan({maxSeats:100}).status,'GROUP_INQUIRY_REQUIRED')
  assert.equal(plan({version:'v2'}).ready,0)
  assert.equal(plan({budgetCents:2999999}).status,'OVER_BUDGET')
  assert.equal(plan({},499).status,'WAITING')
  assert.equal(plan({},1000).status,'CLOSED')
  assert.equal(plan({},2000).ready,0)
  assert.equal(plan().status,'REVIEW_REQUIRED')
  assert.equal(plan().estimatedCents,3000000)
  assert.equal(plan().proposedSettlements,1)
  assert.equal(plan({channel:'individual'}).proposedSettlements,1000)
  assert.equal(plan().externalRequests,0)
  assert.equal(plan().chargeable,false)
  entries[5].state='revoked'
  replies[6].optIn=false
  assert.equal(plan().ready,998)
  replies[7].id=1
  assert.throws(()=>plan(),InputError)
})
