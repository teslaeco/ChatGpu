// Optional browser test. The dashboard and the exported HTML share the same form.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

async function checkThemes(page, form, byId, click, startsClassic) {
  async function themeIs(classic) {
    assert.equal(await byId('classic').getAttribute('aria-pressed'), String(classic))
    assert.equal(await byId('modern').getAttribute('aria-pressed'), String(!classic))
    assert.equal(await form.locator('.classic-logo').isVisible(), classic)
  }
  await themeIs(startsClassic)
  if (startsClassic) await click('modern')
  assert(await byId('row-two').isHidden())
  await click('classic')
  await themeIs(true)
  assert(await byId('row-two').isVisible())

  const draft = {
    first: 'Anna', last: 'Żółć', email: 'anna@example.test', phone: '+48 000 000 001',
    first2: 'Jan', last2: 'Lis', email2: 'jan@example.test', phone2: '000-000-002',
  }
  for (const [id, value] of Object.entries(draft)) await byId(id).fill(value)
  await click('modern')
  await themeIs(false)
  assert(await byId('row-two').isVisible(), 'A populated second row must stay editable')
  await click('classic')
  await click('history')
  assert.equal(await byId('history').getAttribute('aria-expanded'), 'true')
  assert(await byId('archive').isVisible())
  assert(await byId('edit').isHidden())
  assert.match(await byId('archive-title').textContent(), /EPLUSUSER/)
  await click('return')
  assert.equal(await byId('history').getAttribute('aria-expanded'), 'false')
  assert(await byId('archive').isHidden())
  await themeIs(true)
  for (const [id, value] of Object.entries(draft)) assert.equal(await byId(id).inputValue(), value)

  // Reject the pair together, even when the duplicate only differs in case.
  await byId('email2').fill('ANNA@example.test')
  await click('add')
  assert.match(await byId('error').textContent(), /Powtórzony/)
  assert.equal(await byId('email2').getAttribute('aria-invalid'), 'true')
  assert.equal(await byId('count').textContent(), '0')
  await byId('email2').fill(draft.email2)
  await click('add')
  assert.equal(await byId('count').textContent(), '2')
  const listed = byId('list').locator('li small:not(.accepted)')
  assert.deepEqual(await listed.allTextContents(), [draft.email, draft.email2])
  await byId('first').fill('Alicja')
  await byId('last').fill('Kowal')
  await byId('email').fill(draft.email2)
  await click('add')
  assert.match(await byId('error').textContent(), /Powtórzony/)
  await click('modern')
  assert.deepEqual(await listed.allTextContents(), [draft.email, draft.email2])
  page.once('dialog', confirm => confirm.accept())
  await click('clear')
  assert.equal(await byId('count').textContent(), '0')
}

async function test() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  try {
    for (const name of ['Plususers.html', 'Plususers-2023.html', '2026-12-29-chatgpu.html']) {
      const article = name === '2026-12-29-chatgpu.html'
      const page = await browser.newPage({ viewport: { width: article ? 390 : 1160, height: 844 } })
      page.setDefaultTimeout(10000)
      const errors = [], requests = []
      page.on('pageerror', e => errors.push(e.message))
      await page.route('**/*', req => {
        requests.push(req.request().url())
        return req.abort()
      })
      await page.setContent(fs.readFileSync(path.resolve(__dirname, '../blog', name), 'utf8'))
      const form = page.locator('plus-users')
      const byId = id => form.locator('#' + id)
      const click = id => byId(id).click()
      if (article) await page.locator('#open-plus').click()
      await checkThemes(page, form, byId, click, name === 'Plususers-2023.html')
      await click('sample')
      assert.equal(await byId('count').textContent(), '100')
      assert.match(await byId('prepare').textContent(), /100 biletów/)
      await click('prepare')
      assert.equal(await byId('recipient').locator('option').count(), 100)
      await click('finish')
      await byId('badge').fill('  ')
      await byId('consent').check()
      await form.locator('#checkin button').click()
      assert.equal(await byId('progress').evaluate(p => p.value), 0)
      await click('next')
      await click('finish')
      assert.equal(await byId('consent').isChecked(), false)
      await byId('consent').check()
      await form.locator('#checkin button').click()
      assert.match(await byId('summary').textContent(), /Pozostało 99\./)
      assert.match(await byId('subject').textContent(), /Bilet imienny/)
      await click('back')
      assert.equal(await form.locator('.accepted:visible').count(), 1)
      await byId('kind').selectOption({ label: 'Firma programistyczna' })
      assert.equal(await form.locator('.accepted:visible').count(), 0)
      assert.match(await byId('prepare').textContent(), /100 zaproszeń/)
      page.once('dialog', confirm => confirm.accept())
      await click('clear')
      const csv = path.resolve(__dirname, 'example.csv')
      await byId('file').setInputFiles(csv)
      await byId('count').filter({ hasText: /^3$/ }).waitFor()
      await byId('file').setInputFiles(csv)
      await byId('error').filter({ hasText: /Powtórzony/ }).waitFor()
      assert.equal(await byId('count').textContent(), '3')
      assert(await form.locator('dialog').evaluate(d => d.scrollWidth <= d.clientWidth))
      await page.keyboard.press('Escape')
      assert.deepEqual(errors, [])
      for (const url of requests) {
        assert(article)
        assert.equal(url, 'https://github.com/user-attachments/assets/67fbe3db-515d-4576-ab0d-1536004077e3')
      }
      await page.close()
      console.log('OK', name)
    }
  } finally {
    await browser.close()
  }
}
test().catch(error => { console.error(error); process.exitCode = 1 })
