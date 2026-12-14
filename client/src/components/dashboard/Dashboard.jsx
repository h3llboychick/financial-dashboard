import { useEffect, useMemo, useState } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { useCurrency } from '../../contexts/CurrencyContext.jsx'
import { useExchangeRates } from '../../hooks/useExchangeRates.js'
import { MONTHS_LONG, MONTHS_SHORT } from '../../constants.js'
import { CustomTooltip } from './ChartTooltips.jsx'
import { useDashboardData } from './dashboardData.js'
import { getEntryCurrency } from './dashboardUtils.js'
import AnalyticsPanel from './AnalyticsPanel.jsx'
import Wrapped from '../wrapped/Wrapped.jsx'
import RecentActivity from './RecentActivity.jsx'
import { getRecurringRules, getWrappedAvailability } from '../../api.js'

const CARD = 'rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 shadow-sm'
const EYEBROW = 'text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500'
const ROW = 'flex items-center gap-3 py-3 border-t border-gray-100 dark:border-gray-700/60 first:border-t-0 first:pt-0'

function money(value, format) {
  const rounded = Math.round((Number(value) || 0) * 100) / 100
  return format(rounded)
}

function signed(value, format) {
  if (value === 0) return format(0)
  return `${value > 0 ? '+' : '−'}${format(Math.abs(value))}`
}

function dayTile(date) {
  return { day: date.getDate(), month: MONTHS_SHORT[date.getMonth()] }
}

function daysUntil(date) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((date.getTime() - today.getTime()) / 86400000)
}

