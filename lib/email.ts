import nodemailer from "nodemailer";
import type { Order } from "@/lib/types";
import { formatPrice } from "@/lib/utils";

interface EmailConfig {
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
  from?: string;
}

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

function getTransporter() {
  if (transporter) return transporter;

  const config: EmailConfig = {
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT) : 587,
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  };

  // If SMTP is not configured, return a no-op
  if (!config.host || !config.user || !config.pass) {
    return null;
  }

  transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });

  return transporter;
}

interface OrderItem {
  product_name: string;
  quantity: number;
  unit_price: number;
}

export async function sendOwnerOrderNotification(
  order: Order,
  items: OrderItem[]
): Promise<void> {
  const transporter = getTransporter();
  if (!transporter) {
    console.log(
      "SMTP not configured; skipping email for order",
      order.id
    );
    return;
  }

  const ownerEmail = process.env.OWNER_EMAIL;
  if (!ownerEmail) {
    console.warn("OWNER_EMAIL not configured; cannot send notification");
    return;
  }

  const customerName = order.customer_name || "Guest";
  const itemsHtml = items
    .map(
      (item) =>
        `<tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(item.product_name)}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">×${item.quantity}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${formatPrice(item.unit_price * item.quantity)}</td>
        </tr>`
    )
    .join("");

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #333; }
    .container { max-width: 600px; margin: 0 auto; }
    .header { background: #8B6F47; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
    .content { padding: 20px; background: #fff; }
    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; padding: 12px; background: #f5f5f5; font-weight: 600; }
    .total { font-weight: 600; font-size: 18px; padding-top: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 style="margin: 0; font-size: 24px;">New Order #${order.id}</h1>
    </div>
    <div class="content">
      <h2 style="margin-top: 0;">Order Details</h2>

      <p><strong>Customer:</strong> ${escapeHtml(customerName)}</p>
      ${order.customer_email ? `<p><strong>Email:</strong> ${escapeHtml(order.customer_email)}</p>` : ""}
      ${order.customer_phone ? `<p><strong>Phone:</strong> ${escapeHtml(order.customer_phone)}</p>` : ""}

      <h3>Shipping Address</h3>
      <p>
        ${escapeHtml(order.shipping_name || "")}<br>
        ${escapeHtml(order.shipping_address || "")}<br>
        ${escapeHtml(order.shipping_city || "")}, ${escapeHtml(order.shipping_country || "")}
      </p>

      <h3>Items</h3>
      <table>
        <thead>
          <tr>
            <th>Product</th>
            <th style="text-align: right;">Qty</th>
            <th style="text-align: right;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>

      <p style="text-align: right; margin-top: 16px;" class="total">
        Total: ${formatPrice(order.total_amount)}
      </p>

      <p style="margin-top: 24px; color: #666; font-size: 12px;">
        Order placed: ${new Date(order.created_at || "").toLocaleString()}
      </p>
    </div>
  </div>
</body>
</html>
  `;

  const text = `
New Order #${order.id}

Customer: ${customerName}
${order.customer_email ? `Email: ${order.customer_email}\n` : ""}${order.customer_phone ? `Phone: ${order.customer_phone}\n` : ""}

Shipping Address:
${order.shipping_name}
${order.shipping_address}
${order.shipping_city}, ${order.shipping_country}

Items:
${items.map((item) => `- ${item.product_name} ×${item.quantity} = ${formatPrice(item.unit_price * item.quantity)}`).join("\n")}

Total: ${formatPrice(order.total_amount)}

Order placed: ${new Date(order.created_at || "").toLocaleString()}
  `.trim();

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || "Rosewood Scents <noreply@rosewoodscents.com>",
      to: ownerEmail,
      subject: `New order #${order.id} — ${customerName} — ${formatPrice(order.total_amount)}`,
      text,
      html,
    });
  } catch (err) {
    console.error("Failed to send order notification email:", err);
  }
}

