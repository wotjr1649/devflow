function exportOrders(orders) {
  return orders.map(o => [o.id, o.total].join(',')).join('\n')
}
module.exports = { exportOrders }
