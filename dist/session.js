async function signOut() {
  try {
    const response = await fetch('/api/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
    if (!response.ok) throw Error()
    sessionStorage.removeItem('adminMode')
    localStorage.setItem('lm-auth', crypto.randomUUID())
    location.replace('/')
  } catch {
    alert('Chưa đăng xuất được. Vui lòng kiểm tra kết nối và thử lại.')
  }
}
window.addEventListener('storage', (e) => {
  if (e.key === 'lm-auth') location.reload()
})
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})
