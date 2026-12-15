import * as React from 'react';
import { INVOICE_STORE, type InvoiceProps } from '@/components/orders/invoice/invoice-document';
import { INVOICE_IMAGE_ATTRIBUTE } from '@/lib/invoice-image';

/** 80mm thermal receipt with the same content as the A4 invoice, in one narrow column. */
export function ThermalReceipt({ view, store = INVOICE_STORE }: InvoiceProps): React.JSX.Element {
  return (
    <article
      className="receipt"
      aria-label={`Receipt ${view.invoiceNumber}`}
      {...{ [INVOICE_IMAGE_ATTRIBUTE]: view.orderNumber }}
    >
      <header className="receipt-center">
        <img className="receipt-logo" src="/logo/ruvlora-logo-primary.svg" alt={store.name} />
        <p className="receipt-small">{store.email}</p>
        {store.address ? <p className="receipt-small">{store.address}</p> : null}
      </header>

      <div className="receipt-rule" />
      <p className="receipt-title">Invoice</p>
      <div className="receipt-row">
        <span>Invoice</span>
        <span>{view.invoiceNumber}</span>
      </div>
      <div className="receipt-row">
        <span>Order ID</span>
        <span>{view.orderNumber}</span>
      </div>
      <div className="receipt-row">
        <span>Date</span>
        <span>{view.date}</span>
      </div>
      <div className="receipt-row">
        <span>Payment</span>
        <span>Cash on Delivery</span>
      </div>

      <div className="receipt-rule" />
      <p className="receipt-label">Bill to</p>
      <p className="receipt-strong">{view.billTo.name}</p>
      <p>{view.billTo.phone}</p>
      <p className="receipt-label">Ship to</p>
      {view.shipTo.map((line, i) => (
        <p key={i}>{line}</p>
      ))}
      {view.delivery ? <p className="receipt-small">Delivery: {view.delivery}</p> : null}

      <div className="receipt-rule" />
      <ul className="receipt-items">
        {view.lines.map((line) => (
          <li key={line.index}>
            <p className="receipt-strong">
              {line.isGift ? 'GIFT: ' : null}
              {line.productName}
            </p>
            <p className="receipt-small">{line.detail}</p>
            <div className="receipt-row">
              <span>
                {line.quantity} ×{' '}
                {line.originalUnitPrice ? (
                  <span className="receipt-strike">{line.originalUnitPrice}</span>
                ) : null}
                {line.unitPrice}
              </span>
              <span>{line.amount}</span>
            </div>
          </li>
        ))}
      </ul>

      <div className="receipt-rule" />
      <div className="receipt-row">
        <span>Subtotal</span>
        <span>{view.totals.subtotal}</span>
      </div>
      {view.totals.discount ? (
        <div className="receipt-row">
          <span>Discount</span>
          <span>{view.totals.discount}</span>
        </div>
      ) : null}
      <div className="receipt-row">
        <span>{view.totals.deliveryLabel}</span>
        <span>{view.totals.delivery}</span>
      </div>
      <div className="receipt-row receipt-total">
        <span>Total due</span>
        <span>{view.totals.total}</span>
      </div>

      <div className="receipt-rule" />
      <p className="receipt-strong">Please pay {view.totals.total} to the delivery person.</p>
      <p className="receipt-small receipt-gap">
        Returning the parcel? The return delivery fee must be paid to the courier service or to{' '}
        {store.name}.
      </p>

      {view.note ? (
        <>
          <p className="receipt-label">Note</p>
          <p className="receipt-pre">{view.note}</p>
        </>
      ) : null}

      <div className="receipt-rule" />
      <p className="receipt-center receipt-thanks">Thank you for choosing {store.name}.</p>
    </article>
  );
}
