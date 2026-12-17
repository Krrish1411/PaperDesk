import { describe, expect, it } from 'vitest';
import { parseCsvTable, runCsvSql, runMultiTableSql } from '../src/lib/csvSqlEngine';
import { neutralizeCsvRows } from '../src/lib/csvSafe';

const ORDERS_CSV = `order_id,customer_id,city,amount,status
101,C1,"Mumbai, India",4500,Paid
102,C2,"Delhi, NCR",1200,Pending
103,C1,"Mumbai, India",3500,Paid
104,C3,"Bengaluru, KA",8900,Paid
105,C4,"Pune, MH",,Cancelled`;

const CUSTOMERS_CSV = `id,name,tier
C1,Aarav Mehta,Gold
C2,Diya Patel,Silver
C3,Rohan Iyer,Gold`;

describe('Phase C — In-Browser SQL Big-Data Studio Engine', () => {
  it('parses quoted commas cleanly and evaluates compound AND/OR/IN/LIKE/IS NULL WHERE predicates', () => {
    const res = runCsvSql(
      ORDERS_CSV,
      `SELECT order_id, city, amount FROM orders
       WHERE (city LIKE '%Mumbai%' OR status IN ('Pending')) AND amount IS NOT NULL
       ORDER BY amount DESC`,
    );

    expect(res.headers).toEqual(['order_id', 'city', 'amount']);
    expect(res.rows).toEqual([
      ['101', 'Mumbai, India', '4500'],
      ['103', 'Mumbai, India', '3500'],
      ['102', 'Delhi, NCR', '1200'],
    ]);
    expect(res.rowCount).toBe(3);
    expect(res.durationMs).toBeGreaterThan(0);

    const nullsOnly = runCsvSql(ORDERS_CSV, 'SELECT order_id FROM orders WHERE amount IS NULL');
    expect(nullsOnly.rows).toEqual([['105']]);
  });

  it('executes INNER JOIN and LEFT JOIN across multiple tables with GROUP BY, HAVING, ORDER BY, LIMIT/OFFSET', () => {
    const orders = parseCsvTable(ORDERS_CSV);
    const customers = parseCsvTable(CUSTOMERS_CSV);

    // LEFT JOIN keeps C4 (no matching customer)
    const left = runMultiTableSql(
      { orders, customers },
      `SELECT o.order_id, c.name, o.amount
       FROM orders o
       LEFT JOIN customers c ON o.customer_id = c.id
       ORDER BY o.order_id ASC`,
    );
    expect(left.rowCount).toBe(5);
    expect(left.rows[4]).toEqual(['105', '', '']);

    // INNER JOIN + GROUP BY + HAVING + numeric ORDER BY + LIMIT + OFFSET
    const grouped = runMultiTableSql(
      { orders, customers },
      `SELECT c.tier, COUNT(*) AS orders_count, SUM(o.amount) AS revenue, AVG(o.amount) AS avg_amt
       FROM orders o
       INNER JOIN customers c ON o.customer_id = c.id
       WHERE o.status = 'Paid'
       GROUP BY c.tier
       HAVING SUM(o.amount) > 5000
       ORDER BY revenue DESC
       LIMIT 1 OFFSET 0`,
    );
    expect(grouped.headers).toEqual(['tier', 'orders_count', 'revenue', 'avg_amt']);
    expect(grouped.rows).toEqual([['Gold', '3', '16900', '5633.3333']]);
  });

  it('supports SELECT DISTINCT and throws descriptive errors on invalid SQL', () => {
    const dist = runCsvSql(ORDERS_CSV, 'SELECT DISTINCT status FROM orders ORDER BY status ASC');
    expect(dist.rows).toEqual([['Cancelled'], ['Paid'], ['Pending']]);

    expect(() => runMultiTableSql({ orders: parseCsvTable(ORDERS_CSV) }, 'SELECT * FROM missing_tbl')).toThrow(
      /Unknown table/i,
    );
    expect(() => runMultiTableSql({ orders: parseCsvTable(ORDERS_CSV) }, 'INVALID SQL')).toThrow(
      /SELECT/i,
    );
  });

  it('neutralizes spreadsheet formula prefixes in exported CSV rows', () => {
    const safe = neutralizeCsvRows([['=SUM(A1:A5)', '+cmd|calc', 'Normal Text']]);
    expect(safe).toEqual([["'=SUM(A1:A5)", "'+cmd|calc", 'Normal Text']]);
  });
});
