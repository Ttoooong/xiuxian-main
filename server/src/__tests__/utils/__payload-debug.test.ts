import { SQL_INJECTION_PAYLOADS, containsSqlInjection } from '../../utils/sql-safety';

test('debug payloads', () => {
  for (const p of SQL_INJECTION_PAYLOADS) {
    // eslint-disable-next-line no-console
    console.log(containsSqlInjection(p) ? 'OK  ' : 'MISS', '|', JSON.stringify(p));
  }
  expect(true).toBe(true);
});