export async function sendCustomerOrderPlaced(
  order: Order,
  items: OrderItem[]
): Promise<void> {
  const transporter = getTransporter();
  if (!transporter) {
    console.log(
      "SMTP not configured; skipping customer order-placed email for order",
      order.id
    );
    return;
  }

  if (!order.customer_email) {
    console.log("No customer email for order", order.id, "; skipping");
    return;
  }

  const itemsHtml = items
    .map(
      (item) =>
        `<tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(item.product_name)}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">×${item.quantity}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${formatPrice(item.unit_price * item.quantity)}</td>
        </tr>`
    )
    .join("");

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #333; }
    .container { max-width: 600px; margin: 0 auto; }
    .header { background: #8B6F47; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
    .content { padding: 20px; background: #fff; }
    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; padding: 12px; background: #f5f5f5; font-weight: 600; }
    .total { font-weight: 600; font-size: 18px; padding-top: 12px; }
    .next-steps { background: #f9f9f9; padding: 16px; border-left: 4px solid #8B6F47; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 style="margin: 0; font-size: 24px;">Order #${order.id} Confirmed</h1>
    </div>
    <div class="content">
      <p>Thank you for your order! We've received it and are reviewing the details.</p>

      <h3>Order Summary</h3>
      <table>
        <thead>
          <tr>
            <th>Product</th>
            <th style="text-align: right;">Qty</th>
            <th style="text-align: right;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>

      <p style="text-align: right; margin-top: 16px;" class="total">
        Total: ${formatPrice(order.total_amount)}
      </p>

      <h3>Shipping Address</h3>
      <p>
        ${escapeHtml(order.shipping_name || "")}<br>
        ${escapeHtml(order.shipping_address || "")}<br>
        ${escapeHtml(order.shipping_city || "")}, ${escapeHtml(order.shipping_country || "")}
      </p>

      <div class="next-steps">
        <p style="margin: 0;"><strong>Next Steps</strong></p>
        <p style="margin: 8px 0 0 0; color: #666; font-size: 14px;">
          Our team will review your order and confirm the details. You'll receive another email once your order is confirmed. If you have any questions, feel free to reach out.
        </p>
      </div>
    </div>
  </div>
</body>
</html>
  `;

  const text = `
Order #${order.id} Confirmed

Thank you for your order! We've received it and are reviewing the details.

Order Summary:
${items.map((item) => `- ${item.product_name} ×${item.quantity} = ${formatPrice(item.unit_price * item.quantity)}`).join("\n")}

Total: ${formatPrice(order.total_amount)}

Shipping Address:
${order.shipping_name}
${order.shipping_address}
${order.shipping_city}, ${order.shipping_country}

Next Steps:
Our team will review your order and confirm the details. You'll receive another email once your order is confirmed. If you have any questions, feel free to reach out.
  `.trim();

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || "Rosewood Scents <noreply@rosewoodscents.com>",
      to: order.customer_email,
      subject: `Your Rosewood Scents order #${order.id} is confirmed`,
      text,
      html,
    });
  } catch (err) {
    console.error("Failed to send order-placed email to customer:", err);
  }
}

export async function sendCustomerOrderConfirmed(
  order: Order
): Promise<void> {
  const transporter = getTransporter();
  if (!transporter) {
    console.log(
      "SMTP not configured; skipping customer order-confirmed email for order",
      order.id
    );
    return;
  }

  if (!order.customer_email) {
    console.log("No customer email for order", order.id, "; skipping");
    return;
  }

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #333; }
    .container { max-width: 600px; margin: 0 auto; }
    .header { background: #8B6F47; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
    .content { padding: 20px; background: #fff; }
    .highlight { background: #f0f8f0; padding: 16px; border-left: 4px solid #28a745; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 style="margin: 0; font-size: 24px;">Order #${order.id} Confirmed</h1>
    </div>
    <div class="content">
      <div class="highlight">
        <p style="margin: 0; font-size: 16px; font-weight: 600; color: #28a745;">
          ✓ Great news — your order has been confirmed!
        </p>
      </div>

      <p>Your order is now being prepared for shipment. You'll receive tracking information shortly.</p>

      <h3>Order Details</h3>
      <p><strong>Order Number:</strong> #${order.id}</p>
      <p><strong>Total Amount:</strong> $${order.total_amount.toFixed(2)}</p>

      <p style="margin-top: 24px; color: #666; font-size: 14px;">
        If you have any questions about your order, please don't hesitate to reach out. Thank you for choosing Rosewood Scents!
      </p>
    </div>
  </div>
</body>
</html>
  `;

  const text = `
Order #${order.id} Confirmed

Great news — your order has been confirmed!

Your order is now being prepared for shipment. You'll receive tracking information shortly.

Order Number: #${order.id}
Total Amount: $${order.total_amount.toFixed(2)}

If you have any questions about your order, please don't hesitate to reach out. Thank you for choosing Rosewood Scents!
  `.trim();

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || "Rosewood Scents <noreply@rosewoodscents.com>",
      to: order.customer_email,
      subject: `Your Rosewood Scents order #${order.id} has been confirmed`,
      text,
      html,
    });
  } catch (err) {
    console.error("Failed to send order-confirmed email to customer:", err);
  }
}

function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  };
  return text.replace(/[&<>"']/g, (char) => map[char]);
}
