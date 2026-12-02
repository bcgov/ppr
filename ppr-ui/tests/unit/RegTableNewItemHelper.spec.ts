import type { RegTableNewItemI } from '@/interfaces'
import { MhApiStatusTypes } from '@/enums'
import {
  addRegTableNewItem,
  mhrRegTableRowReader,
  placeOrAddRegTableNewItem,
  placeRegTableNewItem,
  pprRegTableRowReader
} from '@/utils'

const newItem = (addedReg: string, addedRegParent = ''): RegTableNewItemI =>
  ({ addedReg, addedRegParent, addedRegSummary: null, prevDraft: '' }) as RegTableNewItemI

describe('Registration table new item placement: PPR', () => {
  const draft = (documentId: string, baseRegistrationNumber = '') => ({ documentId, type: 'FINANCING_STATEMENT', baseRegistrationNumber })
  const reg = (registrationNumber: string, changes = []) =>
    ({ registrationNumber, baseRegistrationNumber: registrationNumber, changes, expand: false })

  it('moves a new base draft to the top of the drafts', () => {
    const drafts = [draft('D1'), draft('D2'), draft('D3')]
    const placed = placeRegTableNewItem(drafts, newItem('D3'), pprRegTableRowReader)
    expect(placed.found).toBe(true)
    expect(placed.rows.map(row => row.documentId)).toEqual(['D3', 'D1', 'D2'])
    expect(drafts.map(row => row.documentId)).toEqual(['D1', 'D2', 'D3']) // not mutated
  })

  it('moves a new base registration to the top of the registrations', () => {
    const placed = placeRegTableNewItem([reg('100A'), reg('200B'), reg('300C')], newItem('300C'), pprRegTableRowReader)
    expect(placed.found).toBe(true)
    expect(placed.rows.map(row => row.registrationNumber)).toEqual(['300C', '100A', '200B'])
  })

  it('moves the parent of a new child to the top, expands it and lists the child first after the drafts', () => {
    const changes = [draft('D9', '200B'), { registrationNumber: '201A' }, { registrationNumber: '202A' }]
    const placed = placeRegTableNewItem([reg('100A'), reg('200B', changes)], newItem('202A', '200B'), pprRegTableRowReader)
    expect(placed.found).toBe(true)
    expect(placed.rows.map(row => row.registrationNumber)).toEqual(['200B', '100A'])
    expect(placed.rows[0].expand).toBe(true)
    expect(placed.rows[0].changes.map(row => row.registrationNumber || row.documentId)).toEqual(['D9', '202A', '201A'])
  })

  it('lists a new child draft first', () => {
    const changes = [{ registrationNumber: '201A' }, draft('D8', '200B'), draft('D9', '200B')]
    const placed = placeRegTableNewItem([reg('200B', changes)], newItem('D9', '200B'), pprRegTableRowReader)
    expect(placed.rows[0].changes.map(row => row.registrationNumber || row.documentId)).toEqual(['D9', '201A', 'D8'])
  })

  it('reports when the item (or the parent of a child) is not loaded', () => {
    expect(placeRegTableNewItem([reg('100A')], newItem('999Z'), pprRegTableRowReader).found).toBe(false)
    expect(placeRegTableNewItem([reg('100A')], newItem('201A', '200B'), pprRegTableRowReader).found).toBe(false)
    expect(placeRegTableNewItem([], newItem('100A'), pprRegTableRowReader).found).toBe(false)
  })

  it('adds a registration that is not loaded at the top and places the new child in it', () => {
    const parent = reg('200B', [{ registrationNumber: '201A' }, { registrationNumber: '202A' }])
    const rows = addRegTableNewItem([reg('100A')], parent, newItem('202A', '200B'), pprRegTableRowReader)
    expect(rows.map(row => row.registrationNumber)).toEqual(['200B', '100A'])
    expect(rows[0].expand).toBe(true)
    expect(rows[0].changes.map(row => row.registrationNumber)).toEqual(['202A', '201A'])
  })
})