export default function Dashboard({ entries, wallets = [], ledgers, categories, onAddEntry, onNavigate }) {
  const { currency, format } = useCurrency()
  // Wallet currencies matter as much as entry currencies: without their rates
  // the total on this card disagrees with the Wallets screen.
  const sourceCurrencies = useMemo(() =>
    [...new Set([
      ...entries.map(entry => getEntryCurrency(entry)),
      ...wallets.map(wallet => wallet.currency),
    ].filter(Boolean))].sort(),
    [entries, wallets]
  )
  const { exchangeRateState, ratesError, ratesLoading } = useExchangeRates({
    currencyCode: currency.code,
    sourceCurrencies,
  })
  const now = new Date()
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState(now.getFullYear())
  const [wrappedOpen, setWrappedOpen] = useState(false)
  const [wrappedWindow, setWrappedWindow] = useState(null)
  const [rules, setRules] = useState([])

  // The recap is seasonal. The server owns the dates; the card only exists
  // while the window is open.
  useEffect(() => {
    let alive = true
    getWrappedAvailability()
      .then(window => { if (alive) setWrappedWindow(window) })
      .catch(() => { if (alive) setWrappedWindow({ available: false }) })
    return () => { alive = false }
  }, [])

  // Coming up: rules already carry the next date the server computed.
  useEffect(() => {
    let alive = true
    getRecurringRules()
      .then(list => { if (alive) setRules(Array.isArray(list) ? list : []) })
      .catch(() => { if (alive) setRules([]) })
    return () => { alive = false }
  }, [])

  const {
    filters: { years },
    summary: { totals, net, previousBalance },
    charts: { barData, categoryBars },
    analytics,
  } = useDashboardData({ entries, ledgers, categories, selectedMonth, selectedYear, currencyCode: currency.code, exchangeRateState })

  const isCurrentMonth = selectedYear === now.getFullYear() && selectedMonth === now.getMonth() + 1
  const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate()
  const dayOfMonth = isCurrentMonth ? now.getDate() : daysInMonth
  const dayLabel = `${MONTHS_SHORT[selectedMonth - 1]} ${dayOfMonth}`

  const upcoming = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return rules
      .filter(rule => rule.next_occurrence)
      .map(rule => ({ ...rule, date: new Date(`${rule.next_occurrence}T00:00:00`) }))
      .filter(rule => rule.date >= today)
      .sort((left, right) => left.date - right.date)
      .slice(0, 3)
  }, [rules])

  // Wallet balances come in their own currency; the total is only meaningful
  // once everything is converted into the account currency.
  const walletValues = wallets.map(wallet => {
    const code = wallet.currency || currency.code
    const value = Number(wallet.balance) || 0
    if (code === currency.code) return { wallet, value: value, converted: true }
    const rate = exchangeRateState?.target === currency.code ? exchangeRateState.rates?.[code] : null
    return { wallet, value: Number.isFinite(rate) ? value * rate : 0, converted: Number.isFinite(rate) }
  })
  const walletTotal = walletValues.reduce((sum, item) => sum + item.value, 0)
  const walletTotalPartial = walletValues.some(item => !item.converted)

  const spending = analytics.spending
  const pace = spending?.average > 0 ? Math.min(100, spending.current / spending.average * 100) : null

  if (entries.length > 0 && ratesLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-400 dark:text-gray-500">Loading…</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100">
            {MONTHS_LONG[selectedMonth - 1]} {selectedYear}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {entries.length} entries this year · {currency.code}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select value={selectedMonth} onChange={event => setSelectedMonth(Number(event.target.value))}
            className="border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100">
            {MONTHS_LONG.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}
          </select>
          <select value={selectedYear} onChange={event => setSelectedYear(Number(event.target.value))}
            className="border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100">
            {years.map(year => <option key={year} value={year}>{year}</option>)}
          </select>
          {onAddEntry && (
            <button onClick={onAddEntry}
              className="rounded-xl bg-gray-900 dark:bg-gray-100 dark:text-gray-900 text-white px-4 py-2 text-sm font-semibold hover:bg-gray-800 dark:hover:bg-white transition-colors">
              Add entry
            </button>
          )}
        </div>
      </div>

      {ratesError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          {ratesError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`${CARD} p-6 flex flex-col`}>
          <p className={EYEBROW}>Net this month</p>
          <p className={`text-5xl font-extrabold tracking-tight tabular-nums mt-2 ${
            net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
          }`}>
            {signed(net, format)}
          </p>
          <div className="flex gap-6 mt-4">
            <div>
              <p className={EYEBROW}>Came in</p>
              <p className="text-sm font-bold tabular-nums text-gray-900 dark:text-gray-100 mt-1">{money(totals.income, format)}</p>
            </div>
            <div>
              <p className={EYEBROW}>Went out</p>
              <p className="text-sm font-bold tabular-nums text-gray-900 dark:text-gray-100 mt-1">{money(totals.expense, format)}</p>
            </div>
            <div>
              <p className={EYEBROW}>Left before</p>
              <p className="text-sm font-bold tabular-nums text-gray-900 dark:text-gray-100 mt-1">{money(previousBalance, format)}</p>
            </div>
          </div>
          <div className="mt-auto pt-5">
            {pace !== null && (
              <>
                <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-2">
                  <span>Spending pace</span>
                  <span className="tabular-nums">{money(spending.current, format)} of {money(spending.average, format)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                  <div className={`h-full rounded-full ${spending.current > spending.average ? 'bg-amber-500' : 'bg-emerald-500'}`}
                    style={{ width: `${pace}%` }} />
                </div>
              </>
            )}
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-3">
              Day {dayOfMonth} of {daysInMonth} · {entries.filter(entry => {
                const [year, month] = String(entry.date).split('-').map(Number)
                return year === selectedYear && month === selectedMonth
              }).length} entries
            </p>
          </div>
        </div>

        <div className={`${CARD} p-6 flex flex-col`}>
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Wallets</h3>
            {onNavigate && (
              <button onClick={() => onNavigate('Wallets')} className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white">
                Manage
              </button>
            )}
          </div>
          {wallets.length === 0 ? (
            <p className="text-sm text-gray-400">No wallets yet</p>
          ) : [...wallets].sort((left, right) => (Number(right.balance) || 0) - (Number(left.balance) || 0)).map(wallet => (
            <div key={wallet.id} className={ROW}>
              <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-300 grid place-items-center text-xs font-bold">
                {(wallet.name || '?').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">{wallet.name}</p>
                <p className="text-xs text-gray-400 truncate">{wallet.currency} · {wallet.type}</p>
              </div>
              <p className="text-sm font-bold tabular-nums text-gray-900 dark:text-gray-100">
                {wallet.balance === null || wallet.balance === undefined ? '—' : format(wallet.balance, wallet.currency)}
              </p>
            </div>
          ))}
          <div className="mt-auto pt-3 mt-3 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between">
            <span className="text-xs text-gray-400 dark:text-gray-500">Total</span>
            <span className="text-base font-bold tabular-nums text-gray-900 dark:text-gray-100">
              {walletTotalPartial ? '≈ ' : ''}{money(walletTotal, format)}
            </span>
          </div>
        </div>

        <div className={`${CARD} p-6 flex flex-col`}>
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Coming up</h3>
            <span className="text-xs text-gray-400">Next</span>
          </div>
          {upcoming.length === 0 ? (
            <p className="text-sm text-gray-400">No upcoming payments</p>
          ) : upcoming.map(rule => {
            const income = (rule.ledger_type || 'expense') === 'income'
            const tile = dayTile(rule.date)
            return (
              <div key={rule.id} className={ROW}>
                <div className="w-11 rounded-xl bg-gray-50 dark:bg-gray-900/60 text-center py-1.5">
                  <p className="text-sm font-bold leading-none text-gray-900 dark:text-gray-100">{tile.day}</p>
                  <p className="text-[10px] uppercase tracking-wide text-gray-400">{tile.month}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">{rule.name}</p>
                  <p className="text-xs text-gray-400 truncate">{rule.ledger_name} · recurring</p>
                </div>
                <p className={`text-sm font-bold tabular-nums ${income ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                  {income ? '+' : '−'}{format(rule.amount, rule.currency)}
                </p>
              </div>
            )
          })}
          {upcoming.length > 0 && (
            <div className="mt-auto pt-3 border-t border-gray-100 dark:border-gray-700/60 text-xs text-gray-400 dark:text-gray-500">
              Next: {upcoming[0].name} {daysUntil(upcoming[0].date) <= 0 ? 'today' : `in ${daysUntil(upcoming[0].date)} days`}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`${CARD} p-6`}>
          <div className="flex items-baseline justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              Where it went in {MONTHS_LONG[selectedMonth - 1]}
            </h3>
            <span className="text-xs font-semibold tabular-nums text-gray-500 dark:text-gray-400">{money(totals.expense, format)}</span>
          </div>
          {categoryBars.length === 0 ? (
            <p className="text-sm text-gray-400">No spending this month</p>
          ) : categoryBars.slice(0, 6).map(category => {
            const share = totals.expense > 0 ? category.value / totals.expense * 100 : 0
            return (
              <div key={category.id} className="grid grid-cols-[128px_1fr_auto] items-center gap-3 mb-3 last:mb-0">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-200 flex items-center gap-2 truncate">
                  <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: category.color }} />
                  {category.name}
                </span>
                <span className="h-2.5 rounded bg-gray-100 dark:bg-gray-700 overflow-hidden">
                  <span className="block h-full rounded" style={{ width: `${Math.max(2, share)}%`, background: category.color }} />
                </span>
                <span className="text-sm font-semibold tabular-nums text-gray-900 dark:text-gray-100 text-right whitespace-nowrap">
                  {money(category.value, format)}
                  <span className="ml-1 text-xs font-medium text-gray-400">{Math.round(share)}%</span>
                </span>
              </div>
            )
          })}
        </div>

        <div className={`${CARD} p-6`}>
          <div className="flex items-baseline justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">{selectedYear} so far</h3>
            <span className="text-xs text-gray-400">12 months</span>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={barData} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef0f5" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip format={format} />} />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Earned" fill="#10b981" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Spent" fill="#ef4444" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Invested" fill="#3b6cf6" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {wrappedWindow?.available && (
        <button
          onClick={() => setWrappedOpen(true)}
          className="w-full text-left rounded-2xl p-5 bg-gradient-to-r from-sky-500/10 via-indigo-500/10 to-emerald-500/10 border border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-600 transition-colors"
        >
          <p className="text-[11px] uppercase tracking-widest text-gray-400 dark:text-gray-500">Your year in numbers</p>
          <p className="mt-1 text-sm font-semibold text-gray-800 dark:text-gray-100">Open wrapped {wrappedWindow.year}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Totals, habits and the priciest day. A couple of minutes, a few slides.
          </p>
        </button>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <RecentActivity
          entries={entries}
          wallets={wallets}
          ledgers={ledgers}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          format={format}
        />
        <AnalyticsPanel analytics={analytics} format={format} />
      </div>

      {wrappedOpen && <Wrapped year={wrappedWindow.year} onClose={() => setWrappedOpen(false)} />}
    </div>
  )
}
