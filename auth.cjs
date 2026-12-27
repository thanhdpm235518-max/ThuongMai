const {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} = require('node:crypto')
const random = () => randomBytes(32).toString('hex')
const digest = (value) => createHash('sha256').update(value).digest('hex')
const hash = (password, salt) => scryptSync(password, salt, 64)
module.exports = function (db, adminPassword) {
  db.exec(`
CREATE TABLE IF NOT EXISTS users(
 id INTEGER PRIMARY KEY, login TEXT UNIQUE NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('admin','customer')),
 salt TEXT NOT NULL, password BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions(
 digest TEXT PRIMARY KEY, user INTEGER REFERENCES users(id), expires INTEGER NOT NULL
);`)
  const sql = (q) => db.prepare(q)
  const find = sql('SELECT * FROM users WHERE login=?')
  const insert = sql(
    'INSERT INTO users(login,role,salt,password) VALUES(?,?,?,?)',
  )
  const admin = find.get('admin')
  if (!adminPassword) throw Error('Thiếu mật khẩu quản trị')
  if (
    !admin ||
    !timingSafeEqual(admin.password, hash(adminPassword, admin.salt))
  ) {
    const salt = random()
    if (admin) {
      sql('DELETE FROM sessions WHERE user=?').run(admin.id)
      sql('UPDATE users SET salt=?,password=? WHERE id=?').run(
        salt,
        hash(adminPassword, salt),
        admin.id,
      )
    } else insert.run('admin', 'admin', salt, hash(adminPassword, salt))
  }
  let tries = 0,
    until = 0
  return function (req, res, send) {
    const token = req.headers.cookie?.match(
      /(?:^|; *)lm_session=([a-f0-9]{64})(?:;|$)/,
    )?.[1]
    const key = digest(token || '')
    const user = sql(
      'SELECT id,role,login FROM users JOIN sessions ON users.id=sessions.user WHERE digest=? AND expires>?',
    ).get(key, Date.now())
    const cookie = (value, seconds) =>
      res.setHeader(
        'Set-Cookie',
        'lm_session=' +
          value +
          '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' +
          seconds,
      )
    const home = (u) => (u.role === 'admin' ? '/admin.html' : '/')
    function handle(url, b) {
      if (url === '/api/logout') {
        sql('DELETE FROM sessions WHERE digest=?').run(key)
        cookie('', 0)
        return send(200, { next: '/login.html' })
      }
      if (Date.now() > until) {
        until = Date.now() + 60000
        tries = 0
      }
      if (++tries > 20)
        return send(429, { error: 'Quá nhiều lần thử. Vui lòng đợi một phút.' })
      const login = String(b.login || '')
        .trim()
        .toLowerCase()
      const password = b.password
      if (
        typeof password !== 'string' ||
        !password ||
        password.length > 128 ||
        login.length > 128
      )
        return send(400, { error: 'Kiểm tra lại tài khoản và mật khẩu.' })
      let row = find.get(login)
      if (url === '/api/register') {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login) || password.length < 8)
          return send(400, {
            error: 'Nhập email hợp lệ và mật khẩu từ 8 ký tự.',
          })
        if (row) return send(409, { error: 'Email này đã được đăng ký.' })
        const salt = random()
        insert.run(login, 'customer', salt, hash(password, salt))
        row = find.get(login)
      } else {
        const candidate = hash(password, row?.salt || random())
        if (!row || !timingSafeEqual(row.password, candidate))
          return send(401, { error: 'Tài khoản hoặc mật khẩu chưa đúng.' })
      }
      const value = random(),
        seconds = row.role === 'admin' ? 28800 : 604800
      sql('DELETE FROM sessions WHERE digest=? OR expires<=?').run(
        key,
        Date.now(),
      )
      sql('INSERT INTO sessions VALUES(?,?,?)').run(
        digest(value),
        row.id,
        Date.now() + seconds * 1000,
      )
      cookie(value, seconds)
      return send(200, { next: home(row) })
    }
    return { user, handle, landing: user ? home(user) : '/login.html' }
  }
}
