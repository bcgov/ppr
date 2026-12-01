import { createPinia, setActivePinia } from 'pinia'
import { RegistrationsWrapper } from '@/components/common'
import { APIMhrTypes, AuthRoles } from '@/enums'
import { useStore } from '@/store/store'
import { mockedMhDraft, mockedMhRegistration } from './test-data'
import { createComponent } from './utils'
import { mhrRegistrationHistory } from '@/utils/mhr-api-helper'

vi.mock('@/utils/mhr-api-helper', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  getMhrDrafts: vi.fn(() => Promise.resolve([{ ...mockedMhDraft }])),
  mhrRegistrationHistory: vi.fn(() => Promise.resolve([{ ...mockedMhRegistration, changes: [] }]))
}))

document.body.setAttribute('data-app', 'true')

describe('Mhr registration table: new manufacturer registration', () => {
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
})
