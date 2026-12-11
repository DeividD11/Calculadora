import test from 'node:test';
import assert from 'node:assert/strict';
import {
  expressionDisplayPositionToRaw,
  expressionRawPositionToDisplay,
  formatExpression,
  formatExpressionWithMap,
} from '../../src/utils/format.js';

test('expression formats thousands without changing operators, decimals, or function names', () => {
  assert.equal(formatExpression('12345+67890.12345'), '12 345+67 890.12345');
  assert.equal(formatExpression('sqrt(1234567)+log(1000000)'), 'sqrt(1 234 567)+log(1 000 000)');
  assert.equal(formatExpression('sin(30)+1e+10'), 'sin(30)+1e+10');
  assert.equal(formatExpression('0.123456+(.5*10000)'), '0.123456+(.5*10 000)');
});

test('formatted expression cursor mapping ignores inserted grouping spaces', () => {
  const raw = '123456+7890';
  const { formatted, rawToDisplay } = formatExpressionWithMap(raw);
  assert.equal(formatted, '123 456+7 890');
  assert.equal(rawToDisplay[3], 4);
  assert.equal(expressionRawPositionToDisplay(raw, 3), 4);
  assert.equal(expressionDisplayPositionToRaw(formatted, 4), 3);
  assert.equal(expressionDisplayPositionToRaw(formatted, 5), 4);
  assert.equal(expressionDisplayPositionToRaw(formatted, formatted.length), raw.length);
});
