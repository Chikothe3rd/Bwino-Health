import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { AreaChart, Area, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import {
  Activity,
  AlertCircle,
  Banknote,
  BarChart2,
  Check,
  CheckCircle2,
  Image as ImageIcon,
  LayoutDashboard,
  Loader2,
  MapPin,
  Package,
  PackageCheck,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  UploadCloud,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';

type TabKey = 'overview' | 'orders' | 'inventory' | 'intelligence' | 'analytics' | 'settings';
type OrderStatus = 'PENDING' | 'PAID' | 'ACCEPTED' | 'REJECTED' | 'READY' | 'CANCELLED' | 'DELIVERED';
type OrderFilter = 'ALL' | OrderStatus;

interface Medicine {
  id: string;
  name: string;
  description?: string;
  price: number;
  stock: number;
  category?: string;
  imageUrl?: string;
  expiresAt?: string;
  reorderLevel?: number;
  batchNumber?: string;
  updatedAt?: string;
}

interface OrderItem {
  id: string;
  quantity: number;
  priceAtTime: number;
  medicine?: Medicine;
}

interface Order {
  id: string;
  status: OrderStatus;
  totalAmount: number;
  estimatedMinutes?: number;
  createdAt: string;
  updatedAt?: string;
  patient?: {
    id: string;
    firstName: string;
    lastName: string;
    userId: string;
    user?: { phoneNumber?: string; email?: string };
  };
  items?: OrderItem[];
}

interface PharmacyProfile {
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
  isVerified?: boolean;
  rating?: number;
  reviewCount?: number;
  lastSyncAt?: string;
}

const statusTone: Record<OrderStatus, { bg: string; color: string; label: string }> = {
  PENDING: { bg: '#fff7ed', color: '#c2410c', label: 'New' },
  PAID: { bg: '#eff6ff', color: '#1d4ed8', label: 'Paid' },
  ACCEPTED: { bg: '#ecfdf5', color: '#047857', label: 'Accepted' },
  REJECTED: { bg: '#fef2f2', color: '#b91c1c', label: 'Rejected' },
  READY: { bg: '#f0fdf4', color: '#15803d', label: 'Ready' },
  CANCELLED: { bg: '#f8fafc', color: '#64748b', label: 'Cancelled' },
  DELIVERED: { bg: '#f0fdf4', color: '#166534', label: 'Delivered' },
};

const emptyMedicine = {
  name: '',
  description: '',
  price: '',
  stock: '',
  category: 'General',
  expiresAt: '',
  reorderLevel: '',
  batchNumber: '',
};

const currency = (value = 0) => `K${Number(value).toFixed(2)}`;

const orderPriority: Record<OrderStatus, number> = {
  PAID: 0,
  PENDING: 1,
  ACCEPTED: 2,
  READY: 3,
  DELIVERED: 4,
  REJECTED: 5,
  CANCELLED: 6,
};

const getOrderTotal = (order: Order) => {
  if (Number.isFinite(order.totalAmount)) return order.totalAmount;
  return (order.items || []).reduce((sum, item) => sum + item.priceAtTime * item.quantity, 0);
};

const getImageUrl = (imageUrl?: string) => {
  if (!imageUrl) return '';
  if (imageUrl.startsWith('http')) return imageUrl;
  return `${API_BASE_URL}${imageUrl}`;
};

const PharmacyDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useNotifications();
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [profile, setProfile] = useState<PharmacyProfile | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [insights, setInsights] = useState<any>(null);

  // Analytics
  const [analytics, setAnalytics] = useState<any>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditPage, setAuditPage] = useState(1);
  const [hasMoreAudit, setHasMoreAudit] = useState(true);

  const loadMoreAuditLogs = async () => {
    if (!user?.token) return;
    const nextPage = auditPage + 1;
    try {
      const res = await fetch(`${API_BASE_URL}/pharmacy/analytics/audit-logs?page=${nextPage}&limit=15`, {
        headers: authHeaders,
      });
      if (res.ok) {
        const nextLogs = await res.json();
        if (nextLogs.length < 15) {
          setHasMoreAudit(false);
        }
        setAuditLogs((prev) => [...prev, ...nextLogs]);
        setAuditPage(nextPage);
      }
    } catch (err) {
      console.error('Failed to load more audit logs', err);
    }
  };

  const [inventoryQuery, setInventoryQuery] = useState('');
  const [orderQuery, setOrderQuery] = useState('');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showMedicineModal, setShowMedicineModal] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(null);
  const [medicineForm, setMedicineForm] = useState(emptyMedicine);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [profileForm, setProfileForm] = useState({
    name: '',
    address: '',
    phoneNumber: '',
    operatingHours: '08:00 - 20:00',
    serviceRadiusKm: '8',
    latitude: '',
    longitude: '',
    deliveryAvailable: true,
    acceptsMobileMoney: true,
    mobileMoneyNumber: '',
  });
  const socketRef = useRef<any>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const hasLoadedDashboardRef = useRef(false);

  const authHeaders = useMemo(() => ({ Authorization: `Bearer ${user?.token}` }), [user?.token]);

  const fetchDashboard = useCallback(async (silent = false) => {
    if (!user?.token) return;
    if (silent || hasLoadedDashboardRef.current) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const [profileRes, medRes, orderRes, insightsRes, auditRes] = await Promise.all([
        fetch(`${API_BASE_URL}/pharmacy/profile`, { headers: authHeaders }),
        fetch(`${API_BASE_URL}/pharmacy/medicines`, { headers: authHeaders }),
        fetch(`${API_BASE_URL}/pharmacy/orders`, { headers: authHeaders }),
        fetch(`${API_BASE_URL}/pharmacy/insights`, { headers: authHeaders }),
        fetch(`${API_BASE_URL}/pharmacy/analytics/audit-logs`, { headers: authHeaders }),
      ]);

      if (profileRes.status === 401) {
        navigate('/login', { replace: true });
        return;
      }

      if (profileRes.ok) {
        const nextProfile = await profileRes.json();
        setProfile(nextProfile);
        setProfileForm({
          name: nextProfile.name || '',
          address: nextProfile.address || '',
          phoneNumber: nextProfile.phoneNumber || '',
          operatingHours: nextProfile.operatingHours || '08:00 - 20:00',
          serviceRadiusKm: String(nextProfile.serviceRadiusKm || 8),
          latitude: nextProfile.latitude ? String(nextProfile.latitude) : '',
          longitude: nextProfile.longitude ? String(nextProfile.longitude) : '',
          deliveryAvailable: nextProfile.deliveryAvailable ?? true,
          acceptsMobileMoney: nextProfile.acceptsMobileMoney ?? true,
          mobileMoneyNumber: nextProfile.mobileMoneyNumber || '',
        });
      }
      if (medRes.ok) setMedicines(await medRes.json());
      if (orderRes.ok) {
        const nextOrders = await orderRes.json();
        setOrders(
          nextOrders.sort((a: Order, b: Order) => {
            const priorityDelta = orderPriority[a.status] - orderPriority[b.status];
            if (priorityDelta !== 0) return priorityDelta;
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
          }),
        );
      }
      if (insightsRes.ok) setInsights(await insightsRes.json());
      if (auditRes.ok) {
        const initialLogs = await auditRes.json();
        setAuditLogs(initialLogs);
        setAuditPage(1);
        setHasMoreAudit(initialLogs.length >= 15);
      }
    } catch (error) {
      console.error('Pharmacy dashboard fetch failed', error);
      showToast('error', 'Dashboard sync failed', 'Could not load pharmacy data right now.');
    } finally {
      hasLoadedDashboardRef.current = true;
      setLoading(false);
      setRefreshing(false);
    }
  }, [authHeaders, navigate, showToast, user?.token]);

  const fetchAnalytics = useCallback(async () => {
    if (!user?.token) return;
    setLoadingAnalytics(true);
    try {
      const res = await fetch(`${API_BASE_URL}/pharmacy/analytics/dashboard`, { headers: authHeaders });
      if (res.ok) {
        setAnalytics(await res.json());
      }
    } catch (err) {
      console.error('Error fetching analytics:', err);
    } finally {
      setLoadingAnalytics(false);
    }
  }, [authHeaders, user?.token]);

  useEffect(() => {
    if (activeTab === 'analytics') {
      fetchAnalytics();
    }
  }, [activeTab, fetchAnalytics]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    if (!user?.token) return undefined;
    socketRef.current = io(API_BASE_URL, {
      auth: { token: user.token },
      transports: ['websocket'],
    });

    socketRef.current.on('connect', () => {
      socketRef.current.emit('register', { userId: user.id, role: user.role });
    });
    socketRef.current.on('new-order', () => {
      showToast('info', 'New order received', 'A patient order is waiting in your queue.');
      fetchDashboard(true);
    });
    socketRef.current.on('low-stock-alert', (data: any) => {
      showToast('warning', 'Low stock', `${data.medicineName || 'A medicine'} needs restocking.`);
    });

    return () => socketRef.current?.disconnect();
  }, [fetchDashboard, showToast, user]);

  const profileReadiness = useMemo(() => {
    const checks = [
      Boolean(profile?.name),
      Boolean(profile?.address),
      Boolean(profile?.phoneNumber),
      Boolean(profile?.latitude && profile?.longitude),
      medicines.length > 0,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [medicines.length, profile]);

  const stats = useMemo(() => {
    const pending = orders.filter((order) => order.status === 'PENDING').length;
    const paid = orders.filter((order) => order.status === 'PAID').length;
    const accepted = orders.filter((order) => order.status === 'ACCEPTED' || order.status === 'READY').length;
    const lowStock = medicines.filter((medicine) => medicine.stock <= 10).length;
    const today = new Date().toDateString();
    const todayRevenue = orders
      .filter((order) => new Date(order.createdAt).toDateString() === today && order.status !== 'REJECTED' && order.status !== 'CANCELLED')
      .reduce((sum, order) => sum + getOrderTotal(order), 0);

    return { pending, paid, accepted, lowStock, todayRevenue };
  }, [medicines, orders]);

  const inventoryHealth = useMemo(() => {
    const outOfStock = medicines.filter((medicine) => medicine.stock <= 0);
    const lowStock = medicines.filter((medicine) => medicine.stock > 0 && medicine.stock <= 10);
    const stocked = medicines.filter((medicine) => medicine.stock > 10);
    const totalValue = medicines.reduce((sum, medicine) => sum + medicine.price * medicine.stock, 0);
    const restockQueue = [...outOfStock, ...lowStock].sort((a, b) => a.stock - b.stock).slice(0, 5);

    return { outOfStock, lowStock, stocked, totalValue, restockQueue };
  }, [medicines]);

  const visibleMedicines = useMemo(() => {
    const q = inventoryQuery.trim().toLowerCase();
    if (!q) return medicines;
    return medicines.filter((medicine) =>
      [medicine.name, medicine.category, medicine.description].some((value) => (value || '').toLowerCase().includes(q)),
    );
  }, [inventoryQuery, medicines]);

  const visibleOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (orderFilter !== 'ALL' && order.status !== orderFilter) return false;
      if (!q) return true;
      const patientName = `${order.patient?.firstName || ''} ${order.patient?.lastName || ''}`;
      const itemNames = (order.items || []).map((item) => item.medicine?.name || '').join(' ');
      return `${order.id} ${patientName} ${itemNames} ${order.status}`.toLowerCase().includes(q);
    });
  }, [orderFilter, orderQuery, orders]);

  const openMedicineModal = (medicine?: Medicine) => {
    setEditingMedicine(medicine || null);
    setMedicineForm(
      medicine
        ? {
          name: medicine.name,
          description: medicine.description || '',
          price: String(medicine.price),
          stock: String(medicine.stock),
          category: medicine.category || 'General',
          expiresAt: medicine.expiresAt ? new Date(medicine.expiresAt).toISOString().split('T')[0] : '',
          reorderLevel: medicine.reorderLevel ? String(medicine.reorderLevel) : '',
          batchNumber: medicine.batchNumber || '',
        }
        : emptyMedicine,
    );
    setSelectedImage(null);
    setShowMedicineModal(true);
  };

  const submitMedicine = async (event: React.FormEvent) => {
    event.preventDefault();
    const price = Number(medicineForm.price);
    const stock = Number(medicineForm.stock);
    if (!medicineForm.name?.trim() || !Number.isFinite(price) || price < 0 || !Number.isFinite(stock) || stock < 0) {
      showToast('warning', 'Check medicine details', 'Name, price, and stock must be valid before saving.');
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        name: medicineForm.name?.trim() || '',
        price,
        stock,
      };
      if (medicineForm.description?.trim()) payload.description = medicineForm.description.trim();
      if (medicineForm.category?.trim()) payload.category = medicineForm.category.trim();
      if (medicineForm.expiresAt) payload.expiresAt = new Date(medicineForm.expiresAt).toISOString();
      if (medicineForm.reorderLevel) payload.reorderLevel = Number(medicineForm.reorderLevel);
      if (medicineForm.batchNumber) payload.batchNumber = medicineForm.batchNumber;
      const url = editingMedicine
        ? `${API_BASE_URL}/pharmacy/medicines/${editingMedicine.id}`
        : `${API_BASE_URL}/pharmacy/medicines`;
      const method = editingMedicine ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error('Could not save medicine');
      const savedMedicine = await res.json();

      let imageFailed = false;
      if (selectedImage) {
        const formData = new FormData();
        formData.append('file', selectedImage);
        const imageRes = await fetch(`${API_BASE_URL}/pharmacy/medicines/${savedMedicine.id}/image`, {
          method: 'POST',
          headers: authHeaders,
          body: formData,
        });
        if (!imageRes.ok) {
          imageFailed = true;
        }
      }

      await fetchDashboard(true);
      setShowMedicineModal(false);
      if (imageFailed) {
        showToast('warning', 'Medicine Saved', 'Medicine saved, but image upload failed.');
      } else {
        showToast('success', 'Medicine Saved', 'The inventory has been updated.');
      }
    } catch (error) {
      console.error(error);
      showToast('error', 'Save failed', 'Check the medicine details and try again.');
    } finally {
      setSaving(false);
    }
  };

  const deleteMedicine = async (medicineId: string) => {
    if (!window.confirm('Delete this medicine from inventory?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/pharmacy/medicines/${medicineId}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!res.ok) throw new Error('Delete failed');
      showToast('success', 'Medicine deleted', 'Inventory has been updated.');
      fetchDashboard();
    } catch (error) {
      console.error(error);
      showToast('error', 'Delete failed', 'Could not remove this medicine.');
    }
  };

  const updateOrderStatus = async (order: Order, status: OrderStatus) => {
    let estimatedMinutes: number | undefined;
    if (status === 'ACCEPTED') {
      const input = window.prompt('Estimated fulfilment or delivery time in minutes:', String(order.estimatedMinutes || 30));
      if (input === null) return;
      estimatedMinutes = Number(input) || 30;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/pharmacy/order/${order.id}/status`, {
        method: 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, estimatedMinutes }),
      });
      if (!res.ok) throw new Error('Status update failed');
      const updated = await res.json();
      setOrders((prev) => prev.map((item) => (item.id === order.id ? updated : item)));
      setSelectedOrder((current) => (current?.id === order.id ? updated : current));
      showToast('success', 'Order updated', `Order marked as ${statusTone[status].label}.`);
    } catch (error) {
      console.error(error);
      showToast('error', 'Order update failed', 'Could not update this order.');
    }
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    const serviceRadiusKm = Number(profileForm.serviceRadiusKm) || 8;
    const latitude = profileForm.latitude ? Number(profileForm.latitude) : undefined;
    const longitude = profileForm.longitude ? Number(profileForm.longitude) : undefined;
    if (
      (latitude !== undefined && !Number.isFinite(latitude)) ||
      (longitude !== undefined && !Number.isFinite(longitude)) ||
      serviceRadiusKm < 1
    ) {
      showToast('warning', 'Check store setup', 'Use valid coordinates and a service radius of at least 1 km.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: profileForm.name.trim(),
        address: profileForm.address.trim(),
        phoneNumber: profileForm.phoneNumber.trim(),
        operatingHours: profileForm.operatingHours.trim(),
        serviceRadiusKm,
        latitude,
        longitude,
        deliveryAvailable: profileForm.deliveryAvailable,
        acceptsMobileMoney: profileForm.acceptsMobileMoney,
        mobileMoneyNumber: profileForm.mobileMoneyNumber.trim(),
      };
      const res = await fetch(`${API_BASE_URL}/pharmacy/profile`, {
        method: 'PATCH',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Profile update failed');
      showToast('success', 'Store profile saved', 'Patients can use the updated pharmacy details.');
      fetchDashboard(true);
    } catch (error) {
      console.error(error);
      showToast('error', 'Profile save failed', 'Check the store details and try again.');
    } finally {
      setSaving(false);
    }
  };

  const useCurrentLocation = () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        setProfileForm((prev) => ({
          ...prev,
          latitude: String(pos.coords.latitude),
          longitude: String(pos.coords.longitude),
        }));
      },
      () => showToast('warning', 'Location unavailable', 'Allow location access or enter coordinates manually.'),
    );
  };

  const syncInventory = async () => {
    setSyncing(true);
    try {
      const res = await fetch(`${API_BASE_URL}/pharmacy/inventory/bulk`, {
        method: 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updates: medicines.map((medicine) => ({
            id: medicine.id,
            stock: medicine.stock,
            price: medicine.price,
          })),
        }),
      });
      if (!res.ok) throw new Error('Sync failed');
      showToast('success', 'Inventory synced', 'Patient ordering pages now have the latest stock.');
      fetchDashboard();
    } catch (error) {
      console.error(error);
      showToast('error', 'Sync failed', 'Could not sync inventory.');
    } finally {
      setSyncing(false);
    }
  };

  const handleDispensePrescription = async (prescriptionId: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/prescriptions/${prescriptionId}/dispense`, {
        method: 'POST',
        headers: authHeaders,
      });
      if (!res.ok) throw new Error('Dispense failed');
      showToast('success', 'Prescription dispensed', 'The patient has been notified that their prescription is ready.');
      fetchDashboard(true);
    } catch (error) {
      console.error(error);
      showToast('error', 'Dispense failed', 'Could not mark this prescription as dispensed.');
    }
  };

  const bulkDeleteExpired = async () => {
    if (!window.confirm('Are you sure you want to permanently delete all expired medicines from your inventory?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/pharmacy/expired-medicines`, {
        method: 'DELETE',
        headers: authHeaders
      });
      if (res.ok) {
        showToast('success', 'Expired Stock Cleared', 'All expired medicines have been removed from inventory.');
        fetchDashboard();
      } else {
        showToast('error', 'Action failed', 'Failed to clear expired medicines.');
      }
    } catch (err) {
      console.error(err);
      showToast('error', 'Error', 'Failed to connect to the server.');
    }
  };

  const readinessMissing = [
    !profile?.address && 'Add a patient-facing address',
    !profile?.phoneNumber && 'Add a store phone number',
    !(profile?.latitude && profile?.longitude) && 'Set map coordinates',
    medicines.length === 0 && 'Add at least one medicine',
  ].filter(Boolean);

  if (loading) {
    return (
      <div className="pharmacy-page pharmacy-loading">
        <Loader2 className="spin" size={42} />
        <p>Syncing pharmacy workspace...</p>
      </div>
    );
  }

  return (
    <div className="pharmacy-page">
      <aside className="pharmacy-sidebar" aria-label="Pharmacy dashboard navigation">
        <div className="store-mark">
          <div className="store-icon"><PackageCheck size={20} /></div>
          <div>
            <strong>{profile?.name || user?.name || 'Pharmacy'}</strong>
            <span>{profile?.isVerified ? 'Verified store' : 'Store setup'}</span>
          </div>
        </div>

        <nav className="pharmacy-tabs">
          {[
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'orders', label: 'Orders', icon: ShoppingBag },
            { id: 'inventory', label: 'Inventory', icon: Package },
            { id: 'intelligence', label: 'Intelligence', icon: Activity },
            { id: 'analytics', label: 'Analytics', icon: BarChart2 },
            { id: 'settings', label: 'Store setup', icon: Settings },
          ].map((item) => (
            <button key={item.id} className={activeTab === item.id ? 'active' : ''} onClick={() => setActiveTab(item.id as TabKey)}>
              <item.icon size={18} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="readiness">
          <div className="readiness-head">
            <span>Ordering readiness</span>
            <strong>{profileReadiness}%</strong>
          </div>
          <div className="readiness-track"><span style={{ width: `${profileReadiness}%` }} /></div>
          <button onClick={() => setActiveTab('settings')}>Complete setup</button>
        </div>
      </aside>

      <main className="pharmacy-main">
        <header className="pharmacy-header">
          <div>
            <p className="eyebrow">Bwino Health Pharmacy Network</p>
            <h1>{activeTab === 'overview' ? 'Store operations' : activeTab === 'settings' ? 'Store setup' : activeTab[0].toUpperCase() + activeTab.slice(1)}</h1>
            <p>{profile?.address || 'Set your location so patients can order medicine from your store.'}</p>
          </div>
          <div className="header-actions">
            <button className="secondary-btn" onClick={() => fetchDashboard(true)} disabled={refreshing}>
              <RefreshCw className={refreshing ? 'spin' : ''} size={16} /> {refreshing ? 'Refreshing' : 'Refresh'}
            </button>
            {activeTab === 'inventory' && <button className="primary-btn" onClick={() => openMedicineModal()}><Plus size={16} /> Add medicine</button>}
          </div>
        </header>

        {readinessMissing.length > 0 && (
          <section className="setup-alert">
            <AlertCircle size={20} />
            <div>
              <strong>Finish store setup before patients rely on this pharmacy.</strong>
              <p>{readinessMissing.join(' • ')}</p>
            </div>
            <button onClick={() => setActiveTab('settings')}>Fix setup</button>
          </section>
        )}

        {activeTab === 'overview' && (
          <>
            <section className="stat-grid">
              <Metric icon={ShoppingBag} label="New orders" value={String(stats.pending)} tone="#2563eb" />
              <Metric icon={Truck} label="In fulfilment" value={String(stats.accepted)} tone="#16a34a" />
              <Metric icon={AlertCircle} label="Stock risks" value={String(stats.lowStock)} tone="#f97316" />
              <Metric icon={Banknote} label="Today revenue" value={currency(stats.todayRevenue)} tone="#0f172a" />
            </section>

            <section className="overview-grid">
              <div className="panel">
                <PanelTitle icon={Activity} title="Live order queue" action={<button onClick={() => setActiveTab('orders')}>View all</button>} />
                <div className="order-list compact">
                  {orders.slice(0, 5).map((order) => (
                    <OrderRow key={order.id} order={order} onOpen={() => setSelectedOrder(order)} />
                  ))}
                  {orders.length === 0 && <EmptyState icon={ShoppingBag} title="No orders yet" text="Patient orders will appear here as soon as they checkout." />}
                </div>
              </div>

              <div className="panel">
                <PanelTitle icon={ShieldCheck} title="Store health" />
                <div className="health-list">
                  <HealthItem ok={Boolean(profile?.latitude && profile?.longitude)} label="Map location connected" />
                  <HealthItem ok={Boolean(profile?.phoneNumber)} label="Patient contact number added" />
                  <HealthItem ok={medicines.length > 0} label="Inventory visible to patients" />
                  <HealthItem ok={stats.lowStock === 0} label="No urgent low-stock items" />
                </div>
                <div className="sync-box">
                  <span>Last stock sync</span>
                  <strong>{profile?.lastSyncAt ? new Date(profile.lastSyncAt).toLocaleString() : 'Not synced yet'}</strong>
                  <button onClick={syncInventory} disabled={syncing}><RefreshCw className={syncing ? 'spin' : ''} size={16} /> Sync inventory</button>
                </div>
              </div>
            </section>

            <section className="overview-grid lower-overview">
              <div className="panel">
                <PanelTitle icon={Package} title="Restock attention" action={<button onClick={() => setActiveTab('inventory')}>Manage stock</button>} />
                <div className="restock-list">
                  {inventoryHealth.restockQueue.map((medicine) => (
                    <button key={medicine.id} className="restock-row" onClick={() => openMedicineModal(medicine)}>
                      <div>
                        <strong>{medicine.name}</strong>
                        <span>{medicine.category || 'General'} • {currency(medicine.price)}</span>
                      </div>
                      <span className={medicine.stock <= 0 ? 'stock danger' : 'stock warning'}>{medicine.stock <= 0 ? 'Out' : `${medicine.stock} left`}</span>
                    </button>
                  ))}
                  {inventoryHealth.restockQueue.length === 0 && <EmptyState icon={PackageCheck} title="Inventory looks healthy" text="Low-stock and out-of-stock medicines will be highlighted here." />}
                </div>
              </div>

              <div className="panel">
                <PanelTitle icon={Banknote} title="Inventory value" />
                <div className="inventory-snapshot">
                  <strong>{currency(inventoryHealth.totalValue)}</strong>
                  <span>Estimated shelf value across {medicines.length} listed medicines.</span>
                  <div className="snapshot-grid">
                    <span><b>{inventoryHealth.stocked.length}</b> stocked</span>
                    <span><b>{inventoryHealth.lowStock.length}</b> low</span>
                    <span><b>{inventoryHealth.outOfStock.length}</b> out</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="panel" style={{ marginTop: 28 }}>
              <PanelTitle icon={ShieldCheck} title="Recent Activity & Audit Log" />
              <div className="intelligence-list" style={{ maxHeight: 320, overflowY: 'auto', marginTop: 16 }}>
                {auditLogs.map((log) => {
                  let logDesc = '';
                  let badgeColor = '#64748b';
                  let badgeBg = '#f1f5f9';

                  switch (log.action) {
                    case 'PROFILE_UPDATE':
                      logDesc = 'Updated store profile details';
                      badgeColor = '#0284c7';
                      badgeBg = '#e0f2fe';
                      break;
                    case 'STOCK_CREATE':
                      logDesc = `Added medicine: ${log.details?.medicineName || log.entityId} (Stock: ${log.details?.stock ?? 0})`;
                      badgeColor = '#16a34a';
                      badgeBg = '#dcfce7';
                      break;
                    case 'STOCK_UPDATE':
                      logDesc = `Updated medicine details (ID: ${log.entityId})`;
                      badgeColor = '#b45309';
                      badgeBg = '#fef9c3';
                      break;
                    case 'STOCK_DELETE':
                      logDesc = `Deleted medicine: ${log.details?.medicineName || log.entityId}`;
                      badgeColor = '#dc2626';
                      badgeBg = '#fee2e2';
                      break;
                    case 'STOCK_BULK_UPDATE':
                      logDesc = `Bulk updated stock levels for ${log.details?.updates?.length ?? 0} items`;
                      badgeColor = '#7c3aed';
                      badgeBg = '#f3e8ff';
                      break;
                    case 'ORDER_STATUS_CHANGE':
                      logDesc = `Changed Order #${log.entityId.slice(0, 8)} status from ${log.details?.beforeStatus || 'Unknown'} to ${log.details?.afterStatus}`;
                      badgeColor = '#2563eb';
                      badgeBg = '#dbeafe';
                      break;
                    default:
                      logDesc = `${log.action} action performed on ${log.entityType}`;
                  }

                  return (
                    <div key={log.id} style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '12px 18px',
                      borderBottom: '1px solid #f1f5f9',
                      fontSize: '0.9rem'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span style={{
                          padding: '4px 10px',
                          borderRadius: 6,
                          fontSize: '0.75rem',
                          fontWeight: 800,
                          color: badgeColor,
                          background: badgeBg
                        }}>
                          {log.action}
                        </span>
                        <span style={{ color: '#000000', fontWeight: 600 }}>{logDesc}</span>
                      </div>
                      <span style={{ color: '#000000', fontSize: '0.8rem' }}>
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  );
                })}
                {auditLogs.length === 0 && (
                  <EmptyState icon={ShieldCheck} title="No activity recorded" text="Actions like updating stock or processing orders will show up here." />
                )}
                {hasMoreAudit && auditLogs.length > 0 && (
                  <div style={{ textAlign: 'center', padding: '16px 0' }}>
                    <button 
                      onClick={loadMoreAuditLogs}
                      style={{ 
                        padding: '8px 16px', 
                        background: '#fff', 
                        color: '#0f172a', 
                        border: '1.5px solid #cbd5e1', 
                        borderRadius: 10, 
                        fontWeight: 800, 
                        fontSize: '0.85rem', 
                        cursor: 'pointer',
                        transition: 'background 0.2s'
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                      onMouseLeave={e => e.currentTarget.style.background = '#fff'}
                    >
                      Load More Activity
                    </button>
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {activeTab === 'orders' && (
          <section className="panel">
            <PanelTitle icon={ShoppingBag} title="Patient medicine orders" />
            <div className="toolbar">
              <Search size={18} />
              <input value={orderQuery} onChange={(event) => setOrderQuery(event.target.value)} placeholder="Search orders, patients, medicines or status" />
            </div>
            <div className="filter-strip" aria-label="Order status filters">
              {[
                { id: 'ALL', label: 'All', count: orders.length },
                { id: 'PAID', label: 'Paid', count: stats.paid },
                { id: 'PENDING', label: 'New', count: stats.pending },
                { id: 'ACCEPTED', label: 'Accepted', count: orders.filter((order) => order.status === 'ACCEPTED').length },
                { id: 'READY', label: 'Ready', count: orders.filter((order) => order.status === 'READY').length },
              ].map((item) => (
                <button key={item.id} className={orderFilter === item.id ? 'active' : ''} onClick={() => setOrderFilter(item.id as OrderFilter)}>
                  {item.label}<span>{item.count}</span>
                </button>
              ))}
            </div>
            <div className="order-list">
              {visibleOrders.map((order) => (
                <OrderRow key={order.id} order={order} onOpen={() => setSelectedOrder(order)} detailed />
              ))}
              {visibleOrders.length === 0 && <EmptyState icon={ShoppingBag} title="No matching orders" text="Try a different patient, medicine, or status search." />}
            </div>
          </section>
        )}

        {activeTab === 'inventory' && (
          <section className="panel">
            <PanelTitle
              icon={Package}
              title="Medicine inventory"
              action={<button onClick={syncInventory} disabled={syncing}><RefreshCw className={syncing ? 'spin' : ''} size={16} /> Sync stock</button>}
            />
            <div className="inventory-summary">
              <MiniStat label="Stocked" value={String(inventoryHealth.stocked.length)} />
              <MiniStat label="Low stock" value={String(inventoryHealth.lowStock.length)} tone="warning" />
              <MiniStat label="Out of stock" value={String(inventoryHealth.outOfStock.length)} tone="danger" />
              <MiniStat label="Shelf value" value={currency(inventoryHealth.totalValue)} />
            </div>
            <div className="toolbar">
              <Search size={18} />
              <input value={inventoryQuery} onChange={(event) => setInventoryQuery(event.target.value)} placeholder="Search medicine, category or description" />
            </div>
            <div className="inventory-table">
              <div className="inventory-head">
                <span>Medicine</span><span>Category</span><span>Price</span><span>Stock</span><span>Actions</span>
              </div>
              {visibleMedicines.map((medicine) => (
                <div className="inventory-row" key={medicine.id}>
                  <div className="medicine-cell">
                    {medicine.imageUrl ? <img src={getImageUrl(medicine.imageUrl)} alt={medicine.name} /> : <div className="image-fallback"><Package size={18} /></div>}
                    <div>
                      <strong>{medicine.name}</strong>
                      <span>{medicine.description || 'No description'}</span>
                    </div>
                  </div>
                  <span>{medicine.category || 'General'}</span>
                  <strong>{currency(medicine.price)}</strong>
                  <span className={medicine.stock <= 10 ? 'stock danger' : 'stock'}>{medicine.stock} units</span>
                  <div className="row-actions">
                    <button onClick={() => openMedicineModal(medicine)}>Edit</button>
                    <button className="icon-danger" aria-label={`Delete ${medicine.name}`} onClick={() => deleteMedicine(medicine.id)}><Trash2 size={16} /></button>
                  </div>
                </div>
              ))}
              {visibleMedicines.length === 0 && <EmptyState icon={Package} title="No medicines found" text="Add stock so patients can order from this pharmacy." />}
            </div>
          </section>
        )}

        {activeTab === 'intelligence' && insights && (
          <div className="intelligence-grid">
            <section className="panel">
              <PanelTitle 
                icon={AlertCircle} 
                title="Expiry Tracker" 
                action={insights.expired.length > 0 && (
                  <button 
                    onClick={bulkDeleteExpired}
                    style={{
                      background: '#fef2f2',
                      color: '#dc2626',
                      border: '1px solid #fca5a5',
                      padding: '4px 10px',
                      borderRadius: 8,
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    Clear Expired
                  </button>
                )}
              />
              <div className="intelligence-list">
                {insights.expiringSoon.map((med: any) => (
                  <div key={med.id} className="intelligence-item warning">
                    <div>
                      <strong>{med.name}</strong>
                      <span>Expiring: {new Date(med.expiresAt).toLocaleDateString()}</span>
                    </div>
                    <span>{med.stock} in stock</span>
                  </div>
                ))}
                {insights.expired.map((med: any) => (
                  <div key={med.id} className="intelligence-item danger">
                    <div>
                      <strong>{med.name}</strong>
                      <span>Expired: {new Date(med.expiresAt).toLocaleDateString()}</span>
                    </div>
                    <span>{med.stock} in stock</span>
                  </div>
                ))}
                {insights.expiringSoon.length === 0 && insights.expired.length === 0 && (
                  <EmptyState icon={CheckCircle2} title="No expiring stock" text="Your inventory looks fresh." />
                )}
              </div>
            </section>

            <section className="panel">
              <PanelTitle icon={PackageCheck} title="Reorder Suggestions (Velocity Based)" />
              <div className="intelligence-list">
                {insights.reorderSuggestions.map((med: any) => (
                  <div key={med.id} className="intelligence-item primary">
                    <div>
                      <strong>{med.name}</strong>
                      <span>Velocity: {med.velocity} units/mo</span>
                    </div>
                    <span>{med.daysOfStock} days left</span>
                  </div>
                ))}
                {insights.reorderSuggestions.length === 0 && (
                  <EmptyState icon={PackageCheck} title="Stock levels optimal" text="No immediate reorders suggested based on recent velocity." />
                )}
              </div>
            </section>

            <section className="panel" style={{ gridColumn: '1 / -1' }}>
              <PanelTitle icon={Activity} title="Prescription Matches" />
              <div className="intelligence-list row-layout">
                {insights.prescriptionMatches.map((rx: any) => (
                  <div key={rx.prescriptionId} className={`intelligence-item ${rx.canFill ? 'success' : 'warning'}`}>
                    <div style={{ flex: 1 }}>
                      <strong>{rx.patientName}</strong>
                      <span>{rx.doctorName} • {new Date(rx.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div className="rx-meds">
                      {rx.medications.map((med: any, idx: number) => (
                        <span key={idx} className={med.inStock ? 'rx-med in-stock' : 'rx-med out-stock'}>
                          {med.name}
                        </span>
                      ))}
                    </div>
                    <button
                      onClick={() => rx.canFill ? handleDispensePrescription(rx.prescriptionId) : setActiveTab('orders')}
                      className="secondary-btn"
                      style={{ marginLeft: 16, background: rx.canFill ? '#f0fdf4' : undefined, color: rx.canFill ? '#16a34a' : undefined, border: rx.canFill ? '1px solid #bbf7d0' : undefined, fontWeight: 700 }}
                    >
                      {rx.canFill ? '✓ Dispense' : 'View Orders'}
                    </button>
                  </div>
                ))}
                {insights.prescriptionMatches.length === 0 && (
                  <EmptyState icon={Activity} title="No pending prescriptions" text="Prescriptions routed to your pharmacy will appear here." />
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'analytics' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
            {loadingAnalytics ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 60 }}>
                <Loader2 className="spinner" size={40} style={{ color: '#0f172a' }} />
              </div>
            ) : !analytics ? (
              <EmptyState icon={BarChart2} title="No analytics data available" text="Connect your store or complete orders to generate analytics." />
            ) : (
              <>
                {/* KPI Cards Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20 }}>
                  <div style={{ background: '#fff', border: '1.5px solid #f1f5f9', borderRadius: 24, padding: 24, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
                    <span style={{ fontSize: '0.78rem', color: '#0f172a', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: 8 }}>Total Orders</span>
                    <strong style={{ fontSize: '2rem', color: '#0f172a', fontWeight: 900 }}>{analytics.totalOrders}</strong>
                  </div>
                  <div style={{ background: '#fff', border: '1.5px solid #f1f5f9', borderRadius: 24, padding: 24, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
                    <span style={{ fontSize: '0.78rem', color: '#0f172a', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: 8 }}>Order Conversion</span>
                    <strong style={{ fontSize: '2rem', color: '#16a34a', fontWeight: 900 }}>{analytics.orderConversionRate.toFixed(1)}%</strong>
                  </div>
                  <div style={{ background: '#fff', border: '1.5px solid #f1f5f9', borderRadius: 24, padding: 24, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
                    <span style={{ fontSize: '0.78rem', color: '#0f172a', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: 8 }}>Avg Turnaround Time</span>
                    <strong style={{ fontSize: '2rem', color: '#0284c7', fontWeight: 900 }}>{analytics.avgTurnaroundMinutes.toFixed(1)} min</strong>
                  </div>
                  <div style={{ background: '#fff', border: '1.5px solid #f1f5f9', borderRadius: 24, padding: 24, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
                    <span style={{ fontSize: '0.78rem', color: '#0f172a', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: 8 }}>Stockout Medicines</span>
                    <strong style={{ fontSize: '2rem', color: '#dc2626', fontWeight: 900 }}>{analytics.stockoutCount}</strong>
                  </div>
                </div>

                {/* Revenue & Funnel Charts row */}
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 28 }}>
                  <div className="panel" style={{ height: 400, display: 'flex', flexDirection: 'column' }}>
                    <PanelTitle icon={Banknote} title="Revenue Over Time (K)" />
                    <div style={{ flex: 1, marginTop: 20 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={analytics.revenueOverTime}>
                          <defs>
                            <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#16a34a" stopOpacity={0.2} />
                              <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                          <XAxis dataKey="date" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                          <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                          <Tooltip formatter={(value) => [`K${Number(value).toFixed(2)}`, 'Revenue']} />
                          <Area type="monotone" dataKey="revenue" stroke="#16a34a" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
                    <PanelTitle icon={Activity} title="Order Conversion Funnel" />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, marginTop: 40, flex: 1, justifyContent: 'center' }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: 8 }}>
                          <span style={{ fontWeight: 700, color: '#475569' }}>Total Placed</span>
                          <strong style={{ color: '#0f172a' }}>{analytics.totalOrders}</strong>
                        </div>
                        <div style={{ height: 8, background: '#f1f5f9', borderRadius: 99 }}><div style={{ height: '100%', width: '100%', background: '#64748b', borderRadius: 99 }} /></div>
                      </div>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: 8 }}>
                          <span style={{ fontWeight: 700, color: '#166534' }}>Delivered / Filled</span>
                          <strong style={{ color: '#16a34a' }}>{analytics.deliveredCount} ({analytics.orderConversionRate.toFixed(0)}%)</strong>
                        </div>
                        <div style={{ height: 8, background: '#f1f5f9', borderRadius: 99 }}><div style={{ height: '100%', width: `${analytics.orderConversionRate}%`, background: '#16a34a', borderRadius: 99 }} /></div>
                      </div>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: 8 }}>
                          <span style={{ fontWeight: 700, color: '#991b1b' }}>Cancelled / Rejected</span>
                          <strong style={{ color: '#ef4444' }}>{analytics.cancelledCount} ({analytics.totalOrders > 0 ? ((analytics.cancelledCount / analytics.totalOrders) * 100).toFixed(0) : 0}%)</strong>
                        </div>
                        <div style={{ height: 8, background: '#f1f5f9', borderRadius: 99 }}><div style={{ height: '100%', width: `${analytics.totalOrders > 0 ? (analytics.cancelledCount / analytics.totalOrders) * 100 : 0}%`, background: '#ef4444', borderRadius: 99 }} /></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Top Requested Medicines Section */}
                <div className="panel" style={{ height: 350, display: 'flex', flexDirection: 'column' }}>
                  <PanelTitle icon={Package} title="Top Requested Medicines (by Volume)" />
                  <div style={{ flex: 1, marginTop: 24 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.topMedicines}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                        <Tooltip />
                        <Bar dataKey="quantity" fill="#3b82f6" radius={[4, 4, 0, 0]}>
                          {analytics.topMedicines.map((_: any, index: number) => (
                            <Cell key={`cell-${index}`} fill={['#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a'][index % 5]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <section className="panel setup-panel">
            <PanelTitle icon={Settings} title="Store registration and patient visibility" />
            <form className="settings-form" onSubmit={saveProfile}>
              <label>
                <span>Pharmacy name</span>
                <input value={profileForm.name} onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })} required />
              </label>
              <label>
                <span>Patient-facing address</span>
                <input value={profileForm.address} onChange={(event) => setProfileForm({ ...profileForm, address: event.target.value })} placeholder="Plot 123, Cairo Road, Lusaka" required />
              </label>
              <div className="form-grid">
                <label>
                  <span>Store phone</span>
                  <input value={profileForm.phoneNumber} onChange={(event) => setProfileForm({ ...profileForm, phoneNumber: event.target.value })} placeholder="+260..." />
                </label>
                <label>
                  <span>Operating hours</span>
                  <input value={profileForm.operatingHours} onChange={(event) => setProfileForm({ ...profileForm, operatingHours: event.target.value })} />
                </label>
              </div>
              <div className="form-grid coordinates">
                <label>
                  <span>Latitude</span>
                  <input value={profileForm.latitude} onChange={(event) => setProfileForm({ ...profileForm, latitude: event.target.value })} placeholder="-15.3875" />
                </label>
                <label>
                  <span>Longitude</span>
                  <input value={profileForm.longitude} onChange={(event) => setProfileForm({ ...profileForm, longitude: event.target.value })} placeholder="28.3228" />
                </label>
                <button type="button" onClick={useCurrentLocation}><MapPin size={16} /> Use current</button>
              </div>
              <div className="form-grid">
                <label>
                  <span>Service radius km</span>
                  <input type="number" min="1" max="100" value={profileForm.serviceRadiusKm} onChange={(event) => setProfileForm({ ...profileForm, serviceRadiusKm: event.target.value })} />
                </label>
                <div className="switch-stack">
                  <label className="switch-row">
                    <input type="checkbox" checked={profileForm.deliveryAvailable} onChange={(event) => setProfileForm({ ...profileForm, deliveryAvailable: event.target.checked })} />
                    <span>Delivery available</span>
                  </label>
                  <label className="switch-row">
                    <input type="checkbox" checked={profileForm.acceptsMobileMoney} onChange={(event) => setProfileForm({ ...profileForm, acceptsMobileMoney: event.target.checked })} />
                    <span>Accepts mobile money</span>
                  </label>
                  {profileForm.acceptsMobileMoney && (
                    <label style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8, textAlign: 'left' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a' }}>Mobile money number</span>
                      <input 
                        value={profileForm.mobileMoneyNumber} 
                        onChange={(event) => setProfileForm({ ...profileForm, mobileMoneyNumber: event.target.value })} 
                        placeholder="e.g., 0779104102"
                        required
                        style={{ padding: '10px 14px', borderRadius: 10, border: '1.5px solid #d9efe0', fontSize: '0.9rem', outline: 'none', background: '#fff', color: '#000000', fontWeight: 600 }}
                      />
                    </label>
                  )}
                </div>
              </div>
              <div className="form-footer">
                <p>These details power patient search, distance display, order routing, and pharmacy readiness checks.</p>
                <button className="primary-btn" disabled={saving}><Save size={16} /> {saving ? 'Saving...' : 'Save store setup'}</button>
              </div>
            </form>
          </section>
        )}
      </main>

      {showMedicineModal && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <form className="medicine-modal" onSubmit={submitMedicine}>
            <button type="button" className="modal-close" onClick={() => setShowMedicineModal(false)}><X size={18} /></button>
            <h2>{editingMedicine ? 'Edit medicine' : 'Add medicine'}</h2>
            <button type="button" className="upload-box" onClick={() => imageInputRef.current?.click()}>
              {selectedImage ? <><CheckCircle2 size={20} /> {selectedImage.name}</> : <><UploadCloud size={24} /> Upload product image</>}
            </button>
            <input ref={imageInputRef} type="file" hidden accept="image/png,image/jpeg,image/jpg,image/webp" onChange={(event) => setSelectedImage(event.target.files?.[0] || null)} />
            <label><span>Name</span><input value={medicineForm.name} onChange={(event) => setMedicineForm({ ...medicineForm, name: event.target.value })} required /></label>
            <div className="form-grid">
              <label><span>Price ZMW</span><input type="number" min="0" step="0.01" value={medicineForm.price} onChange={(event) => setMedicineForm({ ...medicineForm, price: event.target.value })} required /></label>
              <label><span>Stock units</span><input type="number" min="0" value={medicineForm.stock} onChange={(event) => setMedicineForm({ ...medicineForm, stock: event.target.value })} required /></label>
            </div>
            <div className="form-grid">
              <label><span>Expiry Date</span><input type="date" value={medicineForm.expiresAt} onChange={(event) => setMedicineForm({ ...medicineForm, expiresAt: event.target.value })} /></label>
              <label><span>Low-stock alert level</span><input type="number" min="0" value={medicineForm.reorderLevel} onChange={(event) => setMedicineForm({ ...medicineForm, reorderLevel: event.target.value })} placeholder="Default: 10" /></label>
            </div>
            <div className="form-grid">
              <label><span>Batch Number</span><input value={medicineForm.batchNumber} onChange={(event) => setMedicineForm({ ...medicineForm, batchNumber: event.target.value })} placeholder="Optional" /></label>
              <label>
                <span>Category</span>
                <select value={medicineForm.category} onChange={(event) => setMedicineForm({ ...medicineForm, category: event.target.value })}>
                  {['General', 'Pain Relief', 'Antibiotics', 'Vitamins', 'Chronic Care', 'First Aid', 'Maternal Health', 'Child Health'].map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </label>
            </div>
            <label><span>Description</span><textarea value={medicineForm.description} onChange={(event) => setMedicineForm({ ...medicineForm, description: event.target.value })} /></label>
            <div className="modal-actions">
              <button type="button" className="secondary-btn" onClick={() => setShowMedicineModal(false)}>Cancel</button>
              <button className="primary-btn" disabled={saving}><ImageIcon size={16} /> {saving ? 'Saving...' : 'Save medicine'}</button>
            </div>
          </form>
        </div>
      )}

      {selectedOrder && (
        <OrderDrawer
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onStatus={(status) => updateOrderStatus(selectedOrder, status)}
        />
      )}

      <style>{`
        .pharmacy-page { min-height: 100vh; background: #f8fafc; color: #0f172a; display: flex; font-family: Inter, system-ui, sans-serif; }
        .pharmacy-loading { align-items: center; justify-content: center; flex-direction: column; gap: 14px; color: #16a34a; font-weight: 800; }
        .spin { animation: pharmacySpin 0.9s linear infinite; }
        @keyframes pharmacySpin { to { transform: rotate(360deg); } }
        .pharmacy-sidebar { width: 280px; background: #fff; border-right: 1px solid #e2e8f0; padding: 24px; position: sticky; top: 64px; height: calc(100vh - 64px); display: flex; flex-direction: column; gap: 24px; }
        .store-mark { display: flex; gap: 12px; align-items: center; min-width: 0; }
        .store-icon { width: 40px; height: 40px; border-radius: 8px; background: #16a34a; color: #fff; display: grid; place-items: center; flex: 0 0 auto; }
        .store-mark strong, .store-mark span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .store-mark strong { font-size: 0.95rem; }
        .store-mark span { color: #000000; font-size: 0.8rem; font-weight: 700; }
        .pharmacy-tabs { display: grid; gap: 8px; }
        .pharmacy-tabs button { min-height: 44px; border-radius: 8px; display: flex; align-items: center; gap: 10px; padding: 0 12px; color: #000000; font-weight: 800; text-align: left; }
        .pharmacy-tabs button.active { background: #dcfce7; color: #15803d; }
        .readiness { margin-top: auto; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; background: #f8fafc; }
        .readiness-head { display: flex; justify-content: space-between; font-size: 0.8rem; color: #000000; font-weight: 800; margin-bottom: 10px; }
        .readiness-head strong { color: #16a34a; }
        .readiness-track { height: 8px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
        .readiness-track span { display: block; height: 100%; background: #16a34a; }
        .readiness button { margin-top: 12px; width: 100%; height: 38px; border-radius: 8px; background: #0f172a; color: white; font-weight: 800; }
        .pharmacy-main { flex: 1; padding: 36px; min-width: 0; }
        .pharmacy-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; margin-bottom: 22px; }
        .eyebrow { color: #16a34a; font-weight: 900; font-size: 0.75rem; text-transform: uppercase; }
        .pharmacy-header h1 { font-size: 2rem; line-height: 1.1; margin: 6px 0; }
        .pharmacy-header p { color: #000000; font-weight: 600; margin: 0; }
        .header-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: flex-end; }
        .primary-btn, .secondary-btn, .panel-title button, .setup-alert button, .sync-box button, .row-actions button, .coordinates button { min-height: 40px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 0 14px; font-weight: 900; }
        .primary-btn { background: #16a34a; color: white; }
        .secondary-btn, .panel-title button, .sync-box button, .coordinates button { background: #fff; color: #0f172a; border: 1px solid #e2e8f0; }
        button:disabled { opacity: 0.6; cursor: not-allowed; }
        .setup-alert { display: flex; gap: 12px; align-items: center; background: #fff7ed; border: 1px solid #fed7aa; color: #9a3412; border-radius: 8px; padding: 14px 16px; margin-bottom: 22px; }
        .setup-alert p { margin: 2px 0 0; font-size: 0.86rem; font-weight: 650; }
        .setup-alert button { margin-left: auto; background: #f97316; color: #fff; flex: 0 0 auto; }
        .stat-grid { display: grid; grid-template-columns: repeat(4, minmax(160px, 1fr)); gap: 16px; margin-bottom: 16px; }
        .metric, .panel { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; box-shadow: 0 10px 20px rgba(15, 23, 42, 0.04); }
        .metric { padding: 18px; display: flex; gap: 14px; align-items: center; }
        .metric-icon { width: 42px; height: 42px; border-radius: 8px; display: grid; place-items: center; flex: 0 0 auto; }
        .metric span { color: #000000; font-weight: 800; font-size: 0.8rem; }
        .metric strong { display: block; font-size: 1.45rem; line-height: 1.2; }
        .overview-grid { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(280px, 0.8fr); gap: 16px; }
        .lower-overview { margin-top: 16px; grid-template-columns: minmax(0, 1fr) minmax(280px, 0.7fr); }
        .panel { padding: 20px; min-width: 0; }
        .panel-title { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 16px; }
        .panel-title h2 { display: flex; align-items: center; gap: 10px; font-size: 1.05rem; margin: 0; }
        .toolbar { min-height: 46px; border: 1px solid #e2e8f0; border-radius: 8px; display: flex; align-items: center; gap: 10px; padding: 0 12px; margin-bottom: 14px; color: #000000; background: #f8fafc; }
        .toolbar input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: #000000; font-weight: 650; }
        .order-list { display: grid; gap: 10px; }
        .order-card { border: 1px solid #e2e8f0; border-radius: 8px; background: #fff; padding: 14px; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; text-align: left; width: 100%; }
        .order-card:hover { border-color: #86efac; }
        .order-main { min-width: 0; }
        .order-title { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
        .order-title strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 280px; }
        .status-pill { border-radius: 999px; padding: 4px 9px; font-weight: 900; font-size: 0.72rem; }
        .order-meta { color: #000000; font-size: 0.82rem; font-weight: 700; }
        .order-items { color: #000000; font-size: 0.84rem; font-weight: 700; margin-top: 8px; }
        .order-total { text-align: right; font-size: 1rem; font-weight: 950; }
        .filter-strip { display: flex; gap: 8px; flex-wrap: wrap; margin: -2px 0 16px; }
        .filter-strip button { min-height: 36px; border-radius: 999px; padding: 0 12px; display: inline-flex; align-items: center; gap: 8px; background: #fff; border: 1px solid #e2e8f0; color: #475569; font-weight: 850; }
        .filter-strip button.active { background: #0f172a; border-color: #0f172a; color: #fff; }
        .filter-strip span { min-width: 24px; height: 24px; border-radius: 999px; display: grid; place-items: center; background: #f1f5f9; color: #000000; font-size: 0.78rem; }
        .filter-strip button.active span { background: rgba(255,255,255,0.18); color: #fff; }
        .health-list { display: grid; gap: 10px; }
        .health-item { display: flex; align-items: center; gap: 10px; font-weight: 800; color: #000000; }
        .health-item svg { color: #16a34a; }
        .health-item.missing svg { color: #f97316; }
        .sync-box { margin-top: 18px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; display: grid; gap: 8px; }
        .sync-box span { color: #000000; font-size: 0.78rem; font-weight: 800; }
        .sync-box strong { font-size: 0.9rem; }
        .restock-list { display: grid; gap: 10px; }
        .restock-row { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 14px; padding: 12px; border: 1px solid #e2e8f0; border-radius: 8px; background: #fff; text-align: left; }
        .restock-row:hover { border-color: #fdba74; background: #fff7ed; }
        .restock-row strong, .restock-row span { display: block; }
        .restock-row strong { color: #000000; }
        .restock-row div span { color: #000000; font-size: 0.82rem; font-weight: 700; }
        .inventory-snapshot { display: grid; gap: 12px; }
        .inventory-snapshot > strong { font-size: 2rem; line-height: 1; }
        .inventory-snapshot > span { color: #000000; font-weight: 700; }
        .snapshot-grid, .inventory-summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
        .snapshot-grid span, .mini-stat { border: 1px solid #e2e8f0; background: #f8fafc; border-radius: 8px; padding: 10px; color: #000000; font-size: 0.78rem; font-weight: 850; }
        .snapshot-grid b, .mini-stat strong { display: block; color: #000000; font-size: 1rem; }
        .inventory-summary { grid-template-columns: repeat(4, minmax(130px, 1fr)); margin-bottom: 14px; }
        .mini-stat.warning { border-color: #fed7aa; background: #fff7ed; color: #9a3412; }
        .mini-stat.danger { border-color: #fecaca; background: #fef2f2; color: #991b1b; }
        .stock.warning { color: #ea580c; }
        .inventory-table { display: grid; gap: 0; overflow-x: auto; }
        .inventory-head, .inventory-row { min-width: 780px; display: grid; grid-template-columns: minmax(260px, 1.5fr) 130px 100px 110px 130px; align-items: center; gap: 14px; }
        .inventory-head { padding: 12px 14px; color: #000000; font-size: 0.74rem; font-weight: 900; text-transform: uppercase; background: #f8fafc; border-radius: 8px; }
        .inventory-row { padding: 14px; border-bottom: 1px solid #f1f5f9; }
        .medicine-cell { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .medicine-cell img, .image-fallback { width: 42px; height: 42px; border-radius: 8px; object-fit: cover; background: #f1f5f9; display: grid; place-items: center; color: #000000; flex: 0 0 auto; }
        .medicine-cell strong, .medicine-cell span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .medicine-cell span { color: #000000; font-size: 0.8rem; font-weight: 650; }
        .stock { color: #15803d; font-weight: 900; }
        .stock.danger { color: #dc2626; }
        .row-actions { display: flex; align-items: center; gap: 8px; }
        .row-actions button { background: #f8fafc; border: 1px solid #e2e8f0; color: #000000; }
        .row-actions .icon-danger { color: #dc2626; width: 40px; padding: 0; }
        .intelligence-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-top: 16px; }
        .intelligence-list { display: flex; flex-direction: column; gap: 10px; }
        .intelligence-list.row-layout { display: grid; grid-template-columns: repeat(auto-fill, minmax(400px, 1fr)); }
        .intelligence-item { display: flex; align-items: center; justify-content: space-between; padding: 14px; border-radius: 8px; border: 1px solid #e2e8f0; background: #fff; }
        .intelligence-item > div { display: flex; flex-direction: column; gap: 4px; }
        .intelligence-item strong { color: #000000; font-size: 0.95rem; }
        .intelligence-item span { color: #000000; font-size: 0.82rem; font-weight: 600; }
        .intelligence-item.warning { border-color: #fed7aa; background: #fff7ed; }
        .intelligence-item.warning strong { color: #9a3412; }
        .intelligence-item.danger { border-color: #fecaca; background: #fef2f2; }
        .intelligence-item.danger strong { color: #b91c1c; }
        .intelligence-item.primary { border-color: #bfdbfe; background: #eff6ff; }
        .intelligence-item.primary strong { color: #1e3a8a; }
        .intelligence-item.success { border-color: #bbf7d0; background: #f0fdf4; }
        .intelligence-item.success strong { color: #166534; }
        .rx-meds { display: flex; flex-wrap: wrap; gap: 6px; }
        .rx-med { padding: 4px 8px; border-radius: 4px; font-size: 0.75rem; font-weight: 800; border: 1px solid transparent; }
        .rx-med.in-stock { background: #dcfce7; color: #15803d; border-color: #bbf7d0; }
        .rx-med.out-stock { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
        .settings-form, .medicine-modal { display: grid; gap: 14px; }
        .settings-form label, .medicine-modal label { display: grid; gap: 7px; font-weight: 850; color: #000000; }
        .settings-form label span, .medicine-modal label span { font-size: 0.82rem; }
        .settings-form input, .settings-form select, .medicine-modal input, .medicine-modal select, .medicine-modal textarea { width: 100%; border: 1.5px solid #e2e8f0; border-radius: 8px; padding: 12px 13px; outline: 0; color: #000000; background: white; }
        .medicine-modal textarea { min-height: 88px; resize: vertical; }
        .form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
        .coordinates { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; align-items: end; }
        .switch-stack { display: grid; gap: 10px; align-content: end; }
        .switch-row { display: flex !important; grid-template-columns: none !important; align-items: center; gap: 10px !important; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; }
        .switch-row input { width: 18px; height: 18px; }
        .form-footer { border-top: 1px solid #e2e8f0; padding-top: 16px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
        .form-footer p { color: #000000; font-size: 0.86rem; font-weight: 650; margin: 0; }
        .modal-overlay, .drawer-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(15, 23, 42, 0.72); backdrop-filter: blur(8px); display: flex; }
        .modal-overlay { align-items: center; justify-content: center; padding: 20px; }
        .medicine-modal { width: min(540px, 100%); max-height: 92vh; overflow-y: auto; background: #fff; border-radius: 8px; padding: 24px; position: relative; }
        .medicine-modal h2 { margin: 0 0 4px; }
        .modal-close { position: absolute; top: 16px; right: 16px; width: 36px; height: 36px; display: grid; place-items: center; border-radius: 8px; background: #f8fafc; color: #000000; }
        .upload-box { min-height: 76px; border: 1.5px dashed #cbd5e1; border-radius: 8px; background: #f8fafc; color: #000000; display: flex; align-items: center; justify-content: center; gap: 10px; font-weight: 900; }
        .modal-actions { display: flex; justify-content: flex-end; gap: 10px; }
        .drawer-overlay { justify-content: flex-end; }
        .order-drawer { width: min(520px, 100%); background: white; height: 100%; padding: 24px; overflow-y: auto; display: flex; flex-direction: column; gap: 18px; }
        .drawer-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; }
        .drawer-head h2 { margin: 4px 0; }
        .drawer-head button { width: 38px; height: 38px; border-radius: 8px; background: #f8fafc; color: #000000; display: grid; place-items: center; flex: 0 0 auto; }
        .drawer-section { border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; }
        .drawer-section h3 { margin: 0 0 12px; font-size: 0.88rem; color: #000000; text-transform: uppercase; }
        .drawer-line { display: flex; justify-content: space-between; gap: 16px; padding: 8px 0; color: #000000; font-weight: 700; }
        .drawer-total { font-size: 1.1rem; color: #16a34a; font-weight: 950; border-top: 1px solid #e2e8f0; margin-top: 10px; padding-top: 14px; }
        .drawer-actions { margin-top: auto; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
        .drawer-actions button { min-height: 44px; border-radius: 8px; font-weight: 950; }
        .drawer-actions .accept { background: #16a34a; color: #fff; }
        .drawer-actions .ready { background: #0f172a; color: #fff; }
        .drawer-actions .reject { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }
        .drawer-actions .done { background: #dcfce7; color: #166534; }
        .empty-state { padding: 42px 20px; display: grid; place-items: center; text-align: center; color: #000000; }
        .empty-state svg { color: #cbd5e1; margin-bottom: 10px; }
        .empty-state strong { color: #000000; }
        @media (max-width: 980px) {
          .pharmacy-page { display: block; }
          .pharmacy-sidebar { position: static; width: auto; height: auto; }
          .pharmacy-main { padding: 24px; }
          .stat-grid, .overview-grid { grid-template-columns: 1fr 1fr; }
          .inventory-summary { grid-template-columns: 1fr 1fr; }
        }
        @media (max-width: 700px) {
          .pharmacy-main { padding: 18px; }
          .pharmacy-header, .setup-alert, .form-footer { align-items: stretch; flex-direction: column; }
          .setup-alert button { margin-left: 0; }
          .stat-grid, .overview-grid, .form-grid, .coordinates, .drawer-actions, .inventory-summary, .snapshot-grid { grid-template-columns: 1fr; }
          .pharmacy-tabs { grid-template-columns: 1fr 1fr; }
          .order-card { grid-template-columns: 1fr; }
          .order-total { text-align: left; }
        }
      `}</style>
    </div>
  );
};

const Metric = ({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: string; tone: string }) => (
  <div className="metric">
    <div className="metric-icon" style={{ color: tone, background: `${tone}12` }}><Icon size={21} /></div>
    <div><span>{label}</span><strong>{value}</strong></div>
  </div>
);

const PanelTitle = ({ icon: Icon, title, action }: { icon: LucideIcon; title: string; action?: React.ReactNode }) => (
  <div className="panel-title">
    <h2><Icon size={19} color="#16a34a" /> {title}</h2>
    {action}
  </div>
);

const HealthItem = ({ ok, label }: { ok: boolean; label: string }) => (
  <div className={`health-item ${ok ? '' : 'missing'}`}>
    {ok ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
    <span>{label}</span>
  </div>
);

const EmptyState = ({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) => (
  <div className="empty-state">
    <Icon size={42} />
    <strong>{title}</strong>
    <span>{text}</span>
  </div>
);

const MiniStat = ({ label, value, tone }: { label: string; value: string; tone?: 'warning' | 'danger' }) => (
  <div className={`mini-stat ${tone || ''}`}>
    <span>{label}</span>
    <strong>{value}</strong>
  </div>
);

const OrderRow = ({ order, onOpen, detailed = false }: { order: Order; onOpen: () => void; detailed?: boolean }) => {
  const patientName = order.patient ? `${order.patient.firstName} ${order.patient.lastName}` : 'Patient';
  const itemSummary = (order.items || []).map((item) => `${item.medicine?.name || 'Medicine'} x${item.quantity}`).join(', ');
  const tone = statusTone[order.status] || statusTone.PENDING;

  return (
    <button className="order-card" onClick={onOpen}>
      <div className="order-main">
        <div className="order-title">
          <strong>{patientName}</strong>
          <span className="status-pill" style={{ color: tone.color, background: tone.bg }}>{tone.label}</span>
        </div>
        <div className="order-meta">#{order.id.slice(0, 8).toUpperCase()} • {new Date(order.createdAt).toLocaleString()}</div>
        {detailed && <div className="order-items">{itemSummary || 'Order items unavailable'}</div>}
      </div>
      <div className="order-total">{currency(getOrderTotal(order))}</div>
    </button>
  );
};

const OrderDrawer = ({ order, onClose, onStatus }: { order: Order; onClose: () => void; onStatus: (status: OrderStatus) => void }) => {
  const tone = statusTone[order.status] || statusTone.PENDING;
  const patientName = order.patient ? `${order.patient.firstName} ${order.patient.lastName}` : 'Patient';

  return (
    <div className="drawer-overlay" role="dialog" aria-modal="true">
      <aside className="order-drawer">
        <div className="drawer-head">
          <div>
            <span className="status-pill" style={{ color: tone.color, background: tone.bg }}>{tone.label}</span>
            <h2>Order #{order.id.slice(0, 8).toUpperCase()}</h2>
            <p>{new Date(order.createdAt).toLocaleString()}</p>
          </div>
          <button onClick={onClose} aria-label="Close order details"><X size={18} /></button>
        </div>

        <section className="drawer-section">
          <h3>Patient</h3>
          <div className="drawer-line"><span>Name</span><strong>{patientName}</strong></div>
          <div className="drawer-line"><span>Phone</span><strong>{order.patient?.user?.phoneNumber || 'Not provided'}</strong></div>
          <div className="drawer-line"><span>Patient ID</span><strong>BWH-{order.patient?.userId?.slice(0, 8).toUpperCase() || 'UNKNOWN'}</strong></div>
        </section>

        <section className="drawer-section">
          <h3>Medicines</h3>
          {(order.items || []).map((item) => (
            <div className="drawer-line" key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 32, height: 32, borderRadius: 6, overflow: 'hidden', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {item.medicine?.imageUrl ? (
                    <img src={getImageUrl(item.medicine.imageUrl)} alt={item.medicine.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <PackageCheck size={16} color="#16a34a" />
                  )}
                </div>
                <div>
                  <strong style={{ display: 'block', fontSize: '0.9rem', color: '#0f172a' }}>{item.medicine?.name || 'Medicine'}</strong>
                  <span style={{ fontSize: '0.75rem', color: '#000000', fontWeight: 650 }}>Qty: {item.quantity}</span>
                </div>
              </div>
              <strong style={{ fontSize: '0.9rem' }}>{currency(item.priceAtTime * item.quantity)}</strong>
            </div>
          ))}
          <div className="drawer-line drawer-total"><span>Total</span><strong>{currency(getOrderTotal(order))}</strong></div>
        </section>

        {order.estimatedMinutes && (
          <section className="drawer-section">
            <h3>Fulfilment</h3>
            <div className="drawer-line"><span>Estimated time</span><strong>{order.estimatedMinutes} minutes</strong></div>
          </section>
        )}

        <div className="drawer-actions">
          {(order.status === 'PENDING' || order.status === 'PAID') && (
            <>
              <button className="accept" onClick={() => onStatus('ACCEPTED')}><Check size={16} /> Accept</button>
              <button className="reject" onClick={() => onStatus('REJECTED')}>Reject</button>
            </>
          )}
          {order.status === 'ACCEPTED' && <button className="ready" onClick={() => onStatus('READY')}><PackageCheck size={16} /> Mark ready</button>}
          {order.status === 'READY' && <button className="done" onClick={() => onStatus('DELIVERED')}><Truck size={16} /> Complete order</button>}
          {!['PENDING', 'PAID', 'ACCEPTED', 'READY'].includes(order.status) && <button className="secondary-btn" onClick={onClose}>Close</button>}
        </div>
      </aside>
    </div>
  );
};

export default PharmacyDashboard;
