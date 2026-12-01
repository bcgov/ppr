<template>
  <v-container
    id="dashboard"
    class="py-12 my-0 px-0"
  >
    <!-- Page Overlay -->
    <v-overlay
      v-model="loading"
      class="overlay-container"
    >
      <v-progress-circular
        color="primary"
        size="30"
        :indeterminate="true"
      />
    </v-overlay>

    <BaseSnackbar
      :set-message="snackbarMsg"
      :toggle-snackbar="toggleSnackbar"
    />
    <div
      v-if="appReady"
      class="pa-0"
    >
      <!-- Payment method messaging -->
      <CautionBox
        v-if="showCcPaymentMsg && !isCreditCardPreferredPayment"
        class="mb-10 bg-white !border-white"
        set-important-word="Updates to Preferred Payment Method"
        :set-msg="`You can now pay by credit card. To update your current payment method,
        <a class='px-0' href=${accountPaymentUrl}>click here</a>.`"
      >
        <template #prependSLot>
          <v-icon
            class="mr-2 pt-n1"
            color="primary"
          >
            mdi-information-outline
          </v-icon>
        </template>

        <template #appendSLot>
          <v-row no-gutters>
            <v-col>
              <v-btn
                variant="plain"
                class="msg-hide-icon float-right"
                :ripple="false"
                @click="hideCcStatusMsg(true)"
              >
                <v-icon color="primary">
                  mdi-close
                </v-icon>
              </v-btn>
            </v-col>
          </v-row>
        </template>
      </CautionBox>

      <CautionBox
        v-if="showCcPaymentMsg && isCreditCardPreferredPayment"
        class="mb-10 bg-white !border-white"
        set-important-word="Important"
        :set-msg="`Credit card has been selected as the preferred payment method. Once ‘Register and Pay’ is clicked, no
         changes can be made to the registration until payment is completed.`"
      >
        <template #prependSLot>
          <v-icon
            class="mr-2 pt-n1"
            color="primary"
          >
            mdi-information-outline
          </v-icon>
        </template>

        <template #appendSLot>
          <v-row no-gutters>
            <v-col>
              <v-btn
                variant="plain"
                class="msg-hide-icon float-right"
                :ripple="false"
                @click="hideCcStatusMsg(true)"
              >
                <v-icon color="primary">
                  mdi-close
                </v-icon>
              </v-btn>
            </v-col>
          </v-row>
        </template>
      </CautionBox>

      <!-- Qualified Supplier application messages -->
      <CautionBox
        v-if="!!qsMsgContent"
        class="mb-10"
        set-important-word="Note"
        :set-alert="qsMsgContent.status === ProductStatus.REJECTED"
        :set-msg="qsMsgContent.msg"
      >
        <template #prependSLot>
          <v-icon
            class="mr-2"
            :class="{ 'mt-n1': qsMsgContent.status === ProductStatus.REJECTED }"
            :color="qsMsgContent.color"
          >
            {{ qsMsgContent.icon }}
          </v-icon>
        </template>

        <template
          v-if="qsMsgContent.status != ProductStatus.PENDING"
          #appendSLot
        >
          <v-row no-gutters>
            <v-col>
              <v-btn
                variant="plain"
                class="msg-hide-icon float-right"
                :ripple="false"
                @click="hideStatusMsg(true)"
              >
                <v-icon color="primary">
                  mdi-close
                </v-icon>
              </v-btn>
            </v-col>
          </v-row>
        </template>
      </CautionBox>

      <CautionBox
        v-if="showCommercialLiensMessaging"
        class="mb-10"
      >
        <template #contentSLot>
          <!-- Post Message to be enabled following the CLA Launch -->
          <PostClaMessage />
        </template>
        <template
          v-if="true"
          #appendSLot
        >
          <v-row no-gutters>
            <v-col>
              <v-btn
                variant="plain"
                class="msg-hide-icon float-right mt-1"
                :ripple="false"
                @click="hideRlMessage(true)"
              ><a href="">Dismiss</a>
                <v-icon class="mt-[1px]" color="primary">
                  mdi-close
                </v-icon>
              </v-btn>
            </v-col>
          </v-row>
        </template>
      </CautionBox>

      <!-- Only Render for DEALERS who have NOT accepted the Updated Qualified Supplier Agreement Terms -->
      <DealerInfo
        v-if="displayDealerInfo"
        class="mt-0 mb-10"
        @confirm-qs-requirements="confirmQsRequirements"
      />

      <!-- Search Selector -->
      <header
        id="search-header"
        class="review-header rounded-top py-3"
      >
        <h2 class="fs-16 lh-24">
          {{ headerTitle }}
        </h2>
      </header>
      <v-row no-gutters>
        <SearchBar
          class="rounded-bottom"
          :is-non-billable="isNonBillable"
          :service-fee="getUserServiceFee"
          @debtor-name="setSearchDebtorName"
          @searched-type="setSearchedType"
          @searched-value="setSearchedValue"
          @search-data="saveResults($event)"
          @search-error="emitError($event)"
        />
      </v-row>

      <!-- Search History -->
      <header
        id="search-history-header"
        class="review-header rounded-top mt-12 py-3"
      >
        <v-row no-gutters>
          <v-col
            class="d-flex"
            cols="12"
            sm="3"
          >
            <h2 class="fs-16 lh-24 mr-1">
              Searches
            </h2> ({{ searchHistoryLength }})
          </v-col>
          <v-col
            cols="12"
            sm="9"
          >
            <p class="fs-14 float-right mb-0">
              The Searches table will display up to 1000 searches conducted within the last 14 days.
            </p>
          </v-col>
        </v-row>
      </header>
      <SearchHistory
        v-if="!loading"
        :search-added="toggleSearchAdded"
        :search-added-id="searchAddedId"
        @retry="retrieveSearchHistory"
        @error="emitError"
      />
      <v-progress-linear
        v-else
        color="primary"
        :indeterminate="true"
        rounded
        height="6"
      />

      <!-- Registrations -->
      <v-row
        no-gutters
        class="mt-n1"
      >
        <v-col>
          <DashboardTabs
            v-if="enableDashboardTabs"
            class="mt-13"
            :app-loading-data="loading"
            :app-ready="appReady"
            @snack-bar-msg="snackBarEvent($event)"
          />

          <RegistrationsWrapper
            v-else-if="hasPPR"
            is-ppr
            :app-loading-data="loading"
            :app-ready="appReady"
            @snack-bar-msg="snackBarEvent($event)"
          />

          <RegistrationsWrapper
            v-else-if="hasMhrTableEnabled"
            is-mhr
            :app-loading-data="loading"
            :app-ready="appReady"
            @snack-bar-msg="snackBarEvent($event)"
          />
        </v-col>
      </v-row>
      <v-row v-if="isAnalystQueueEnabled" class="mt-8">
        <v-col>
          <QueueWrapper />
        </v-col>
      </v-row>
    </div>
  </v-container>
</template>

<script lang="ts">
import { computed, defineComponent, onMounted, onBeforeMount, reactive, toRefs, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useStore } from '@/store/store'
import { storeToRefs } from 'pinia'
import { getFeatureFlag } from '@/utils'
import { APIMhrTypes, ProductStatus, RouteNames, SettingOptions } from '@/enums'
import { searchHistory } from '@/utils/ppr-api-helper'
import { getQualifiedSupplier, updateQualifiedSupplier } from '@/utils/mhr-api-helper'
import type {
  ErrorIF,
  ManufacturedHomeSearchResponseIF,
  SearchResponseIF
} from '@/interfaces'

export default defineComponent({
  name: 'Dashboard',
  props: {
    appReady: {
      type: Boolean,
      default: false
    },
    registryUrl: {
      type: String,
      default: 'https://bcregistry.ca'
    }
  },
  definePageMeta: { keepalive: true },
  emits: ['error', 'haveData'],
  setup (props, context) {
    const router = useRouter()
    const { goToPay, navigateToUrl } = useNavigation()
    const { isAuthenticated } = useAuth()
    const { fetchIsAccountAdmin, qsMsgContent, hideStatusMsg, updateUserMiscSettings } = useUserAccess()
    const {
      // Actions
      setCurrentRegistrationsTab,
      setRegTableNewItem,
      setSearchHistory,
      setIsSearchHistoryFiltering,
      setSearchResults,
      setMhrDraftNumber,
      setMhrGenerateDocId,
      setSearchedType,
      setSearchedValue,
      setSearchDebtorName,
      setRegistrationType,
      resetNewRegistration,
      setManufacturedHomeSearchResults
    } = useStore()
    const {
      // Getters
      isRoleStaff,
      hasMhrRole,
      hasPprRole,
      isNonBillable,
      hasMhrEnabled,
      hasPprEnabled,
      isRoleStaffBcol,
      isRoleStaffReg,
      getUserSettings,
      getAccountId,
      getSearchHistory,
      getIsSearchHistoryFiltering,
      getUserServiceFee,
      getRegTableBaseRegs,
      getRegTableDraftsBaseReg,
      getMhRegTableBaseRegs,
      getCurrentRegistrationsTab,
      getSearchHistoryLength,
      isRoleQualifiedSupplier,
      hasEnhancedDealerEnabled,
      isCreditCardPreferredPayment
    } = storeToRefs(useStore())

    const localState = reactive({
      loading: false,
      isMHRSearchType: useSearch().isMHRSearchType,
      snackbarMsg: '',
      toggleSnackbar: false,
      toggleSearchAdded: false,
      searchAddedId: '',
      dealerRecord: null,
      displayDealerInfo: false,
      searchHistoryLength: computed((): number => {
        return (getSearchHistory.value as SearchResponseIF[])?.length || 0
      }),
      hasPPR: computed((): boolean => {
        // For Staff, we check roles, for Client we check Products
        if (isRoleStaff.value || isRoleStaffBcol.value || isRoleStaffReg.value) {
          return hasPprRole.value
        } else {
          return hasPprEnabled.value
        }
      }),
      hasMHR: computed((): boolean => {
        // For Staff, we check roles, for Client we check Products
        if (isRoleStaff.value || isRoleStaffBcol.value || isRoleStaffReg.value) {
          return hasMhrRole.value
        } else {
          return hasMhrEnabled.value
        }
      }),
      headerTitle: computed((): string => {
        if (localState.hasPPR && localState.hasMHR) {
          return 'Manufactured Home and Personal Property Registries Search'
        } else if (localState.hasPPR) {
          return 'Personal Property Registry Search'
        } else if (localState.hasMHR) {
          return 'Manufactured Home Registry Search'
        }
        return ''
    }),
      hasMhrTableEnabled: computed((): boolean => {
        return localState.hasMHR && (isRoleStaff.value || isRoleQualifiedSupplier.value) // Ensures that search only clients can't view table
      }),
      enableDashboardTabs: computed((): boolean => {
        return localState.hasPPR && localState.hasMhrTableEnabled
      }),
      showCommercialLiensMessaging: computed((): boolean => {
        return !getUserSettings.value[SettingOptions.MISCELLANEOUS_PREFERENCES]?.some(
          setting => setting.accountId === getAccountId.value && !!setting[SettingOptions.RL_MSG_HIDE]
        )
      }),
      showCcPaymentMsg: computed((): boolean => {
        return !isRoleStaff.value &&
          !getUserSettings.value[SettingOptions.MISCELLANEOUS_PREFERENCES]?.some(
            setting => setting?.accountId === getAccountId.value && setting[SettingOptions.CC_MSG_HIDE] === true
          )
      }),
      accountPaymentUrl: computed((): string => {
        return useRuntimeConfig().public?.VUE_APP_AUTH_WEB_URL + '/account/' + getAccountId.value +
          '/settings/product-settings'
      }),
      pathAnchorId: computed((): string => {
        return (router.currentRoute.value?.params?.anchorId as string) || ''
      }),
      isAnalystQueueEnabled: computed((): boolean => {
        return getFeatureFlag('enable-analyst-queue') && isRoleStaffReg.value
      })
    })

    onBeforeMount(() => {
      onAppReady(props.appReady)
    })

    onMounted(() => {
      // clear search data in the store
      setRegistrationType(null)
      setSearchedType(null)
      setSearchedValue('')
      setSearchResults(null)
      setMhrDraftNumber('')
      setMhrGenerateDocId(false)
      useTransportPermits().setLocationChange(false)
      useTransportPermits().setExtendLocationChange(false)
      useTransportPermits().setNewPermitChange(false)
    })

    /** Redirects browser to Business Registry home page. */
    const redirectRegistryHome = (): void => {
      navigateToUrl(props.registryUrl)
    }

    const retrieveSearchHistory = async (): Promise<void> => {
      // get/set search history
      const resp = await searchHistory({
        orderVal: 'descending',
        orderBy: 'searchDateTime'
      })
      if (!resp || resp?.error) {
        setSearchHistory(null)
      } else {
        setSearchHistory(resp?.searches)
        setIsSearchHistoryFiltering(false)
      }
    }

    const saveResults = async (results: SearchResponseIF | ManufacturedHomeSearchResponseIF) => {
      if (results) {
        if (localState.isMHRSearchType(results.searchQuery.type)) {
          setManufacturedHomeSearchResults(results)
          router.replace({
            name: RouteNames.MHRSEARCH
          })
        } else {
          if (results.paymentPending && results.searchId) {
            await goToPay(results.payment?.invoiceId, results.searchId)
          }
          else {
            setSearchResults(results)
            router.replace({
              name: RouteNames.SEARCH
            })
          }
        }
      }
    }

    const snackBarEvent = (msg: string): void => {
      localState.snackbarMsg = msg
      localState.toggleSnackbar = !localState.toggleSnackbar
    }

    /** Called when App is ready and this component can load its data. */
    const onAppReady = async (val: boolean): Promise<void> => {
      // do not proceed if app is not ready
      if (!val) return

      // redirect if not authenticated (safety check - should never happen) or if app is not open to user (ff)
      if (!isAuthenticated.value) {
        window.alert('Personal Property Registry is under construction. Please check again later.')
        redirectRegistryHome()
        return
      }
      emitHaveData(false)
      resetNewRegistration() // Clear store data from any previous registration.
      await retrieveSearchHistory()

      // tell App that we're finished loading
      localState.loading = false
      emitHaveData(true)

      if (hasEnhancedDealerEnabled.value) {
        // Fetch and set account admin status
        await fetchIsAccountAdmin()
        localState.dealerRecord = await getQualifiedSupplier()
        localState.displayDealerInfo = !localState.dealerRecord?.confirmRequirements
      }

      if (localState.pathAnchorId) {
        handleAnchorWhenLoaded(localState.pathAnchorId)
      }
    }

    /**
     * Runs the anchor handler each time the registration table data changes, until the anchored item
     * is found (or gives up), instead of relying on a fixed delay that slower responses may exceed.
     */
    const handleAnchorWhenLoaded = (anchorId: string): void => {
      if (anchorParamHandler(anchorId)) return
      const stopWatching = watch(
        [getRegTableDraftsBaseReg, getRegTableBaseRegs, getMhRegTableBaseRegs],
        () => { if (anchorParamHandler(anchorId)) stop() }
      )
      const giveUpTimeout = setTimeout(() => {
        stop()
        console.info(`Dashboard anchor ${anchorId}: item not found in the loaded registrations.`)
      }, 20000)
      function stop () {
        stopWatching()
        clearTimeout(giveUpTimeout)
      }
    }

    /** Emits error to app.vue for handling */
    const emitError = (error: ErrorIF): void => {
      context.emit('error', error)
    }

    /** Emits Have Data event. */
    const emitHaveData = (haveData: boolean = true): void => {
      context.emit('haveData', haveData)
    }

    const confirmQsRequirements = async (): Promise<void> => {
      localState.loading = true
      await updateQualifiedSupplier({ ...localState.dealerRecord, confirmRequirements: true })
      localState.displayDealerInfo = false
      localState.loading = false
    }

    /** Update Qualified Supplier status message - locally and user settings **/
    const hideRlMessage = async (hideMsg: boolean): Promise<void> => {
      await updateUserMiscSettings(SettingOptions.RL_MSG_HIDE, hideMsg)
    }

    const hideCcStatusMsg = async (hideMsg: boolean): Promise<void> => {
      await updateUserMiscSettings(SettingOptions.CC_MSG_HIDE, hideMsg)
    }

    /**
     * Highlights / scrolls to the item identified by the route anchor (e.g. 'pprReg-D1234567', 'mhReg-123456').
     * Returns true when handled (or nothing left to try), false when the item is not loaded (yet).
     */
    const anchorParamHandler = (anchorId: string): boolean => {
      const match = anchorId.match(/^([a-zA-Z]+)-([a-zA-Z0-9]+)$/)
      const prefix = match ? match[1] : null
      const id = match ? trimIdentifier(match[2]) : null
      if (!id) return true // nothing to match on

      const matchesId = (...identifiers: string[]): boolean =>
        identifiers.some(identifier => !!identifier && trimIdentifier(identifier) === id)

      switch (prefix) {
        case 'search':
          // handle search
          addedSearchHandler(id)
          return true
        case 'pprReg': {
          // Find the registration (or its child) in the loaded PPR registrations
          const pprRegistrations = [...(getRegTableDraftsBaseReg.value || []), ...(getRegTableBaseRegs.value || [])]
          for (const reg of pprRegistrations as any[]) {
            const registration = matchesId(reg.consumedDraftNumber, reg.documentId)
              ? reg
              : (reg.changes || []).find((change: any) => matchesId(change.consumedDraftNumber, change.documentId))
            if (registration) {
              if (registration.baseRegistrationNumber) {
                addedRegHandler(
                  (registration.registrationNumber || registration.documentId),
                  registration.baseRegistrationNumber
                )
              } else addedRegHandler(registration.documentId || registration.registrationNumber)
              return true
            }
          }
          return false
        }
        case 'mhReg': {
          // Switch to MHR tab
          if (localState.enableDashboardTabs && getCurrentRegistrationsTab.value !== 1) setCurrentRegistrationsTab(1)

          // Find the registration (or its child) in the loaded MHR registrations.
          // Match on draft numbers first: draft and MHR numbers are both 6 digits and could collide.
          const mhrRegistrations = (getMhRegTableBaseRegs.value || []) as any[]
          const findMhr = (matchesReg: (reg: any) => boolean): any => {
            for (const reg of mhrRegistrations) {
              if (matchesReg(reg)) return reg
              const childReg = (reg.changes || []).find(matchesReg)
              if (childReg) return childReg
            }
            return null
          }
          const registration =
            findMhr((reg: any) => matchesId(reg.consumedDraftNumber, reg.draftNumber)) ||
            findMhr((reg: any) => !reg.draftNumber && matchesId(reg.mhrNumber))
          if (!registration) return false

          if (registration.registrationType !== APIMhrTypes.MANUFACTURED_HOME_REGISTRATION) {
            addedRegHandler(registration.documentRegistrationNumber || registration.draftNumber,
              registration.mhrNumber)
          } else addedRegHandler(registration.mhrNumber)
          return true
        }
        default:
          // handle unknown
          return true
      }
    }

    /// Handler for when a search is successfully added to the table
    const addedSearchHandler = (searchId: string = '') => {
      localState.snackbarMsg = 'Your search was successfully added to your table.'
      localState.toggleSnackbar = !localState.toggleSnackbar
      if (searchId) localState.searchAddedId = searchId
      else{
        if(!getIsSearchHistoryFiltering) localState.toggleSearchAdded = !localState.toggleSearchAdded
      }

      // Remove search added styling after timeout
      setTimeout(() => {
        if (searchId) localState.searchAddedId = ''
        else {
          if(!getIsSearchHistoryFiltering) localState.toggleSearchAdded = !localState.toggleSearchAdded
        }
      }, 5000)
    }

    const addedRegHandler = (regId: string = '', regParentId: string = '') => {
      localState.snackbarMsg = 'Your registration was successfully added to your table.'
      localState.toggleSnackbar = !localState.toggleSnackbar

      // set new added reg
      setRegTableNewItem({
        addedReg: regId,
        addedRegParent: regParentId,
        addedRegSummary: null,
        prevDraft: '',
        isScrollTo: true
      })
    }

    /** Returns a trimmed identifier (removes non-numeric characters) */
    const trimIdentifier = (identifier: string): string => {
      return identifier ? identifier.replace(/\D+/g, '') : undefined
    }

    watch(() => props.appReady, (val: boolean) => {
      localState.loading = !val && val !== null
      onAppReady(val)
    })

    watch(() => getSearchHistoryLength.value, (newVal: number, oldVal: number): void => {
      // show snackbar if oldVal was not null and highlight new search
      if (oldVal !== null) {
        addedSearchHandler()
      }
    })

    return {
      emitError,
      saveResults,
      isNonBillable,
      isRoleStaffReg,
      snackBarEvent,
      setSearchedType,
      setSearchedValue,
      hideRlMessage,
      qsMsgContent,
      hideStatusMsg,
      hideCcStatusMsg,
      getUserServiceFee,
      setSearchDebtorName,
      redirectRegistryHome,
      retrieveSearchHistory,
      confirmQsRequirements,
      hasEnhancedDealerEnabled,
      isCreditCardPreferredPayment,
      ...toRefs(localState)
    }
  },
  computed: {
    ProductStatus () {
      return ProductStatus
    }
  }
})
</script>

<style lang="scss" scoped>
@use '@/assets/styles/theme' as *;
.msg-hide-icon {
  min-height: 0!important;
  height: 0!important;
}
</style>
