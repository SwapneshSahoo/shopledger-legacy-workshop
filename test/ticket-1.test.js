// Ticket 1: the printed invoice must match what checkout billed.
// data/db.json is only read, never written.
var test = require('node:test');
var assert = require('node:assert');
var fs = require('fs');
var path = require('path');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var reports = require('../lib/reports');

function db() {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8'));
}

function order(id) {
  return db().orders.find(function (o) { return o.id === id; });
}

test('every stored order matches its invoice in discount, GST and total', function () {
  db().orders.forEach(function (o) {
    var calc = invoice.computeInvoiceFigures(o);
    assert.deepStrictEqual([calc.discount, calc.tax, calc.total], [o.discount, o.tax, o.total], 'order ' + o.id);
  });
  assert.strictEqual(reports.getGstReconciliation(db()).mismatchCount, 0);
});

test('examples from the ticket', function () {
  var a = invoice.computeInvoiceFigures(order(1002));
  assert.deepStrictEqual([a.discount, a.tax, a.total], [102, 45.9, 963.9]);
  var b = invoice.computeInvoiceFigures(order(1004));
  assert.deepStrictEqual([b.discount, b.tax, b.total], [150, 104.5, 2194.5]);
});

test('CGST and SGST add up to the GST total', function () {
  db().orders.forEach(function (o) {
    var calc = invoice.computeInvoiceFigures(o);
    assert.strictEqual(pricing.round2(calc.cgst + calc.sgst), calc.tax);
    assert.strictEqual(pricing.round2(calc.subtotal - calc.discount), calc.taxable);
  });
});

test('an old invoice keeps its billed discount after the coupon is switched off', function () {
  var o = order(1002);
  o.coupon = 'DIWALI20';
  assert.strictEqual(invoice.computeInvoiceFigures(o).discount, 102);
  assert.strictEqual(invoice.computeInvoiceFigures(o).total, 963.9);
});

test('the printed page shows the billed total and no mismatch notice', function () {
  var html = invoice.render(order(1002));
  assert.ok(html.indexOf('963.90') !== -1);
  assert.ok(html.indexOf('Reconciliation Notice') === -1);
});
