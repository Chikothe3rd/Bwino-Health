import React, { useState } from 'react';
import { Printer, Download, X, Star, PackageCheck, CheckCircle2 } from 'lucide-react';
import { API_BASE_URL } from '../config/api';
import { PharmacyService } from '../services/pharmacy.service';

const getImageUrl = (imageUrl?: string) => {
  if (!imageUrl) return '';
  if (imageUrl.startsWith('http')) return imageUrl;
  return `${API_BASE_URL}${imageUrl}`;
};

interface OrderReceiptProps {
  order: any;
  onClose: () => void;
}

const OrderReceipt: React.FC<OrderReceiptProps> = ({ order, onClose }) => {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handlePrint = () => {
    window.print();
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0) {
      setError('Please select a star rating.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await PharmacyService.addReview(order.pharmacyId, rating, comment);
      setSubmitted(true);
    } catch (err) {
      console.error(err);
      setError('Failed to submit review. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(8px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: '#fff', width: '100%', maxWidth: 500, borderRadius: 24, padding: 40, boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
        <button onClick={onClose} style={{ position: 'absolute', right: 20, top: 20, background: '#f1f5f9', border: 'none', borderRadius: '50%', padding: 8, cursor: 'pointer' }}>
          <X size={20} color="#0f172a" />
        </button>

        <div className="receipt-content" style={{ textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, background: '#f0fdf4', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
             <Printer size={32} color="#16a34a" />
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: '0 0 4px' }}>Official Receipt</h2>
          <p style={{ color: '#0f172a', fontSize: '0.9rem', fontWeight: 600, margin: '0 0 24px' }}>Bwino Health Pharmacy Network</p>

          <div style={{ borderTop: '2px dashed #e2e8f0', borderBottom: '2px dashed #e2e8f0', padding: '24px 0', margin: '24px 0', textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
              <span style={{ color: '#0f172a', fontSize: '0.85rem', fontWeight: 600 }}>Receipt ID:</span>
              <span style={{ fontWeight: 700, color: '#0f172a', fontFamily: 'monospace' }}>#{order.id.slice(0, 8).toUpperCase()}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
              <span style={{ color: '#0f172a', fontSize: '0.85rem', fontWeight: 600 }}>Date:</span>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>{new Date(order.createdAt).toLocaleDateString()}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
              <span style={{ color: '#0f172a', fontSize: '0.85rem', fontWeight: 600 }}>Pharmacy:</span>
              <span style={{ fontWeight: 700, color: '#16a34a' }}>{order.pharmacy?.name || 'Local Pharmacy'}</span>
            </div>
            
            <div style={{ margin: '24px 0 16px' }}>
              <p style={{ fontWeight: 800, fontSize: '0.75rem', color: '#0f172a', textTransform: 'uppercase', marginBottom: 12 }}>Items Purchased</p>
              {order.items?.map((item: any, i: number) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 40, height: 40, borderRadius: 8, overflow: 'hidden', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {item.medicine?.imageUrl ? (
                        <img src={getImageUrl(item.medicine.imageUrl)} alt={item.medicine.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <PackageCheck color="#16a34a" size={18} />
                      )}
                    </div>
                    <div style={{ textAlign: 'left' }}>
                      <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', display: 'block' }}>{item.medicine?.name}</span>
                      <span style={{ fontSize: '0.8rem', color: '#000000', fontWeight: 650 }}>Qty: {item.quantity}</span>
                    </div>
                  </div>
                  <span style={{ fontWeight: 700, color: '#0f172a' }}>K{((item.priceAtTime || item.price || 0) * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 16, marginTop: 16, display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>Total Paid:</span>
              <span style={{ fontSize: '1.1rem', fontWeight: 900, color: '#16a34a' }}>K{(order.totalAmount || order.items?.reduce((sum: number, item: any) => sum + (item.priceAtTime || item.price || 0) * item.quantity, 0) || 0).toFixed(2)}</span>
            </div>

            {/* Pharmacy Contact & Info Section */}
            <div style={{ borderTop: '1px dashed #e2e8f0', marginTop: 20, paddingTop: 16 }}>
              <p style={{ fontWeight: 800, fontSize: '0.75rem', color: '#0f172a', textTransform: 'uppercase', marginBottom: 12 }}>Pharmacy Contact & Details</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10, fontSize: '0.9rem' }}>
                <span style={{ color: '#0f172a' }}>Phone Number:</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{order.pharmacy?.phoneNumber || 'Not provided'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10, fontSize: '0.9rem' }}>
                <span style={{ color: '#0f172a' }}>Location:</span>
                <span style={{ fontWeight: 700, color: '#0f172a', textAlign: 'right', maxWidth: '70%' }}>{order.pharmacy?.address || 'Not provided'}</span>
              </div>
              {order.pharmacy?.acceptsMobileMoney && order.pharmacy?.mobileMoneyNumber && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10, fontSize: '0.9rem' }}>
                  <span style={{ color: '#0f172a' }}>Mobile Money:</span>
                  <span style={{ fontWeight: 700, color: '#16a34a' }}>{order.pharmacy.mobileMoneyNumber}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                <span style={{ color: '#0f172a' }}>Store Rating:</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontWeight: 700, color: '#0f172a' }}>
                  <Star size={14} fill="#fbbf24" color="#fbbf24" />
                  {order.pharmacy?.rating ? order.pharmacy.rating.toFixed(1) : '4.5'} ({order.pharmacy?.reviewCount || 0} reviews)
                </span>
              </div>
            </div>

            {/* Real-time Review Section */}
            <div style={{ borderTop: '1px dashed #e2e8f0', marginTop: 20, paddingTop: 16 }}>
              <p style={{ fontWeight: 800, fontSize: '0.75rem', color: '#0f172a', textTransform: 'uppercase', marginBottom: 12 }}>Rate this Pharmacy</p>
              {submitted ? (
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 12, display: 'flex', alignItems: 'center', gap: 10, color: '#166534', fontSize: '0.85rem', fontWeight: 700 }}>
                  <CheckCircle2 color="#16a34a" size={18} />
                  Thank you for your real-time review!
                </div>
              ) : (
                <form onSubmit={handleReviewSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {error && <div style={{ color: '#ef4444', fontSize: '0.8rem', fontWeight: 700 }}>{error}</div>}
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {[1, 2, 3, 4, 5].map((star) => {
                      const isHighlighted = star <= (hoverRating || rating);
                      return (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          style={{ background: 'none', border: 'none', padding: 2, cursor: 'pointer', outline: 'none' }}
                        >
                          <Star
                            size={22}
                            fill={isHighlighted ? "#fbbf24" : "none"}
                            color={isHighlighted ? "#fbbf24" : "#cbd5e1"}
                          />
                        </button>
                      );
                    })}
                    {rating > 0 && <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', marginLeft: 8 }}>{rating} Star{rating > 1 ? 's' : ''}</span>}
                  </div>
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Leave an optional comment..."
                    rows={2}
                    style={{ width: '100%', border: '1.5px solid #d9efe0', borderRadius: 10, padding: '8px 12px', fontSize: '0.85rem', outline: 'none', background: '#fff', color: '#000000', resize: 'none', fontWeight: 600 }}
                  />
                  <button
                    type="submit"
                    disabled={submitting || rating === 0}
                    style={{ padding: '10px 18px', background: rating === 0 ? '#cbd5e1' : '#16a34a', color: '#fff', border: 'none', borderRadius: 12, fontWeight: 800, fontSize: '0.82rem', cursor: rating === 0 ? 'not-allowed' : 'pointer', alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 6 }}
                  >
                    {submitting ? 'Submitting...' : 'Submit Review'}
                  </button>
                </form>
              )}
            </div>
          </div>

          <p style={{ fontSize: '0.8rem', color: '#0f172a', fontWeight: 600, fontStyle: 'italic', marginBottom: 32 }}>
            Thank you for choosing Bwino Health. Keep your health records safe.
          </p>

          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={handlePrint} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '14px', borderRadius: 16, background: '#0f172a', color: '#fff', border: 'none', fontWeight: 700, cursor: 'pointer' }}>
               <Printer size={18} /> Print 
            </button>
            <button style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '14px', borderRadius: 16, background: '#f1f5f9', color: '#0f172a', border: '1px solid #e2e8f0', fontWeight: 700, cursor: 'pointer' }}>
               <Download size={18} /> PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderReceipt;
