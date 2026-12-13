// Ticket 2: selling the last units, and restoring stock on cancellation.
// data/db.json is only read, never written.
var test = require('node:test');
var assert = require('node:assert');
var fs = require('fs');
var path = require('path');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function db() {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8'));
}

test('the last sellable unit can be sold', function () {
  var products = db().products;
  assert.strictEqual(inventory.check(products, [{ id: 6, qty: 1 }]).ok, true);
  assert.strictEqual(inventory.check(products, [{ id: 11, qty: 1 }]).ok, true);
});

test('more than the sellable quantity is still refused', function () {
  var products = db().products;
  assert.strictEqual(inventory.check(products, [{ id: 6, qty: 2 }]).ok, false);
  assert.strictEqual(inventory.check(products, [{ id: 11, qty: 2 }]).ok, false);
  assert.strictEqual(inventory.check(products, [{ id: 10, qty: 1 }]).ok, false);
});

test('cancelling order 1007 puts its stock back and leaves reservations alone', function () {
  var data = db();
  var ghee = inventory.find(data.products, 6);
  var oil = inventory.find(data.products, 4);
  var before = [ghee.stock, ghee.reserved, oil.stock, oil.reserved];
  assert.strictEqual(orders.cancel(data, 1007).ok, true);
  assert.deepStrictEqual([ghee.stock, ghee.reserved, oil.stock, oil.reserved],
    [before[0] + 2, before[1], before[2] + 2, before[3]]);
});

test('cancelling twice does not add the stock twice', function () {
  var data = db();
  orders.cancel(data, 1007);
  var stock = inventory.find(data.products, 6).stock;
  assert.strictEqual(orders.cancel(data, 1007).ok, false);
  assert.strictEqual(inventory.find(data.products, 6).stock, stock);
});
