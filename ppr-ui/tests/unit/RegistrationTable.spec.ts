import { nextTick, reactive } from 'vue'
import { useStore } from "@/store/store"
import type { DraftResultIF, MhRegistrationSummaryIF, RegistrationSummaryIF, RegTableNewItemI } from '@/interfaces'
import {
  mockedDraft1,
  mockedDraft2, mockedDraftAmend,
  mockedRegistration1,
  mockedRegistration1Collapsed,
  mockedRegistration2Collapsed, mockedRegistration3, mockMhrTransferDraft
} from './test-data'
import { createComponent, getLastEvent } from './utils'
import { RegistrationTable } from '@/components/tables'
import { registrationTableHeaders } from '@/resources'
import { TableRow } from '@/components/tables/common'
import flushPromises from 'flush-promises'
import { AccountProductCodes, AccountProductMemberships, TableActions } from '@/enums'
import { RegistrationBarTypeAheadList } from '@/components/registration'
import { RangeDatePicker } from '@/components/common'

const store = useStore()

const regTable = '#registration-table'
const tableHeader = '.reg-header-row'
const tableFilter = '.reg-filter-row'
const tableRow = '.registration-row'
const dateFilter = '.date-filter'

const emptySortOptions = {
  documentId: '',
  endDate: null,
  folNum: '',
  manufacturerName: '',
  orderBy: '',
  orderVal: '',
  regBy: '',
  regNum: '',
  regParty: '',
  regType: null,
  secParty: '',
  startDate: null,
  status: null
}

// the sort is emitted after a 500ms debounce
const waitForSortDebounce = () => new Promise(resolve => setTimeout(resolve, 600))

// the table emits its filters in a sort event, the parent uses them for the api request
const expectLastSort = (wrapper, sorting: boolean, filters = {}) =>
  expect(getLastEvent(wrapper, 'sort')).toEqual({
    sortOptions: { ...emptySortOptions, ...filters },
    sorting
  })

