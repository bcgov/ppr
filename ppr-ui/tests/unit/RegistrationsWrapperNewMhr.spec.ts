import { createPinia, setActivePinia } from 'pinia'
import { RegistrationsWrapper } from '@/components/common'
import { APIMhrTypes, AuthRoles } from '@/enums'
import { useStore } from '@/store/store'
import { mockedMhDraft, mockedMhRegistration } from './test-data'
import { createComponent } from './utils'
import { getMHRegistrationSummary, mhrRegistrationHistory } from '@/utils/mhr-api-helper'

vi.mock('@/utils/mhr-api-helper', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  getMhrDrafts: vi.fn(() => Promise.resolve([{ ...mockedMhDraft }])),
  mhrRegistrationHistory: vi.fn(() => Promise.resolve([{ ...mockedMhRegistration, changes: [] }])),
  getMHRegistrationSummary: vi.fn()
}))

document.body.setAttribute('data-app', 'true')

describe('Mhr registration table: new manufacturer registration', () => {
  let mounted = null
  afterEach(() => {
    // unmount so an earlier table does not react to (or use the mocks of) the next test
    mounted?.vm.$.appContext.app.unmount()
    mounted = null
  })

  const setup = async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useStore()
    await store.setAuthRoles([AuthRoles.MHR])
    store.setRegTableNewItem({
      addedReg: mockedMhRegistration.mhrNumber,
      addedRegParent: '',
      addedRegSummary: { ...mockedMhRegistration, registrationType: APIMhrTypes.MANUFACTURED_HOME_REGISTRATION },
      prevDraft: ''
    } as any)
    const wrapper = await createComponent(RegistrationsWrapper, { appReady: true, isMhr: true }, null, null, [pinia])
    mounted = wrapper
    return { wrapper, store }
  }

  it('shows the manufacturer success dialog after a new manufactured home registration', async () => {
    const { wrapper } = await setup()
    await vi.waitFor(() => expect(wrapper.vm.manufacturerRegSuccessDialogDisplay).toBe(true), { timeout: 6000 })
  })

  it('still shows the dialog and stops loading when the table reload fails', async () => {
    vi.mocked(mhrRegistrationHistory).mockRejectedValueOnce(new Error('reload failed'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { wrapper, store } = await setup()
    await vi.waitFor(() => expect(wrapper.vm.manufacturerRegSuccessDialogDisplay).toBe(true), { timeout: 6000 })
    expect(wrapper.vm.myRegDataAdding).toBe(false)
    expect(store.getIsRegTableDataLoading).toBe(false)
  })

  it('adds a new home that the current filter excludes at the top', async () => {
    // the filtered reload does not include the new home
    vi.mocked(mhrRegistrationHistory).mockResolvedValueOnce([{ ...mockedMhRegistration, mhrNumber: '000999', changes: [] }])
    vi.mocked(getMHRegistrationSummary).mockResolvedValueOnce({ ...mockedMhRegistration, changes: [] } as any)
    const { store } = await setup()
    // wait for the filtered reload (the store may still hold an earlier test's rows)
    await vi.waitFor(() => expect(store.getMhRegTableBaseRegs.some(reg => reg.mhrNumber === '000999')).toBe(true),
      { timeout: 5000 })
    expect(getMHRegistrationSummary).toHaveBeenCalledWith('123456', true)
    const homes = store.getMhRegTableBaseRegs.filter(reg => !reg.draftNumber)
    expect(homes.map(reg => reg.mhrNumber)).toEqual(['123456', '000999'])
  })
})
