import { useEffect, useMemo, useState } from 'react'
import './App.css'

const STORAGE_KEY = 'smaculation-history-v1'

const createRow = () => ({
  openingQty: '',
  openingValue: '',
  purchaseQty: '',
  purchaseValue: '',
  issueQty: '',
  issueValue: '',
})

const createRows = (count) => Array.from({ length: count }, () => createRow())

const toNumber = (value) => {
  if (value === null || value === undefined) return 0
  const trimmed = String(value).trim()
  if (trimmed === '') return 0
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : 0
}

const computeTotals = (rows) => {
  const running = {
    openingQty: 0,
    openingValue: 0,
    purchaseQty: 0,
    purchaseValue: 0,
    issueQty: 0,
    issueValue: 0,
  }
  const totals = rows.map((row) => {
    const hasData = Object.values(row).some(
      (value) => String(value ?? '').trim() !== ''
    )
    const openingQty = toNumber(row.openingQty)
    const openingValue = toNumber(row.openingValue)
    const purchaseQty = toNumber(row.purchaseQty)
    const purchaseValue = toNumber(row.purchaseValue)
    const issueQty = toNumber(row.issueQty)
    const issueValue = toNumber(row.issueValue)

    running.openingQty += openingQty
    running.openingValue += openingValue
    running.purchaseQty += purchaseQty
    running.purchaseValue += purchaseValue
    running.issueQty += issueQty
    running.issueValue += issueValue

    const numerator =
      running.openingValue + running.purchaseValue - running.issueValue
    const denominator =
      running.openingQty + running.purchaseQty - running.issueQty
    if (!hasData) return 0
    return denominator === 0 ? 0 : numerator / denominator
  })

  const lastNumerator =
    running.openingValue + running.purchaseValue - running.issueValue
  const lastDenominator =
    running.openingQty + running.purchaseQty - running.issueQty

  return {
    running,
    totals,
    lastNumerator,
    lastDenominator,
  }
}

const columns = [
  { key: 'openingQty', label: 'Opening Quantity', type: 'qty' },
  { key: 'openingValue', label: 'Opening Value', type: 'value' },
  { key: 'purchaseQty', label: 'Purchase Quantity', type: 'qty' },
  { key: 'purchaseValue', label: 'Purchase Value', type: 'value' },
  { key: 'issueQty', label: 'Issue Quantity', type: 'qty' },
  {
    key: 'issueValue',
    label: 'Issue Value',
    header: (
      <>
        Issue
        <br />
        Value
      </>
    ),
    type: 'value',
  },
]

