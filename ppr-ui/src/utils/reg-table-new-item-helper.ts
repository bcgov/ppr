import type { RegTableNewItemI } from '@/interfaces'
import { MhApiStatusTypes } from '@/enums'

/**
 * Placing a newly added registration in the registrations table works the same way for PPR and MHR:
 * - a new draft goes to the top of the drafts (drafts are always listed first),
 * - a new registration goes to the top of the registrations (right below the drafts),
 * - a new child filing (amendment, unit note, transfer, etc.) goes to the top of its parent's changes
 *   (below the parent's drafts), and the parent, with its whole history, is expanded and moved to the top of the
 *   registrations (right below the drafts).
 * The two tables only differ in how a row is read, see the row readers below.
 */
export interface RegTableRowReaderI {
  /** True when the row is a draft (drafts are listed before registrations). */
  isDraft: (row: any, isChild: boolean) => boolean
  /** True when the row is the newly added item. */
  isNewItem: (row: any, addedReg: string, isChild: boolean) => boolean
  /** True when the row is the parent (base registration) of the newly added item. */
  isParent: (row: any, addedRegParent: string) => boolean
}

/** PPR rows: drafts (DraftResultIF) have a type, registrations (RegistrationSummaryIF) do not. */
export const pprRegTableRowReader: RegTableRowReaderI = {
  isDraft: (row) => row?.type !== undefined,
  isNewItem: (row, addedReg) => !!addedReg && [row?.registrationNumber, row?.documentId].includes(addedReg),
  isParent: (row, addedRegParent) => !!addedRegParent && row?.baseRegistrationNumber === addedRegParent
}

/**
 * MHR rows: at the top level drafts are draft filings (they have a draft number). Child rows all have a draft
 * number (the document registration number for registered filings), so the status tells drafts apart.
 */
export const mhrRegTableRowReader: RegTableRowReaderI = {
  isDraft: (row, isChild) => isChild ? row?.statusType === MhApiStatusTypes.DRAFT : !!row?.draftNumber,
  isNewItem: (row, addedReg, isChild) => {
    if (!addedReg) return false
    if (isChild) return [row?.documentRegistrationNumber, row?.draftNumber, row?.documentId].includes(addedReg)
    return row?.draftNumber
      ? [row.draftNumber, row.documentId, row.mhrNumber].includes(addedReg)
      : row?.mhrNumber === addedReg
  },
  isParent: (row, addedRegParent) => !!addedRegParent && !row?.draftNumber && row?.mhrNumber === addedRegParent
}

/** Returns a copy of the rows with the row at the index moved to the top of its group (drafts or registrations). */
const moveToTopOfGroup = <T>(rows: T[], index: number, isDraft: (row: T) => boolean): T[] => {
  const result = [...rows]
  const [row] = result.splice(index, 1)
  const firstRegIndex = result.findIndex(item => !isDraft(item))
  const targetIndex = isDraft(row) ? 0 : (firstRegIndex === -1 ? result.length : firstRegIndex)
  result.splice(targetIndex, 0, row)
  return result
}

/**
 * Places the newly added item in the (reloaded) table rows, see RegTableRowReaderI.
 * Returns a copy of the rows, and whether the item (or for a child, its parent) was in the rows.
 */
export function placeRegTableNewItem<T extends { changes?: any[], expand?: boolean }> (
  rows: T[],
  newItem: RegTableNewItemI,
  reader: RegTableRowReaderI
): { rows: T[], found: boolean } {
  const addedReg = newItem?.addedReg
  if (!addedReg || !rows?.length) return { rows, found: false }

  if (newItem.addedRegParent) {
    const parentIndex = rows.findIndex(row => reader.isParent(row, newItem.addedRegParent))
    if (parentIndex === -1) return { rows, found: false }
    const parent = { ...rows[parentIndex], expand: true }
    const changes = parent.changes || []
    const childIndex = changes.findIndex(change => reader.isNewItem(change, addedReg, true))
    if (childIndex !== -1) {
      parent.changes = moveToTopOfGroup(changes, childIndex, change => reader.isDraft(change, true))
    }
    const result = [...rows]
    result[parentIndex] = parent
    return { rows: moveToTopOfGroup(result, parentIndex, row => reader.isDraft(row, false)), found: true }
  }

  // look in the registrations first: an MHR draft number can look like an MHR number
  let index = rows.findIndex(row => !reader.isDraft(row, false) && reader.isNewItem(row, addedReg, false))
  if (index === -1) index = rows.findIndex(row => reader.isNewItem(row, addedReg, false))
  if (index === -1) return { rows, found: false }
  return { rows: moveToTopOfGroup(rows, index, row => reader.isDraft(row, false)), found: true }
}

/**
 * Adds a registration that is not in the loaded rows (e.g. not on the first page): the new registration itself,
 * or for a new child filing its parent. It goes to the top of the registrations, then is placed as above.
 */
export function addRegTableNewItem<T extends { changes?: any[], expand?: boolean }> (
  rows: T[],
  registration: T,
  newItem: RegTableNewItemI,
  reader: RegTableRowReaderI
): T[] {
  const result = [...(rows || [])]
  const firstRegIndex = result.findIndex(row => !reader.isDraft(row, false))
  result.splice(firstRegIndex === -1 ? result.length : firstRegIndex, 0, registration)
  return placeRegTableNewItem(result, newItem, reader).rows
}

/**
 * The whole new item step after a table reload, shared by PPR and MHR: places the new item in the reloaded rows,
 * and if it is not there (not on the loaded page, or filtered out) adds its registration (for a child filing, the
 * parent registration) at the top of the registrations.
 * getMissingRegistration builds that row (each table gets the summary from its own API). It returns null when there
 * is nothing to add (e.g. on error); found is then false and the rows are unchanged.
 */
export async function placeOrAddRegTableNewItem<T extends { changes?: any[], expand?: boolean }> (
  rows: T[],
  newItem: RegTableNewItemI,
  reader: RegTableRowReaderI,
  getMissingRegistration: () => Promise<T | null>
): Promise<{ rows: T[], found: boolean }> {
  const placed = placeRegTableNewItem(rows, newItem, reader)
  if (placed.found || !newItem?.addedReg) return placed
  const registration = await getMissingRegistration()
  if (!registration) return { rows, found: false }
  return { rows: addRegTableNewItem(rows, registration, newItem, reader), found: true }
}
