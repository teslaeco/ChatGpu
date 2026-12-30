import { createHash, randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { records, capacity, InputError } from './public/contacts.mjs'

export { capacity, maxBytes, roles, InputError } from './public/contacts.mjs'

export const ttl = 7 * 24 * 60 * 60 * 1000
export const consentText = 'Zgadzam się na dołączenie do podanej szkoły lub zespołu we wskazanej roli.'

export function sampleCsv() {
  const rows = ['name,email,role,school,group']
  for (let n = 1; n <= capacity; n++) {
    const role = n % 25 === 0 ? 'leader' : n % 5 === 0 ? 'teacher' : 'student'
    rows.push(`Osoba Testowa ${n},demo-${n}@example.test,${role},Szkoła Przykładowa,Zespół ${Math.ceil(n / 25)}`)
  }
  return rows.join('\n')
}

const digest = token => createHash('sha256').update(token).digest('hex')

export class Invitations {
  #db
  #now

  constructor(path = ':memory:', now = Date.now) {
    this.#now = now
    this.#db = new DatabaseSync(path)
    this.#db.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA secure_delete = ON;
      PRAGMA busy_timeout = 3000;
      CREATE TABLE IF NOT EXISTS invites (
        id INTEGER PRIMARY KEY,
        fullname TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        role TEXT NOT NULL CHECK(role IN ('student','teacher','staff','leader','member')),
        school TEXT NOT NULL,
        team TEXT NOT NULL,
        created INTEGER NOT NULL,
        expires INTEGER NOT NULL,
        digest TEXT UNIQUE,
        accepted INTEGER,
        consent TEXT,
        revoked INTEGER,
        CHECK (accepted IS NULL OR revoked IS NULL)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS invite_contacts (
        id INTEGER PRIMARY KEY REFERENCES invites(id) ON DELETE CASCADE,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        phone TEXT
      ) STRICT;
      CREATE TABLE IF NOT EXISTS outbox (
        id INTEGER PRIMARY KEY REFERENCES invites(id) ON DELETE CASCADE,
        token TEXT NOT NULL UNIQUE
      ) STRICT;`)
  }

  close() { this.#db.close() }

  #write(fn) {
    this.#db.exec('BEGIN IMMEDIATE')
    try {
      const now = this.#now()
      this.#db.prepare('DELETE FROM outbox WHERE id IN (SELECT id FROM invites WHERE expires <= ?)').run(now)
      const result = fn(now)
      this.#db.exec('COMMIT')
      return result
    } catch (error) {
      this.#db.exec('ROLLBACK')
      throw error
    }
  }

  importCsv(csv, authorized) {
    if (authorized !== true) throw new InputError('Potwierdź uprawnienie do przygotowania zaproszeń.')
    const start = performance.now()
    const people = records(csv)
    const created = this.#write(now => {
      const insert = this.#db.prepare(`INSERT INTO invites(fullname,email,role,school,team,created,expires,digest)
        VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING`)
      const contact = this.#db.prepare('INSERT INTO invite_contacts(id,first_name,last_name,phone) VALUES (?,?,?,?)')
      const enqueue = this.#db.prepare('INSERT INTO outbox VALUES (?,?)')
      let count = 0
      for (const { name, email, role, school, group, firstname, lastname, phone } of people) {
        const token = randomBytes(32).toString('base64url')
        const row = insert.run(name, email, role, school, group, now, now + ttl, digest(token))
        if (!row.changes) continue
        if (firstname) contact.run(row.lastInsertRowid, firstname, lastname, phone || null)
        enqueue.run(row.lastInsertRowid, token)
        count++
      }
      return count
    })
    return { created, duplicates: people.length - created, elapsedMs: Math.round(performance.now() - start) }
  }

  // Only a private local mail simulator may read the token. HTTP never returns it.
  message(id) {
    return this.#db.prepare(`SELECT fullname, email, role, school, team, expires, token
      FROM invites JOIN outbox USING(id) WHERE id = ? AND expires > ?`).get(id, this.#now())
  }

  accept(email, token, consent) {
    if (consent !== true) throw new InputError('Przyjęcie zaproszenia wymaga osobnej zgody.')
    if (typeof email !== 'string' || typeof token !== 'string' || !/^[\w-]{43}$/.test(token)) return false
    return this.#write(now => {
      const row = this.#db.prepare(`UPDATE invites SET accepted=?,consent=?,digest=NULL
        WHERE email=? AND digest=? AND expires>? AND accepted IS NULL AND revoked IS NULL RETURNING id`)
        .get(now, consentText, email.trim().toLowerCase(), digest(token), now)
      if (!row) return false
      this.#db.prepare('DELETE FROM outbox WHERE id=?').run(row.id)
      return true
    })
  }

  revoke(id) {
    return this.#write(now => {
      const row = this.#db.prepare(`UPDATE invites SET revoked=?,digest=NULL
        WHERE id=? AND expires>? AND accepted IS NULL AND revoked IS NULL`).run(now, id, now)
      if (!row.changes) return false
      this.#db.prepare('DELETE FROM outbox WHERE id=?').run(id)
      return true
    })
  }

  snapshot() {
    const counts = { pending: 0, accepted: 0, revoked: 0, expired: 0 }
    const entries = this.#db.prepare(`SELECT id, role, team, expires,
      CASE WHEN accepted IS NOT NULL THEN 'accepted' WHEN revoked IS NOT NULL THEN 'revoked'
           WHEN expires <= ? THEN 'expired' ELSE 'pending' END AS state
      FROM invites ORDER BY id`).all(this.#now())
    for (const row of entries) counts[row.state]++
    return { counts, entries }
  }
}
