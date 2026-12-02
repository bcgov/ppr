import type { RegTableNewItemI } from '@/interfaces'
import { MhApiStatusTypes } from '@/enums'
import {
  isRegTableNewItemLoaded,
  mhrRegTableRowReader,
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
    const rows = placeRegTableNewItem(drafts, newItem('D3'), pprRegTableRowReader)
    expect(rows.map(row => row.documentId)).toEqual(['D3', 'D1', 'D2'])
    expect(drafts.map(row => row.documentId)).toEqual(['D1', 'D2', 'D3']) // not mutated
  })

  it('moves a new base registration to the top of the registrations', () => {
    const rows = placeRegTableNewItem([reg('100A'), reg('200B'), reg('300C')], newItem('300C'), pprRegTableRowReader)
    expect(rows.map(row => row.registrationNumber)).toEqual(['300C', '100A', '200B'])
  })

  it('moves the parent of a new child to the top, expands it and lists the child first after the drafts', () => {
    const changes = [draft('D9', '200B'), { registrationNumber: '201A' }, { registrationNumber: '202A' }]
    const rows = placeRegTableNewItem([reg('100A'), reg('200B', changes)], newItem('202A', '200B'), pprRegTableRowReader)
    expect(rows.map(row => row.registrationNumber)).toEqual(['200B', '100A'])
    expect(rows[0].expand).toBe(true)
    expect(rows[0].changes.map(row => row.registrationNumber || row.documentId)).toEqual(['D9', '202A', '201A'])
  })

  it('lists a new child draft first', () => {
    const changes = [{ registrationNumber: '201A' }, draft('D8', '200B'), draft('D9', '200B')]
    const rows = placeRegTableNewItem([reg('200B', changes)], newItem('D9', '200B'), pprRegTableRowReader)
    expect(rows[0].changes.map(row => row.registrationNumber || row.documentId)).toEqual(['D9', '201A', 'D8'])
  })

  it('tells when the item (or the parent of a child) is not loaded, and then leaves the rows unchanged', () => {
    const rows = [reg('100A')]
    expect(isRegTableNewItemLoaded(rows, newItem('100A'), pprRegTableRowReader)).toBe(true)
    expect(isRegTableNewItemLoaded(rows, newItem('999Z'), pprRegTableRowReader)).toBe(false)
    expect(isRegTableNewItemLoaded(rows, newItem('201A', '200B'), pprRegTableRowReader)).toBe(false)
    expect(isRegTableNewItemLoaded([], newItem('100A'), pprRegTableRowReader)).toBe(false)
    expect(placeRegTableNewItem(rows, newItem('999Z'), pprRegTableRowReader)).toBe(rows)
  })

  it('places the new child in a registration added first (not on the loaded page)', () => {
    const parent = reg('200B', [{ registrationNumber: '201A' }, { registrationNumber: '202A' }])
    const rows = placeRegTableNewItem([parent, reg('100A')], newItem('202A', '200B'), pprRegTableRowReader)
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
    const rows = placeRegTableNewItem(
      [homeDraft('100001'), home('000100'), home('000200')], newItem('000200'), mhrRegTableRowReader)
    expect(rows.map(row => row.draftNumber || row.mhrNumber)).toEqual(['100001', '000200', '000100'])
  })

  it('moves a home added first (filtered out of the loaded rows) below the drafts', () => {
    const rows = placeRegTableNewItem(
      [home('000300'), homeDraft('100001'), home('000100')], newItem('000300'), mhrRegTableRowReader)
    expect(rows.map(row => row.draftNumber || row.mhrNumber)).toEqual(['100001', '000300', '000100'])
  })

  it('moves a new home draft to the top of the drafts', () => {
    const rows = placeRegTableNewItem(
      [homeDraft('100001'), homeDraft('100002'), home('000100')], newItem('100002'), mhrRegTableRowReader)
    expect(rows.map(row => row.draftNumber || row.mhrNumber)).toEqual(['100002', '100001', '000100'])
  })

  it('prefers a home over a draft with the same number', () => {
    const rows = placeRegTableNewItem(
      [homeDraft('000200'), home('000100'), home('000200')], newItem('000200'), mhrRegTableRowReader)
    expect(rows.map(row => row.mhrNumber || `draft ${row.draftNumber}`)).toEqual(['draft 000200', '000200', '000100'])
  })

  it('moves the home of a new child filing below the drafts, expands it and lists the filing first', () => {
    const changes = [change('D00002', MhApiStatusTypes.DRAFT), change('00500001'), change('00500002')]
    const rows = placeRegTableNewItem(
      [homeDraft('100001'), home('000100'), home('000200', changes)], newItem('00500002', '000200'), mhrRegTableRowReader)
    expect(rows.map(row => row.draftNumber || row.mhrNumber)).toEqual(['100001', '000200', '000100'])
    expect(rows[1].expand).toBe(true)
    expect(rows[1].changes.map(row => row.documentRegistrationNumber)).toEqual(['D00002', '00500002', '00500001'])
  })

  it('does not treat a home draft as the parent', () => {
    const rows = [{ draftNumber: '100001', mhrNumber: '000200' }]
    expect(isRegTableNewItemLoaded(rows, newItem('00500002', '000200'), mhrRegTableRowReader)).toBe(false)
  })
})
