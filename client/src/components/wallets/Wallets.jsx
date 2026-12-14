import { useCallback, useState } from 'react'
import { useCurrency } from '../../contexts/CurrencyContext.jsx'
import WalletCard from './WalletCard.jsx'
import AddWalletForm from './AddWalletForm.jsx'
import TransferForm from './TransferForm.jsx'
import Transfers from './Transfers.jsx'
import {
  useExchangeOptions,
  useLivePortfolios,
  useTransfers,
  useWalletBalanceData,
  useWalletGroups,
  useWalletList,
} from './walletHooks.js'


export default function Wallets({onDataChange}) {
  const { currency, format } = useCurrency()
  const [showAddForm, setShowAddForm] = useState(false)
  const [showTransferForm, setShowTransferForm] = useState(false)
  const { wallets, loading, error, refreshWallets } = useWalletList(onDataChange)
  const { transfers, refreshTransfers } = useTransfers()
  const exchangeOptions = useExchangeOptions()
  const { fiatWallets, exchangeWallets, existingFiatCurrencies } = useWalletGroups(wallets)
  const { livePortfolios, loadExchangePortfolio } = useLivePortfolios(exchangeWallets)
  const {
    loading: balanceLoading,
    overallBalance,
    ratesError,
    exchangeLoading,
    exchangeErrors,
  } = useWalletBalanceData({
    fiatWallets,
    exchangeWallets,
    livePortfolios,
    currencyCode: currency.code,
  })

  const handleCreated = useCallback(() => {
    setShowAddForm(false)
    refreshWallets()
  }, [refreshWallets])

  const handleTransferred = useCallback(() => {
    setShowTransferForm(false)
    refreshTransfers()
    refreshWallets()
  }, [refreshTransfers, refreshWallets])

  const handleTransferDeleted = useCallback(() => {
    refreshTransfers()
    refreshWallets()
  }, [refreshTransfers, refreshWallets])

  if (loading || (wallets?.length > 0 && balanceLoading)) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-400 dark:text-gray-500">Loading wallets…</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-red-500">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100">Wallets</h2>
        <div className="flex items-center gap-2">
          {fiatWallets.length > 1 && (
            <button
              onClick={() => setShowTransferForm(v => !v)}
              className="px-4 py-2 text-sm border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              {showTransferForm ? 'Cancel' : 'Transfer'}
            </button>
          )}
          <button
            onClick={() => setShowAddForm(v => !v)}
            className="px-4 py-2 text-sm bg-gray-900 hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-white text-white rounded-xl transition-colors"
          >
            {showAddForm ? 'Cancel' : '+ Add Wallet'}
          </button>
        </div>
      </div>

      {wallets?.length > 0 && (
        <section className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 flex flex-wrap items-end gap-8">
          <div>
          <p className="text-[11px] uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500 font-semibold">
            Overall balance
          </p>
          <p className="text-4xl font-extrabold tracking-tight tabular-nums text-gray-900 dark:text-gray-100 mt-1">
            {format(overallBalance)}
          </p>
          </div>
          <div className="ml-auto">
          <p className="text-[11px] uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500 font-semibold">
            Wallets
          </p>
          <p className="text-4xl font-extrabold tracking-tight tabular-nums text-gray-900 dark:text-gray-100 mt-1">
            {wallets.length}
          </p>
          </div>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
            Converted to {currency.code}{exchangeLoading ? ' · loading exchange balance' : ''}
          </p>
          {ratesError && <p className="text-xs text-amber-600 dark:text-amber-400 mt-2 basis-full">{ratesError}</p>}
          {exchangeErrors.length > 0 && (
            <p className="text-xs text-amber-600 dark:text-amber-400 mt-2">
              Exchange unavailable: {exchangeErrors[0]}
            </p>
          )}
        </section>
      )}

      {showAddForm && (
        <AddWalletForm
          existingFiatCurrencies={existingFiatCurrencies}
          exchangeOptions={exchangeOptions}
          onCreated={handleCreated}
          onCancel={() => setShowAddForm(false)}
        />
      )}

      {showTransferForm && (
        <TransferForm
          wallets={fiatWallets}
          onCreated={handleTransferred}
          onCancel={() => setShowTransferForm(false)}
        />
      )}

      {wallets?.length === 0 && !showAddForm && (
        <div className="text-center py-16 text-gray-400 dark:text-gray-500">
          <p className="text-4xl mb-3">💰</p>
          <p>No wallets yet. Add one to start tracking your balances.</p>
        </div>
      )}

      {fiatWallets.length > 0 && (
        <section>
          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Fiat</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {fiatWallets.map(w => (
              <WalletCard
                key={w.id}
                wallet={w}
                exchangeOptions={exchangeOptions}
                onRefreshLive={loadExchangePortfolio}
                onUpdated={refreshWallets}
                onDeleted={refreshWallets}
              />
            ))}
          </div>
        </section>
      )}

      {exchangeWallets.length > 0 && (
        <section>
          <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Exchanges</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {exchangeWallets.map(w => {
              const state = livePortfolios[w.id] || {}
              return (
                <WalletCard
                  key={w.id}
                  wallet={w}
                  exchangeOptions={exchangeOptions}
                  portfolioValue={state.portfolioValue}
                  loadingLive={!!state.loading}
                  liveError={state.error}
                  onRefreshLive={loadExchangePortfolio}
                  onUpdated={refreshWallets}
                  onDeleted={refreshWallets}
                />
              )
            })}
          </div>
        </section>
      )}

      <Transfers transfers={transfers} onDeleted={handleTransferDeleted} />
    </div>
  )
}
