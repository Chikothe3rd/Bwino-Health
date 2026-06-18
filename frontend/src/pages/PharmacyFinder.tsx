import React, { useState, useEffect, useRef } from 'react';
import { API_BASE_URL } from '../config/api';
import { 
  Search, MapPin, ShoppingCart, 
  ArrowRight, X, Star, Clock, ChevronRight, PackageCheck, AlertCircle, Truck, Smartphone
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';

import { PharmacyService } from '../services/pharmacy.service';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import OrderReceipt from '../components/OrderReceipt';
import PaymentModal from '../components/PaymentModal';

interface Medicine {
  id: string;
  name: string;
  price: number;
  stock: number;
  category?: string;
  description?: string;
  imageUrl?: string;
}

interface Pharmacy {
  id: string;
  name: string;
  address?: string;
  phoneNumber?: string;
  operatingHours?: string;
  serviceRadiusKm?: number;
  deliveryAvailable?: boolean;
  acceptsMobileMoney?: boolean;
  mobileMoneyNumber?: string;
  latitude?: number;
  longitude?: number;
  rating: number;
  reviewCount: number;
  medicines: Medicine[];
}

const getImageUrl = (imageUrl?: string) => {
  if (!imageUrl) return '';
  if (imageUrl.startsWith('http')) return imageUrl;
  return `${API_BASE_URL}${imageUrl}`;
};

const StarRating = ({ rating, count }: { rating: number, count: number }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} size={14} fill={s <= Math.round(rating) ? "#fbbf24" : "none"} color={s <= Math.round(rating) ? "#fbbf24" : "#cbd5e1"} />
      ))}
    </div>
    <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#000000' }}>{rating.toFixed(1)}</span>
    <span style={{ fontSize: '0.8rem', color: '#000000', fontWeight: 600 }}>({count})</span>
  </div>
);

