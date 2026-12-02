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
 * Index of the top-level row that the new item puts at the top: the new item itself, or for a new child filing its
 * parent registration. -1 when that row is not in the rows (e.g. not on the loaded page, or filtered out).
 */
const findNewItemRowIndex = (rows: any[], newItem: RegTableNewItemI, reader: RegTableRowReaderI): number => {
  const { addedReg, addedRegParent } = newItem || {} as RegTableNewItemI
  if (!addedReg || !rows?.length) return -1
  if (addedRegParent) return rows.findIndex(row => reader.isParent(row, addedRegParent))
  // look in the registrations first: an MHR draft number can look like an MHR number
  const index = rows.findIndex(row => !reader.isDraft(row, false) && reader.isNewItem(row, addedReg, false))
  return index !== -1 ? index : rows.findIndex(row => reader.isNewItem(row, addedReg, false))
}

/** True when the new item (for a new child filing, its parent registration) is in the rows. */
export const isRegTableNewItemLoaded = (rows: any[], newItem: RegTableNewItemI, reader: RegTableRowReaderI): boolean =>
  findNewItemRowIndex(rows, newItem, reader) !== -1

/**
 * Places the newly added item in the table rows (see the rules at the top). Returns a copy of the rows, or the rows
 * unchanged when the item is not in them (see isRegTableNewItemLoaded).
 */
export function placeRegTableNewItem<T extends { changes?: any[], expand?: boolean }> (
  rows: T[],
  newItem: RegTableNewItemI,
  reader: RegTableRowReaderI
): T[] {
  const index = findNewItemRowIndex(rows, newItem, reader)
  if (index === -1) return rows
  const result = [...rows]
  if (newItem.addedRegParent) {
    // expand the parent and list the new child first (after the parent's drafts)
    const parent = { ...result[index], expand: true }
    const changes = parent.changes || []
    const childIndex = changes.findIndex(change => reader.isNewItem(change, newItem.addedReg, true))
    if (childIndex !== -1) {
      parent.changes = moveToTopOfGroup(changes, childIndex, change => reader.isDraft(change, true))
    }
    result[index] = parent
  }
  return moveToTopOfGroup(result, index, row => reader.isDraft(row, false))
}
