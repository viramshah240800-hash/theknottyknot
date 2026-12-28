import { jsPDF } from "jspdf";
import formatOrderReference from "./orderReference.js";

function receiptAmount(value) {
  return `INR ${Number(value).toFixed(2)}`;
}

function receiptText(value) {
  return String(value ?? "")
    .replaceAll("×", "x")
    .replaceAll("·", ",");
}

async function loadLogoData(logoUrl) {
  const response = await fetch(logoUrl);
  if (!response.ok) {
    throw new Error("The shop logo could not be loaded for the receipt.");
  }

  const bitmap = await createImageBitmap(await response.blob());
  const aspectRatio = bitmap.width / bitmap.height;
  const scale = Math.min(1, 420 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("The shop logo could not be prepared for the receipt.");
  }

  context.fillStyle = "#fffdfd";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  return {
    data: canvas.toDataURL("image/jpeg", 0.9),
    aspectRatio,
  };
}

export default async function downloadOrderReceipt(order, logoUrl) {
  const logo = await loadLogoData(logoUrl);
  const document = new jsPDF();
  const pageWidth = document.internal.pageSize.getWidth();
  const pageHeight = document.internal.pageSize.getHeight();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  const rightEdge = pageWidth - margin;
  let cursorY = 54;

  document.setProperties({
    title: `Receipt ${order.orderReference}`,
    subject: "Purchase receipt",
    author: "The Knotty Knot",
  });
  document.setFillColor(250, 243, 246);
  document.rect(0, 0, pageWidth, 43, "F");
  const logoBoxSize = 25;
  const logoWidth =
    logo.aspectRatio >= 1 ? logoBoxSize : logoBoxSize * logo.aspectRatio;
  const logoHeight =
    logo.aspectRatio >= 1 ? logoBoxSize / logo.aspectRatio : logoBoxSize;
  document.addImage(
    logo.data,
    "JPEG",
    margin + (logoBoxSize - logoWidth) / 2,
    7 + (logoBoxSize - logoHeight) / 2,
    logoWidth,
    logoHeight,
  );
  document.setTextColor(81, 57, 79);
  document.setFont("helvetica", "bold");
  document.setFontSize(15);
  document.text("THE KNOTTY KNOT", margin + 33, 18);
  document.setTextColor(141, 82, 104);
  document.setFontSize(9);
  document.text("PURCHASE RECEIPT", margin + 33, 29);

  function ensureSpace(height) {
    if (cursorY + height > pageHeight - margin) {
      document.addPage();
      cursorY = margin;
    }
  }

  function writeText(value, { size = 9, bold = false, gap = 4 } = {}) {
    const lines = document.splitTextToSize(receiptText(value), contentWidth);
    const lineHeight = size * 0.45;
    const height = lines.length * lineHeight;
    ensureSpace(height + gap);
    document.setFont("helvetica", bold ? "bold" : "normal");
    document.setFontSize(size);
    document.setTextColor(81, 57, 79);
    document.text(lines, margin, cursorY);
    cursorY += height + gap;
  }

  function writeRule() {
    ensureSpace(8);
    document.setDrawColor(234, 217, 224);
    document.line(margin, cursorY, rightEdge, cursorY);
    cursorY += 7;
  }

  const address = order.shippingAddress || {};
  const orderDate = new Date(order.createdAt);
  const orderReference =
    order.orderReference || formatOrderReference(order._id);
  const deliveryAddress = [
    address.street,
    [address.city, address.state, address.postalCode].filter(Boolean).join(", "),
    address.country,
  ]
    .filter(Boolean)
    .join("\n");

  document.setFont("helvetica", "bold");
  document.setFontSize(11);
  document.setTextColor(61, 45, 60);
  document.text(`Order ${orderReference}`, margin, cursorY);
  cursorY += 7;
  writeText(
    `Placed ${Number.isNaN(orderDate.getTime()) ? "date unavailable" : orderDate.toLocaleString("en-IN")}`,
    { size: 8, gap: 7 },
  );
  writeText("DELIVER TO", { size: 8, bold: true, gap: 3 });
  writeText(address.fullName || "Customer", { size: 10, bold: true, gap: 2 });
  if (deliveryAddress) writeText(deliveryAddress, { size: 8, gap: 2 });
  if (address.phone) writeText(`Phone: ${address.phone}`, { size: 8 });
  writeRule();
  writeText("ORDER ITEMS", { size: 10, bold: true, gap: 6 });

  for (const item of order.items || []) {
    const options = [
      item.selectedColor && `Colour: ${item.selectedColor}`,
      item.selectedSize && `Size: ${item.selectedSize}`,
      item.bracelet?.braceletStyle?.name &&
        `Style: ${item.bracelet.braceletStyle.name}`,
      item.bracelet?.charms?.length &&
        `Charms: ${item.bracelet.charms.map((charm) => charm.name).join(", ")}`,
      item.bracelet?.wristSize && `Wrist size: ${item.bracelet.wristSize}`,
    ].filter(Boolean);
    const description = [
      `${item.name} x ${item.quantity}`,
      ...options,
    ].join(" | ");
    const lines = document.splitTextToSize(
      receiptText(description),
      contentWidth - 38,
    );
    const rowHeight = Math.max(6, lines.length * 4.5);
    ensureSpace(rowHeight + 4);
    document.setFont("helvetica", "normal");
    document.setFontSize(8);
    document.setTextColor(81, 57, 79);
    document.text(lines, margin, cursorY);
    document.setFont("helvetica", "bold");
    document.text(
      receiptAmount(item.unitPrice * item.quantity),
      rightEdge,
      cursorY,
      { align: "right" },
    );
    cursorY += rowHeight + 4;
  }

  writeRule();
  const totals = [
    ["Subtotal", order.subtotal],
    ["Shipping", order.shippingCost],
  ];
  for (const [label, amount] of totals) {
    ensureSpace(7);
    document.setFont("helvetica", "normal");
    document.setFontSize(9);
    document.setTextColor(98, 94, 89);
    document.text(label, margin, cursorY);
    document.text(receiptAmount(amount), rightEdge, cursorY, {
      align: "right",
    });
    cursorY += 7;
  }
  ensureSpace(12);
  document.setDrawColor(234, 217, 224);
  document.line(margin, cursorY, rightEdge, cursorY);
  cursorY += 7;
  document.setFont("helvetica", "bold");
  document.setFontSize(11);
  document.setTextColor(81, 57, 79);
  document.text("TOTAL", margin, cursorY);
  document.text(receiptAmount(order.total), rightEdge, cursorY, {
    align: "right",
  });
  cursorY += 9;
  writeText(
    `Payment: ${order.paymentStatus || "pending"}${order.paymentProvider ? ` (${order.paymentProvider})` : ""}`,
    { size: 8, gap: 10 },
  );
  writeText("Thank you for supporting handmade work.", {
    size: 9,
    bold: true,
    gap: 0,
  });

  document.save(`receipt-${orderReference.replace(/[^a-zA-Z0-9-]/g, "-")}.pdf`);
}
