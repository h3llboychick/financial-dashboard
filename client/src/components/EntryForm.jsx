import { useEffect, useMemo, useRef, useState } from 'react'
import { createEntry, createRecurringRule } from '../api.js'
import { MONTHS, PRESETS, WEEKDAYS, buildSchedule } from './recurring/recurringSchedule.js'
import { useCurrency } from '../contexts/CurrencyContext.jsx'

export default function EntryForm({ wallets, ledgers, categories, onSuccess}) {
  const { currency, currencies, format } = useCurrency()
  const today = new Date().toISOString().split('T')[0]
  const [walletId, setWalletId] = useState('')
  const [ledgerId, setLedgerId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [amount, setAmount] = useState('')
  const [selectedCurrency, setSelectedCurrency] = useState(currency.code)
  const [date, setDate] = useState(today)
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [repeat, setRepeat] = useState(false)
  const [preset, setPreset] = useState('month_day')
  const [day, setDay] = useState(Number(today.slice(8, 10)))
  const [weekday, setWeekday] = useState(new Date().getDay())
  const [interval, setIntervalCount] = useState(1)
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const successTimer = useRef(null)

  const ledgerCategories = useMemo(
    () => categories.filter(c => c.ledger_id === Number(ledgerId)),
    [categories, ledgerId]
  )
  const availableWallets = useMemo(
    () => wallets.filter(w => w.currency === selectedCurrency && w.type == "fiat"),
    [wallets, selectedCurrency]
  )
  const selectedLedger = ledgers.find(l => l.id === Number(ledgerId))

  useEffect(() => {
    if (!ledgerId) {
      const match = ledgers.find(l => l.name === 'Spending') || ledgers[0]
      setLedgerId(match.id)
    }
  }, [ledgerId, ledgers])

  useEffect(() => {
    const match = wallets.find(w => w.currency === selectedCurrency && w.type === 'fiat')
    setWalletId(match?.id || '')
  }, [selectedCurrency, wallets])

  useEffect(() => {
    if (ledgerCategories.length === 0) return
    if (!ledgerCategories.some(c => c.id === Number(categoryId))) {
      setCategoryId(ledgerCategories[0].id)
    }
  }, [categoryId, ledgerCategories])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!ledgerId) {
      setError('Please choose a ledger.')
      return
    }
    if (!categoryId) {
      setError('Please choose a category.')
      return
    }
    const parsedAmount = parseFloat(amount)
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid amount greater than 0.')
      return
    }

    setLoading(true)
    try {
      if (repeat) {
        await createRecurringRule({
          ...buildSchedule({ preset, day, weekday, interval, month }),
          name: note.trim() || selectedCat?.name || 'Recurring payment',
          ledger_id: Number(ledgerId),
          wallet_id: Number(walletId),
          category_id: Number(categoryId),
          amount: parsedAmount,
          start_date: date,
          note: note.trim(),
        })
      } else {
        await createEntry(
          {
            currency: selectedCurrency,
            ledger_id: Number(ledgerId),
            amount: parsedAmount,
            wallet_id: Number(walletId),
            category_id: Number(categoryId),
            note: note,
            date: date
          }
        )
      }
      setAmount('')
      setNote('')
      setDate(today)
      setRepeat(false)
      clearTimeout(successTimer.current)
      setSuccess(repeat ? 'Recurring payment created' : 'Entry added')
      successTimer.current = setTimeout(() => setSuccess(null), 3000)
      onSuccess()
    } catch (err) {
      setError(err.message || 'Failed to save. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const selectedCat = ledgerCategories.find(c => c.id === Number(categoryId))
  const selectedWallet = wallets.find(w => w.id === Number(walletId))
  const ledgerType = selectedLedger?.type || 'expense'
  const parsed = parseFloat(amount)
  const previewAmount = Number.isFinite(parsed) && parsed > 0 ? parsed : null
  const balanceAfter = selectedWallet && previewAmount !== null && Number.isFinite(selectedWallet.balance)
    ? (ledgerType === 'income' ? selectedWallet.balance + previewAmount : selectedWallet.balance - previewAmount)
    : null

  const ledgerTone = {
    expense: 'text-red-600 dark:text-red-400',
    income: 'text-emerald-600 dark:text-emerald-400',
    investment: 'text-sky-600 dark:text-sky-400',
  }[ledgerType]

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-4 items-start">
      <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 shadow-sm p-6">
        <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100">Add an entry</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-5">It goes straight into this month&apos;s totals</p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {ledgers.map(ledger => (
              <button
                key={ledger.id}
                type="button"
                onClick={() => setLedgerId(ledger.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                  Number(ledgerId) === ledger.id
                    ? 'bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900'
                    : 'bg-gray-100 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ledger.color }} />
                {ledger.name}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500 mb-2">Amount</label>
            <div className="flex items-baseline gap-2 border-b-2 border-gray-200 dark:border-gray-700 pb-2 focus-within:border-gray-900 dark:focus-within:border-gray-200">
              <input
                type="number"
                name="amount"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0.00"
                min="0.01"
                step="0.01"
                autoFocus
                className="w-full text-5xl font-extrabold tracking-tight tabular-nums bg-transparent outline-none text-gray-900 dark:text-gray-100 placeholder-gray-300 dark:placeholder-gray-600"
              />
              <select
                name="currency"
                value={selectedCurrency}
                onChange={e => setSelectedCurrency(e.target.value)}
                className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2 py-1 text-sm font-semibold text-gray-700 dark:text-gray-200"
              >
                {currencies.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500 mb-2">Wallet</label>
              {availableWallets.length >= 1 ? (
                <select name="wallet" value={walletId} onChange={e => setWalletId(e.target.value)} className="input w-full">
                  {availableWallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              ) : (
                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">Create a wallet in {selectedCurrency} first</p>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500 mb-2">Category</label>
              <select name="category" value={categoryId} onChange={e => setCategoryId(e.target.value)} className="input w-full">
                {ledgerCategories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500 mb-2">Date</label>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setDate(today)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold ${date === today ? 'bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900' : 'bg-gray-100 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300'}`}>
                  Today
                </button>
                <button type="button" onClick={() => setDate(new Date(Date.now() - 86400000).toISOString().split('T')[0])}
                  className="rounded-lg px-3 py-2 text-xs font-semibold bg-gray-100 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300">
                  Yesterday
                </button>
                <input type="date" name="date" value={date} onChange={e => setDate(e.target.value)} className="input flex-1 min-w-[160px]" />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500 mb-2">
                Note <span className="normal-case tracking-normal font-normal">optional</span>
              </label>
              <input
                type="text"
                name="note"
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder={selectedLedger?.type === 'income' ? 'e.g. Salary' : 'e.g. Grocery run'}
                className="input w-full"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 p-4">
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={repeat} onChange={event => setRepeat(event.target.checked)}
                className="w-4 h-4 accent-gray-900 dark:accent-gray-100" />
              <span>
                <span className="block text-sm font-semibold text-gray-900 dark:text-gray-100">Make it recurring</span>
                <span className="block text-xs text-gray-500 dark:text-gray-400">Saves a rule instead of a single entry, so it repeats on its own</span>
              </span>
            </label>

            {repeat && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500 mb-1.5">Repeats</label>
                  <select value={preset} onChange={event => setPreset(event.target.value)} className="input w-full">
                    {PRESETS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                  </select>
                </div>
                {(preset === 'month_day' || preset === 'every_n_months' || preset === 'yearly') && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500 mb-1.5">Day</label>
                    <input type="number" min="1" max="31" value={day} onChange={event => setDay(Number(event.target.value))} className="input w-full" />
                  </div>
                )}
                {preset === 'weekly' && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500 mb-1.5">Weekday</label>
                    <select value={weekday} onChange={event => setWeekday(Number(event.target.value))} className="input w-full">
                      {WEEKDAYS.map((name, index) => <option key={name} value={index}>{name}</option>)}
                    </select>
                  </div>
                )}
                {preset === 'yearly' && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500 mb-1.5">Month</label>
                    <select value={month} onChange={event => setMonth(Number(event.target.value))} className="input w-full">
                      {MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
                    </select>
                  </div>
                )}
                {(preset === 'every_n_months' || preset === 'every_n_days' || preset === 'weekly') && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500 mb-1.5">Every</label>
                    <input type="number" min="1" max="365" value={interval} onChange={event => setIntervalCount(Number(event.target.value))} className="input w-full" />
                  </div>
                )}
              </div>
            )}
          </div>

          {success && (
            <p className="text-sm text-green-600 dark:text-green-400 font-medium">{success}</p>
          )}
          {error && <p className="text-sm text-red-500 dark:text-red-400">{error}</p>}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading || !ledgerId || ledgerCategories.length === 0 || availableWallets.length === 0}
              className="rounded-xl bg-gray-900 dark:bg-gray-100 dark:text-gray-900 text-white px-5 py-2.5 text-sm font-semibold hover:bg-gray-800 dark:hover:bg-white disabled:opacity-40 transition-colors"
            >
              {loading ? 'Saving…' : repeat ? 'Save recurring payment' : 'Save entry'}
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 shadow-sm p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500">What will happen</p>
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl grid place-items-center text-xs font-bold"
              style={{ backgroundColor: `${selectedCat?.color || '#9ca3af'}22`, color: selectedCat?.color || '#9ca3af' }}>
              {(selectedCat?.name || '?').slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">
                {selectedCat?.name || 'Category'}{selectedWallet ? ` · ${selectedWallet.name}` : ''}
              </p>
              <p className="text-xs text-gray-400 truncate">{selectedLedger?.name || 'Ledger'} · {date}</p>
            </div>
          </div>
          <p className={`text-3xl font-extrabold tracking-tight tabular-nums ${ledgerTone}`}>
            {ledgerType === 'income' ? '+' : '−'}{previewAmount === null ? '0' : previewAmount} {selectedCurrency}
          </p>
        </div>

        <div className="mt-5 pt-4 border-t border-gray-100 dark:border-gray-700/60 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-500 dark:text-gray-400">Balance after</span>
            <span className="font-semibold tabular-nums text-gray-900 dark:text-gray-100">
              {balanceAfter === null ? '—' : format(balanceAfter, selectedWallet.currency)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500 dark:text-gray-400">Wallet</span>
            <span className="font-semibold text-gray-900 dark:text-gray-100">{selectedWallet?.name || '—'}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
