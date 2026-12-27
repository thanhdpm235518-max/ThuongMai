// The storefront and the admin share order totals in thousands of VND.
const $ = (selector) => document.querySelector(selector)
const sum = (values) => values.reduce((a, b) => a + b, 0)
const money = (value) => Math.round(value * 1000).toLocaleString('vi-VN') + ' ₫'
const day = (offset) => {
  const date = new Date()
  date.setDate(date.getDate() - offset)
  return date.toLocaleDateString('vi-VN')
}
const blank = () => ({
  orders: [],
  stock: tea.map(() => 30),
  cart: tea.map(() => 0),
  coupon: false,
})
const keys = { shop: 'lamayTea', sample: 'lamayAdminDemo' }
const modes = { shop: 'Đơn từ cửa hàng', sample: 'Dữ liệu mẫu' }
const categories = ['Trà hoa', 'Trà thảo mộc', 'Trà trái cây', 'Hộp quà']
const products = tea.map(([name, price, description], i) => ({
  name,
  price,
  description,
  category: categories[[0, 0, 0, 1, 1, 2, 3][i]],
  code: 'LM-T0' + (i + 1),
}))
const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
    .trim()
const sources = Object.keys(keys)
let mode = sessionStorage.getItem('adminMode')
let data
async function storeRequest(body) {
  const res = await fetch(
    '/api/admin',
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {},
  )
  if([401,403].includes(res.status))location.replace('/login.html')
  const result = await res.json()
  if (!res.ok) throw Error(result.error)
  data = { ...blank(), ...result }
}
async function loadData() {
  if (!sources.includes(mode)) mode = 'shop'
  if (mode === 'shop') return storeRequest()
  const raw = localStorage.getItem(keys[mode])
  data = raw ? JSON.parse(raw) : mode === 'shop' ? blank() : samples()
  if (
    !Array.isArray(data.orders) ||
    !Array.isArray(data.stock) ||
    !Array.isArray(data.cart)
  )
    throw Error('Dữ liệu không đúng định dạng.')
  if (!raw && mode === 'sample')
    localStorage.setItem(keys.sample, JSON.stringify(data))
}
// Re-read before mutating so a checkout in another tab cannot be overwritten by a stale dialog.
function changeData(mutate) {
  const key = keys[mode]
  const fresh = JSON.parse(localStorage.getItem(key) || 'null') || blank()
  mutate(fresh)
  localStorage.setItem(key, JSON.stringify(fresh))
  data = fresh
}
function dateKey(value) {
  const [d, m, y] = value.split('/').map(Number)
  return y * 10000 + m * 100 + d
}
function iso(key) {
  const digits = String(key)
  return digits.slice(0, 4) + '-' + digits.slice(4, 6) + '-' + digits.slice(6)
}
function period(filter) {
  const today = dateKey(day(0))
  switch (filter.time) {
    case 'today':
      return [today, today]
    case 'yesterday':
      return [dateKey(day(1)), dateKey(day(1))]
    case 'month':
      return [Math.floor(today / 100) * 100 + 1, today]
    case 'year':
      return [Math.floor(today / 10000) * 10000 + 101, today]
    case 'custom':
      return [filter.start, filter.end]
    case 'all':
      return [0, today]
    default:
      return [dateKey(day(Number(filter.time) - 1)), today]
  }
}
function filterOrders(filter) {
  const [start, end] = period(filter)
  return data.orders.filter((order) => {
    const date = dateKey(order.date)
    return (
      date >= start &&
      date <= end &&
      (filter.status < 0 || order.status === filter.status)
    )
  })
}
const buyer = (order) =>
  order.customer?.name ||
  order.customerName ||
  (mode === 'shop' ? 'Thành viên dùng thử' : '')
function matches(order, q) {
  return (
    !q ||
    norm('#LM' + order.id).includes(q) ||
    norm(buyer(order)).includes(q) ||
    products.some((p, i) => order.items[i] && norm(p.name).includes(q))
  )
}
function stats(orders) {
  const completed = orders.filter((o) => o.status === 2)
  return {
    revenue: sum(completed.map((o) => o.sum)),
    counts: states.map((_, i) => orders.filter((o) => o.status === i).length),
    sold: products.map((_, i) => sum(completed.map((o) => o.items[i] || 0))),
  }
}
function advance(index, expected) {
  const id = data.orders[index].id
  if (mode === 'shop')
    return storeRequest({ action: 'advance', id, status: expected })
  changeData((fresh) => {
    const order = fresh.orders.find((o) => o.id === id)
    if (!order || order.status !== expected || ![0, 1].includes(expected))
      throw Error('Đơn đã thay đổi. Vui lòng mở lại.')
    order.status++
  })
}
function adjustStock(i, quantity, note) {
  if (mode === 'shop')
    return storeRequest({
      action: 'stock',
      i,
      quantity,
      note,
      old: data.stock[i],
    })
  let log
  changeData((fresh) => {
    const old = fresh.stock[i]
    if (old !== data.stock[i])
      throw Error('Tồn kho vừa thay đổi. Vui lòng mở lại.')
    if (
      !Number.isInteger(quantity) ||
      quantity < fresh.cart[i] ||
      quantity > 99999
    )
      throw Error('Tồn kho phải từ ' + fresh.cart[i] + ' đến 99.999 hộp.')
    if (quantity === old) throw Error('Số lượng tồn chưa thay đổi.')
    const logKey = 'lamayInventoryLog:' + mode
    const history = JSON.parse(localStorage.getItem(logKey) || '[]')
    fresh.stock[i] = quantity
    history.unshift({
      date: new Date().toLocaleString('vi-VN'),
      i,
      old,
      quantity,
      note,
    })
    // Commit the stock first. Only the admin reads this optional local audit trail.
    log = { logKey, history }
  })
  return log
}
