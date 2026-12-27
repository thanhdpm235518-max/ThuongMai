const el = (s) => document.querySelector(s)
const password = el('#password'),
  login = el('#login'),
  error = el('#error'),
  submit = el('#submit')
let register = false
function reveal(visible) {
  password.type = visible ? 'text' : 'password'
  el('#eye').setAttribute(
    'aria-label',
    visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu',
  )
  el('#slash').setAttribute('visibility', visible ? 'visible' : 'hidden')
}
el('#eye').onclick = () => reveal(password.type === 'password')
el('#toggle').onclick = () => location.assign(register ? '/login.html' : '/dang-ky')
function registrationForm() {
  register = !register
  history.replaceState(null, '', register ? '/dang-ky' : '/login.html')
  el('h1').textContent = submit.textContent = register ? 'Đăng ký' : 'Đăng nhập'
  document.title = submit.textContent + ' | Lá Mây'
  el('#intro').textContent = register
    ? 'Tạo tài khoản khách hàng để mua trà và theo dõi đơn.'
    : 'Chào bạn, mời bạn trở lại với Lá Mây.'
  el('label').textContent = register ? 'Email' : 'Email hoặc tên đăng nhập'
  login.type = register ? 'email' : 'text'
  login.placeholder = register
    ? 'ban@example.com'
    : 'Nhập email hoặc tên đăng nhập'
  password.value = error.textContent = ''
  password.minLength = register ? 8 : 1
  password.autocomplete = register ? 'new-password' : 'current-password'
  password.placeholder = register ? 'Tối thiểu 8 ký tự' : 'Nhập mật khẩu'
  el('.switch span').textContent = register
    ? 'Đã có tài khoản?'
    : 'Chưa có tài khoản?'
  el('#toggle').textContent = register ? 'Đăng nhập' : 'Đăng ký ngay'
  reveal(false)
  login.focus()
}
el('form').onsubmit = async (e) => {
  e.preventDefault()
  if (submit.disabled) return
  error.textContent = ''
  submit.disabled = el('#toggle').disabled = true
  try {
    const response = await fetch(register ? '/api/register' : '/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: login.value, password: password.value }),
    })
    const result = await response.json()
    if (response.ok) {
      localStorage.setItem('lm-auth', crypto.randomUUID())
      location.replace(result.next)
      return
    }
    error.textContent = result.error
  } catch {
    error.textContent = 'Không kết nối được với cửa hàng. Vui lòng thử lại.'
  }
  submit.disabled = el('#toggle').disabled = false
}

if (
  location.pathname === '/dang-ky' ||
  new URLSearchParams(location.search).has('register')
)
  registrationForm()
