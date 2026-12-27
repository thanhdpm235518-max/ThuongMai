const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path')
const { DatabaseSync } = require('node:sqlite'),
  { randomBytes } = require('node:crypto')
const tea = require('./dist/tea.js')
const folder = process.env.LAMAY_DATA || path.join(__dirname, 'data')
fs.mkdirSync(folder, { recursive: true })
const key = path.join(folder, 'admin.txt')
if (!fs.existsSync(key))
  fs.writeFileSync(key, randomBytes(15).toString('hex'), { mode: 0o600 })
const db = new DatabaseSync(path.join(folder, 'shop.sqlite'))
db.exec(`
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,name TEXT,price INTEGER,stock INTEGER CHECK(stock>=0));
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY,owner TEXT,token TEXT,name TEXT,phone TEXT,address TEXT,created TEXT,coupon TEXT,total INTEGER,status INTEGER DEFAULT 0,UNIQUE(owner,token));
CREATE TABLE IF NOT EXISTS lines(sale INTEGER REFERENCES orders,product INTEGER REFERENCES products,qty INTEGER,price INTEGER,PRIMARY KEY(sale,product));
CREATE TABLE IF NOT EXISTS adjustments(id INTEGER PRIMARY KEY,i INTEGER REFERENCES products,old INTEGER,quantity INTEGER,note TEXT,date TEXT);
`)
const sql = (q) => db.prepare(q)
tea.forEach(([name, p], i) =>
  sql('INSERT OR IGNORE INTO products VALUES(?,?,?,30)').run(i, name, p * 1000),
)
const catalog = () => sql('SELECT * FROM products ORDER BY id').all()
function check(ok, msg = 'Thông tin không hợp lệ') {
  if (!ok) throw new Error(msg)
}
function transaction(fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    fn()
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
function checkout(b, owner) {
  const { items, name, phone, address, token, coupon } = b
  check(typeof token === 'string' && /^[\da-f-]{36}$/.test(token))
  if (sql('SELECT id FROM orders WHERE owner=? AND token=?').get(owner, token))
    return
  check(
    [name, phone, address].every(
      (x) => typeof x === 'string' && x.trim() && x.length <= 250,
    ) &&
      /^0\d{9}$/.test(phone) &&
      name.length <= 80,
    'Kiểm tra lại thông tin giao hàng.',
  )
  const rows = catalog()
  check(
    Array.isArray(items) &&
      items.length === rows.length &&
      items.every((q) => Number.isInteger(q) && q >= 0) &&
      items.some(Boolean),
  )
  check(coupon === '' || coupon === 'LAMAY10')
  let total = 0
  for (const p of rows) {
    const q = items[p.id]
    check(
      q <= p.stock,
      p.name + ' chỉ còn ' + p.stock + ' hộp. Vui lòng sửa giỏ hàng.',
    )
    total += q * p.price
  }
  if (coupon) total = Math.round(total * 0.9)
  check(total === b.total, 'Giá đã thay đổi. Vui lòng tải lại trang.')
  const id = sql(
    'INSERT INTO orders(owner,token,name,phone,address,created,coupon,total) VALUES(?,?,?,?,?,?,?,?)',
  ).run(
    owner,
    token,
    name,
    phone,
    address,
    new Date().toISOString(),
    coupon,
    total,
  ).lastInsertRowid
  for (const p of rows)
    if (items[p.id]) {
      sql('INSERT INTO lines VALUES(?,?,?,?)').run(
        id,
        p.id,
        items[p.id],
        p.price,
      )
      sql('UPDATE products SET stock=stock-? WHERE id=?').run(items[p.id], p.id)
    }
}
function snapshot(admin, owner) {
  const orders = sql(
    'SELECT * FROM orders ' +
      (admin ? '' : 'WHERE owner=? ') +
      'ORDER BY id DESC',
  ).all(...(admin ? [] : [owner]))
  const lines = sql('SELECT * FROM lines WHERE sale=?')
  return {
    stock: catalog().map((p) => p.stock),
    logs: admin
      ? sql('SELECT * FROM adjustments ORDER BY id DESC').all()
      : undefined,
    orders: orders.map((o) => {
      const items = tea.map(() => 0)
      for (const l of lines.all(o.id)) items[l.product] = l.qty
      return {
        id: o.id,
        items,
        status: o.status,
        sum: o.total / 1000,
        date: new Date(o.created).toLocaleDateString('vi-VN', {
          timeZone: 'Asia/Ho_Chi_Minh',
        }),
        payment: 'COD',
        customer: admin
          ? { name: o.name, phone: o.phone, address: o.address }
          : undefined,
        token: admin ? undefined : o.token,
      }
    }),
  }
}
const session = require('./auth.cjs')(db, fs.readFileSync(key, 'utf8').trim())
const members = new Set([
  '/tai-khoan',
  '/don-hang',
  '/thanh-toan',
  '/dat-hang-thanh-cong',
])
const shopPages = new Set([
  '/',
  '/san-pham',
  '/tra',
  '/gio-hang',
  '/tim-kiem',
  '/chon-tra',
  '/ve-la-may',
  '/goc-tra',
  '/menu',
  ...members,
])
const port = Number(process.env.PORT || 8000)
http
  .createServer(async (req, res) => {
    const send = (code, body) => {
      res.statusCode = code
      res.end(JSON.stringify(body))
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    try {
      if (
        !['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)
      )
        return send(403, {})
      const url = req.url.split('?')[0]
      const admin = url === '/api/admin'
      const { user, handle, landing } = session(req, res, send)
      const authRoute = ['/api/login', '/api/register', '/api/logout'].includes(
        url,
      )
      if (!authRoute && !admin && url !== '/api/shop') {
        if (!user && members.has(url)) {
          res.writeHead(303, { Location: '/login.html' })
          return res.end()
        }
        const file = shopPages.has(url)
          ? 'index.html'
          : url === '/dang-ky'
            ? 'login.html'
            : url.slice(1)
        if (file.endsWith('.html')) {
          const target = landing === '/' ? 'index.html' : landing.slice(1)
          if (file !== target && !(file === 'index.html' && !user)) {
            res.writeHead(303, { Location: landing })
            return res.end()
          }
        }
        const types = {
          html: 'text/html; charset=utf-8',
          css: 'text/css',
          js: 'text/javascript',
          woff2: 'font/woff2',
          webp: 'image/webp',
        }
        if (
          !/^[a-zA-Z0-9-]+\.(html|js|css|webp|woff2)$/.test(file) ||
          !fs.existsSync(path.join(__dirname, 'dist', file))
        )
          return send(404, {})
        res.setHeader('Content-Type', types[file.split('.')[1]])
        const bytes = fs.readFileSync(path.join(__dirname, 'dist', file))
        return res.end(
          file === 'index.html'
            ? bytes
                .toString()
                .replaceAll('__USER_ID__', String(user?.id ?? 'guest'))
            : bytes,
        )
      }
      if (!authRoute) {
        if (
          !user &&
          !admin &&
          req.method === 'GET' &&
          req.headers['x-shop-user'] === 'guest'
        )
          return send(200, { stock: catalog().map((p) => p.stock), orders: [] })
        if (!user) return send(401, { error: 'Phiên đăng nhập đã hết hạn.' })
        if (user.role !== (admin ? 'admin' : 'customer'))
          return send(403, { error: 'Không có quyền truy cập.' })
        if (
          !admin &&
          req.headers['x-shop-user'] &&
          req.headers['x-shop-user'] !== String(user.id)
        )
          return send(403, { error: 'Tài khoản đã thay đổi.' })
      } else if (req.method !== 'POST') return send(405, {})
      const owner = 'user:' + user?.id
      if (req.method === 'POST') {
        check(
          req.headers.origin === 'http://' + req.headers.host &&
            req.headers['content-type'] === 'application/json',
        )
        let raw = ''
        req.setEncoding('utf8')
        for await (const part of req) {
          raw += part
          check(raw.length < 8192)
        }
        const b = JSON.parse(raw)
        if (authRoute) return handle(url, b)
        transaction(() => {
          if (!admin) return checkout(b, owner)
          if (b.action === 'advance') {
            check(
              [0, 1].includes(b.status) &&
                sql(
                  'UPDATE orders SET status=status+1 WHERE id=? AND status=?',
                ).run(b.id, b.status).changes,
              'Đơn đã thay đổi. Hãy tải lại.',
            )
          } else {
            const { i, old, quantity, note } = b
            check(
              b.action === 'stock' &&
                Number.isInteger(quantity) &&
                quantity >= 0 &&
                quantity <= 99999 &&
                typeof note === 'string' &&
                note.length <= 250,
            )
            check(
              sql('UPDATE products SET stock=? WHERE id=? AND stock=?').run(
                quantity,
                i,
                old,
              ).changes,
              'Kho đã thay đổi. Hãy tải lại.',
            )
            sql(
              'INSERT INTO adjustments(i,old,quantity,note,date) VALUES(?,?,?,?,?)',
            ).run(i, old, quantity, note, new Date().toLocaleString('vi-VN'))
          }
        })
      } else if (req.method !== 'GET') return send(405, {})
      send(200, { ...snapshot(admin, owner), login: user.login })
    } catch (e) {
      send(400, {
        error:
          e.constructor === Error && !e.code
            ? e.message
            : 'Không thể xử lý yêu cầu.',
      })
    }
  })
  .listen(port, '127.0.0.1', () =>
    console.log('http://127.0.0.1:' + port + ' | admin | ' + key),
  )
