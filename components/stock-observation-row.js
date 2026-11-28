const component = 'stock-observation-row'
const number = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
const time = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Tokyo', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
const periods = [['day', '日'], ['week', '周'], ['month', '月'], ['ytd', '年']]
const thresholds = [[1, 2, 3, 5], [2, 4, 6, 10], [3, 6, 9, 15], [3, 6, 9, 15]]
const up = ['#d0eddd', '#97d2b3', '#55b580', '#218d55', '#11663b']
const down = ['#f5d7db', '#eaa1ac', '#db6878', '#b93249', '#85172c']

const styles = `
  .stock-observation-row td{padding:.7rem;vertical-align:middle;border-block-end:1px solid var(--market-border,#93a8b040)}
  .stock-observation-row .name,.stock-observation-row .margin-open{font:inherit;color:inherit;cursor:pointer}
  .stock-observation-row .name{background:none;border:0;padding:0;font-weight:700;text-align:left}
  .stock-observation-row .sub{display:block;margin-top:.25rem;font-size:.78em;color:var(--market-muted,#59727d)}
  .stock-observation-row .code{font-size:.85em;opacity:.8}
  .stock-observation-row .tag{display:inline-block;color:var(--stock-row-warning,#9a4d22)}
  .stock-observation-row .price,.stock-observation-row .quote-return b{font-variant-numeric:tabular-nums}
  .stock-observation-row .quote-stale{opacity:.65}
  .stock-observation-row .chg3{display:grid;gap:.2rem}
  .stock-observation-row .quote-return{display:flex;gap:.3rem;align-items:center;justify-content:space-between;white-space:nowrap}
  .stock-observation-row .quote-return b{padding:.1rem .35rem;border-radius:4px}
  .stock-observation-row .dn{color:var(--stock-row-below,#207662);font-weight:600}
  .stock-observation-row .upc{color:var(--stock-row-above,#a96a2a);font-weight:600}
  .stock-observation-row .missing{color:var(--market-muted,#59727d)}
  .stock-observation-row .margin-open{border:1px solid var(--market-border,#93a8b080);background:var(--market-surface,transparent);border-radius:999px;padding:.35rem .7rem}
`

export function installStockObservationStyles(root = document) {
  if (root.querySelector('style[data-stock-observation-row]')) return
  const style = document.createElement('style')
  style.dataset.stockObservationRow = ''
  style.textContent = styles
  const target = root.head ?? root
  target.append(style)
}

function invalid(field, requirement) {
  return Object.assign(new Error(field + ' ' + requirement), {
    code: 'INVALID_STOCK_ROW', component, operation: 'create', field,
  })
}

function append(parent, tag, text, className) {
  const item = document.createElement(tag)
  if (text != null) item.textContent = text
  if (className) item.className = className
  parent.append(item)
  return item
}

function signed(value, decimals) {
  if (value == null) return '—'
  const magnitude = Math.abs(value).toFixed(decimals)
  const prefix = Number(magnitude) === 0 ? '' : value > 0 ? '+' : '−'
  return prefix + magnitude + '%'
}

/** 返回真实 tbody 行。图表可以单独使用，也可由宿主交给这一行。 */
export function createStockObservationRow(data, options) {
  const chart = options?.chart
  for (const key of ['id', 'code', 'name']) {
    if (typeof data?.[key] !== 'string' || !data[key].trim()) throw invalid(key, '必须是非空文本')
  }
  const { id, code, name, model, holdingStatus, flags = [], quote, deviation = {}, marginLabel } = data
  if (!Array.isArray(flags) || flags.some(flag => typeof flag !== 'string')) throw invalid('flags', '必须是文本数组')
  for (const [field, value] of [['quote.price', quote?.price],
    ...periods.map(([key]) => ['quote.returns.' + key, quote?.returns?.[key]]),
    ['deviation.base', deviation?.base], ['deviation.bull', deviation?.bull]]) {
    if (value != null && !Number.isFinite(value)) throw invalid(field, '须为有限数值或空值')
  }
  if (chart != null && (!(chart instanceof Node) || ![Node.ELEMENT_NODE, Node.DOCUMENT_FRAGMENT_NODE].includes(chart.nodeType))) {
    throw invalid('chart', '须为 DOM 元素或文档片段')
  }
  const row = document.createElement('tr')
  row.className = 'stock-observation-row'
  row.dataset.securityId = id
  const send = type => row.dispatchEvent(new CustomEvent(type, { detail: { id }, bubbles: true, composed: true }))
  const identity = append(row, 'td')
  const label = append(identity, 'button', undefined, 'name')
  label.type = 'button'
  append(label, 'span', code, 'code')
  label.append(' ', name)
  label.onclick = () => send('stock-detail-request')
  const note = append(identity, 'span', [model, holdingStatus].filter(Boolean).join(' · '), 'sub')
  for (const flag of flags) { note.append(' '); append(note, 'span', flag, 'tag warn') }
  const plot = append(row, 'td', undefined, 'chart-cell')
  if (chart) plot.append(chart)
  else append(plot, 'span', '暂无估值图', 'chart-empty')
  const price = append(row, 'td')
  const priceText = append(price, 'span', quote?.price == null ? '—' : number.format(quote.price), 'price')
  if (quote?.stale) priceText.classList.add('quote-stale')
  if (quote?.currency) { price.append(' '); append(price, 'span', quote.currency, 'code') }
  if (quote?.asOf && /(?:Z|[+-]\d{2}:?\d{2})$/.test(quote.asOf) && Number.isFinite(Date.parse(quote.asOf))) {
    price.title = time.format(new Date(quote.asOf)) + ' JST'
  }
  if (quote?.statusLabel) price.title = [price.title, quote.statusLabel].filter(Boolean).join(' · ')
  const changes = append(append(row, 'td', undefined, 'chg'), 'div', undefined, 'chg3')
  for (const [index, [key, title]] of periods.entries()) {
    const value = quote?.returns?.[key]
    const change = append(changes, 'span', undefined, 'quote-return')
    const text = signed(value, 2)
    const description = (key === 'ytd' ? '年初至今' : title) + '涨跌幅 ' + text
    change.title = [description, quote?.returnNotes?.[key]].filter(Boolean).join(' · ')
    change.setAttribute('aria-label', change.title)
    append(change, 'small', title)
    const chip = append(change, 'b', text)
    const tone = value == null ? 'missing' : Number(Math.abs(value).toFixed(2)) === 0 ? 'flat' : value > 0 ? 'up' : 'down'
    change.classList.add(tone)
    const level = thresholds[index].filter(limit => Math.abs(value) >= limit).length
    chip.style.background = tone === 'missing' ? '#e0e4e9' : tone === 'flat' ? '#d9dfe4' : (tone === 'up' ? up : down)[level]
    chip.style.color = level >= 3 ? '#fff' : '#172b28'
  }
  for (const key of ['base', 'bull']) {
    const value = deviation?.[key]
    append(append(row, 'td'), 'span', signed(value, 1), value == null ? 'missing' : value < 0 ? 'dn' : 'upc')
  }
  const margin = append(row, 'td')
  if (marginLabel) {
    const button = append(margin, 'button', '查看', 'margin-open')
    button.type = 'button'
    button.setAttribute('aria-label', marginLabel)
    button.onclick = () => send('stock-margin-request')
  } else append(margin, 'span', '—', 'sub')
  return row
}

export const stockObservationColumns = Object.freeze(['标的 / 模型', '现价与四档估值横向图', '现价',
  '涨跌 日·周·月·年', '对基准', '对乐观', '信用买残查看'])