describe('Test registration table with results', () => {
  let wrapper
  const registrationHistory: RegistrationSummaryIF[] = [mockedRegistration1]
  const newRegistrationHistory: (RegistrationSummaryIF | DraftResultIF)[] = [
    mockedDraft1,
    mockedDraft2,
    mockedRegistration1Collapsed,
    mockedRegistration2Collapsed,
    mockedRegistration3
  ]

  const mhrRegistrationHistoryTest: MhRegistrationSummaryIF[] = [
    mockMhrTransferDraft
  ]

  beforeEach(async () => {
    wrapper = await createComponent(RegistrationTable, {
      isPpr: true,
      setHeaders: [...registrationTableHeaders],
      setLoading: false,
      setNewRegData: { addedReg: '', addedRegParent: '' },
      setSearch: '',
      setRegistrationHistory: [],
      toggleSnackbar: false
      }
    )
  })

  it('renders and displays with no registration history', async () => {
    expect(wrapper.findComponent(RegistrationTable).exists()).toBe(true)
    // displays table
    expect(wrapper.findAll(regTable).length).toBe(1)
    // displays given headers
    expect(wrapper.vm.$props.setHeaders).toEqual(registrationTableHeaders)
    const headers = await wrapper.findAll(tableHeader)
    expect(headers.length).toBe(registrationTableHeaders.length)
    for (let i = 0; i < headers.length; i++) {
      expect(headers.at(i).text()).toContain(registrationTableHeaders[i].text)
    }
    // displays table filters. FUTURE: add more to filter tests
    const filters = wrapper.findAll(tableFilter)
    expect(filters.length).toBe(headers.length)

    expect(wrapper.vm.$props.setRegistrationHistory).toEqual([])
    expect(wrapper.findComponent(TableRow).exists()).toBe(false)
    const rows = wrapper.findAll(tableRow)
    expect(rows.length).toBe(0)

    // no data text
    expect(wrapper.findAll(regTable).at(0).text()).toContain('No registrations to show.')
  })

  it('updates table headers when given new ones', async () => {
    expect(wrapper.vm.$props.setHeaders).toEqual(registrationTableHeaders)
    const newHeaders = [registrationTableHeaders[1], registrationTableHeaders[3], registrationTableHeaders[6]]
    wrapper = await createComponent(RegistrationTable, {
        isPpr: true,
        setHeaders: [...newHeaders],
        setLoading: false,
        setNewRegData: { addedReg: '', addedRegParent: '' },
        setSearch: '',
        setRegistrationHistory: [],
        toggleSnackbar: false
      }
    )
    expect(wrapper.vm.$props.setHeaders).toEqual(newHeaders)
    await flushPromises()
    const headers = wrapper.findAll(tableHeader)
    expect(headers.length).toBe(newHeaders.length)
    for (let i = 0; i < headers.length; i++) {
      expect(headers.at(i).text()).toContain(newHeaders[i].text)
    }
    // verify table filters also updated to new length
    const filters = wrapper.findAll(tableFilter)
    expect(filters.length).toBe(headers.length)
  })

  it('updates with registration history when given', async () => {
    expect(wrapper.vm.$props.setRegistrationHistory).toEqual([])
    expect(wrapper.findComponent(TableRow).exists()).toBe(false)
    expect(wrapper.findAll(tableRow).length).toBe(0)
    wrapper = await createComponent(RegistrationTable, {
        isPpr: true,
        setHeaders: [...registrationTableHeaders],
        setLoading: false,
        setNewRegData: { addedReg: '', addedRegParent: '' },
        setSearch: '',
        setRegistrationHistory: registrationHistory,
        toggleSnackbar: false
      }
    )
    // test adding 1 row
    expect(wrapper.vm.$props.setRegistrationHistory).toEqual(registrationHistory)
    expect(wrapper.findComponent(TableRow).exists()).toBe(true)
    expect(wrapper.findAllComponents(TableRow).length).toBe(1)
    expect(wrapper.findAllComponents(TableRow).at(0).vm.$props.setChild).toBe(false)
    expect(wrapper.findAllComponents(TableRow).at(0).vm.$props.setHeaders).toEqual(wrapper.vm.headers)
    expect(wrapper.findAllComponents(TableRow).at(0).vm.$props.setIsExpanded).toBe(false)
    expect(wrapper.findAllComponents(TableRow).at(0).vm.$props.setItem).toEqual(
      wrapper.vm.$props.setRegistrationHistory[0]
    )

    // test adding multiple rows + drafts
    wrapper = await createComponent(RegistrationTable, {
        isPpr: true,
        setHeaders: [...registrationTableHeaders],
        setLoading: false,
        setNewRegData: { addedReg: '', addedRegParent: '' },
        setSearch: '',
        setRegistrationHistory: newRegistrationHistory,
        toggleSnackbar: false
      }
    )
    expect(wrapper.vm.$props.setRegistrationHistory).toEqual(newRegistrationHistory)
    const rows = wrapper.findAllComponents(TableRow)
    expect(rows.length).toBe(newRegistrationHistory.length)
    for (let i = 0; i < rows.length; i++) {
      const reg = newRegistrationHistory[i] as RegistrationSummaryIF
      expect(rows.at(i).vm.$props.setChild).toBe(false)
      expect(rows.at(i).vm.$props.setHeaders).toEqual(wrapper.vm.headers)
      expect(rows.at(i).vm.$props.setIsExpanded).toBe(false)
      expect(rows.at(i).vm.$props.setItem).toEqual(reg)

      // expands / collapses if it has children
      if (reg.changes) {
        // expand
        rows.at(i).vm.$emit('toggleExpand', true)
        await flushPromises()
        await nextTick()

        expect(rows.at(i).vm.$props.setIsExpanded).toEqual(true)
        // child row will not be part of original rows list
        const childRow = wrapper.findAllComponents(TableRow).at(i + 1)
        expect(childRow.vm.$props.setChild).toBe(true)
        expect(childRow.vm.$props.setHeaders).toEqual(wrapper.vm.headers)
        expect(childRow.vm.$props.setIsExpanded).toBe(false)
        expect(childRow.vm.$props.setItem).toEqual(reg.changes[0])
        // collapse
        rows.at(i).vm.$emit('toggleExpand', true)
        await flushPromises()
        expect(rows.at(i).vm.$props.setIsExpanded).toEqual(false)
        // verify next row in table is not the child
        expect(wrapper.findAllComponents(TableRow).at(i + 1).vm.$props.setChild).toBe(false)
        expect(wrapper.findAllComponents(TableRow).at(i + 1).vm.$props.setItem).not.toEqual(reg.changes[0])
      }
    }
  })

  it('filters table data properly', async () => {
    wrapper = await createComponent(RegistrationTable, {
        isPpr: true,
        setHeaders: [...registrationTableHeaders],
        setLoading: false,
        setNewRegData: { addedReg: '', addedRegParent: '' },
        setSearch: '',
        setRegistrationHistory: newRegistrationHistory,
        toggleSnackbar: false
      }
    )

    expect(wrapper.vm.$props.setRegistrationHistory).toEqual(newRegistrationHistory)
    expect(wrapper.findAllComponents(TableRow).length).toBe(5)
    // clear filters button only shows when a filter is active
    expect(wrapper.findAll('.v-btn.registration-action').length).toBe(0)
    // filter reg number parent only match
    const parentRegNumMatch = '23'
    wrapper.vm.registrationNumber = parentRegNumMatch
    await flushPromises()
    // clear filters btn shows
    expect(wrapper.findAll('.v-btn.registration-action').length).toBe(1)
    // wait for the sort debounce
    await waitForSortDebounce()
    // emitted the new sort with the filter
    expectLastSort(wrapper, true, { regNum: parentRegNumMatch })
    // clear filters btn clears the filter
    await wrapper.find('.v-btn.registration-action').trigger('click')
    expect(wrapper.vm.registrationNumber).toBe('')
    await waitForSortDebounce()
    // emitted the new sort without filters
    expectLastSort(wrapper, false)
    expect(wrapper.findAll('.v-btn.registration-action').length).toBe(0)
  })

  it('filters mhr table data properly', async () => {
    wrapper = await createComponent(RegistrationTable, {
        isMhr: true,
        setHeaders: [...registrationTableHeaders],
        setLoading: false,
        setNewRegData: { addedReg: '', addedRegParent: '' },
        setSearch: '',
        setRegistrationHistory: mhrRegistrationHistoryTest,
        toggleSnackbar: false
      }
    )

    expect(wrapper.vm.$props.setRegistrationHistory).toEqual(mhrRegistrationHistoryTest)
    expect(wrapper.findAllComponents(TableRow).length).toBe(1)
    // clear filters button only shows when a filter is active
    expect(wrapper.findAll('.v-btn.registration-action').length).toBe(0)
    // filter reg number parent only match
    const parentRegNumMatch = '21'
    wrapper.vm.registrationNumber = parentRegNumMatch
    await flushPromises()
    // clear filters btn shows
    expect(wrapper.findAll('.v-btn.registration-action').length).toBe(1)
    // wait for the sort debounce
    await waitForSortDebounce()
    // emitted the new sort with the filter
    expectLastSort(wrapper, true, { regNum: parentRegNumMatch })
    // clear filters btn clears the filter
    await wrapper.find('.v-btn.registration-action').trigger('click')
    expect(wrapper.vm.registrationNumber).toBe('')
    expect(wrapper.vm.folioNumber).toBe('')
    expect(wrapper.vm.status).toBe(null)
    await waitForSortDebounce()
    // emitted the new sort without filters
    expectLastSort(wrapper, false)
    expect(wrapper.findAll('.v-btn.registration-action').length).toBe(0)
  })

  it('renders and displays the typeahead dropdown', async () => {
    wrapper = await createComponent(RegistrationTable, {
        isPpr: true,
        setHeaders: [...registrationTableHeaders],
        setLoading: false,
        setNewRegData: { addedReg: '', addedRegParent: '' },
        setSearch: '',
        setRegistrationHistory: registrationHistory,
        toggleSnackbar: false
      }
    )
    await store.setAccountProductSubscription({
      [AccountProductCodes.RPPR]: {
        membership: AccountProductMemberships.MEMBER,
        roles: ['edit']
      }
    })

    expect(wrapper.findComponent(RegistrationTable).exists()).toBe(true)
    await flushPromises()
    expect(wrapper.findComponent(RegistrationBarTypeAheadList).exists()).toBe(true)
    const autocomplete = wrapper.findComponent(RegistrationBarTypeAheadList)
    expect(autocomplete.text()).toContain('Registration Type')
  })

  it('renders and displays the date picker', async () => {
    expect(wrapper.vm.showDatePicker).toBe(false)
    expect(wrapper.findComponent(RangeDatePicker).exists()).toBe(false)
    expect(wrapper.find(dateFilter).exists()).toBe(true)
    expect(wrapper.find(dateFilter).trigger('click'))
    await flushPromises()
    await nextTick()
    expect(wrapper.vm.showDatePicker).toBe(true)
    expect(wrapper.findComponent(RangeDatePicker).exists()).toBe(true)
    expect(wrapper.findComponent(RangeDatePicker).isVisible()).toBe(true)
    const startDate = '2021-10-24'
    const endDate = '2021-10-26'
    // the date picker emits Date objects (noon UTC is the same day in Pacific time)
    wrapper.findComponent(RangeDatePicker).vm.$emit('submit', {
      endDate: new Date(`${endDate}T12:00:00Z`),
      startDate: new Date(`${startDate}T12:00:00Z`)
    })
    await flushPromises()
    // wait for the sort debounce
    await waitForSortDebounce()
    expect(wrapper.vm.showDatePicker).toBe(false)
    expect(wrapper.findComponent(RangeDatePicker).exists()).toBe(false)
    expect(wrapper.vm.submittedStartDate).toBe(startDate)
    expect(wrapper.vm.submittedEndDate).toBe(endDate)
  })

  it('emits button actions from TableRow', async () => {
    wrapper = await createComponent(RegistrationTable, {
        isPpr: true,
        setHeaders: [...registrationTableHeaders],
        setLoading: false,
        setNewRegData: { addedReg: '', addedRegParent: '' },
        setSearch: '',
        setRegistrationHistory: [mockedRegistration1],
        toggleSnackbar: false
      }
    )

    expect(wrapper.findComponent(RegistrationTable).exists()).toBe(true)
    expect(wrapper.findAllComponents(TableRow).length).toBeGreaterThan(0)
    // complete reg actions
    const actions = [TableActions.AMEND, TableActions.DISCHARGE, TableActions.RENEW, TableActions.REMOVE]
    for (let i = 0; i < actions.length; i++) {
      wrapper
        .findAllComponents(TableRow)
        .at(0)
        .vm.$emit('action', {
          action: actions[i],
          regNum: mockedRegistration1.baseRegistrationNumber
        })
      await flushPromises()
      expect(getLastEvent(wrapper, 'action')).toEqual({
        action: actions[i],
        docId: undefined,
        regNum: mockedRegistration1.baseRegistrationNumber,
        mhrInfo: undefined
      })
    }

    // edit new draft
    wrapper
      .findAllComponents(TableRow)
      .at(0)
      .vm.$emit('action', {
        action: TableActions.EDIT_NEW,
        docId: mockedDraft1.documentId
      })
    await flushPromises()
    expect(getLastEvent(wrapper, 'action')).toEqual({
      action: TableActions.EDIT_NEW,
      docId: mockedDraft1.documentId,
      regNum: undefined
    })
    // edit amendment draft
    wrapper
      .findAllComponents(TableRow)
      .at(0)
      .vm.$emit('action', {
        action: TableActions.EDIT_AMEND,
        docId: mockedDraftAmend.documentId,
        regNum: mockedDraftAmend.baseRegistrationNumber
      })
    await flushPromises()
    expect(getLastEvent(wrapper, 'action')).toEqual({
      action: TableActions.EDIT_AMEND,
      docId: mockedDraftAmend.documentId,
      regNum: mockedDraftAmend.baseRegistrationNumber
    })
  })

  it('works as expected for new added registrations', async () => {
    // setup
    const firstItem = newRegistrationHistory[0] as DraftResultIF
    const baseRegItem = newRegistrationHistory[2] as RegistrationSummaryIF
    const childDraftItem = baseRegItem.changes[0] as DraftResultIF
    const childRegItem = (newRegistrationHistory[3] as RegistrationSummaryIF).changes[0] as RegistrationSummaryIF
    const testItems = [firstItem, baseRegItem, childDraftItem, childRegItem]

    const newRegFirstItem: RegTableNewItemI = {
      addedReg: firstItem.documentId,
      addedRegParent: '',
      addedRegSummary: firstItem,
      prevDraft: ''
    }
    const newRegBaseItem: RegTableNewItemI = {
      addedReg: baseRegItem.registrationNumber,
      addedRegParent: '',
      addedRegSummary: baseRegItem,
      prevDraft: ''
    }
    const newRegChildDraftItem: RegTableNewItemI = {
      addedReg: childDraftItem.documentId,
      addedRegParent: childDraftItem.baseRegistrationNumber,
      addedRegSummary: childDraftItem,
      prevDraft: ''
    }
    const newRegChildItem: RegTableNewItemI = {
      addedReg: childRegItem.registrationNumber,
      addedRegParent: childRegItem.baseRegistrationNumber,
      addedRegSummary: childRegItem,
      prevDraft: ''
    }

    const emptyNewReg: RegTableNewItemI = {
      addedReg: '',
      addedRegParent: '',
      addedRegSummary: null,
      prevDraft: ''
    }

    wrapper = await createComponent(RegistrationTable, {
        isPpr: true,
        setHeaders: [...registrationTableHeaders],
        setLoading: false,
        setNewRegData: { addedReg: '', addedRegParent: '' },
        setSearch: '',
        setRegistrationHistory: newRegistrationHistory,
        toggleSnackbar: false
      }
    )


    // verify setup
    expect(wrapper.vm.newReg).toBe(null)
    for (const i in testItems) {
      expect(wrapper.vm.isNewRegItem(testItems[i])).toBe(false)
      expect(wrapper.vm.isNewRegParentItem(testItems[i])).toBe(false)
      if (i === '0') expect(wrapper.vm.setRowRef(testItems[i])).toBe('firstItem')
      else expect(wrapper.vm.setRowRef(testItems[i])).toBe('')
    }

    // test updating the new reg (draft + first)
    wrapper = await createComponent(RegistrationTable, {
      isPpr: true,
      setHeaders: [...registrationTableHeaders],
      setLoading: false,
      setNewRegData: { addedReg: '', addedRegParent: '' },
      setSearch: '',
      setRegistrationHistory: [mockedRegistration1],
      toggleSnackbar: false,
      setNewRegItem: newRegFirstItem
    })

    expect(wrapper.vm.newReg).toEqual(newRegFirstItem)
    expect(wrapper.vm.isNewRegItem(firstItem)).toBe(true)
    expect(wrapper.vm.isNewRegParentItem(firstItem)).toBe(false)
    expect(wrapper.vm.setRowRef(firstItem)).toBe('newRegItem')
  })
})