const PharmacyFinder: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useNotifications();
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<{med: Medicine, pharm: Pharmacy, qty: number}[]>([]);
  const [coords, setCoords] = useState<{lat: number, lng: number} | null>(null);
  const [selectedPharmacy, setSelectedPharmacy] = useState<Pharmacy | null>(null);
  const [selectedMedicineQuery, setSelectedMedicineQuery] = useState('');
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [error, setError] = useState('');
  const [placedOrder, setPlacedOrder] = useState<any | null>(null);
  const [pendingPaymentOrder, setPendingPaymentOrder] = useState<any | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const searchQueryRef = useRef(searchQuery);

  // Keep ref in sync with state so socket handler always reads latest query
  useEffect(() => {
    searchQueryRef.current = searchQuery;
  }, [searchQuery]);

  const askForLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => console.warn('Location denied', err)
      );
    }
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  const fetchPharmacies = React.useCallback(async (query = '') => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/pharmacy/all?query=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        setPharmacies(data);
      }
      else setError('Unable to load pharmacy list right now.');
    } catch (err) {
      console.error('Error fetching pharmacies:', err);
      setError('Unable to load pharmacy list right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    askForLocation();
    fetchPharmacies();
  }, [fetchPharmacies]);

  useEffect(() => {
    if (!user?.token) return undefined;
    const socket = io(API_BASE_URL.replace('/api', ''), {
      auth: { token: user.token },
      transports: ['websocket'],
    });

    socket.on('connect', () => {
      socket.emit('register', { userId: user.id, role: user.role });
    });

    socket.on('inventory-updated', () => {
      fetchPharmacies(searchQueryRef.current);
      showToast('info', 'Stock refreshed', 'Medicine availability has been updated by a pharmacy.');
    });

    socket.on('profile-updated', () => {
      fetchPharmacies(searchQueryRef.current);
    });

    return () => {
      socket.disconnect();
    };
    // Connect once per session — handler reads latest query via ref
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.token]);

  useEffect(() => {
    if (!selectedPharmacy) return;
    const nextSelected = pharmacies.find((pharmacy) => pharmacy.id === selectedPharmacy.id);
    if (nextSelected) setSelectedPharmacy(nextSelected);
  }, [pharmacies, selectedPharmacy]);

  useEffect(() => {
    if (cart.length === 0) return;
    setCart((prev) => prev
      .map((item) => {
        const pharmacy = pharmacies.find((p) => p.id === item.pharm.id);
        const medicine = pharmacy?.medicines.find((m) => m.id === item.med.id);
        if (!pharmacy || !medicine || medicine.stock <= 0) return null;
        return { med: medicine, pharm: pharmacy, qty: Math.min(item.qty, medicine.stock) };
      })
      .filter(Boolean) as { med: Medicine, pharm: Pharmacy, qty: number }[]);
  }, [pharmacies]);

  const addToCart = (med: Medicine, pharm: Pharmacy) => {
    if (cart.length > 0 && cart[0].pharm.id !== pharm.id) {
      const replace = window.confirm('Your cart has medicines from another pharmacy. Clear cart and switch pharmacy?');
      if (!replace) return;
      setCart([]);
    }
    const existing = cart.find(i => i.med.id === med.id);
    if (existing) {
      if (existing.qty < med.stock) {
        setCart(cart.map(i => i.med.id === med.id ? { ...i, qty: i.qty + 1 } : i));
      } else {
        alert('Cannot exceed available stock');
      }
    } else {
      setCart([...cart, { med, pharm, qty: 1 }]);
    }
  };

  const changeQty = (medId: string, nextQty: number) => {
    const item = cart.find((c) => c.med.id === medId);
    if (!item) return;
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => i.med.id !== medId));
      return;
    }
    if (nextQty > item.med.stock) return;
    setCart((prev) => prev.map((i) => (i.med.id === medId ? { ...i, qty: nextQty } : i)));
  };

  const removeFromCart = (index: number) => {
    setCart(cart.filter((_, i) => i !== index));
  };

  const totalAmount = cart.reduce((sum, item) => sum + (item.med.price * item.qty), 0);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    const pharmId = cart[0].pharm.id;
    setCheckoutLoading(true);
    try {
      const order = await PharmacyService.placeOrder({
        pharmacyId: pharmId,
        items: cart.map(i => ({ medicineId: i.med.id, quantity: i.qty, price: i.med.price })),
      });
      // Don't show receipt yet — show payment modal first
      setCart([]);
      setPendingPaymentOrder(order);
    } catch (err) {
      console.error('Checkout error', err);
      showToast('error', 'Checkout failed', 'Failed to place order. Please try again.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handlePaymentSuccess = async (orderId?: string) => {
    setPendingPaymentOrder(null);
    if (!orderId || !user?.token) return;
    try {
      // Confirm payment to transition order PENDING → PAID
      const res = await fetch(`${API_BASE_URL}/pharmacy/order/${orderId}/confirm-payment`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' },
      });
      const confirmedOrder = res.ok ? await res.json() : { id: orderId };
      showToast('success', 'Payment confirmed', 'Your order is now awaiting pharmacy acceptance.');
      setPlacedOrder(confirmedOrder);
    } catch (err) {
      console.error('Payment confirm error', err);
      showToast('info', 'Order placed', 'Your order was placed. Payment confirmation pending.');
    }
  };

  const sortedPharmacies = [...pharmacies].sort((a, b) => {
    if (!coords || !a.latitude || !a.longitude || !b.latitude || !b.longitude) return 0;
    return calculateDistance(coords.lat, coords.lng, a.latitude, a.longitude) - calculateDistance(coords.lat, coords.lng, b.latitude, b.longitude);
  });

  const visibleMedicines = selectedPharmacy
    ? selectedPharmacy.medicines.filter((m) => {
        const q = selectedMedicineQuery.toLowerCase().trim();
        if (!q) return true;
        return m.name.toLowerCase().includes(q) || (m.category || '').toLowerCase().includes(q) || (m.description || '').toLowerCase().includes(q);
      })
    : [];

  useEffect(() => {
    if (!selectedPharmacy) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedPharmacy(null);
      if (e.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll<HTMLElement>('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    setTimeout(() => modalRef.current?.querySelector<HTMLElement>('input,button')?.focus(), 0);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPharmacy]);

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', paddingBottom: 100 }}>
      {/* Search Header */}
      <div style={{ background: '#fff', borderBottom: '1px solid #e2e8f0', padding: '40px 24px' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <h1 style={{ fontSize: '2rem', fontWeight: 900, color: '#0f172a', marginBottom: 24 }}>Pharmacy Network</h1>
          <div style={{ display: 'flex', gap: 16 }}>
             <div style={{ position: 'relative', flex: 1 }}>
                <Search style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: '#000000' }} size={20} />
                <input 
                  aria-label="Search pharmacies or medicines"
                  type="text" 
                  placeholder="Search pharmacies or medicines..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchPharmacies(searchQuery)}
                  style={{ width: '100%', padding: '16px 16px 16px 48px', borderRadius: 16, border: '1.5px solid #e2e8f0', outline: 'none', fontSize: '1rem', color: '#000000', fontWeight: 600 }}
                />
             </div>
             <button aria-label="Search" onClick={() => fetchPharmacies(searchQuery)} style={{ background: '#16a34a', color: 'white', border: 'none', padding: '0 32px', borderRadius: 16, fontWeight: 700, cursor: 'pointer' }}>Search</button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div style={{ maxWidth: 1200, margin: '40px auto', padding: '0 24px', display: 'grid', gridTemplateColumns: '1fr 350px', gap: 40 }}>
        
        {/* Pharmacy List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {error && (
            <div role="alert" style={{ background: '#fff1f2', color: '#be123c', border: '1px solid #fecdd3', borderRadius: 14, padding: 12, fontWeight: 700 }}>
              {error}
            </div>
          )}
          {loading ? (
             <div style={{ padding: 100, textAlign: 'center', color: '#0f172a', fontWeight: 800 }}>Optimizing search results...</div>
          ) : sortedPharmacies.length > 0 ? (
            sortedPharmacies.map(pharm => (
              <motion.div 
                layout
                key={pharm.id} 
                style={{ background: '#fff', borderRadius: 24, border: '1px solid #e2e8f0', padding: 24, cursor: 'pointer', transition: 'box-shadow 0.2s' }}
                onClick={() => setSelectedPharmacy(pharm)}
                whileHover={{ translateY: -2, boxShadow: '0 10px 15px -3px rgba(0,0,0,0.05)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', gap: 20 }}>
                    <div style={{ width: 64, height: 64, background: '#f0fdf4', borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <PackageCheck color="#16a34a" size={32} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 4px 0', color: '#000000' }}>{pharm.name}</h3>
                      <StarRating rating={pharm.rating || 4.5} count={pharm.reviewCount || 0} />
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8, color: '#000000', fontSize: '0.85rem', fontWeight: 600 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><MapPin size={14} /> {pharm.address || 'Address pending'}</span>
                        {coords && pharm.latitude && pharm.longitude && (
                          <span style={{ color: '#16a34a', fontWeight: 700 }}>{calculateDistance(coords.lat, coords.lng, pharm.latitude, pharm.longitude).toFixed(1)} km</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <ChevronRight color="#cbd5e1" />
                </div>
                
                <div style={{ marginTop: 24, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '4px 10px', background: '#ecfdf5', color: '#059669', borderRadius: 6 }}>{pharm.medicines.length} Medicines in Stock</span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '4px 10px', background: '#f1f5f9', color: '#000000', borderRadius: 6 }}>{pharm.operatingHours || 'Hours pending'}</span>
                  {pharm.deliveryAvailable && (
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '4px 10px', background: '#eff6ff', color: '#1d4ed8', borderRadius: 6 }}>Delivery</span>
                  )}
                  {pharm.acceptsMobileMoney && (
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '4px 10px', background: '#f0fdf4', color: '#15803d', borderRadius: 6 }}>Mobile money</span>
                  )}
                  {cart.length > 0 && cart[0].pharm.id === pharm.id && (
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '4px 10px', background: '#ecfdf5', color: '#047857', borderRadius: 6 }}>Current Cart Pharmacy</span>
                  )}
                </div>
              </motion.div>
            ))
          ) : (
            <div style={{ textAlign: 'center', padding: 100, background: '#fff', borderRadius: 24, border: '1px dashed #cbd5e1' }}>
              <AlertCircle size={48} color="#cbd5e1" style={{ marginBottom: 16 }} />
              <p style={{ fontWeight: 800, color: '#000000' }}>No pharmacies found for your search.</p>
            </div>
          )}
        </div>

        {/* Sidebar Cart */}
        <aside>
          <div style={{ background: '#0f172a', borderRadius: 24, padding: 32, color: 'white', position: 'sticky', top: 40 }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 24px 0', display: 'flex', alignItems: 'center', gap: 12 }}>
              <ShoppingCart size={24} color="#16a34a" /> Medicine Cart
            </h3>
            
            {cart.length === 0 ? (
              <p style={{ color: '#94a3b8', fontSize: '0.9rem', textAlign: 'center', padding: '40px 0' }}>Your cart is empty. Select a pharmacy to view available medicine.</p>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 32 }}>
                  {cart.map((item, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 32, height: 32, borderRadius: 6, overflow: 'hidden', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          {item.med.imageUrl ? (
                            <img src={getImageUrl(item.med.imageUrl)} alt={item.med.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <PackageCheck color="#16a34a" size={16} />
                          )}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{item.med.name}</div>
                          <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Qty: {item.qty} • {item.pharm.name}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#1e293b', border: '1px solid #334155', borderRadius: 8, padding: '2px 6px' }}>
                          <button aria-label={`Decrease quantity for ${item.med.name}`} onClick={() => changeQty(item.med.id, item.qty - 1)} style={{ color: '#cbd5e1', fontWeight: 900 }}>-</button>
                          <span style={{ minWidth: 18, textAlign: 'center', fontWeight: 800 }}>{item.qty}</span>
                          <button aria-label={`Increase quantity for ${item.med.name}`} onClick={() => changeQty(item.med.id, item.qty + 1)} style={{ color: '#cbd5e1', fontWeight: 900 }}>+</button>
                        </div>
                        <span style={{ fontWeight: 800 }}>K{(item.med.price * item.qty).toFixed(2)}</span>
                        <X size={16} color="#ef4444" style={{ cursor: 'pointer' }} onClick={() => removeFromCart(i)} />
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 20, marginBottom: 24 }}>
                   <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.25rem', fontWeight: 900 }}>
                     <span>Total</span>
                     <span style={{ color: '#16a34a' }}>K{totalAmount.toFixed(2)}</span>
                   </div>
                </div>
                <button 
                  aria-label="Confirm order"
                  onClick={handleCheckout}
                  disabled={checkoutLoading}
                  style={{ width: '100%', padding: '16px', background: checkoutLoading ? '#64748b' : '#16a34a', color: 'white', border: 'none', borderRadius: 16, fontWeight: 800, cursor: checkoutLoading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}
                >
                  {checkoutLoading ? 'Processing...' : 'Confirm Order'} <ArrowRight size={18} />
                </button>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Stock View Modal */}
      <AnimatePresence>
        {selectedPharmacy && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.8)', backdropFilter: 'blur(8px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
             <motion.div 
               ref={modalRef}
               role="dialog"
               aria-modal="true"
               initial={{ opacity: 0, scale: 0.95, y: 20 }}
               animate={{ opacity: 1, scale: 1, y: 0 }}
               exit={{ opacity: 0, scale: 0.95, y: 20 }}
               style={{ width: '100%', maxWidth: 850, background: 'white', borderRadius: 28, overflow: 'hidden' }}
             >
                <div style={{ padding: '32px 40px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                   <div>
                     <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 900, color: '#000000' }}>{selectedPharmacy.name}</h2>
                     <StarRating rating={selectedPharmacy.rating} count={selectedPharmacy.reviewCount} />
                   </div>
                   <button aria-label="Close pharmacy stock view" onClick={() => setSelectedPharmacy(null)} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 8, cursor: 'pointer', color: '#000000' }}><X size={24} /></button>
                </div>
                
                <div style={{ padding: 40, maxHeight: '60vh', overflowY: 'auto' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 24 }}>
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 12, display: 'flex', gap: 10, alignItems: 'center', color: '#000000', fontWeight: 800 }}>
                      <Clock size={18} color="#16a34a" /> {selectedPharmacy.operatingHours || 'Hours pending'}
                    </div>
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 12, display: 'flex', gap: 10, alignItems: 'center', color: '#000000', fontWeight: 800 }}>
                      <Truck size={18} color="#2563eb" /> {selectedPharmacy.deliveryAvailable ? `Delivery within ${selectedPharmacy.serviceRadiusKm || 8} km` : 'Pickup only'}
                    </div>
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 12, display: 'flex', gap: 10, alignItems: 'center', color: '#000000', fontWeight: 800 }}>
                      <Smartphone size={18} color="#16a34a" /> {selectedPharmacy.acceptsMobileMoney ? 'Mobile money accepted' : 'Payment at store'}
                    </div>
                  </div>
                  <div style={{ marginBottom: 20 }}>
                    <input
                      aria-label="Search medicines in selected pharmacy"
                      type="text"
                      value={selectedMedicineQuery}
                      onChange={(e) => setSelectedMedicineQuery(e.target.value)}
                      placeholder="Search medicines in this pharmacy..."
                      style={{ width: '100%', border: '1.5px solid #e2e8f0', borderRadius: 12, padding: '12px 14px', outline: 'none', color: '#000000', fontWeight: 600 }}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: 20 }}>
                    {visibleMedicines.map(med => (
                      <div key={med.id} style={{ display: 'flex', gap: 16, padding: 20, background: '#fff', border: '1px solid #f1f5f9', borderRadius: 20, alignItems: 'center' }}>
                         {/* Medicine Image */}
                         <div style={{ width: 80, height: 80, borderRadius: 16, overflow: 'hidden', flexShrink: 0, background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                           {med.imageUrl ? (
                             <img src={getImageUrl(med.imageUrl)} alt={med.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                           ) : (
                             <PackageCheck color="#16a34a" size={32} />
                           )}
                         </div>

                         {/* Medicine Info */}
                         <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                               <h4 style={{ margin: 0, fontWeight: 800, color: '#000000', fontSize: '1rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{med.name}</h4>
                               <span style={{ fontWeight: 900, color: '#16a34a', fontSize: '1rem', marginLeft: 8 }}>K{med.price.toFixed(2)}</span>
                            </div>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#000000', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>{med.category || 'General'}</span>
                            <p style={{ margin: '0 0 12px 0', fontSize: '0.8rem', color: '#000000', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{med.description || 'No description available.'}</p>
                            
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                               <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <Clock size={14} color={med.stock <= 0 ? '#dc2626' : med.stock < 10 ? '#ea580c' : '#16a34a'} />
                                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: med.stock <= 0 ? '#dc2626' : med.stock < 10 ? '#ea580c' : '#16a34a' }}>
                                    {med.stock <= 0 ? 'Out of stock' : `${med.stock} in stock`}
                                  </span>
                               </div>
                               <button 
                                 onClick={() => addToCart(med, selectedPharmacy)}
                                 disabled={med.stock <= 0}
                                 style={{ background: '#0f172a', color: 'white', border: 'none', padding: '8px 14px', borderRadius: 10, fontWeight: 700, fontSize: '0.8rem', cursor: med.stock <= 0 ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
                               >
                                 <ShoppingCart size={14} /> Add
                               </button>
                            </div>
                         </div>
                      </div>
                    ))}
                  </div>
                  {visibleMedicines.length === 0 && (
                    <div style={{ padding: 24, textAlign: 'center', color: '#000000', fontWeight: 800 }}>
                      No medicines matched your search.
                    </div>
                  )}
                </div>
                
                <div style={{ padding: '24px 40px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', textAlign: 'right' }}>
                   <button onClick={() => setSelectedPharmacy(null)} style={{ background: '#0f172a', color: 'white', border: 'none', padding: '12px 32px', borderRadius: 12, fontWeight: 700, cursor: 'pointer' }}>Close Stock View</button>
                </div>
             </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Payment Modal — shown immediately after order is placed */}
      {pendingPaymentOrder && (
        <PaymentModal
          amount={pendingPaymentOrder.totalAmount || (pendingPaymentOrder.items || []).reduce((s: number, i: any) => s + i.priceAtTime * i.quantity, 0)}
          type="ORDER"
          orderId={pendingPaymentOrder.id}
          onSuccess={handlePaymentSuccess}
          onClose={() => {
            setPendingPaymentOrder(null);
            showToast('info', 'Order pending', 'Your order was placed. Complete payment to confirm.');
            navigate('/profile');
          }}
        />
      )}

      {/* Receipt shown after payment confirmed */}
      {placedOrder && (
        <OrderReceipt 
          order={placedOrder} 
          onClose={() => {
            setPlacedOrder(null);
            navigate('/profile');
          }} 
        />
      )}
    </div>
  );
};

export default PharmacyFinder;
