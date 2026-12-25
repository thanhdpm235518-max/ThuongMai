function samples() {
  let data = blank()
  data.stock = [48, 31, 7, 26, 35, 9, 14]
  for (let i = 29; i >= 0; i--)
    for (let j = 0; j < [9, 6, 8, 5, 7, 4, 5, 6, 3, 7][i % 10]; j++) {
      let id = data.orders.length + 1,
        items = tea.map(() => 0),
        k = [0, 1, 2, 0, 4, 3, 5, 0, 1, 6, 3, 1, 0][id % 13]
      items[k] = 1 + ((id * 7) % 3)
      let status = i === 0 && j >= 5 ? [1, 0, 1, 0][j - 5] : i === 1 && j > 3 ? 1 : 2
      data.orders.unshift({
        id,
        sum: tea[k][1] * items[k],
        items,
        date: day(i),
        payment: ['COD', 'VNPay', 'QR ngân hàng'][id % 3],
        status,
      })
    }
  return data
}