describe('Registration table scroll to / highlight a newly added registration', () => {
  const emptyNewItem: RegTableNewItemI = { addedReg: '', addedRegParent: '', addedRegSummary: null, prevDraft: '' }
  const offsetParentDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetParent')
  let scrollIntoViewSpy
  // unmount after each test so earlier tables do not react to a later test's new item
  const mounted = []
  const mount = async (props) => {
    const wrapper = await createComponent(RegistrationTable, props)
    mounted.push(wrapper)
    return wrapper
  }

  beforeEach(() => {
    // jsdom does no layout: treat every attached element as visible
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
      configurable: true,
      get () { return this.parentNode }
    })
    scrollIntoViewSpy = vi.fn()
    HTMLElement.prototype.scrollIntoView = scrollIntoViewSpy
  })

  afterEach(() => {
    mounted.splice(0).forEach(wrapper => wrapper.vm.$.appContext.app.unmount())
    if (offsetParentDescriptor) Object.defineProperty(HTMLElement.prototype, 'offsetParent', offsetParentDescriptor)
    store.setRegTableNewItem(emptyNewItem)
    vi.useRealTimers()
  })

  it('scrolls to the new row and only starts the highlight timer once the row is rendered', async () => {
    vi.useFakeTimers()
    const newItem: RegTableNewItemI = {
      addedReg: mockedRegistration1.registrationNumber, addedRegParent: '', addedRegSummary: null, prevDraft: ''
    }
    store.setRegTableNewItem(newItem)

    // table mounts before the new registration has loaded
    const props = reactive({
      isPpr: true,
      setHeaders: [...registrationTableHeaders],
      setLoading: true,
      setRegistrationHistory: [mockedDraft1] as any[],
      setNewRegItem: store.getRegTableNewItem
    })
    const wrapper = await mount(props)

    // simulate a slow load: well past the old fixed highlight timers
    await vi.advanceTimersByTimeAsync(8000)
    expect(scrollIntoViewSpy).not.toHaveBeenCalled()
    expect(store.getRegTableNewItem.addedReg).toBe(newItem.addedReg)

    // data arrives and the new row renders
    props.setLoading = false
    props.setRegistrationHistory = [mockedDraft1, mockedRegistration1]
    await vi.advanceTimersByTimeAsync(500)
    expect(wrapper.find('.added-reg-effect').exists()).toBe(true)
    expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1)

    // highlight stays for the full duration after being shown, then clears
    await vi.advanceTimersByTimeAsync(11000)
    expect(store.getRegTableNewItem.addedReg).toBe(newItem.addedReg)
    await vi.advanceTimersByTimeAsync(1500)
    expect(store.getRegTableNewItem.addedReg).toBe('')
    // the parent binds this prop to the store item, so the highlight is removed
    props.setNewRegItem = store.getRegTableNewItem
    await nextTick()
    expect(wrapper.find('.added-reg-effect').exists()).toBe(false)
  })

  it('clears the new item if its row never shows up in the table', async () => {
    vi.useFakeTimers()
    store.setRegTableNewItem({ addedReg: 'NOTINLIST', addedRegParent: '', addedRegSummary: null, prevDraft: '' })
    await mount({
      isPpr: true,
      setHeaders: [...registrationTableHeaders],
      setLoading: false,
      setRegistrationHistory: [mockedRegistration1],
      setNewRegItem: store.getRegTableNewItem
    })

    await vi.advanceTimersByTimeAsync(19000)
    expect(store.getRegTableNewItem.addedReg).toBe('NOTINLIST')
    await vi.advanceTimersByTimeAsync(2000)
    expect(scrollIntoViewSpy).not.toHaveBeenCalled()
    expect(store.getRegTableNewItem.addedReg).toBe('')
  })
  it('scrolls to the new row again when the content above it loads, until the user scrolls', async () => {
    vi.useFakeTimers()
    // capture the page layout change callback
    let layoutChanged: () => void
    const disconnect = vi.fn()
    vi.stubGlobal('ResizeObserver', class {
      constructor (callback: () => void) { layoutChanged = callback }
      observe () {}
      disconnect = disconnect
    })
    store.setRegTableNewItem({
      addedReg: mockedRegistration1.registrationNumber, addedRegParent: '', addedRegSummary: null, prevDraft: ''
    })
    await mount({
      isPpr: true,
      setHeaders: [...registrationTableHeaders],
      setLoading: false,
      setRegistrationHistory: [mockedRegistration1],
      setNewRegItem: store.getRegTableNewItem
    })
    await vi.advanceTimersByTimeAsync(300)
    expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1)

    // e.g. the searches table above loads and pushes the row down
    layoutChanged()
    expect(scrollIntoViewSpy).toHaveBeenCalledTimes(2)

    // the user scrolls: stop following
    window.dispatchEvent(new Event('wheel'))
    expect(disconnect).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('stops following the new row once the page layout settles', async () => {
    vi.useFakeTimers()
    const disconnect = vi.fn()
    vi.stubGlobal('ResizeObserver', class {
      observe () {}
      disconnect = disconnect
    })
    store.setRegTableNewItem({
      addedReg: mockedRegistration1.registrationNumber, addedRegParent: '', addedRegSummary: null, prevDraft: ''
    })
    await mount({
      isPpr: true,
      setHeaders: [...registrationTableHeaders],
      setLoading: false,
      setRegistrationHistory: [mockedRegistration1],
      setNewRegItem: store.getRegTableNewItem
    })
    await vi.advanceTimersByTimeAsync(300)
    expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1)
    expect(disconnect).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1500)
    expect(disconnect).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
