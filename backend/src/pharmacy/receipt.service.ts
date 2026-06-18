import { Injectable } from '@nestjs/common';

@Injectable()
export class ReceiptService {
  generateReceiptHtml(order: any): string {
    const itemsHtml = order.items.map(item => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${item.medicine.name}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${item.quantity}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${item.priceAtTime} ZMW</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${(item.quantity * item.priceAtTime).toFixed(2)} ZMW</td>
      </tr>
    `).join('');

    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="color: #16a34a; margin: 0;">Bwino Health</h1>
          <p style="color: #666; margin: 5px 0;">Official Digital Receipt</p>
        </div>
        
        <div style="margin-bottom: 20px;">
          <p><strong>Order ID:</strong> ${order.id}</p>
          <p><strong>Date:</strong> ${new Date(order.createdAt).toLocaleDateString()}</p>
          <p><strong>Pharmacy:</strong> ${order.pharmacy.name}</p>
          <p><strong>Patient:</strong> ${order.patient.firstName} ${order.patient.lastName}</p>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <thead>
            <tr style="background: #f8f9fa;">
              <th style="padding: 8px; text-align: left;">Item</th>
              <th style="padding: 8px; text-align: left;">Qty</th>
              <th style="padding: 8px; text-align: left;">Price</th>
              <th style="padding: 8px; text-align: left;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div style="text-align: right; font-size: 1.2rem; font-weight: bold;">
          Total Amount: ${order.totalAmount} ZMW
        </div>

        <div style="margin-top: 40px; text-align: center; color: #999; font-size: 0.9rem;">
          <p>Thank you for choosing Bwino Health.</p>
          <p>For support, call the pharmacy directly or contact Bwino Health Support.</p>
        </div>
      </div>
    `;
  }
}
