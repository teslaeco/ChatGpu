import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Invitations, InputError, sampleCsv, maxBytes, consentText } from './invitations.mjs'

process.umask(0o077)
const dir = fileURLToPath(new URL('./.local/', import.meta.url))
const [command, argument, flag] = process.argv.slice(2)
const usage = `+users • lokalna symulacja
  node cli.mjs demo
  node cli.mjs sample
  node cli.mjs import PLIK.csv --authorized
  node cli.mjs stats
  node cli.mjs message ID
  node cli.mjs revoke ID
  node cli.mjs accept --consent < .local/ID.json
Zgoda odbiorcy: „${consentText}”
Nie wysyłamy wiadomości ani nie tworzymy kont.`

function run() {
  if (!['sample', 'import', 'stats', 'message', 'accept', 'revoke', 'demo'].includes(command)) {
    console.log(usage)
    return
  }
  if (command !== 'demo') mkdirSync(dir, { mode: 0o700, recursive: true })
  if (command === 'sample') {
    writeFileSync(join(dir, 'sample.csv'), sampleCsv(), { flag: 'wx', mode: 0o600 })
    console.log('Zapisano .local/sample.csv z 2500 przykładowymi rekordami.')
    return
  }
  const db = new Invitations(command === 'demo' ? ':memory:' : join(dir, 'invitations.sqlite'))
  try {
    if (command === 'demo') {
      const generated = db.importCsv(sampleCsv(), true)
      console.log('Symulacja w pamięci', generated)
      console.log('Ponowny import', db.importCsv(sampleCsv(), true))
    }
    if (command === 'import') {
      const file = statSync(argument)
      if (!file.isFile() || file.size > maxBytes) throw new InputError('Wybierz plik CSV do 2 MB.')
      console.log('Import lokalny', db.importCsv(readFileSync(argument, 'utf8'), flag === '--authorized'))
    }
    if (command === 'message' || command === 'revoke') {
      const id = Number(argument)
      if (!Number.isSafeInteger(id) || id <= 0) throw new InputError('Podaj numer zaproszenia.')
      if (command === 'message') {
        const message = db.message(id)
        if (!message) throw new InputError('Brak aktywnego zaproszenia.')
        const envelope = JSON.stringify({ ...message, consentText })
        writeFileSync(join(dir, `${id}.json`), envelope, { flag: 'wx', mode: 0o600 })
        console.log(`Prywatna kopia wiadomości testowej w .local/${id}.json. Nie udostępniaj pliku.`)
        return
      }
      if (!db.revoke(id)) throw new InputError('Brak aktywnego zaproszenia.')
    }
    if (command === 'accept') {
      if (argument !== '--consent') throw new InputError('Wymagana jest wyraźna zgoda odbiorcy.')
      const { email, token } = JSON.parse(readFileSync(0, 'utf8'))
      if (!db.accept(email, token, true)) throw new InputError('Zaproszenie jest nieprawidłowe lub nieaktywne.')
      console.log('Potwierdzono udział jednej osoby.')
      return
    }
    const { counts, entries } = db.snapshot()
    console.log('Gotowość', { ...counts, total: entries.length })
  } finally { db.close() }
}

try { run() } catch (error) {
  console.error(error instanceof InputError ? error.message : error.code === 'EEXIST' ?
    'Plik już istnieje. Niczego nie nadpisano.' : 'Operacja nie powiodła się. Sprawdź polecenie i plik wejściowy.')
  process.exitCode = 1
}
