// Offline planning only. No URLs, identity records, checkout calls or card data.
import { capacity, InputError } from './invitations.mjs'

const valid = value => typeof value === 'string' && value.length > 0 && value.length < 128
const integer = value => Number.isSafeInteger(value) && value >= 0

// Each response is bound to a specific event and quote. Accepting a team
// invitation alone never opts anyone into an event or authorizes payment.
export function eventPlan({ entries }, replies, offer, now = Date.now()) {
  if (!Array.isArray(entries) || entries.length > capacity || !Array.isArray(replies) || replies.length > capacity ||
      !offer || !valid(offer.event) || !valid(offer.version) || !integer(now))
    throw new InputError('Nieprawidłowe dane planu.')
  const members = new Set(entries.filter(row => row.state === 'accepted').map(row => row.id))
  const ready = new Set(), seen = new Set()
  for (const reply of replies) {
    if (!reply || !integer(reply.id) || reply.id === 0 || seen.has(reply.id))
      throw new InputError('Nieprawidłowy lub powtórzony identyfikator osoby.')
    seen.add(reply.id)
    if (members.has(reply.id) && reply.event === offer.event && reply.version === offer.version &&
        reply.optIn === true && integer(reply.validUntil) && reply.validUntil > now) ready.add(reply.id)
  }
  const summary = { members: members.size, ready: ready.size, missing: members.size - ready.size,
    mode: 'simulation', externalRequests: 0, chargeable: false }
  if (offer.termsVerified !== true || !integer(offer.maxSeats) || !offer.maxSeats ||
      !['group','individual'].includes(offer.channel) || !integer(offer.opens) ||
      !integer(offer.closes) || offer.opens >= offer.closes ||
      !integer(offer.priceCents) || !integer(offer.budgetCents) || !/^[A-Z]{3}$/.test(offer.currency ?? ''))
    return { ...summary, status: 'TERMS_REQUIRED' }
  if (!ready.size) return { ...summary, status:'NO_PARTICIPANTS' }
  if (ready.size > offer.maxSeats) return { ...summary, status:'GROUP_INQUIRY_REQUIRED' }
  const total = ready.size * offer.priceCents
  if (!integer(total)) throw new InputError('Kwota przekracza zakres kalkulatora.')
  const status = now >= offer.closes ? 'CLOSED' : total > offer.budgetCents ? 'OVER_BUDGET'
    : now < offer.opens ? 'WAITING' : 'REVIEW_REQUIRED'
  return { ...summary, status, currency: offer.currency, estimatedCents: total,
    proposedSettlements: offer.channel === 'group' ? 1 : ready.size }
}