describe('Registration table new item placement: MHR', () => {
  const homeDraft = (draftNumber: string) => ({ draftNumber })
  const home = (mhrNumber: string, changes = []) => ({ mhrNumber, changes, expand: false })
  const change = (documentRegistrationNumber: string, statusType = MhApiStatusTypes.ACTIVE) =>
    ({ documentRegistrationNumber, draftNumber: documentRegistrationNumber, statusType })

  it('moves a new home below the drafts', () => {
    const rows = [homeDraft('100001'), home('000100'), home('000200')]
    const placed = placeRegTableNewItem(rows, newItem('000200'), mhrRegTableRowReader)
    expect(placed.found).toBe(true)
    expect(placed.rows.map(row => row.draftNumber || row.mhrNumber)).toEqual(['100001', '000200', '000100'])
  })

  it('moves a new home draft to the top of the drafts', () => {
    const rows = [homeDraft('100001'), homeDraft('100002'), home('000100')]
    const placed = placeRegTableNewItem(rows, newItem('100002'), mhrRegTableRowReader)
    expect(placed.rows.map(row => row.draftNumber || row.mhrNumber)).toEqual(['100002', '100001', '000100'])
  })

  it('prefers a home over a draft with the same number', () => {
    const rows = [homeDraft('000200'), home('000100'), home('000200')]
    const placed = placeRegTableNewItem(rows, newItem('000200'), mhrRegTableRowReader)
    expect(placed.rows.map(row => row.mhrNumber || `draft ${row.draftNumber}`))
      .toEqual(['draft 000200', '000200', '000100'])
  })

  it('moves the home of a new child filing below the drafts, expands it and lists the filing first', () => {
    const changes = [change('D00002', MhApiStatusTypes.DRAFT), change('00500001'), change('00500002')]
    const rows = [homeDraft('100001'), home('000100'), home('000200', changes)]
    const placed = placeRegTableNewItem(rows, newItem('00500002', '000200'), mhrRegTableRowReader)
    expect(placed.found).toBe(true)
    expect(placed.rows.map(row => row.draftNumber || row.mhrNumber)).toEqual(['100001', '000200', '000100'])
    expect(placed.rows[1].expand).toBe(true)
    expect(placed.rows[1].changes.map(row => row.documentRegistrationNumber))
      .toEqual(['D00002', '00500002', '00500001'])
  })

  it('does not treat a home draft as the parent', () => {
    const rows = [{ draftNumber: '100001', mhrNumber: '000200' }]
    expect(placeRegTableNewItem(rows, newItem('00500002', '000200'), mhrRegTableRowReader).found).toBe(false)
  })
})

describe('Registration table new item: place or add (shared by PPR and MHR)', () => {
  const reg = (registrationNumber: string) =>
    ({ registrationNumber, baseRegistrationNumber: registrationNumber, changes: [], expand: false })

  it('places a loaded item without getting the missing registration', async () => {
    const getMissing = vi.fn()
    const placed = await placeOrAddRegTableNewItem(
      [reg('100A'), reg('200B')], newItem('200B'), pprRegTableRowReader, getMissing)
    expect(placed.found).toBe(true)
    expect(placed.rows.map(row => row.registrationNumber)).toEqual(['200B', '100A'])
    expect(getMissing).not.toHaveBeenCalled()
  })

  it('adds the missing registration at the top', async () => {
    const placed = await placeOrAddRegTableNewItem(
      [reg('100A')], newItem('300C'), pprRegTableRowReader, async () => reg('300C'))
    expect(placed.found).toBe(true)
    expect(placed.rows.map(row => row.registrationNumber)).toEqual(['300C', '100A'])
  })

  it('leaves the rows unchanged when there is nothing to add', async () => {
    const rows = [reg('100A')]
    const placed = await placeOrAddRegTableNewItem(rows, newItem('300C'), pprRegTableRowReader, async () => null)
    expect(placed.found).toBe(false)
    expect(placed.rows).toBe(rows)
  })
})
