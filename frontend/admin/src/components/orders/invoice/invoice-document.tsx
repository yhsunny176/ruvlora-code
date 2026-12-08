import * as React from 'react';
import type { InvoiceView } from '@/lib/invoice-format';
import { INVOICE_IMAGE_ATTRIBUTE } from '@/lib/invoice-image';

/** Store details printed on invoices (Settings page will replace the env var later). */
export const INVOICE_STORE = {
  name: 'Ruvlora',
  email: process.env.NEXT_PUBLIC_STORE_EMAIL?.trim() || 'ruvlora.official@gmail.com',
} as const;

/** The A4 invoice; styles live in `src/styles/print-invoice.css`. */
export function InvoiceDocument({ view }: { view: InvoiceView }): React.JSX.Element {
  return (
    <article
      className="invoice"
      aria-label={`Invoice ${view.invoiceNumber}`}
      {...{ [INVOICE_IMAGE_ATTRIBUTE]: view.orderNumber }}
    >
      <header className="invoice-top">
        <div>
          <img
            className="invoice-logo"
            src="/logo/ruvlora-logo-primary.svg"
            alt={INVOICE_STORE.name}
          />
          <p className="invoice-company">{INVOICE_STORE.email}</p>
        </div>
        <div className="invoice-title">
          <h1>Invoice</h1>
          <table className="invoice-meta">
            <tbody>
              <tr>
                <td>Invoice no.</td>
                <td>{view.invoiceNumber}</td>
              </tr>
              <tr>
                <td>Order ID</td>
                <td>{view.orderNumber}</td>
              </tr>
              <tr>
                <td>Order date</td>
                <td>{view.date}</td>
              </tr>
              <tr>
                <td>Payment</td>
                <td>Cash on Delivery</td>
              </tr>
            </tbody>
          </table>
        </div>
      </header>

      <div className="invoice-rule" />

      {/* What the customer looks for first: how much is in the parcel and what to pay. */}
      <section className="invoice-key" aria-label="Order summary">
        <div className="invoice-key-cell">
          <p className="invoice-label">Quantity</p>
          <p className="invoice-key-value">{view.quantity}</p>
        </div>
        <div className="invoice-key-cell">
          <p className="invoice-label">Order amount</p>
          <p className="invoice-key-value">{view.totals.orderAmount}</p>
        </div>
        <div className="invoice-key-cell">
          <p className="invoice-label">{view.totals.deliveryLabel}</p>
          <p className="invoice-key-value">{view.totals.delivery}</p>
        </div>
        <div className="invoice-key-pay">
          <p className="invoice-label">Amount to pay</p>
          <p className="invoice-key-amount">{view.totals.total}</p>
          <p className="invoice-key-note">Cash on Delivery</p>
        </div>
      </section>

      <section className="invoice-parties">
        <div>
          <p className="invoice-label">Bill to</p>
          <p className="invoice-strong">{view.billTo.name}</p>
          <p>{view.billTo.phone}</p>
          {view.billTo.email ? <p className="invoice-muted">{view.billTo.email}</p> : null}
        </div>
        <div>
          <p className="invoice-label">Ship to</p>
          {view.shipTo.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
        <div>
          <p className="invoice-label">Delivery</p>
          <p>{view.delivery ?? '—'}</p>
        </div>
      </section>

      <table className="invoice-items">
        <thead>
          <tr>
            <th className="idx">#</th>
            <th>Item</th>
            <th className="num">Qty</th>
            <th className="num">Unit price</th>
            <th className="num">Amount</th>
          </tr>
        </thead>
        <tbody>
          {view.lines.map((line) => (
            <tr key={line.index}>
              <td className="idx">{line.index}</td>
              <td>
                <div className="invoice-item">
                  <span className="invoice-thumb">
                    {line.image ? (
                      <img className="invoice-thumb-img" src={line.image} alt="" />
                    ) : null}
                  </span>
                  <div>
                    <div className="invoice-product">{line.productName}</div>
                    <div className="invoice-sub">{line.detail}</div>
                  </div>
                </div>
              </td>
              <td className="num invoice-qty">{line.quantity}</td>
              <td className="num">
                {line.originalUnitPrice ? (
                  <span className="invoice-strike">{line.originalUnitPrice}</span>
                ) : null}
                {line.unitPrice}
              </td>
              <td className="num invoice-amount">{line.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="invoice-summary">
        <div className="invoice-pay">
          <p className="invoice-pay-amount">
            Please pay {view.totals.total} to the delivery person.
          </p>
          <p className="invoice-return-note">
            Returning the parcel? The return delivery fee must be paid to the courier service or to{' '}
            {INVOICE_STORE.name}.
          </p>
        </div>
        <table className="invoice-totals">
          <tbody>
            <tr>
              <td>Subtotal</td>
              <td>{view.totals.subtotal}</td>
            </tr>
            {view.totals.discount ? (
              <tr>
                <td>Discount</td>
                <td>{view.totals.discount}</td>
              </tr>
            ) : null}
            <tr>
              <td>{view.totals.deliveryLabel}</td>
              <td>{view.totals.delivery}</td>
            </tr>
            <tr className="grand">
              <td>Total due</td>
              <td>{view.totals.total}</td>
            </tr>
          </tbody>
        </table>
      </section>

      {view.note ? (
        <section className="invoice-note">
          <p className="invoice-label">Note</p>
          <p>{view.note}</p>
        </section>
      ) : null}

      <footer className="invoice-foot">
        <div className="invoice-foot-main">
          <p className="invoice-thanks">Thank you for choosing {INVOICE_STORE.name}.</p>
          <img
            className="invoice-watermark"
            src="/logo/ruvlora-watermark.webp"
            alt=""
            aria-hidden
          />
        </div>
        <div className="invoice-foot-row">
          <span>Questions about your order? {INVOICE_STORE.email}</span>
          <span>
            {view.invoiceNumber} · Order {view.orderNumber}
          </span>
        </div>
      </footer>
    </article>
  );
}
