const icon = (name) => '<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#' + name + '"/></svg>'
const esc = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const thumb = (i) =>
  '<span class="thumb" role="img" aria-label="' +
  tea[i][0] +
  '" style="background-position:' +
  (i % 3) * 50 +
  '% ' +
  Math.floor(i / 3) * 50 +
  '%"></span>'
const pages = {
  home: ['House', 'Tổng quan'],
  search: ['Search', 'Tìm kiếm'],
  products: ['LayoutGrid', 'Sản phẩm'],
  orders: ['ShoppingBag', 'Đơn hàng'],
  customers: ['Users', 'Khách hàng'],
  stock: ['Warehouse', 'Kho hàng'],
  deals: ['TicketPercent', 'Khuyến mãi'],
  reports: ['ChartNoAxesCombined', 'Thống kê'],
  settings: ['Settings', 'Cài đặt'],
}
const times = {
  today: 'Hôm nay',
  yesterday: 'Hôm qua',
  7: '7 ngày qua',
  14: '14 ngày qua',
  30: '30 ngày qua',
  month: 'Tháng này',
  year: 'Năm nay',
  custom: 'Tùy chỉnh',
}
const ranges = ['today', 'yesterday', '7', '14', '30', 'month', 'year', 'custom']
const channels = { all: 'Tất cả kênh', shop: 'Website Lá Mây' }
const statusLabel = (value) => (value < 0 ? 'Tất cả' : states[value])
const timeLabel = (f) =>
  f.time === 'custom'
    ? [f.start, f.end].map((n) => iso(n).split('-').reverse().join('/')).join(' – ')
    : times[f.time] || 'Mọi thời điểm'
function navItem(key) {
  const [glyph, label] = pages[key]
  return `<button data-action="go" data-value="${key}" aria-label="${label}" ${page === key ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${label}</span></button>`
}
function sidebar() {
  const theme = document.body.classList.contains('night') ? 'Chế độ sáng' : 'Chế độ tối'
  $('nav').innerHTML =
    Object.keys(pages).slice(0, 8).map(navItem).join('') +
    `<button class="more" aria-label="Thêm chức năng" data-action="more">${icon('Ellipsis')}<span>Thêm</span></button><hr>` +
    navItem('settings') +
    `<button data-action="theme" aria-label="${theme}">${icon(theme.endsWith('tối') ? 'Moon' : 'Sun')}<span>${theme}</span></button>`
}
function filterBar() {
  const field = (
    id,
    glyph,
    label,
    value
  ) => `<button data-action="choices" data-value="${id}" aria-haspopup="true">
    ${icon(glyph)}<span><small>${label}</small><b>${value}</b></span>${icon('ChevronDown')}</button>`
  $('#filters').innerHTML = `<div class="filters glass">
    ${field('time', 'CalendarDays', 'Thời gian', timeLabel(draft))}
    ${field('channel', 'Store', 'Kênh bán hàng', channels[draft.channel])}
    ${field('status', 'Package', 'Trạng thái', statusLabel(draft.status))}
    <button class="apply" data-action="apply" aria-label="Lọc đơn"><span>Lọc đơn</span>${icon('ArrowRight')}</button></div>`
}
function choiceList(kind) {
  const opts =
    kind === 'time'
      ? ranges.map((x) => [x, times[x]])
      : kind === 'status'
        ? [-1, 0, 1, 2].map((i) => [i, statusLabel(i)])
        : [...Object.entries(channels), ...['Shopee', 'TikTok Shop', 'Facebook'].map((x) => [null, x])]
  return (
    opts
      .map(
        ([
          k,
          label,
        ]) => `<button ${k == null ? 'disabled' : ''} data-action="select" data-value="${kind}:${k}" class="${draft[kind] === k ? 'chosen' : ''}">
    ${label}${k === null ? '<small>Chưa kết nối</small>' : draft[kind] === k ? icon('Check') : ''}</button>`
      )
      .join('') +
    (kind === 'channel'
      ? `<hr><button data-action="source">${icon('RefreshCw')}${modes[mode]}</button>`
      : '')
  )
}
function lookup() {
  return `<form class="lookup" id="lookup">
    ${icon('Search')}<input type="search" aria-label="Tìm đơn hàng" autocomplete="off" name="q" placeholder="Tìm mã đơn, tên khách hàng..." maxlength="100">
    <button class="circle primary" aria-label="Tra cứu đơn hàng">${icon('ArrowRight')}</button>
  </form>`
}
function dashboard() {
  const { revenue, counts } = stats(filterOrders(applied))
  return `<div class="intro">
    <strong>LÁ MÂY • ADMIN</strong>
    <h1>Quản trị cửa hàng<br>trà túi lọc Lá Mây</h1>
    <p>Theo dõi đơn hàng, quản lý sản phẩm<br>và cập nhật doanh thu mỗi ngày.</p>
  </div>
  <div class="cards">
    <section class="find glass">
      <h2>Tra cứu<br>đơn hàng</h2>
      ${lookup()}
      <button class="teas" data-action="go" data-value="products">
        ${[0, 1, 2].map(thumb).join('')}<span><b>${String(tea.length).padStart(2, '0')}</b>Sản phẩm đang bán</span>
      </button>
    </section>
    <section class="summary glass">
      <div class="line">
        <div><h2 id="revenue">${money(revenue)}</h2>
          <p>Doanh thu • ${timeLabel(applied).toLowerCase()}${applied.status >= 0 ? ' • ' + statusLabel(applied.status) : ''} • <button class="mode-label" data-action="source" aria-label="Chọn nguồn dữ liệu">${mode === 'sample' ? 'Dữ liệu mẫu' : 'Cửa hàng'}</button></p>
        </div>
        <button class="circle report" data-action="go" data-value="reports" aria-label="Mở báo cáo chi tiết">${icon('ArrowUpRight')}</button>
      </div>
      <div class="numbers">${counts
        .map(
          (n, i) => `<button data-action="status" data-value="${i}">
        ${icon(['Clock', 'Truck', 'CircleCheck'][i])}<b>${n}</b>${states[i]}</button>`
        )
        .join('')}</div>
      <button class="primary details" data-action="go" data-value="reports">Xem chi tiết ${icon('ArrowRight')}</button>
    </section>
  </div>`
}
