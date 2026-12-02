import { createPinia, setActivePinia } from 'pinia'
import { RegistrationsWrapper } from '@/components/common'
import { AuthRoles } from '@/enums'
import { useStore } from '@/store/store'
import { createComponent } from './utils'
import { draftHistory, getRegistrationSummary, registrationHistory } from '@/utils/ppr-api-helper'

vi.mock('@/utils/ppr-api-helper', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  draftHistory: vi.fn(() => Promise.resolve({ drafts: [], error: null })),
  registrationHistory: vi.fn(() => Promise.resolve({ registrations: [], error: null })),
  getRegistrationSummary: vi.fn()
}))

document.body.setAttribute('data-app', 'true')

const reg = (num: string, changes = []) =>
  ({ registrationNumber: num, baseRegistrationNumber: num, changes, expand: false, totalRegistrationCount: 300 }) as any

describe('Ppr registration table: new amendment', () => {
  beforeEach(() => vi.clearAllMocks())

  const setup = async (firstPage: any[]) => {
    vi.mocked(registrationHistory).mockResolvedValue({ registrations: firstPage, error: null } as any)
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useStore()
    await store.setAuthRoles([AuthRoles.PPR])
    store.setRegTableNewItem({
      addedReg: '300C-AMD',
      addedRegParent: '300C',
      addedRegSummary: reg('300C', [{ registrationNumber: '300C-AMD' }]),
      prevDraft: ''
    } as any)
    const wrapper = await createComponent(RegistrationsWrapper, { appReady: true, isPpr: true }, null, null, [pinia])
    await vi.waitFor(() => expect(store.getRegTableBaseRegs[0]?.expand).toBe(true), { timeout: 5000 })
    return { wrapper, store }
  }

  it('reloads the first page and moves the amended registration to the top', async () => {
    const { store } = await setup([reg('100A'), reg('300C', [{ registrationNumber: '300C-AMD' }]), reg('200B')])
    expect(draftHistory).toHaveBeenCalled()
    expect(getRegistrationSummary).not.toHaveBeenCalled()
    const rows = store.getRegTableBaseRegs
    expect(rows.map(row => row.registrationNumber)).toEqual(['300C', '100A', '200B'])
    expect(rows[0].changes[0].registrationNumber).toBe('300C-AMD')
  })

  it('adds the amended registration at the top when it is not on the first page', async () => {
    vi.mocked(getRegistrationSummary).mockResolvedValue(reg('300C', [{ registrationNumber: '300C-AMD' }]))
    const { store } = await setup([reg('100A'), reg('200B')])
    expect(getRegistrationSummary).toHaveBeenCalledWith('300C', true) // the parent's summary
    const rows = store.getRegTableBaseRegs
    expect(rows.map(row => row.registrationNumber)).toEqual(['300C', '100A', '200B'])
    expect(rows[0].changes[0].registrationNumber).toBe('300C-AMD')
  })
})
