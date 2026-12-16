import { Printer, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export type ReceiptProduct = {
  id: number;
  label: string;
  description?: string;
  productUrl?: string;
  measurementUnit?: string;
  measurementValue?: string;
};

export type ReceiptListedOrder = {
  id: number;
  productName: string | null;
  product: ReceiptProduct | null;
  quantity: number;
  amount: string;
  notes: string | null;
  customizations?: {
    id: number;
    additionalPrice?: string | number;
    customizationOption?: { name?: string };
  }[];
};

export type ReceiptPayment = {
  id: number;
  amount: string;
  method: string;
  status: string;
  createdAt: string;
};

export type ReceiptOrder = {
  id: number;
  customer: {
    id: number;
    fullName: string;
    phone: string;
    flatNo?: string;
    floorNo?: string;
    address?: string;
  };
  vendor?: {
    id?: number;
    businessName?: string;
    ownerName?: string;
    name?: string;
  } | null;
  community?: {
    id: number;
    name: string;
    address?: string;
  } | null;
  createdAt: string;
  completedAt?: string | null;
  orderStatus: string;
  paymentStatus: string;
  deliveryDate?: string | null;
  grandTotal: string;
  listedOrders: ReceiptListedOrder[];
  payments: ReceiptPayment[];
  phone?: string;
  flatNo?: string;
  floorNo?: string;
  address?: string;
  deliverySlot?: {
    id: number;
    date?: string;
    startTime: string;
    endTime: string;
  } | null;
  vendorSubscriptionPlan?: {
    id: number;
    label: string;
  } | null;
};

interface OrderReceiptDialogProps {
  order: ReceiptOrder | null;
  open: boolean;
  onClose: () => void;
}

const escapeHtml = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const formatDateTime = (iso?: string | null): string => {
  if (!iso) return "N/A";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "N/A";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDateOnly = (iso?: string | null): string => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatCurrency = (val: string | number | undefined): string => {
  const num = typeof val === "number" ? val : parseFloat(String(val ?? 0));
  return `₹${(Number.isFinite(num) ? num : 0).toFixed(2)}`;
};

const getFormattedAddress = (order: ReceiptOrder): string => {
  const flat = order.flatNo || order.customer?.flatNo;
  const floor = order.floorNo || order.customer?.floorNo;
  const addr = order.address || order.customer?.address;

  return (
    [
      flat ? `Flat/House No: ${flat}` : null,
      floor ? `Floor No: ${floor}` : null,
      addr || null,
    ]
      .filter(Boolean)
      .join(", ") || "No address provided"
  );
};

const getDeliverySlotText = (order: ReceiptOrder): string => {
  if (!order.deliverySlot) return "Anytime";
  const timeRange = `${order.deliverySlot.startTime} - ${order.deliverySlot.endTime}`;
  const slotDate = formatDateOnly(order.deliverySlot.date || order.deliveryDate);
  return slotDate ? `${slotDate}, ${timeRange}` : timeRange;
};

export function OrderReceiptDialog({ order, open, onClose }: OrderReceiptDialogProps) {
  if (!order) return null;

  const customerName = order.customer?.fullName || "N/A";
  const mobileNo = order.phone || order.customer?.phone || "N/A";
  const address = getFormattedAddress(order);
  const communityName = order.community?.name || "N/A";
  const orderType = order.vendorSubscriptionPlan?.label || "One-time Order";
  const deliverySlot = getDeliverySlotText(order);
  const orderDate = formatDateTime(order.createdAt);
  const vendorName =
    order.vendor?.businessName || order.vendor?.ownerName || order.vendor?.name || "";
  const grandTotal = formatCurrency(order.grandTotal);
  const logoUrl = `${window.location.origin}/images/logo.png`;

  const handlePrint = () => {
    const itemsHtml = order.listedOrders
      .map((item) => {
        const unitPrice = parseFloat(item.amount) || 0;
        const qty = item.quantity || 1;
        const lineTotal = unitPrice * qty;
        const name = item.productName || item.product?.label || "Unnamed Item";

        const custHtml =
          item.customizations && item.customizations.length > 0
            ? `<div class="sub-line">${item.customizations
                .map(
                  (c) =>
                    `+ ${escapeHtml(c.customizationOption?.name || "Option")} (${formatCurrency(c.additionalPrice)})`
                )
                .join("<br/>")}</div>`
            : "";

        const notesHtml = item.notes
          ? `<div class="sub-line">Note: ${escapeHtml(item.notes)}</div>`
          : "";

        return `
          <tr>
            <td>
              <div class="item-name">${escapeHtml(name)}</div>
              ${custHtml}
              ${notesHtml}
            </td>
            <td class="num">${qty}</td>
            <td class="num">${formatCurrency(unitPrice)}</td>
            <td class="num bold">${formatCurrency(lineTotal)}</td>
          </tr>
        `;
      })
      .join("");

    const paymentsHtml =
      order.payments && order.payments.length > 0
        ? order.payments
            .map(
              (p) => `
              <div class="payment-card">
                <div class="kv-row">
                  <span>Method</span>
                  <strong>${escapeHtml(p.method || "N/A")}</strong>
                </div>
                <div class="kv-row">
                  <span>Status</span>
                  <strong>${escapeHtml(p.status || "N/A")}</strong>
                </div>
                <div class="kv-row">
                  <span>Amount</span>
                  <strong>${formatCurrency(p.amount)}</strong>
                </div>
                ${
                  p.createdAt
                    ? `<div class="kv-row"><span>Date</span><span>${escapeHtml(formatDateTime(p.createdAt))}</span></div>`
                    : ""
                }
              </div>
            `
            )
            .join("")
        : `<div class="muted">No payments recorded</div>`;

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Freshwayz Receipt - Order #${order.id}</title>
  <style>
    @page { size: auto; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #111827;
      margin: 0;
      padding: 16px;
      background: #ffffff;
    }
    .receipt {
      max-width: 460px;
      margin: 0 auto;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 24px;
    }
    .header {
      text-align: center;
      padding-bottom: 14px;
    }
    .logo {
      max-height: 52px;
      width: auto;
      object-fit: contain;
      margin-bottom: 6px;
    }
    .receipt-title {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #059669;
      margin: 4px 0 2px;
    }
    .order-id {
      font-size: 18px;
      font-weight: 700;
      margin: 0;
    }
    .divider {
      border: 0;
      border-top: 1px dashed #d1d5db;
      margin: 14px 0;
    }
    .section-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #6b7280;
      margin-bottom: 8px;
    }
    .kv-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      font-size: 13px;
      line-height: 1.5;
      margin-bottom: 4px;
    }
    .kv-row span:first-child {
      color: #6b7280;
      flex-shrink: 0;
    }
    .kv-row .val {
      text-align: right;
      font-weight: 600;
      color: #111827;
      word-break: break-word;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th {
      text-align: left;
      font-size: 11px;
      text-transform: uppercase;
      color: #6b7280;
      border-bottom: 1px solid #e5e7eb;
      padding: 6px 4px;
    }
    th.num, td.num {
      text-align: right;
      white-space: nowrap;
    }
    td {
      padding: 8px 4px;
      vertical-align: top;
      border-bottom: 1px solid #f3f4f6;
    }
    .item-name {
      font-weight: 600;
    }
    .sub-line {
      font-size: 11px;
      color: #6b7280;
      margin-top: 2px;
    }
    .bold { font-weight: 700; }
    .payment-card {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 8px 10px;
      margin-top: 6px;
    }
    .muted {
      font-size: 12px;
      color: #6b7280;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 17px;
      font-weight: 700;
      padding-top: 4px;
    }
    .footer {
      text-align: center;
      margin-top: 16px;
      font-size: 11px;
      color: #6b7280;
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <img src="${escapeHtml(logoUrl)}" alt="Freshwayz" class="logo" onerror="this.style.display='none'" />
      <div class="receipt-title">Order Receipt</div>
      <p class="order-id">Order #${order.id}</p>
    </div>

    <hr class="divider" />

    <div class="section-title">Order Info</div>
    <div class="kv-row"><span>Date of Order</span><span class="val">${escapeHtml(orderDate)}</span></div>
    <div class="kv-row"><span>Order Type</span><span class="val">${escapeHtml(orderType)}</span></div>
    <div class="kv-row"><span>Delivery Slot</span><span class="val">${escapeHtml(deliverySlot)}</span></div>
    <div class="kv-row"><span>Order Status</span><span class="val">${escapeHtml(order.orderStatus)}</span></div>
    ${vendorName ? `<div class="kv-row"><span>Vendor</span><span class="val">${escapeHtml(vendorName)}</span></div>` : ""}

    <hr class="divider" />

    <div class="section-title">Customer & Delivery</div>
    <div class="kv-row"><span>Customer Name</span><span class="val">${escapeHtml(customerName)}</span></div>
    <div class="kv-row"><span>Mobile No</span><span class="val">${escapeHtml(mobileNo)}</span></div>
    <div class="kv-row"><span>Community</span><span class="val">${escapeHtml(communityName)}</span></div>
    <div class="kv-row"><span>Address</span><span class="val">${escapeHtml(address)}</span></div>

    <hr class="divider" />

    <div class="section-title">Items</div>
    <table>
      <thead>
        <tr>
          <th>Item</th>
          <th class="num">Qty</th>
          <th class="num">Rate</th>
          <th class="num">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>

    <hr class="divider" />

    <div class="section-title">Payment Details</div>
    <div class="kv-row"><span>Payment Status</span><span class="val">${escapeHtml(order.paymentStatus)}</span></div>
    ${paymentsHtml}

    <hr class="divider" />

    <div class="total-row">
      <span>Grand Total</span>
      <span>${grandTotal}</span>
    </div>

    <div class="footer">
      Thank you for ordering with Freshwayz!
    </div>
  </div>
</body>
</html>`;

    // Render into an isolated hidden iframe so printing excludes the app sidebar/modals and never clips long orders.
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }

    let printed = false;
    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1000);
    };

    iframe.onload = () => {
      setTimeout(triggerPrint, 150);
    };

    doc.open();
    doc.write(html);
    doc.close();

    // Fallback in case onload does not fire in some browsers
    setTimeout(triggerPrint, 600);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle className="sr-only">Order Receipt #{order.id}</DialogTitle>
          <DialogDescription className="sr-only">
            Printable receipt for order #{order.id}
          </DialogDescription>
        </DialogHeader>

        {/* RECEIPT PREVIEW */}
        <div className="border border-gray-200 rounded-xl p-6 bg-white text-gray-900 shadow-sm">
          {/* Header with Freshwayz Logo */}
          <div className="text-center pb-4">
            <img
              src="/images/logo.png"
              alt="Freshwayz"
              className="h-12 w-auto mx-auto object-contain mb-2"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
              Order Receipt
            </p>
            <h3 className="text-lg font-bold text-gray-900 mt-0.5">
              Order #{order.id}
            </h3>
          </div>

          <hr className="border-dashed border-gray-300 my-3" />

          {/* Order Info */}
          <div className="space-y-1.5 text-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
              Order Info
            </p>
            <div className="flex justify-between gap-4">
              <span className="text-gray-500 shrink-0">Date of Order</span>
              <span className="font-semibold text-right">{orderDate}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-gray-500 shrink-0">Order Type</span>
              <span className="font-semibold text-right">{orderType}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-gray-500 shrink-0">Delivery Slot</span>
              <span className="font-semibold text-right">{deliverySlot}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-gray-500 shrink-0">Order Status</span>
              <span className="font-semibold text-right">{order.orderStatus}</span>
            </div>
            {vendorName && (
              <div className="flex justify-between gap-4">
                <span className="text-gray-500 shrink-0">Vendor</span>
                <span className="font-semibold text-right">{vendorName}</span>
              </div>
            )}
          </div>

          <hr className="border-dashed border-gray-300 my-3" />

          {/* Customer & Delivery Details */}
          <div className="space-y-1.5 text-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
              Customer & Delivery
            </p>
            <div className="flex justify-between gap-4">
              <span className="text-gray-500 shrink-0">Customer Name</span>
              <span className="font-semibold text-right">{customerName}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-gray-500 shrink-0">Mobile No</span>
              <span className="font-semibold text-right">{mobileNo}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-gray-500 shrink-0">Community</span>
              <span className="font-semibold text-right">{communityName}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-gray-500 shrink-0">Address</span>
              <span className="font-semibold text-right max-w-[65%] break-words">
                {address}
              </span>
            </div>
          </div>

          <hr className="border-dashed border-gray-300 my-3" />

          {/* Items Table */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
              Items
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
                    <th className="text-left py-1.5 pr-2 font-semibold">Item</th>
                    <th className="text-right py-1.5 px-2 font-semibold">Qty</th>
                    <th className="text-right py-1.5 px-2 font-semibold">Rate</th>
                    <th className="text-right py-1.5 pl-2 font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {order.listedOrders.map((item) => {
                    const unitPrice = parseFloat(item.amount) || 0;
                    const qty = item.quantity || 1;
                    const lineTotal = unitPrice * qty;
                    return (
                      <tr key={item.id}>
                        <td className="py-2 pr-2 align-top">
                          <div className="font-medium text-gray-900">
                            {item.productName || item.product?.label || "Unnamed Item"}
                          </div>
                          {item.customizations && item.customizations.length > 0 && (
                            <div className="text-xs text-gray-500 mt-0.5 space-y-0.5">
                              {item.customizations.map((c) => (
                                <div key={c.id}>
                                  + {c.customizationOption?.name || "Option"} (
                                  {formatCurrency(c.additionalPrice)})
                                </div>
                              ))}
                            </div>
                          )}
                          {item.notes && (
                            <div className="text-xs text-gray-500 italic mt-0.5">
                              Note: {item.notes}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right align-top whitespace-nowrap">
                          {qty}
                        </td>
                        <td className="py-2 px-2 text-right align-top whitespace-nowrap">
                          {formatCurrency(unitPrice)}
                        </td>
                        <td className="py-2 pl-2 text-right align-top font-semibold whitespace-nowrap">
                          {formatCurrency(lineTotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <hr className="border-dashed border-gray-300 my-3" />

          {/* Payment Details */}
          <div className="space-y-2 text-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Payment Details
            </p>
            <div className="flex justify-between gap-4">
              <span className="text-gray-500">Payment Status</span>
              <span className="font-semibold">{order.paymentStatus}</span>
            </div>

            {order.payments.length === 0 ? (
              <p className="text-xs text-gray-500">No payments recorded</p>
            ) : (
              <div className="space-y-2">
                {order.payments.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-lg border border-gray-200 bg-gray-50 p-2.5 space-y-1 text-xs"
                  >
                    <div className="flex justify-between">
                      <span className="text-gray-500">Method</span>
                      <span className="font-semibold">{p.method}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Status</span>
                      <span className="font-semibold">{p.status}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Amount</span>
                      <span className="font-semibold">{formatCurrency(p.amount)}</span>
                    </div>
                    {p.createdAt && (
                      <div className="flex justify-between">
                        <span className="text-gray-500">Date</span>
                        <span>{formatDateTime(p.createdAt)}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <hr className="border-dashed border-gray-300 my-3" />

          {/* Grand Total */}
          <div className="flex justify-between items-center text-base font-bold pt-1">
            <span>Grand Total</span>
            <span className="text-lg text-emerald-700">{grandTotal}</span>
          </div>

          <p className="text-center text-xs text-gray-400 mt-4">
            Thank you for ordering with Freshwayz!
          </p>
        </div>

        {/* ACTIONS */}
        <div className="flex gap-2 pt-2">
          <Button variant="outline" className="flex-1 gap-2" onClick={onClose}>
            <X className="h-4 w-4" /> Close
          </Button>
          <Button
            className="flex-1 gap-2 bg-emerald-600 hover:bg-emerald-700"
            onClick={handlePrint}
          >
            <Printer className="h-4 w-4" /> Print Receipt
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
