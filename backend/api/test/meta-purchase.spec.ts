import { createHash } from 'node:crypto';
import {
  buildPurchaseEvent,
  metaPhone,
  type PurchaseOrder,
} from '../src/modules/orders/meta-purchase.service';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

const order: PurchaseOrder = {
  orderNumber: 'RL-20261215-ABCD',
  customerId: 'cust-1',
  customerName: '  Rahim  Uddin Khan ',
  customerPhone: '01712-345678',
  customerEmail: ' Rahim@Example.COM ',
  deliveryCity: 'Dhanmondi',
  totalAmount: '5880.00',
  items: [
    { variantId: 'v1', quantity: 2, unitPrice: '2900.00' },
    { variantId: 'v2', quantity: 1, unitPrice: '0.00' },
  ],
};

describe('buildPurchaseEvent', () => {
  it('uses DB totals, variant ids and the deterministic event_id', () => {
    const e = buildPurchaseEvent(order, {}, 1_700_000_000, 'http://localhost:3000');
    expect(e.event_name).toBe('Purchase');
    expect(e.event_id).toBe('purchase_RL-20261215-ABCD');
    expect(e.event_time).toBe(1_700_000_000);
    expect(e.action_source).toBe('website');
    expect(e.event_source_url).toBe('http://localhost:3000/checkout');
    expect(e.custom_data).toEqual({
      currency: 'BDT',
      value: 5880,
      content_type: 'product',
      content_ids: ['v1', 'v2'],
      contents: [
        { id: 'v1', quantity: 2, item_price: 2900 },
        { id: 'v2', quantity: 1, item_price: 0 },
      ],
      num_items: 3,
      order_id: 'RL-20261215-ABCD',
    });
  });

  it('hashes normalized PII and keeps request signals raw', () => {
    const e = buildPurchaseEvent(
      order,
      {
        ip: '203.0.113.9',
        userAgent: 'Mozilla/5.0',
        cookie: 'a=1; _fbp=fb.1.1.2; _fbc=fb.1.1.abc',
        referer: 'https://ruvlora.com/checkout?x=1',
      },
      1,
      'https://ruvlora.com',
    );
    expect(e.event_source_url).toBe('https://ruvlora.com/checkout?x=1');
    expect(e.user_data).toEqual({
      em: sha('rahim@example.com'),
      ph: sha('8801712345678'),
      fn: sha('rahim'),
      ln: sha('khan'),
      ct: sha('dhanmondi'),
      country: sha('bd'),
      external_id: sha('cust-1'),
      client_ip_address: '203.0.113.9',
      client_user_agent: 'Mozilla/5.0',
      fbp: 'fb.1.1.2',
      fbc: 'fb.1.1.abc',
    });
  });

  it('omits missing email, single-word last name and loopback IP', () => {
    const e = buildPurchaseEvent(
      { ...order, customerEmail: null, customerName: 'Rahim' },
      { ip: '127.0.0.1', referer: 'https://evil.example/checkout' },
      1,
      'https://ruvlora.com',
    );
    expect(e.user_data).not.toHaveProperty('em');
    expect(e.user_data).not.toHaveProperty('ln');
    expect(e.user_data).not.toHaveProperty('client_ip_address');
    expect(e.user_data.fn).toBe(sha('rahim'));
    // A referer from another site is not trusted as the source URL.
    expect(e.event_source_url).toBe('https://ruvlora.com/checkout');
  });
});

describe('metaPhone', () => {
  it.each([
    ['01712345678', '8801712345678'],
    ['+880 1712-345678', '8801712345678'],
    ['8801712345678', '8801712345678'],
    ['1712345678', '8801712345678'],
  ])('%s -> %s', (input, out) => expect(metaPhone(input)).toBe(out));
});
