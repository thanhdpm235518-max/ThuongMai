const table = (head, rows) =>
  rows.length
    ? `<div class="table"><table><thead><tr>${head.map((h) => '<th>' + h + '</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
    : empty('Chưa có dữ liệu phù hợp')
const empty = (title) =>
  `<div class="empty">${icon('Package')}<h3>${title}</h3></div>`
const tag = (i) => `<span class="tag s${i}">${states[i]}</span>`
const button = (name, action, value = '', cls = 'control') =>
  `<button class="${cls}" data-action="${action}" data-value="${esc(value)}">${name}</button>`
const select = (id, title, items, current) =>
  `<select id="${id}" aria-label="${title}">${items.map(([value, label]) => `<option value="${value}" ${value == current ? 'selected' : ''}>${label}</option>`).join('')}</select>`
const field = (placeholder) =>
  `<label class="field">${icon('Search')}<input id="query" type="search" value="${esc(query)}" aria-label="${placeholder}" placeholder="${placeholder}"></label>`
function pageButton(num, label, disabled) {
  return `<button class="control" data-action="page" data-value="${num}" ${disabled ? 'disabled' : ''}>${label}</button>`
}
function pager(rows, limit) {
  const max = Math.max(1, Math.ceil(rows.length / limit))
  current = Math.min(current, max)
  return {
    visible: rows.slice((current - 1) * limit, current * limit),
    foot:
      max === 1
        ? ''
        : `<div class="pager">${pageButton(current - 1, 'Trang trước', current === 1)}Trang ${current} / ${max}${pageButton(current + 1, 'Trang sau', current === max)}</div>`,
  }
}
function orderTable(orders) {
  const { visible, foot } = pager(orders, 10)
  return (
    table(
      [
        'Mã đơn',
        'Khách hàng',
        'Ngày đặt',
        'Thanh toán',
        'Tổng tiền',
        'Kênh',
        'Trạng thái',
        'Chi tiết',
      ],
      visible.map((o) => {
        const idx = data.orders.indexOf(o)
        return `<tr data-action="order" data-value="${idx}"><td><button><b>#LM${esc(o.id)}</b></button></td><td>${esc(buyer(o)) || '—'}</td><td>${esc(o.date)}</td><td>${esc(o.payment)}</td><td><b>${money(o.sum)}</b></td><td>Website Lá Mây</td><td>${tag(o.status)}</td><td>${icon('ChevronRight')}</td></tr>`
      }),
    ) + foot
  )
}
function showOrder(idx) {
  const o = data.orders[idx]
  const oname = buyer(o)
  detailPage(
    'Đơn hàng #LM' + o.id,
    `<div class="line">${tag(o.status)}<small>${esc(o.date)}</small></div>
    <p>Website Lá Mây • ${esc(o.payment)}</p>${oname ? '<p>' + esc(oname) + '</p>' : ''}
    ${o.customer?.phone ? `<p>${esc(o.customer.phone)} · ${esc(o.customer.address)}</p>` : ''}
    ${o.items.map((n, i) => (n ? `<div class="line item">${thumb(i)}<b>${tea[i][0]}</b><span>× ${n}</span></div>` : '')).join('')}
    <div class="line total">Tổng thanh toán <b>${money(o.sum)}</b></div>
    ${o.status < 2 ? button(o.status === 0 ? 'Chuyển sang đang giao' : 'Xác nhận hoàn tất', 'advance', idx + ':' + o.status, 'primary details') : ''}`,
  )
}
function orderPage() {
  const orders = filterOrders(orderFilter).filter((o) =>
    matches(o, norm(query)),
  )
  const message =
    orderFilter.time === 'all'
      ? ''
      : button(timeLabel(orderFilter) + ' ' + icon('X'), 'clearTime')
  return `<div class="tools">${field('Tìm đơn hoặc sản phẩm')}${message}
    ${select(
      'status',
      'Trạng thái đơn',
      [-1, 0, 1, 2].map((i) => [i, statusLabel(i)]),
      orderFilter.status,
    )}
    <b>${orders.length} đơn</b></div>${orderTable(orders)}`
}
function searchPage() {
  const q = norm(query)
  const items = products.flatMap((p, i) =>
    norm(p.name + ' ' + p.code).includes(q) ? [i] : [],
  )
  return `<div class="tools">${field('Tìm mã đơn, tên khách hàng, tên trà')}</div>
    ${items.length ? '<div class="tools">' + items.map((i) => button(thumb(i) + products[i].name, 'product', i)).join('') + '</div>' : ''}
    <h2>Đơn hàng</h2>${orderTable(data.orders.filter((o) => matches(o, q)))}`
}
function stockTag(i) {
  const qty = data.stock[i]
  return `<span class="tag s${qty < 10 ? 0 : 2}">${qty < 1 ? 'Hết hàng' : qty < 10 ? 'Sắp hết' : 'Còn hàng'}</span>`
}
function catalog(inventory) {
  const ids = products
    .map((_, i) => i)
    .filter(
      (i) =>
        norm(products[i].name + ' ' + products[i].code).includes(norm(query)) &&
        (!category || products[i].category === category) &&
        (!lowOnly || data.stock[i] < 10),
    )
  const { visible, foot } = pager(ids, 6)
  const total = sum(data.stock)
  return `<div class="tools">${field('Tìm mã hoặc tên sản phẩm')}
    ${select('category', 'Danh mục', [['', 'Tất cả danh mục'], ...categories.map((c) => [c, c])], category)}
    ${select(
      'availability',
      'Tình trạng kho',
      [
        ['', 'Tất cả mức tồn'],
        ['low', 'Dưới 10 hộp'],
      ],
      lowOnly ? 'low' : '',
    )}
    ${inventory ? button(icon('Clock') + 'Lịch sử', 'history') : ''}</div>
    ${inventory ? `<p>Tổng tồn <b>${total} hộp</b> • ${data.stock.filter((q) => q < 10).length} sản phẩm dưới 10 hộp</p>` : ''}
    ${table(
      [
        'Sản phẩm',
        'Mã',
        'Danh mục',
        'Giá bán',
        'Tồn kho',
        'Tình trạng',
        'Thao tác',
      ],
      visible.map((i) => {
        const p = products[i]
        return `<tr><td>${button(thumb(i) + '<b>' + p.name + '</b>', 'product', i, 'inline')}</td><td>${p.code}</td>
        <td>${p.category}</td><td>${money(p.price)}</td><td>${data.stock[i]} hộp</td><td>${stockTag(i)}</td>
        <td>${button(inventory ? 'Nhập / xuất' : 'Điều chỉnh kho', 'stock', i)}</td></tr>`
      }),
    )}${foot}
    <p class="note">${inventory ? 'Nhật ký ghi nhận điều chỉnh thủ công. Kho chưa có lô hàng hoặc hạn dùng.' : 'Cửa hàng đọc danh mục cố định từ tea.js. Cần kết nối API danh mục để xuất bản thay đổi.'}</p>`
}
function productCard(i, edit = false) {
  const p = products[i]
  const held = data.cart[i]
  detailPage(
    p.name,
    `<div class="line item">${thumb(i)}<div><b>${money(p.price)}</b><br><small>${p.code} • ${p.category}</small></div>${stockTag(i)}</div><p>${p.description}</p>
    ${
      edit
        ? `<form id="stock" data-id="${i}"><label>Số hộp tồn kho<input name="qty" type="number" step="1" min="${held}" max="99999" required value="${data.stock[i]}"></label>
    <small>Hiện có ${data.stock[i]} hộp, trong giỏ có ${held} hộp. Tăng số tồn để nhập, giảm để xuất.</small>
    <label>Lý do điều chỉnh<input name="note" maxlength="100" placeholder="Ví dụ: Nhập thêm trà tháng này"></label>
    <button class="primary details">Lưu thay đổi</button></form>`
        : button(
            'Điều chỉnh tồn kho (' + data.stock[i] + ' hộp)',
            'stock',
            i,
            'details primary',
          )
    }`,
  )
}
function stockHistory() {
  const logs =
    data.logs ||
    JSON.parse(localStorage.getItem('lamayInventoryLog:' + mode) || '[]')
  detailPage(
    'Lịch sử điều chỉnh',
    table(
      ['Ngày giờ', 'Mặt hàng', 'Trước', 'Sau', 'Ghi chú'],
      logs.map(
        (l) =>
          `<tr><td>${esc(l.date)}</td><td>${tea[l.i][0]}</td><td>${l.old}</td><td>${l.quantity}</td><td>${esc(l.note)}</td></tr>`,
      ),
    ),
  )
}
function customers() {
  if (mode === 'sample' || !data.orders.length)
    return (
      empty('Chưa có hồ sơ khách hàng') +
      '<p class="note">Các đơn mẫu chỉ lưu mã đơn và sản phẩm. Cần kết nối dữ liệu khách hàng để xác định người mua, thông tin liên hệ, hạng thành viên và quyền khóa tài khoản.</p>'
    )
  const orders = data.orders
  const groups = new Map()
  for (const o of orders) {
    const phone = o.customer.phone
    if (!groups.has(phone)) groups.set(phone, [])
    groups.get(phone).push(o)
  }
  return (
    table(
      ['Khách hàng', 'Điện thoại', 'Số đơn', 'Đã chi', 'Điểm'],
      Array.from(
        groups,
        ([phone, rows]) =>
          `<tr><td>${esc(buyer(rows[0]))}</td><td>${esc(phone)}</td><td>${rows.length}</td><td>${money(stats(rows).revenue)}</td><td>${sum(rows.map((o) => (o.status === 2 ? Math.floor(o.sum / 10) : 0)))}</td></tr>`,
      ),
    ) +
    '<h2>Lịch sử mua trà</h2>' +
    orderTable(orders)
  )
}
function deals() {
  return (
    table(
      ['Mã tại giỏ hàng', 'Mức giảm', 'Điều kiện', 'Đã dùng', 'Thời hạn'],
      [
        `<tr><td><b>LAMAY10</b></td><td>10%</td><td>Giỏ hàng có sản phẩm</td><td>Chưa ghi nhận</td><td>Chưa đặt</td></tr>`,
      ],
    ) +
    '<p class="note">Cửa hàng áp dụng mã trực tiếp trong giỏ và lưu số tiền sau giảm. Cần kết nối dịch vụ voucher để quản lý thời hạn, hạn mức, lượt dùng và bật hoặc tắt mã.</p>'
  )
}
function settings() {
  return `<div class="settings-grid">
    <article><h2>Cửa hàng Lá Mây</h2><p>Trà túi lọc • Website Lá Mây</p><button class="control" onclick="signOut()">Đăng xuất</button></article>
    <article><h2>Nguồn dữ liệu</h2><p>Đơn cửa hàng và tồn kho lưu trong SQLite. Hai nguồn có kho riêng.</p>
      ${select('source', 'Nguồn dữ liệu', Object.entries(modes), mode)}</article>
    <article><h2>Giao diện Admin</h2><p>Lưu lựa chọn trên thiết bị này.</p>
      ${button(icon('Moon') + 'Đổi chế độ sáng tối', 'theme')}</article>
    <article><h2>Tài khoản quản trị</h2><p>Bạn đang đăng nhập với quyền quản trị. Để mua hàng, hãy đăng xuất và dùng tài khoản khách hàng.</p></article>
  </div>`
}
function reports() {
  const orders = filterOrders(applied)
  const { revenue, sold, counts } = stats(orders)
  const byDate = new Map()
  for (const order of orders) {
    const key = dateKey(order.date)
    if (!byDate.has(key))
      byDate.set(key, { date: order.date, count: 0, value: 0 })
    if (order.status === 2) {
      const group = byDate.get(key)
      group.count++
      group.value += order.sum
    }
  }
  const chartDays = [...byDate]
    .sort(([a], [b]) => a - b)
    .map(([, value]) => value)
  const max = Math.max(1, ...chartDays.map((d) => d.value))
  const top = sold
    .map((n, i) => ({ i, n }))
    .filter((p) => p.n)
    .sort((a, b) => b.n - a.n)
  return `<div class="line tools"><h2>Doanh thu theo ngày</h2>${button(icon('SlidersHorizontal') + timeLabel(applied) + ' • ' + statusLabel(applied.status), 'period')}</div>
    <div class="metrics">${[
      ['Doanh thu', money(revenue)],
      ['Tổng đơn hàng', orders.length],
      ['Đơn hoàn tất', counts[2]],
      ['Khách hàng mới', 'Chưa có dữ liệu'],
    ]
      .map(
        ([label, n]) =>
          `<article><small>${label}</small><h2>${n}</h2></article>`,
      )
      .join('')}</div>
    <div class="split"><article><h3>Doanh thu đơn hoàn tất</h3>
      ${chartDays.length ? `<div class="bars">${chartDays.map((d) => `<button data-action="date" data-value="${dateKey(d.date)}" title="${d.date} • ${money(d.value)}" aria-label="${d.date} • ${money(d.value)}"><i style="height:${(d.value / max) * 100}%"></i><small>${d.date.split('/').slice(0, 2).join('/')}</small></button>`).join('')}</div>` : empty('Chưa có đơn trong kỳ')}</article>
    <article><h3>Trạng thái đơn hàng</h3>${counts.map((n, i) => `<button class="status-line" data-action="status" data-value="${i}">${states[i]}<b>${n}</b><span><i style="width:${orders.length ? (n / orders.length) * 100 : 0}%"></i></span></button>`).join('')}</article></div>
    <div class="split"><article><h3>Sản phẩm bán chạy</h3>${top.map((p) => button(thumb(p.i) + tea[p.i][0] + '<b>' + p.n + ' hộp</b>', 'product', p.i, 'item')).join('') || empty('Chưa bán được sản phẩm trong kỳ')}</article>
    <article><h3>Kênh bán hàng</h3><div class="line"><span>Website Lá Mây • ${orders.length} đơn</span><b>${money(revenue)}</b></div><p class="note">Doanh thu tính theo ngày đặt của đơn đã hoàn tất, sau giảm giá. Số liệu chỉ gồm ${modes[mode].toLowerCase()}.</p></article></div>
    <h3>Chi tiết theo ngày có đơn</h3>${table(
      ['Ngày đặt', 'Đơn hoàn tất', 'Doanh thu'],
      chartDays
        .reverse()
        .map(
          (d) =>
            `<tr><td>${d.date}</td><td>${d.count}</td><td>${money(d.value)}</td></tr>`,
        ),
    )}`
}
const views = {
  orders: orderPage,
  products: () => catalog(false),
  stock: () => catalog(true),
  reports,
  customers,
  deals,
  settings,
  search: searchPage,
}
function panel() {
  return `<section class="workspace glass" tabindex="-1">
    <div class="line heading"><h1>${pages[page][1]}</h1>${button(icon('RefreshCw') + modes[mode], 'source')}</div>
    <div id="results">${pageView()}</div>
  </section>`
}
function pageView() {
  const body = views[page]()
  return page === 'products' || page === 'deals' ? body + draftList() : body
}
