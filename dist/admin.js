const dialog = $('dialog'),
  popover = $('#popover')
let orderFilter
const defaults = { time: '7', channel: 'all', status: -1 }
let page = 'home',
  applied = { ...defaults },
  draft = { ...defaults }
let query = '',
  category = '',
  current = 1,
  lowOnly = false,
  anchor,
  timeout,
  debounce
const hidePopup = () => {
  popover.hidden = true
  if (anchor) anchor.setAttribute('aria-expanded', 'false')
  anchor = null
}
function popup(el, html, above = false) {
  hidePopup()
  anchor = el
  anchor.setAttribute('aria-expanded', 'true')
  popover.innerHTML = html
  popover.hidden = false
  const rect = el.getBoundingClientRect()
  const left = el.closest('nav') ? rect.right + 20 : rect.left
  popover.style.left =
    Math.max(10, Math.min(innerWidth - popover.offsetWidth - 10, left)) + 'px'
  const top = above ? rect.top - popover.offsetHeight - 9 : rect.bottom + 9
  popover.style.top =
    Math.max(8, Math.min(top, innerHeight - popover.offsetHeight - 8)) + 'px'
}
function modal(title, html) {
  hidePopup()
  $('#notice').hidden = true
  $('#dialog-title').textContent = title
  $('#content').innerHTML = html
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function notice(message) {
  const el = $('#notice')
  const container = dialog.open ? dialog : document.body
  container.append(el)
  el.textContent = message
  el.hidden = false
  clearTimeout(timeout)
  timeout = setTimeout(() => (el.hidden = true), 3500)
}
function customDates() {
  const [start, end] = period(draft)
  detailPage(
    'Khoảng thời gian',
    `<form id="dates">
    <label>Từ ngày<input required type="date" name="start" value="${iso(start)}" max="${iso(dateKey(day(0)))}"></label>
    <label>Đến ngày<input required type="date" name="end" value="${iso(end)}" max="${iso(dateKey(day(0)))}"></label>
    <button class="primary details">Chọn khoảng ngày</button></form>`,
  )
}
function sourceDialog() {
  detailPage(
    'Nguồn dữ liệu',
    `<p>Đơn cửa hàng được lưu trong SQLite. Mỗi nguồn có dữ liệu riêng.</p>
    ${sources.map((k) => button(modes[k] + (k === mode ? icon('Check') : ''), 'switch', k, 'control details')).join('')}`,
  )
}
function pageURL(key, q = '') {
  const params = new URLSearchParams({ page: key })
  if (q) params.set('q', q)
  return '/admin.html?' + params
}
function visit(url) {
  if (location.pathname + location.search !== url)
    history.pushState(null, '', url)
}
function detailPage(title, html) {
  hidePopup()
  document.body.classList.remove('home', 'menu-open')
  $('#filters').replaceChildren()
  $('main').innerHTML =
    `<section class="workspace glass subpage" tabindex="-1"><div class="line heading"><h1>${esc(title)}</h1>${button(icon('ArrowLeft') + pages[page][1], 'go', page, 'control')}</div><div class="detail-body">${html}</div></section>`
  document.title = title + ' | Lá Mây Admin'
  $('.workspace').focus({ preventScroll: true })
}
function openDetail(type, value = '', push = true) {
  const url = new URL(location.href)
  url.searchParams.set('page', page)
  url.searchParams.set('view', type)
  url.searchParams.set('id', value)
  url.searchParams.set('mode', mode)
  if (push) visit(url.pathname + url.search)
  const i = Number(value)
  if (type === 'order') {
    const index = data.orders.findIndex((o) => String(o.id) === String(value))
    if (index >= 0) return showOrder(index)
  }
  if (type === 'product' && Number.isInteger(i) && products[i])
    return productCard(i)
  if (type === 'stock' && Number.isInteger(i) && products[i])
    return productCard(i, true)
  if (type === 'history') return stockHistory()
  if (type === 'dates' && page === 'home') return customDates()
  if (type === 'source') return sourceDialog()
  if (
    type === 'compose' &&
    ['products', 'deals'].includes(page) &&
    (value === '' || (Number.isInteger(i) && readDrafts()[i]))
  )
    return draftEditor(value === '' ? -1 : i)
  detailPage('Không tìm thấy dữ liệu', '<p>Vui lòng quay lại danh sách.</p>')
}
function restorePage() {
  const params = new URLSearchParams(location.search)
  const key = params.get('page')
  page = Object.hasOwn(pages, key) ? key : 'home'
  query = params.get('q') || ''
  orderFilter = { ...defaults, time: 'all' }
  category = ''
  lowOnly = false
  current = 1
  render()
  if (params.has('view')) {
    if (params.get('mode') !== mode)
      return detailPage(
        'Nguồn dữ liệu khác',
        button('Chọn nguồn dữ liệu', 'source'),
      )
    openDetail(params.get('view'), params.get('id') || '', false)
  }
}
function finishDetail() {
  if (location.search.includes('view='))
    history.replaceState(null, '', pageURL(page, query))
  render()
}
function render() {
  clearTimeout(debounce)
  hidePopup()
  sidebar()
  document.body.classList.toggle('home', page === 'home')
  if (page === 'home') filterBar()
  else $('#filters').replaceChildren()
  $('main').innerHTML = page === 'home' ? dashboard() : panel()
  document.title = pages[page][1] + ' | Lá Mây Admin'
}
function go(to, q = '', filter = { ...defaults, time: 'all' }) {
  visit(pageURL(to, q))
  if (to === 'orders') orderFilter = filter
  if (dialog.open) dialog.close()
  document.body.classList.remove('menu-open')
  $('#notice').hidden = true
  page = to
  query = q
  category = ''
  lowOnly = false
  current = 1
  if (to === 'home') {
    draft = { ...applied }
  }
  render()
  window.scrollTo(0, 0)
  if (page === 'search') $('#query').focus()
  else if (page !== 'home') $('.workspace').focus({ preventScroll: true })
}
function refresh() {
  current = 1
  $('#results').innerHTML = pageView()
  $('.workspace').scrollTop = 0
}
async function setSource(next) {
  const previous = mode
  try {
    mode = next
    await loadData()
    sessionStorage.setItem('adminMode', next)
  } catch (e) {
    mode = previous
    await loadData()
    throw e
  }
  go(page)
  notice(modes[mode])
}
function theme() {
  document.body.classList.remove('menu-open')
  const dark = document.body.classList.toggle('night')
  localStorage.setItem('lamayAdminTheme', dark ? 'night' : 'light')
  sidebar()
}
function suggest(input) {
  const term = norm(input.value)
  if (!term) return hidePopup()
  const matchesFound = data.orders
    .filter((order) => matches(order, term))
    .slice(0, 4)
  popup(
    input.closest('form'),
    matchesFound.length
      ? matchesFound
          .map((o) =>
            button(
              '<b>#LM' +
                esc(o.id) +
                '</b> ' +
                esc(tea[o.items.findIndex(Boolean)]?.[0]) +
                ' ' +
                money(o.sum),
              'order',
              data.orders.indexOf(o),
              'suggest',
            ),
          )
          .join('')
      : button('Xem kết quả tìm kiếm', 'results', input.value),
    true,
  )
}
function openResults(q) {
  go('orders', q)
}
const actions = {
  compose: (v) => openDetail('compose', v),
  flip: (v) =>
    editDrafts((rows) => {
      rows[+v].active = !rows[+v].active
    }),
  deleteDraft: (v) => confirmDraft(+v),
  removeDraft: (v) => editDrafts((rows) => rows.splice(+v, 1)),
  go: (key) => go(key),
  menu: () => document.body.classList.toggle('menu-open'),
  more: (_, el) =>
    popup(
      el,
      ['customers', 'deals', 'reports', 'settings'].map(navItem).join(''),
      true,
    ),
  theme,
  source: () => openDetail('source'),
  switch: setSource,
  close: () => dialog.close(),
  choices: (type, el) => popup(el, choiceList(type)),
  select: (v) => {
    const [kind, key] = v.split(':')
    if (key === 'custom') return openDetail('dates')
    draft[kind] = kind === 'status' ? Number(key) : key
    filterBar()
    $('[data-value="' + kind + '"]').focus()
  },
  apply: () => {
    applied = { ...draft }
    render()
    notice('Đã lọc ' + filterOrders(applied).length + ' đơn • ' + modes[mode])
  },
  period: () => {
    go('home')
    $('[data-value="time"]').focus()
  },
  results: openResults,
  status: (v) => go('orders', '', { ...applied, status: +v }),
  date: (v) =>
    go('orders', '', { ...applied, time: 'custom', start: +v, end: +v }),
  clearTime: () => {
    orderFilter.time = 'all'
    current = 1
    refresh()
  },
  page: (v) => {
    current = +v
    $('#results').innerHTML = pageView()
    $('.workspace').scrollTop = 0
  },
  order: (v) => openDetail('order', data.orders[+v].id),
  advance: async (v) => {
    const [idx, status] = v.split(':').map(Number)
    await advance(idx, status)
    dialog.close()
    finishDetail()
    notice('Đã cập nhật đơn hàng.')
  },
  product: (v) => openDetail('product', v),
  stock: (v) => openDetail('stock', v),
  history: () => openDetail('history'),
}
document.addEventListener('click', async (e) => {
  const target = e.target.closest('[data-action]')
  const same = target === anchor
  clearTimeout(debounce)
  if (!popover.hidden) hidePopup()
  if (!e.target.closest('nav,.mobile-menu,.scrim'))
    document.body.classList.remove('menu-open')
  if (!target || same) return
  try {
    await actions[target.dataset.action](target.dataset.value, target)
  } catch (err) {
    notice(err.message)
  }
})
document.addEventListener('submit', async (e) => {
  e.preventDefault()
  const form = e.target,
    fields = new FormData(form)
  try {
    if (form.id === 'draft') return saveDraft(+form.dataset.id, fields)
    if (form.id === 'lookup') openResults(fields.get('q').trim())
    if (form.id === 'dates') {
      const start = +fields.get('start').replaceAll('-', ''),
        end = +fields.get('end').replaceAll('-', '')
      if (start > end)
        throw Error('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.')
      draft = { ...draft, start, end, time: 'custom' }
      finishDetail()
    }
    if (form.id === 'stock') {
      const log = await adjustStock(
        +form.dataset.id,
        Number(fields.get('qty')),
        fields.get('note').trim(),
      )
      dialog.close()
      finishDetail()
      try {
        if (log) localStorage.setItem(log.logKey, JSON.stringify(log.history))
      } catch {
        notice('Đã lưu tồn kho nhưng không lưu được nhật ký.')
        return
      }
      notice('Đã lưu tồn kho.')
    }
  } catch (err) {
    notice(err.message)
  }
})
document.addEventListener('input', (e) => {
  if (e.target.id !== 'query' && e.target.form?.id !== 'lookup') return
  clearTimeout(debounce)
  const el = e.target
  debounce = setTimeout(() => {
    if (!el.isConnected || document.activeElement !== el) return
    if (el.id === 'query') {
      query = el.value
      history.replaceState(null, '', pageURL(page, query))
      const cursor = el.selectionStart
      refresh()
      const replacement = $('#query')
      replacement.focus({ preventScroll: true })
      replacement.setSelectionRange(cursor, cursor)
    } else suggest(el)
  }, 300)
})
document.addEventListener('change', (e) => {
  const el = e.target
  try {
    if (el.id === 'source') return setSource(el.value)
    if (el.id === 'availability') lowOnly = !!el.value
    else if (el.id === 'category') category = el.value
    else if (el.id === 'status') orderFilter.status = Number(el.value)
    else return
    refresh()
  } catch (err) {
    notice(err.message)
  }
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.body.classList.remove('menu-open')
    anchor?.focus()
    hidePopup()
  }
  if (!popover.hidden && e.key === 'ArrowDown') {
    e.preventDefault()
    const buttons = Array.from(popover.querySelectorAll('button:enabled'))
    buttons[
      (buttons.indexOf(document.activeElement) + 1) % buttons.length
    ]?.focus()
  }
})
window.addEventListener('resize', hidePopup)
document.addEventListener('focusin', (e) => {
  if (
    !popover.hidden &&
    !popover.contains(e.target) &&
    !anchor?.contains(e.target)
  )
    hidePopup()
})
dialog.addEventListener('click', (e) => {
  const rect = dialog.getBoundingClientRect()
  if (
    e.target === dialog &&
    (e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom)
  )
    dialog.close()
})
async function reload() {
  try {
    if (dialog.open) dialog.close()
    await loadData()
    restorePage()
  } catch (err) {
    $('main').innerHTML =
      empty('Không đọc được dữ liệu.') + button('Thay nguồn dữ liệu', 'source')
    notice(err.message)
  }
}
window.addEventListener('storage', (e) => {
  if (e.key === keys[mode] || e.key === null) reload()
})
window.addEventListener('pageshow', (e) => {
  if (e.persisted) reload()
})
if (location.protocol === 'file:') $('.shop').href = 'index.html'
document.body.classList.toggle(
  'night',
  localStorage.getItem('lamayAdminTheme') === 'night',
)
document
  .querySelectorAll('[data-icon]')
  .forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)))
reload()

window.addEventListener('focus', () => {
  if (mode === 'shop' && !dialog.open && !$('.subpage') && !$('#query:focus'))
    reload()
})

window.addEventListener('popstate', () => {
  if (dialog.open) dialog.close()
  if (data) restorePage()
})