function App() {
  const [rows, setRows] = useState(() => createRows(8))
  const [history, setHistory] = useState([])
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return
    try {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed)) setHistory(parsed)
    } catch {
      setHistory([])
    }
  }, [])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history))
  }, [history])

  const formatter = useMemo(
    () =>
      new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 10,
      }),
    []
  )

  const { running, totals, lastNumerator, lastDenominator } = useMemo(
    () => computeTotals(rows),
    [rows]
  )

  const sanitizeValue = (key, value) => {
    const raw = String(value ?? '')
    const isQty = key.endsWith('Qty')
    if (raw === '') return ''

    if (isQty) {
      return raw.replace(/[^\d]/g, '')
    }

    let next = raw.replace(/[^0-9.-]/g, '')
    let sign = ''
    if (next.startsWith('-')) {
      sign = '-'
      next = next.slice(1)
    }
    next = next.replace(/-/g, '')
    const parts = next.split('.')
    const whole = parts.shift() ?? ''
    const fractional = parts.length ? `.${parts.join('')}` : ''
    return `${sign}${whole}${fractional}`
  }

  const updateCell = (index, key, value) => {
    const cleaned = sanitizeValue(key, value)
    setRows((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], [key]: cleaned }
      return next
    })
  }

  const addRow = () => setRows((prev) => [...prev, createRow()])

  const removeRow = (index) => {
    setRows((prev) =>
      prev.length === 1 ? prev : prev.filter((_, rowIndex) => rowIndex !== index)
    )
  }

  const clearGrid = () => setRows(createRows(8))

  const formatValue = (value) => {
    if (value === null || value === undefined) return '0'
    if (!Number.isFinite(value)) return '0'
    return formatter.format(value)
  }

  const saveSnapshot = () => {
    const now = new Date()
    const label = `Snapshot ${history.length + 1} - ${now.toLocaleDateString(
      'en-US'
    )}`
    const snapshot = {
      id: `${now.getTime()}-${Math.random().toString(16).slice(2)}`,
      label,
      createdAt: now.toISOString(),
      rows: rows.map((row) => ({ ...row })),
    }
    setHistory((prev) => [snapshot, ...prev])
  }

  const loadSnapshot = (snapshot) => {
    setRows(snapshot.rows.map((row) => ({ ...row })))
  }

  const deleteSnapshot = (id) => {
    setHistory((prev) => prev.filter((snapshot) => snapshot.id !== id))
  }

  const clearHistory = () => setHistory([])

  const currentTotal =
    lastDenominator === 0 ? null : lastNumerator / lastDenominator

  const netQty = lastDenominator
  const netValue = lastNumerator

  return (
    <div className="app">
      <header className="hero">
        <div className="hero-title">
          <p className="eyebrow">Smart calculation workspace</p>
          <div className="hero-brand">
            <img src="/title-logo.png" alt="Smaculation logo" />
            <h1>Smaculation</h1>
          </div>
          <p className="subtitle">
            Run your running-average formula once, then keep flowing like a
            spreadsheet. Every row updates automatically.
          </p>
        </div>
      </header>

      <section className="workspace">
        <div className="toolbar">
          <div className="toolbar-actions">
            <button className="btn primary" onClick={addRow}>
              Add row
            </button>
            <button className="btn ghost" onClick={saveSnapshot}>
              Save to history
            </button>
            <button className="btn ghost" onClick={clearGrid}>
              Clear grid
            </button>
          </div>
        </div>

        <div className="table-shell">
          <div className="table-wrap" role="region" aria-label="Smaculation grid">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="row-col">Row</th>
                  {columns.map((column) => (
                    <th key={column.key}>{column.header ?? column.label}</th>
                  ))}
                  <th className="total-col">Total</th>
                  <th className="action-col">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rowIndex) => (
                  <tr key={`row-${rowIndex}`}>
                    <td className="row-col" data-label="Row">
                      {rowIndex + 1}
                    </td>
                    {columns.map((column) => (
                      <td key={`${rowIndex}-${column.key}`} data-label={column.label}>
                        <input
                          type="text"
                          inputMode={column.type === 'qty' ? 'numeric' : 'decimal'}
                          value={row[column.key]}
                          placeholder="0"
                          onChange={(event) =>
                            updateCell(rowIndex, column.key, event.target.value)
                          }
                        />
                      </td>
                    ))}
                    <td className="total-col" data-label="Total">
                      {formatValue(totals[rowIndex])}
                    </td>
                    <td className="action-col" data-label="Action">
                      <button
                        className="btn icon danger"
                        onClick={() => removeRow(rowIndex)}
                        aria-label="Delete row"
                        title="Delete row"
                        type="button"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                          focusable="false"
                        >
                          <path
                            d="M9 3h6l1 2h4v2H4V5h4l1-2zm1 6h2v8h-2V9zm4 0h2v8h-2V9zM7 9h2v8H7V9z"
                            fill="currentColor"
                          />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <aside className="summary">
            <div className="summary-card">
              <span className="summary-label">Current Total</span>
              <span className="summary-value">{formatValue(currentTotal)}</span>
              <span className="summary-note">Running weighted value</span>
            </div>
            <div className="summary-card">
              <span className="summary-label">Net Quantity</span>
              <span className="summary-value">{formatValue(netQty)}</span>
              <span className="summary-note">
                Opening + Purchase - Issue
              </span>
            </div>
            <div className="summary-card">
              <span className="summary-label">Net Value</span>
              <span className="summary-value">{formatValue(netValue)}</span>
              <span className="summary-note">
                Opening + Purchase - Issue
              </span>
            </div>
            <div className="summary-card">
              <span className="summary-label">Totals so far</span>
              <div className="summary-list">
                <div>
                  Opening Qty: <strong>{formatValue(running.openingQty)}</strong>
                </div>
                <div>
                  Purchase Qty: <strong>{formatValue(running.purchaseQty)}</strong>
                </div>
                <div>
                  Issue Qty: <strong>{formatValue(running.issueQty)}</strong>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {history.length > 0 ? (
        <section className="history">
          <div className="history-head">
            <div>
              <h2>History</h2>
              <p>Save any grid state and reload it anytime.</p>
            </div>
            <button className="btn ghost" onClick={clearHistory}>
              Clear history
            </button>
          </div>
          <div className="history-grid">
            {history.map((snapshot) => {
              const summary = computeTotals(snapshot.rows)
              const snapshotTotal =
                summary.lastDenominator === 0
                  ? null
                  : summary.lastNumerator / summary.lastDenominator
              return (
                <article key={snapshot.id} className="history-card">
                  <div className="history-meta">
                    <h3>{snapshot.label}</h3>
                    <span>
                      {new Date(snapshot.createdAt).toLocaleString('en-US')}
                    </span>
                  </div>
                  <div className="history-stats">
                    <div>
                      Total: <strong>{formatValue(snapshotTotal)}</strong>
                    </div>
                    <div>
                      Net Qty: <strong>{formatValue(summary.lastDenominator)}</strong>
                    </div>
                    <div>
                      Rows: <strong>{snapshot.rows.length}</strong>
                    </div>
                  </div>
                  <div className="history-actions">
                    <button
                      className="btn primary"
                      onClick={() => loadSnapshot(snapshot)}
                    >
                      Load
                    </button>
                    <button
                      className="btn ghost danger"
                      onClick={() => deleteSnapshot(snapshot.id)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      ) : null}

      <footer className="footer">
        <div className="footer-center">
          <div className="footer-links">
            <a
              href="https://github.com/onlynayan"
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub"
              title="GitHub"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  d="M12 2C6.48 2 2 6.58 2 12.26c0 4.55 2.87 8.4 6.84 9.76.5.1.68-.22.68-.48 0-.24-.01-.86-.01-1.7-2.78.62-3.37-1.38-3.37-1.38-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.36 1.12 2.93.85.09-.67.35-1.12.64-1.38-2.22-.26-4.56-1.14-4.56-5.08 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05a9.2 9.2 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.64 1.03 2.76 0 3.95-2.34 4.82-4.57 5.08.36.33.68.97.68 1.95 0 1.41-.01 2.54-.01 2.88 0 .26.18.58.69.48A10.2 10.2 0 0 0 22 12.26C22 6.58 17.52 2 12 2z"
                  fill="currentColor"
                />
              </svg>
            </a>
            <a
              href="https://www.linkedin.com/in/thenayandas/"
              target="_blank"
              rel="noreferrer"
              aria-label="LinkedIn"
              title="LinkedIn"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  d="M6.94 7.5A1.94 1.94 0 1 1 3.06 7.5a1.94 1.94 0 0 1 3.88 0zM3.5 9.6h3.88V21H3.5V9.6zM9.6 9.6h3.72v1.55h.05c.52-.98 1.78-2.02 3.66-2.02 3.92 0 4.64 2.66 4.64 6.11V21h-3.88v-5.16c0-1.23-.02-2.82-1.69-2.82-1.7 0-1.96 1.36-1.96 2.73V21H9.6V9.6z"
                  fill="currentColor"
                />
              </svg>
            </a>
          </div>
          <span className="footer-owner">Developed by Nayan</span>
          <div className="footer-copy">
            <span aria-hidden="true">©</span>
            <span className="footer-brand">
              Smaculation. All rights reserved.
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App
