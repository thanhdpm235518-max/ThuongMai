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
  popover.style.left = Math.max(10, Math.min(innerWidth - popover.offsetWidth - 10, left)) + 'px'
  const top = above ? rect.top - popover.offsetHeight - 9 : rect.bottom + 9
  popover.style.top = Math.max(8, Math.min(top, innerHeight - popover.offsetHeight - 8)) + 'px'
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
  modal(
    'Khoảng thời gian',
    `<form id="dates">
    <label>Từ ngày<input required type="date" name="start" value="${iso(start)}" max="${iso(dateKey(day(0)))}"></label>
    <label>Đến ngày<input required type="date" name="end" value="${iso(end)}" max="${iso(dateKey(day(0)))}"></label>
    <button class="primary details">Chọn khoảng ngày</button></form>`
  )
}
function sourceDialog() {
  modal(
    'Nguồn dữ liệu',
    `<p>Đơn và kho chỉ lưu trên trình duyệt này. Mỗi nguồn có dữ liệu riêng.</p>
    ${sources.map((k) => button(modes[k] + (k === mode ? icon('Check') : ''), 'switch', k, 'control details')).join('')}`
  )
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
function setSource(next) {
  const previous = mode
  try {
    mode = next
    loadData()
    sessionStorage.setItem('adminMode', next)
  } catch (e) {
    mode = previous
    loadData()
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
  const matchesFound = data.orders.filter((order) => matches(order, term)).slice(0, 4)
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
              'suggest'
            )
          )
          .join('')
      : button('Xem kết quả tìm kiếm', 'results', input.value),
    true
  )
}
function openResults(q) {
  go('orders', q)
}
const actions = {
  compose: (v) => draftEditor(v === '' ? -1 : +v),
  flip: (v) =>
    editDrafts((rows) => {
      rows[+v].active = !rows[+v].active
    }),
  deleteDraft: (v) => confirmDraft(+v),
  removeDraft: (v) => editDrafts((rows) => rows.splice(+v, 1)),
  go: (key) => go(key),
  menu: () => document.body.classList.toggle('menu-open'),
  more: (_, el) => popup(el, ['customers', 'deals', 'reports', 'settings'].map(navItem).join(''), true),
  theme,
  source: sourceDialog,
  switch: setSource,
  close: () => dialog.close(),
  choices: (type, el) => popup(el, choiceList(type)),
  select: (v) => {
    const [kind, key] = v.split(':')
    if (key === 'custom') return customDates()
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
  date: (v) => go('orders', '', { ...applied, time: 'custom', start: +v, end: +v }),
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
  order: (v) => showOrder(+v),
  advance: (v) => {
    const [idx, status] = v.split(':').map(Number)
    advance(idx, status)
    dialog.close()
    render()
    notice('Đã cập nhật đơn hàng trên trình duyệt này.')
  },
  product: (v) => productCard(+v),
  stock: (v) => productCard(+v, true),
  history: stockHistory,
}
document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-action]')
  const same = target === anchor
  clearTimeout(debounce)
  if (!popover.hidden) hidePopup()
  if (!e.target.closest('nav,.mobile-menu,.scrim')) document.body.classList.remove('menu-open')
  if (!target || same) return
  try {
    actions[target.dataset.action](target.dataset.value, target)
  } catch (err) {
    notice(err.message)
  }
})
document.addEventListener('submit', (e) => {
  e.preventDefault()
  const form = e.target,
    fields = new FormData(form)
  try {
    if (form.id === 'draft') return saveDraft(+form.dataset.id, fields)
    if (form.id === 'lookup') openResults(fields.get('q').trim())
    if (form.id === 'dates') {
      const start = +fields.get('start').replaceAll('-', ''),
        end = +fields.get('end').replaceAll('-', '')
      if (start > end) throw Error('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.')
      draft = { ...draft, start, end, time: 'custom' }
      dialog.close()
      filterBar()
    }
    if (form.id === 'stock') {
      const log = adjustStock(+form.dataset.id, Number(fields.get('qty')), fields.get('note').trim())
      dialog.close()
      render()
      try {
        localStorage.setItem(log.logKey, JSON.stringify(log.history))
      } catch {
        notice('Đã lưu tồn kho nhưng không lưu được nhật ký.')
        return
      }
      notice('Đã lưu tồn kho trên trình duyệt này.')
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
    buttons[(buttons.indexOf(document.activeElement) + 1) % buttons.length]?.focus()
  }
})
window.addEventListener('resize', hidePopup)
document.addEventListener('focusin', (e) => {
  if (!popover.hidden && !popover.contains(e.target) && !anchor?.contains(e.target)) hidePopup()
})
dialog.addEventListener('click', (e) => {
  const rect = dialog.getBoundingClientRect()
  if (
    e.target === dialog &&
    (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
  )
    dialog.close()
})
function reload() {
  try {
    if (dialog.open) dialog.close()
    loadData()
    render()
  } catch (err) {
    $('main').innerHTML =
      empty('Không đọc được dữ liệu trên trình duyệt này.') + button('Thay nguồn dữ liệu', 'source')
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
document.body.classList.toggle('night', localStorage.getItem('lamayAdminTheme') === 'night')
document
  .querySelectorAll('[data-icon]')
  .forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)))
reload()
