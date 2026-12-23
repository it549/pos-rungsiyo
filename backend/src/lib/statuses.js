// The status vocabularies stored in the database, in one place. The writers
// (routes, sync, checkout) and the readers (filters, the web UI's columns)
// must agree on these strings.

const PURCHASE_ORDER_STATUS = { DRAFT: 'DRAFT', SENT: 'SENT', RECEIVED: 'RECEIVED', CANCELLED: 'CANCELLED' };
const PURCHASE_ORDER_STATUSES = Object.values(PURCHASE_ORDER_STATUS);
// A purchase order that can no longer be received or cancelled.
const isPurchaseOrderClosed = (status) => status === PURCHASE_ORDER_STATUS.RECEIVED || status === PURCHASE_ORDER_STATUS.CANCELLED;

module.exports = {
  PURCHASE_ORDER_STATUS, PURCHASE_ORDER_STATUSES, isPurchaseOrderClosed,
};
