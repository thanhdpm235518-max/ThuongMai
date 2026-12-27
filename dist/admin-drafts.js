// Drafts are local editorial documents, kept outside the two storefront data sets.
const draftKey = () => 'lamayAdminDrafts:' + page + ':' + mode
function readDrafts() {
  return JSON.parse(localStorage.getItem(draftKey()) || '[]')
}
function draftList() {
  const rows = readDrafts()
  const isTea = page === 'products'
  return `<div class="line draft-title"><h2>Bản nháp trên thiết bị</h2>
    ${button(icon('Plus') + (isTea ? 'Thêm sản phẩm nháp' : 'Tạo voucher nháp'), 'compose')}</div>
    <p class="note">Bản nháp lưu riêng trong Admin trên trình duyệt này. Cần kết nối API để xuất bản lên cửa hàng.</p>
    ${
      rows.length
        ? table(
            [
              isTea ? 'Mã sản phẩm' : 'Voucher',
              isTea ? 'Tên sản phẩm' : 'Hiệu lực',
              isTea ? 'Giá' : 'Ưu đãi',
              'Dự kiến',
              'Thao tác',
            ],
            rows.map(
              (row, i) => `<tr>
      <td>${isTea ? thumb(row.image || 0) : ''} <b>${esc(row.code)}</b></td>
      <td>${isTea ? esc(row.name) : esc(row.start) + ' – ' + esc(row.end)}</td>
      <td>${isTea ? money(row.price / 1000) : row.rate + '%' + (row.cap ? ' tới ' + money(row.cap / 1000) : '')}</td>
      <td>${button(row.active ? (isTea ? 'Hiện' : 'Bật') : isTea ? 'Ẩn' : 'Tắt', 'flip', i)}</td>
      <td>${button('Sửa', 'compose', i)} ${button('Xóa', 'deleteDraft', i)}</td>
    </tr>`
            )
          )
        : ''
    }`
}
function draftEditor(value) {
  const isTea = page === 'products'
  const row = readDrafts()[value] || {}
  const field = (label, key, type = 'text', attrs = 'required') =>
    `<label>${label}<input name="${key}" type="${type}" value="${esc(row[key])}" ${attrs}></label>`
  const teaFields =
    '<label>Ảnh mẫu' +
    select(
      'draft-image',
      'Ảnh mẫu',
      products.map((p, i) => [i, p.name]),
      row.image
    ) +
    '</label>' +
    field('Tên sản phẩm', 'name', 'text', 'required maxlength="90"') +
    select(
      'draft-category',
      'Danh mục',
      categories.map((c) => [c, c]),
      row.category
    ) +
    field('Giá bán (đồng)', 'price', 'number', 'required min="1" max="1000000000"') +
    field('Mô tả', 'description', 'text', 'maxlength="300"')
  const dealFields =
    field('Giảm (%)', 'rate', 'number', 'required min="1" max="100"') +
    field('Giảm tối đa (đồng)', 'cap', 'number', 'min="1"') +
    field('Điều kiện áp dụng', 'rule', 'text', 'required maxlength="150"') +
    field('Giới hạn lượt dùng', 'limit', 'number', 'required min="1"') +
    field('Ngày bắt đầu', 'start', 'date') +
    field('Ngày kết thúc', 'end', 'date')
  detailPage(
    isTea ? 'Bản nháp sản phẩm' : 'Bản nháp voucher',
    `<form id="draft" data-id="${value}">
    ${field(isTea ? 'Mã sản phẩm' : 'Mã voucher', 'code', 'text', 'required pattern="[a-zA-Z0-9_]{2,32}"')}
    ${isTea ? teaFields : dealFields}
    <small>Chỉ lưu trên trình duyệt này.</small>
    <button class="primary details">Lưu bản nháp</button>
  </form>`
  )
}
function editDrafts(mutator) {
  const rows = readDrafts()
  mutator(rows)
  localStorage.setItem(draftKey(), JSON.stringify(rows))
  dialog.close()
  finishDetail()
}
function saveDraft(id, fields) {
  const row = Object.fromEntries(fields)
  row.code = row.code.trim().toUpperCase()
  if (!/^[A-Z0-9_]{2,32}$/.test(row.code)) throw Error('Mã cần 2–32 ký tự chữ, số hoặc dấu gạch dưới.')
  if (page === 'products') {
    row.category = $('#draft-category').value
    row.image = Number($('#draft-image').value)
  }
  const existing = page === 'products' ? products.map((p) => p.code) : ['LAMAY10']
  if (row.end && row.start > row.end) throw Error('Ngày kết thúc phải từ ngày bắt đầu trở đi.')
  if (row.name && !row.name.trim()) throw Error('Vui lòng nhập tên sản phẩm.')
  editDrafts((rows) => {
    if (existing.includes(row.code) || rows.some((v, i) => v.code === row.code && i !== id))
      throw Error('Mã này đã được dùng.')
    if (id < 0) rows.unshift({ ...row, active: false })
    else rows[id] = { ...row, active: rows[id].active }
  })
}
function confirmDraft(id) {
  const item = readDrafts()[id]
  modal(
    'Xóa bản nháp?',
    `<p>Bạn muốn xóa bản nháp ${esc(item.code)} trên trình duyệt này?</p>
    <div class="line">${button('Giữ lại', 'close')}${button('Xóa bản nháp', 'removeDraft', id, 'control destructive')}</div>`
  )
}
