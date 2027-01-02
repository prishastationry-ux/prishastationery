import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Search,
  Plus,
  Trash2,
  Printer,
  Download,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  DollarSign,
  Smartphone,
  Calendar,
  Filter,
  CreditCard,
  Building,
  RefreshCw,
  Share2,
  Check,
  Edit2,
  ArrowUpDown,
  TrendingUp,
  Tag
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { OnlineServiceJob, OnlineServiceExpense, StoreSettings } from '../types';
import { fmtFixed } from '../lib/numberUtils';

interface OnlineServicesPortalProps {
  onNavigateBack: () => void;
  jobs: OnlineServiceJob[];
  onUpdateJobs: (updater: (prev: OnlineServiceJob[]) => OnlineServiceJob[]) => void;
  expenses: OnlineServiceExpense[];
  onUpdateExpenses: (updater: (prev: OnlineServiceExpense[]) => OnlineServiceExpense[]) => void;
  storeSettings: StoreSettings;
  showToast: (msg: string) => void;
  isAdminUnlocked: boolean;
}

// Pre-configured government & cyber cafe service catalog
const DEFAULT_SERVICES = [
  { id: 'srv_1', name: 'i-ખેડૂત પોર્ટલ અરજી', defaultRate: 100, category: 'કિસાન સેવા' },
  { id: 'srv_2', name: 'નવું પાન કાર્ડ (PAN Card)', defaultRate: 150, category: 'ઓળખ કાર્ડ' },
  { id: 'srv_3', name: 'પાન કાર્ડ સુધારો (Correction)', defaultRate: 150, category: 'ઓળખ કાર્ડ' },
  { id: 'srv_4', name: 'આધાર સ્માર્ટ PVC કાર્ડ પ્રિન્ટ', defaultRate: 50, category: 'આધાર સેવા' },
  { id: 'srv_5', name: 'આયુષ્માન ભારત કાર્ડ (PMJAY)', defaultRate: 50, category: 'આરોગ્ય' },
  { id: 'srv_6', name: 'PM કિસાન સન્માન નિધિ e-KYC', defaultRate: 50, category: 'કિસાન સેવા' },
  { id: 'srv_7', name: 'આવકનો દાખલો (Income Cert)', defaultRate: 100, category: 'દાખલા' },
  { id: 'srv_8', name: 'જાતિનો દાખલો (Caste Cert)', defaultRate: 100, category: 'દાખલા' },
  { id: 'srv_9', name: 'ચૂંટણી કાર્ડ ડાઉનલોડ / સુધારો', defaultRate: 50, category: 'ઓળખ કાર્ડ' },
  { id: 'srv_10', name: 'ડ્રાઇવિંગ લાયસન્સ અરજી / RTO', defaultRate: 150, category: 'વાહન સેવા' },
  { id: 'srv_11', name: 'લાઇટ બિલ ઓનલાઇન ભરવું', defaultRate: 20, category: 'યુટિલિટી' },
  { id: 'srv_12', name: 'પાસપોર્ટ સાઇઝ ફોટો (૮ નંગ)', defaultRate: 50, category: 'ફોટો' },
  { id: 'srv_13', name: 'પોલીસ વેરિફિકેશન / ચારિત્ર્ય', defaultRate: 100, category: 'સર્ટિફિકેટ' },
  { id: 'srv_14', name: 'વિધવા / વૃદ્ધ પેન્શન સહાય', defaultRate: 100, category: 'સમાજ કલ્યાણ' },
  { id: 'srv_15', name: 'રેશન કાર્ડ કૂપન / નામ ઉમેરો', defaultRate: 100, category: 'પુરવઠો' },
  { id: 'srv_16', name: 'સરકારી ભરતી ઓનલાઇન ફોર્મ', defaultRate: 100, category: 'ભરતી ફોર્મ' }
];

export const OnlineServicesPortal: React.FC<OnlineServicesPortalProps> = ({
  onNavigateBack,
  jobs = [],
  onUpdateJobs,
  expenses = [],
  onUpdateExpenses,
  storeSettings,
  showToast,
  isAdminUnlocked
}) => {
  const todayStr = useMemo(() => {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }, []);

  const [activeTab, setActiveTab] = useState<'jobs' | 'expenses' | 'daily_closing' | 'services_master'>('jobs');
  
  // Custom Services Catalog State (Editable by user for forms, xerox, lamination, color print, vastu, etc.)
  const [customServices, setCustomServices] = useState<Array<{ id: string; name: string; defaultRate: number; category: string }>>(() => {
    try {
      const saved = localStorage.getItem('prisha_online_services_catalog_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(s => s && s.id !== 'srv_17' && s.id !== 'srv_18' && s.id !== 'srv_19' && s.id !== 'srv_20');
        }
      }
      return DEFAULT_SERVICES;
    } catch {
      return DEFAULT_SERVICES;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('prisha_online_services_catalog_v2', JSON.stringify(customServices));
    } catch {}
  }, [customServices]);

  // New Service Form State in Master tab
  const [newCatalogName, setNewCatalogName] = useState('');
  const [newCatalogRate, setNewCatalogRate] = useState<number | ''>(50);
  const [newCatalogCategory, setNewCatalogCategory] = useState('સરકારી ફોર્મ');
  const [editingCatalogService, setEditingCatalogService] = useState<{ id: string; name: string; defaultRate: number; category: string } | null>(null);

  // Job Filters
  const [jobSearch, setJobSearch] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState<'all' | 'pending' | 'in_progress' | 'completed' | 'unpaid'>('all');
  const [jobDateFilter, setJobDateFilter] = useState<'all' | 'today' | 'custom'>('all');
  const [jobCustomDate, setJobCustomDate] = useState(todayStr);

  // New Job Form State
  const [showAddJobModal, setShowAddJobModal] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerMobile, setNewCustomerMobile] = useState('');
  const [newAmount, setNewAmount] = useState<number | ''>(100);
  const [newPaymentMode, setNewPaymentMode] = useState<'Cash' | 'UPI' | 'બાકી'>('Cash');
  const [newPaymentStatus, setNewPaymentStatus] = useState<'Paid' | 'Pending'>('Paid');
  const [newStatus, setNewStatus] = useState<'completed' | 'pending' | 'in_progress'>('completed');
  const [newAppNo, setNewAppNo] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newJobDate, setNewJobDate] = useState(todayStr);

  // Editing Job State
  const [editingJob, setEditingJob] = useState<OnlineServiceJob | null>(null);

  // New Expense Form State
  const [showAddExpenseModal, setShowAddExpenseModal] = useState(false);
  const [newExpenseTitle, setNewExpenseTitle] = useState('');
  const [newExpenseAmount, setNewExpenseAmount] = useState<number | ''>('');
  const [newExpenseCategory, setNewExpenseCategory] = useState('CSC / પોર્ટલ વોલેટ રિચાર્જ');
  const [newExpenseDate, setNewExpenseDate] = useState(todayStr);
  const [newExpenseMode, setNewExpenseMode] = useState<'Cash' | 'UPI' | 'Bank'>('UPI');
  const [newExpenseNotes, setNewExpenseNotes] = useState('');

  // Daily Closing Tab State (Supports Daily, Monthly, Yearly/FY and Quick Expense Logger)
  const [closingDate, setClosingDate] = useState(todayStr);
  const [closingPeriod, setClosingPeriod] = useState<'daily' | 'month' | 'year' | 'all'>('daily');
  const [quickExpTitle, setQuickExpTitle] = useState('');
  const [quickExpAmount, setQuickExpAmount] = useState<number | ''>('');
  const [quickExpCategory, setQuickExpCategory] = useState('ચા-પાણી / નાસ્તો');
  const [quickExpMode, setQuickExpMode] = useState<'Cash' | 'UPI' | 'Bank'>('Cash');

  // In-App Confirm Delete Modal State (Replaces blocked window.confirm)
  const [deleteConfirmState, setDeleteConfirmState] = useState<{
    isOpen: boolean;
    type: 'catalog' | 'job' | 'expense';
    id: string;
    title: string;
  } | null>(null);

  // Generate unique sequential token number
  const generateNextToken = () => {
    const count = jobs.length + 1;
    return `OS-${String(count).padStart(3, '0')}`;
  };

  // Add or update custom service in catalog
  const handleSaveCatalogService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatalogName.trim()) {
      showToast('⚠️ કૃપા કરીને સેવા કે ફોર્મનું નામ લખો!');
      return;
    }
    const rate = typeof newCatalogRate === 'number' ? newCatalogRate : parseFloat(newCatalogRate) || 0;

    if (editingCatalogService) {
      setCustomServices(prev =>
        prev.map(s => (s.id === editingCatalogService.id ? { ...s, name: newCatalogName.trim(), defaultRate: rate, category: newCatalogCategory } : s))
      );
      showToast(`✅ સેવા સુધારી દેવાઈ: ${newCatalogName}`);
      setEditingCatalogService(null);
    } else {
      const newSrv = {
        id: `srv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: newCatalogName.trim(),
        defaultRate: rate,
        category: newCatalogCategory
      };
      setCustomServices(prev => [newSrv, ...prev]);
      showToast(`✅ નવી સેવા / ફોર્મ ઉમેરાઈ ગયું: ${newSrv.name}`);
    }

    setNewCatalogName('');
    setNewCatalogRate(50);
  };

  const handleDeleteCatalogService = (id: string, name: string) => {
    setDeleteConfirmState({
      isOpen: true,
      type: 'catalog',
      id,
      title: name
    });
  };

  // Add new online job
  const handleCreateJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServiceName.trim()) {
      showToast('⚠️ કૃપા કરીને કામ/સેવાનું નામ લખો!');
      return;
    }
    const amt = typeof newAmount === 'number' ? newAmount : parseFloat(newAmount) || 0;

    const newJob: OnlineServiceJob = {
      id: `job_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      tokenNo: generateNextToken(),
      serviceName: newServiceName.trim(),
      customerName: newCustomerName.trim() || 'ગ્રાહક',
      mobile: newCustomerMobile.trim(),
      amount: amt,
      paymentMode: newPaymentMode,
      paymentStatus: newPaymentMode === 'બાકી' ? 'Pending' : newPaymentStatus,
      status: newStatus,
      date: newJobDate || todayStr,
      applicationNo: newAppNo.trim() || undefined,
      notes: newNotes.trim() || undefined,
      createdAt: Date.now()
    };

    onUpdateJobs(prev => [newJob, ...prev]);
    showToast(`✅ ઓનલાઇન સેવા કામ ઉમેરાઈ ગયું: ${newJob.serviceName} (ટોકન #${newJob.tokenNo})`);

    // Reset Form
    setNewServiceName('');
    setNewCustomerName('');
    setNewCustomerMobile('');
    setNewAmount(100);
    setNewPaymentMode('Cash');
    setNewPaymentStatus('Paid');
    setNewStatus('completed');
    setNewAppNo('');
    setNewNotes('');
    setShowAddJobModal(false);
  };

  // Update existing job
  const handleSaveEditJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingJob) return;

    onUpdateJobs(prev =>
      prev.map(j => (j.id === editingJob.id ? editingJob : j))
    );
    showToast(`✅ કામ અપડેટ થયું: ${editingJob.serviceName}`);
    setEditingJob(null);
  };

  // Delete Job
  const handleDeleteJob = (id: string, name: string) => {
    setDeleteConfirmState({
      isOpen: true,
      type: 'job',
      id,
      title: name
    });
  };

  // Quick mark paid
  const handleQuickMarkPaid = (jobId: string, mode: 'Cash' | 'UPI') => {
    onUpdateJobs(prev =>
      prev.map(j => {
        if (j.id === jobId) {
          return {
            ...j,
            paymentMode: mode,
            paymentStatus: 'Paid'
          };
        }
        return j;
      })
    );
    showToast(`💰 પેમેન્ટ ચૂકવાઈ ગયું તરીકે નોંધાયું (${mode})!`);
  };

  // Quick toggle work status
  const handleToggleStatus = (jobId: string) => {
    onUpdateJobs(prev =>
      prev.map(j => {
        if (j.id === jobId) {
          const nextStatus =
            j.status === 'pending'
              ? 'in_progress'
              : j.status === 'in_progress'
              ? 'completed'
              : 'pending';
          return { ...j, status: nextStatus };
        }
        return j;
      })
    );
  };

  // Create Portal Expense
  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = typeof newExpenseAmount === 'number' ? newExpenseAmount : parseFloat(newExpenseAmount as string) || 0;
    if (!newExpenseTitle.trim() || amt <= 0) {
      showToast('⚠️ કૃપા કરીને ખર્ચનું નામ અને રકમ લખો!');
      return;
    }

    const exp: OnlineServiceExpense = {
      id: `exp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      title: newExpenseTitle.trim(),
      amount: amt,
      category: newExpenseCategory,
      date: newExpenseDate || todayStr,
      paymentMode: newExpenseMode,
      notes: newExpenseNotes.trim() || undefined,
      createdAt: Date.now()
    };

    onUpdateExpenses(prev => [exp, ...prev]);
    showToast(`💸 પોર્ટલ ખર્ચ નોંધાયો: ₹${exp.amount} (${exp.title})`);

    setNewExpenseTitle('');
    setNewExpenseAmount('');
    setNewExpenseNotes('');
    setShowAddExpenseModal(false);
  };

  // Send WhatsApp Receipt to Customer
  const handleSendWhatsAppReceipt = (job: OnlineServiceJob) => {
    const statusGuj =
      job.status === 'completed'
        ? '✅ કામ થઈ ગયું છે'
        : job.status === 'in_progress'
        ? '⏳ પ્રોસેસમાં ચાલુ છે'
        : '📝 કામ બાકી છે';

    const paymentGuj =
      job.paymentStatus === 'Paid'
        ? `✅ ચૂકવાઈ ગયું (${job.paymentMode})`
        : `⚠️ બાકી (Due)`;

    const text =
      `🌐 *${storeSettings.storeNameGu || 'પ્રિષા ઓનલાઇન સેવા કેન્દ્ર'}*\n` +
      `🎫 *ટોકન પાવતી / ઓનલાઇਨ કામ પહોંચ*\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `🔢 *ટોકન નં:* #${job.tokenNo}\n` +
      `👤 *ગ્રાહક નામ:* ${job.customerName}\n` +
      `📅 *તારીખ:* ${job.date}\n` +
      `📄 *કામ / સેવા:* ${job.serviceName}\n` +
      (job.applicationNo ? `📌 *અરજી / એકનોલેજમેન્ટ નં:* ${job.applicationNo}\n` : '') +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `💰 *કુલ સર્વિસ ફી:* ₹${fmtFixed(job.amount)}\n` +
      `💳 *પેમેન્ટ સ્થિતિ:* ${paymentGuj}\n` +
      `📊 *કામ સ્ટેટસ:* ${statusGuj}\n` +
      (job.notes ? `💬 *નોંધ:* ${job.notes}\n` : '') +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `📍 *સરનામું:* ${storeSettings.address || 'થરાદ'}\n` +
      `📞 *સંપર્ક:* +91 ${storeSettings.phone}\n` +
      `આભાર! ફરી મુલાકાત લો.`;

    const cleanMobile = (job.mobile || '').replace(/[^0-9]/g, '');
    const phoneParam = cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile;
    const url = phoneParam
      ? `https://wa.me/${phoneParam}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;

    window.open(url, '_blank');
  };

  // Send Daily Summary WhatsApp to Owner
  const handleSendDailySummaryWhatsApp = () => {
    const text =
      `🌐 *${storeSettings.storeNameGu || 'પ્રિષા ઓનલાઇન સેવા કેન્દ્ર'}*\n` +
      `📊 *દૈનિક ઓનલાઇન સેવા પોર્ટલ હિસાબ (Daily Ledger)*\n` +
      `📅 *તારીખ:* ${closingDate}\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `📋 *કુલ કરેલા કામ:* ${closingJobs.length} કામ\n` +
      `💰 *કુલ ઓનલાઇન આવક:* ₹${fmtFixed(closingStats.totalRevenue)}\n` +
      `  • 💵 કાઉન્ટર કેશ રોકડા: ₹${fmtFixed(closingStats.cashRevenue)}\n` +
      `  • 📱 UPI / ઓનલાઇન જમા: ₹${fmtFixed(closingStats.upiRevenue)}\n` +
      `  • ⚠️ ગ્રાહક બાકી રકમ (Dues): ₹${fmtFixed(closingStats.unpaidDue)}\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `💸 *પોર્ટલ ખર્ચા / જાવક:* ₹${fmtFixed(closingStats.totalExpenses)}\n` +
      `📈 *ચોખ્ખો દૈનિક નફો (Net Profit):* ₹${fmtFixed(closingStats.netProfit)}\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `સંચાલક: ${storeSettings.ownerName || 'ભરત ચૌધરી'} | થરાદ`;

    window.open(`https://wa.me/91${storeSettings.phone}?text=${encodeURIComponent(text)}`, '_blank');
  };

  // Export to Excel
  const handleExportExcel = () => {
    try {
      const wb = XLSX.utils.book_new();

      const jobsData = jobs.map((j, idx) => ({
        'ક્રમ': idx + 1,
        'ટોકન નં': j.tokenNo,
        'તારીખ': j.date,
        'સેવા / કામ': j.serviceName,
        'ગ્રાહક નામ': j.customerName,
        'મોબાઇલ': j.mobile,
        'ફી રકમ (₹)': j.amount,
        'પેમેન્ટ મોડ': j.paymentMode,
        'પેમેન્ટ સ્ટેટસ': j.paymentStatus,
        'કામ સ્ટેટસ': j.status,
        'અરજી / રેફરન્સ નં': j.applicationNo || '-',
        'વિશેષ નોંધ': j.notes || '-'
      }));
      const wsJobs = XLSX.utils.json_to_sheet(jobsData);
      XLSX.utils.book_append_sheet(wb, wsJobs, 'ઓનલાઇન કામ રજિસ્ટર');

      const expData = expenses.map((e, idx) => ({
        'ક્રમ': idx + 1,
        'તારીખ': e.date,
        'ખર્ચનું નામ': e.title,
        'કેટેગરી': e.category,
        'રકમ (₹)': e.amount,
        'પેમેન્ટ મોડ': e.paymentMode,
        'નોંધ': e.notes || '-'
      }));
      const wsExp = XLSX.utils.json_to_sheet(expData);
      XLSX.utils.book_append_sheet(wb, wsExp, 'પોર્ટલ ખર્ચા');

      XLSX.writeFile(wb, `Prisha_Online_Services_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
      showToast('📊 Excel રિપોર્ટ ડાઉનલોડ થઈ ગયો!');
    } catch (err) {
      console.error(err);
      showToast('❌ Excel ડાઉનલોડમાં ભૂલ આવી.');
    }
  };

  // Filtered Jobs
  const filteredJobs = useMemo(() => {
    return jobs.filter(j => {
      const q = jobSearch.toLowerCase();
      const matchesSearch =
        !q ||
        j.serviceName.toLowerCase().includes(q) ||
        j.customerName.toLowerCase().includes(q) ||
        (j.mobile || '').includes(q) ||
        (j.tokenNo || '').toLowerCase().includes(q) ||
        (j.applicationNo || '').toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (jobStatusFilter === 'pending' && j.status !== 'pending') return false;
      if (jobStatusFilter === 'in_progress' && j.status !== 'in_progress') return false;
      if (jobStatusFilter === 'completed' && j.status !== 'completed') return false;
      if (jobStatusFilter === 'unpaid' && j.paymentStatus !== 'Pending') return false;

      if (jobDateFilter === 'today' && j.date !== todayStr) return false;
      if (jobDateFilter === 'custom' && j.date !== jobCustomDate) return false;

      return true;
    });
  }, [jobs, jobSearch, jobStatusFilter, jobDateFilter, jobCustomDate, todayStr]);

  // Multi-Period Closing Calculations (Daily, Monthly, Yearly/FY & All-Time)
  const parseDDMMYYYY = (dStr: string) => {
    if (!dStr) return { day: 1, month: 1, year: 2027 };
    const parts = dStr.split('/');
    if (parts.length === 3) {
      return {
        day: parseInt(parts[0], 10) || 1,
        month: parseInt(parts[1], 10) || 1,
        year: parseInt(parts[2], 10) || 2027
      };
    }
    return { day: 1, month: 1, year: 2027 };
  };

  const parsedClosing = useMemo(() => parseDDMMYYYY(closingDate), [closingDate]);

  const matchesPeriod = (dateStr: string) => {
    if (closingPeriod === 'all') return true;
    if (closingPeriod === 'daily') return dateStr === closingDate;
    const p = parseDDMMYYYY(dateStr);
    if (closingPeriod === 'month') {
      return p.month === parsedClosing.month && p.year === parsedClosing.year;
    }
    if (closingPeriod === 'year') {
      return p.year === parsedClosing.year;
    }
    return true;
  };

  const closingJobs = useMemo(() => {
    return jobs.filter(j => matchesPeriod(j.date));
  }, [jobs, closingDate, closingPeriod]);

  const closingExpenses = useMemo(() => {
    return expenses.filter(e => matchesPeriod(e.date));
  }, [expenses, closingDate, closingPeriod]);

  const closingStats = useMemo(() => {
    let totalRevenue = 0;
    let cashRevenue = 0;
    let upiRevenue = 0;
    let unpaidDue = 0;

    closingJobs.forEach(j => {
      const amt = Number(j.amount) || 0;
      totalRevenue += amt;
      if (j.paymentStatus === 'Paid') {
        if (j.paymentMode === 'Cash') cashRevenue += amt;
        else if (j.paymentMode === 'UPI') upiRevenue += amt;
        else cashRevenue += amt;
      } else {
        unpaidDue += amt;
      }
    });

    const totalExpenses = closingExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const netProfit = totalRevenue - totalExpenses;

    return {
      totalRevenue,
      cashRevenue,
      upiRevenue,
      unpaidDue,
      totalExpenses,
      netProfit,
      jobsCount: closingJobs.length,
      expensesCount: closingExpenses.length
    };
  }, [closingJobs, closingExpenses]);

  // Overall 3-Period Overview (Today, This Month, This Year)
  const overviewStats = useMemo(() => {
    const todayP = parseDDMMYYYY(todayStr);

    let tRev = 0, tExp = 0;
    let mRev = 0, mExp = 0;
    let yRev = 0, yExp = 0;

    jobs.forEach(j => {
      const amt = Number(j.amount) || 0;
      const p = parseDDMMYYYY(j.date);
      if (j.date === todayStr) tRev += amt;
      if (p.month === todayP.month && p.year === todayP.year) mRev += amt;
      if (p.year === todayP.year) yRev += amt;
    });

    expenses.forEach(e => {
      const amt = Number(e.amount) || 0;
      const p = parseDDMMYYYY(e.date);
      if (e.date === todayStr) tExp += amt;
      if (p.month === todayP.month && p.year === todayP.year) mExp += amt;
      if (p.year === todayP.year) yExp += amt;
    });

    return {
      todayNet: tRev - tExp,
      todayRev: tRev,
      todayExp: tExp,
      monthNet: mRev - mExp,
      monthRev: mRev,
      monthExp: mExp,
      yearNet: yRev - yExp,
      yearRev: yRev,
      yearExp: yExp,
      monthName: ['જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઓગસ્ટ', 'સપ્ટેમ્બર', 'ઓક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર'][todayP.month - 1] || 'મહિનો',
      yearNum: todayP.year
    };
  }, [jobs, expenses, todayStr]);

  const handleQuickAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = typeof quickExpAmount === 'number' ? quickExpAmount : parseFloat(quickExpAmount as string) || 0;
    if (!quickExpTitle.trim() || amt <= 0) {
      showToast('⚠️ કૃપા કરીને ખર્ચનું નામ અને રકમ લખો!');
      return;
    }

    const exp: OnlineServiceExpense = {
      id: `exp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      title: quickExpTitle.trim(),
      amount: amt,
      category: quickExpCategory,
      date: closingDate || todayStr,
      paymentMode: quickExpMode,
      createdAt: Date.now()
    };

    onUpdateExpenses(prev => [exp, ...prev]);
    showToast(`💸 ખર્ચ નોંધાયો: ₹${exp.amount} (${exp.title})`);
    setQuickExpTitle('');
    setQuickExpAmount('');
  };

  return (
    <div className="w-full h-full bg-white flex flex-col overflow-hidden">
      <div className="flex-1 flex flex-col w-full max-w-6xl mx-auto bg-white">
        
        {/* MODAL HEADER */}
        <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white p-4 sm:p-5 flex items-center justify-between border-b border-blue-900 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400 text-black flex items-center justify-center font-black shadow-md text-xl">
              🌐
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-xl font-black text-white">
                  ઓનલાઇન સેવા કેન્દ્ર & CSC ડિજિટલ પોર્ટલ
                </h2>
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-[10px] font-black px-2 py-0.5 rounded-full">
                  સ્ટેશનરીથી સંપૂર્ણ અલગ ખાતું
                </span>
              </div>
              <p className="text-xs text-blue-200/80 font-bold mt-0.5">
                સરકારી ફોર્મ, વાસ્તુ ફોર્મ, ઝેરોક્ષ, લેમિનેશન, કલર પ્રિન્ટ, પાન-આધાર અને સેવાઓનું રજિસ્ટર
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportExcel}
              className="hidden sm:flex bg-emerald-700 hover:bg-emerald-600 text-white px-3 py-1.5 rounded-xl text-xs font-black items-center gap-1.5 shadow-xs cursor-pointer"
              title="Excel રિપોર્ટ ડાઉનલોડ"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Excel ડાઉનલોડ</span>
            </button>

            <button
              onClick={onNavigateBack}
              className="bg-white/15 hover:bg-red-600 text-white px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer flex items-center gap-1 text-xs font-black"
              title="બંધ કરો"
            >
              <X className="w-5 h-5" />
              <span className="hidden sm:inline">બંધ કરો</span>
            </button>
          </div>
        </div>

        {/* TABS NAVIGATION */}
        <div className="bg-neutral-100 border-b border-neutral-200 px-4 pt-2.5 flex items-center justify-between flex-wrap gap-2 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setActiveTab('jobs')}
              className={`px-3 sm:px-4 py-2 rounded-t-xl text-xs sm:text-sm font-black flex items-center gap-1.5 transition-all cursor-pointer border-t-2 border-x ${
                activeTab === 'jobs'
                  ? 'bg-white text-blue-900 border-blue-900 border-b-white shadow-xs'
                  : 'text-neutral-600 border-transparent hover:text-black hover:bg-neutral-200/60'
              }`}
            >
              <FileText className="w-4 h-4 text-blue-600" />
              <span>📋 કામ રજિસ્ટર ({jobs.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('expenses')}
              className={`px-3 sm:px-4 py-2 rounded-t-xl text-xs sm:text-sm font-black flex items-center gap-1.5 transition-all cursor-pointer border-t-2 border-x ${
                activeTab === 'expenses'
                  ? 'bg-white text-red-900 border-red-800 border-b-white shadow-xs'
                  : 'text-neutral-600 border-transparent hover:text-black hover:bg-neutral-200/60'
              }`}
            >
              <DollarSign className="w-4 h-4 text-red-600" />
              <span>💸 પોર્ટલ ખર્ચા ({expenses.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('daily_closing')}
              className={`px-3 sm:px-4 py-2 rounded-t-xl text-xs sm:text-sm font-black flex items-center gap-1.5 transition-all cursor-pointer border-t-2 border-x ${
                activeTab === 'daily_closing'
                  ? 'bg-white text-emerald-950 border-emerald-700 border-b-white shadow-xs'
                  : 'text-neutral-600 border-transparent hover:text-black hover:bg-neutral-200/60'
              }`}
            >
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <span>📊 દૈનિક રોજમેળ & નફો</span>
            </button>

            <button
              onClick={() => setActiveTab('services_master')}
              className={`px-3 sm:px-4 py-2 rounded-t-xl text-xs sm:text-sm font-black flex items-center gap-1.5 transition-all cursor-pointer border-t-2 border-x ${
                activeTab === 'services_master'
                  ? 'bg-white text-purple-950 border-purple-700 border-b-white shadow-xs'
                  : 'text-neutral-600 border-transparent hover:text-black hover:bg-neutral-200/60'
              }`}
            >
              <Tag className="w-4 h-4 text-purple-600" />
              <span>⚙️ સર્વિસીસ & રેટ લિસ્ટ ({customServices.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-2 pb-2">
            {activeTab === 'jobs' && (
              <button
                onClick={() => setShowAddJobModal(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>+ નવું કામ ઉમેરો</span>
              </button>
            )}

            {activeTab === 'expenses' && (
              <button
                onClick={() => setShowAddExpenseModal(true)}
                className="bg-red-600 hover:bg-red-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>+ નવો ખર્ચ ઉમેરો</span>
              </button>
            )}
          </div>
        </div>

        {/* TAB 1: JOBS REGISTER */}
        {activeTab === 'jobs' && (
          <div className="flex-1 flex flex-col p-4 overflow-hidden space-y-3">
            
            {/* QUICK SERVICE ADD CHIPS */}
            <div className="bg-blue-50/70 p-3 rounded-xl border border-blue-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-black text-blue-950 flex items-center gap-1">
                  <span>⚡ ફાસ્ટ સેવા / ફોર્મ / ઝેરોક્ષ પસંદ કરો (1-ક્લિક કામ ઉમેરો):</span>
                </span>
                <span className="text-[10px] text-blue-700 font-bold">ઓટો ભાવ</span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {customServices.map(srv => (
                  <button
                    key={srv.id}
                    onClick={() => {
                      setNewServiceName(srv.name);
                      setNewAmount(srv.defaultRate);
                      setShowAddJobModal(true);
                    }}
                    className="bg-white hover:bg-blue-600 hover:text-white text-neutral-800 border border-blue-300 px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap shadow-2xs transition-all active:scale-95 cursor-pointer flex items-center gap-1"
                  >
                    <span>{srv.name}</span>
                    <span className="bg-amber-100 text-amber-900 group-hover:bg-white px-1 py-0.2 rounded font-black text-[10px]">
                      ₹{srv.defaultRate}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* SEARCH & FILTERS BAR */}
            <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 w-full sm:w-auto flex-1">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="ગ્રાહક, મોબાઇલ, વાસ્તુ, ઝેરોક્ષ, ટોકન સર્ચ..."
                    value={jobSearch}
                    onChange={e => setJobSearch(e.target.value)}
                    className="w-full text-xs font-bold pl-9 pr-3 py-1.5 bg-white border border-neutral-300 rounded-lg outline-none focus:border-blue-600"
                  />
                </div>

                {/* Status Filter */}
                <select
                  value={jobStatusFilter}
                  onChange={e => setJobStatusFilter(e.target.value as any)}
                  className="bg-white border border-neutral-300 text-xs font-bold p-1.5 rounded-lg outline-none cursor-pointer"
                >
                  <option value="all">બધાં સ્ટેટસ</option>
                  <option value="pending">⏳ બાકી કામ</option>
                  <option value="in_progress">⚙️ પ્રોસેસમાં</option>
                  <option value="completed">✅ પૂર્ણ કામ</option>
                  <option value="unpaid">⚠️ બાકી પેમેન્ટ</option>
                </select>

                {/* Date Filter */}
                <select
                  value={jobDateFilter}
                  onChange={e => setJobDateFilter(e.target.value as any)}
                  className="bg-white border border-neutral-300 text-xs font-bold p-1.5 rounded-lg outline-none cursor-pointer"
                >
                  <option value="all">તમામ તારીખો</option>
                  <option value="today">આજના કામ ({todayStr})</option>
                </select>
              </div>

              <div className="text-xs font-bold text-neutral-500 self-end sm:self-auto">
                કુલ પરિણામ: <span className="font-black text-neutral-900">{filteredJobs.length}</span> કામ
              </div>
            </div>

            {/* JOBS TABLE */}
            <div className="flex-1 overflow-y-auto border border-neutral-200 rounded-xl bg-white shadow-inner">
              {filteredJobs.length === 0 ? (
                <div className="p-12 text-center text-neutral-400 space-y-2">
                  <p className="text-3xl">📝</p>
                  <p className="font-bold text-sm text-neutral-600">હજુ સુધી કોઈ ઓનલાઇન કામ નોંધાયેલ નથી</p>
                  <p className="text-xs">ઉપર "+ નવું કામ ઉમેરો" અથવા સેવા ચિપ પર ક્લિક કરો.</p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-neutral-100 text-neutral-700 font-black sticky top-0 border-b border-neutral-200 z-10">
                    <tr>
                      <th className="p-2.5">ટોકન / તારીખ</th>
                      <th className="p-2.5">સેવા / કામ</th>
                      <th className="p-2.5">ગ્રાહક & મોબાઇલ</th>
                      <th className="p-2.5 text-right">ફી (₹)</th>
                      <th className="p-2.5 text-center">પેમેન્ટ સ્થિતિ</th>
                      <th className="p-2.5 text-center">કામ સ્ટેટસ</th>
                      <th className="p-2.5 text-center">એક્શન (Edit/Delete)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 font-medium">
                    {filteredJobs.map(job => {
                      const isUnpaid = job.paymentStatus === 'Pending' || job.paymentMode === 'બાકી';

                      return (
                        <tr key={job.id} className="hover:bg-blue-50/50 transition-colors">
                          <td className="p-2.5">
                            <span className="font-black font-mono text-blue-900 bg-blue-100 px-1.5 py-0.5 rounded text-[11px]">
                              #{job.tokenNo}
                            </span>
                            <div className="text-[10px] text-neutral-500 font-bold mt-0.5">{job.date}</div>
                          </td>

                          <td className="p-2.5">
                            <div className="font-black text-neutral-900 text-xs">{job.serviceName}</div>
                            {job.applicationNo && (
                              <div className="text-[10px] text-emerald-800 font-mono mt-0.5">
                                નં: <b>{job.applicationNo}</b>
                              </div>
                            )}
                            {job.notes && (
                              <div className="text-[10px] text-neutral-500 italic mt-0.5">{job.notes}</div>
                            )}
                          </td>

                          <td className="p-2.5">
                            <div className="font-bold text-neutral-900">{job.customerName}</div>
                            {job.mobile ? (
                              <div className="text-[10px] text-blue-700 font-mono flex items-center gap-1 mt-0.5">
                                <Smartphone className="w-3 h-3" />
                                <span>{job.mobile}</span>
                              </div>
                            ) : (
                              <div className="text-[10px] text-neutral-400">મોબાઇલ નથી</div>
                            )}
                          </td>

                          <td className="p-2.5 text-right">
                            <span className="font-black text-sm text-neutral-900 font-mono">
                              ₹{fmtFixed(job.amount)}
                            </span>
                            <div className="text-[10px] text-neutral-500 font-bold">
                              {job.paymentMode}
                            </div>
                          </td>

                          <td className="p-2.5 text-center">
                            {isUnpaid ? (
                              <div className="flex flex-col items-center gap-1">
                                <span className="bg-red-100 text-red-800 border border-red-300 font-black px-2 py-0.5 rounded text-[10px]">
                                  ⚠️ બાકી
                                </span>
                                <div className="flex items-center gap-1 mt-0.5">
                                  <button
                                    onClick={() => handleQuickMarkPaid(job.id, 'Cash')}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] font-black px-1.5 py-0.5 rounded cursor-pointer shadow-2xs"
                                    title="રોકડા મળી ગયા"
                                  >
                                    +કેશ
                                  </button>
                                  <button
                                    onClick={() => handleQuickMarkPaid(job.id, 'UPI')}
                                    className="bg-blue-600 hover:bg-blue-700 text-white text-[9px] font-black px-1.5 py-0.5 rounded cursor-pointer shadow-2xs"
                                    title="UPI થી મળ્યા"
                                  >
                                    +UPI
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 font-black px-2 py-0.5 rounded text-[10px] inline-flex items-center gap-0.5">
                                <Check className="w-3 h-3" />
                                <span>ચૂકવાઈ ગયું</span>
                              </span>
                            )}
                          </td>

                          <td className="p-2.5 text-center">
                            <button
                              onClick={() => handleToggleStatus(job.id)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-black border transition-all cursor-pointer flex items-center gap-1 mx-auto ${
                                job.status === 'completed'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                  : job.status === 'in_progress'
                                  ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                                  : 'bg-red-50 text-red-800 border-red-300 hover:bg-red-100'
                              }`}
                              title="સ્ટેટસ બદલવા ક્લિક કરો"
                            >
                              {job.status === 'completed' ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  <span>થઈ ગયું</span>
                                </>
                              ) : job.status === 'in_progress' ? (
                                <>
                                  <Clock className="w-3 h-3 text-amber-600 animate-spin" />
                                  <span>પ્રોસેસમાં</span>
                                </>
                              ) : (
                                <>
                                  <AlertCircle className="w-3 h-3 text-red-600" />
                                  <span>બાકી છે</span>
                                </>
                              )}
                            </button>
                          </td>

                          <td className="p-2.5 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => handleSendWhatsAppReceipt(job)}
                                className="p-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg transition-transform active:scale-95 cursor-pointer"
                                title="ગ્રાહકને WhatsApp પાવતી મોકલો"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => setEditingJob(job)}
                                className="p-1.5 bg-blue-100 hover:bg-blue-200 text-blue-800 rounded-lg cursor-pointer"
                                title="ઓર્ડર એડિટ કરો"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => handleDeleteJob(job.id, job.serviceName)}
                                className="p-1.5 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg cursor-pointer"
                                title="ઓર્ડર ડિલીટ કરો"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

          </div>
        )}

        {/* TAB 2: EXPENSES */}
        {activeTab === 'expenses' && (
          <div className="flex-1 flex flex-col p-4 overflow-hidden space-y-3">
            <div className="bg-red-50 p-3 rounded-xl border border-red-200 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-black text-red-950">💸 પોર્ટલ ખર્ચા & જાવક રજિસ્ટર</h3>
                <p className="text-[10px] text-red-800">CSC વોલેટ રિચાર્જ, ઇન્ટરનેટ બિલ અને સામગ્રી ખર્ચા અહીં નોંધી શકો છો.</p>
              </div>
              <button
                onClick={() => setShowAddExpenseModal(true)}
                className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer shadow-xs"
              >
                + નવો ખર્ચ ઉમેરો
              </button>
            </div>

            <div className="flex-1 overflow-y-auto border border-neutral-200 rounded-xl bg-white shadow-inner">
              {expenses.length === 0 ? (
                <div className="p-12 text-center text-neutral-400 space-y-2">
                  <p className="text-3xl">💸</p>
                  <p className="font-bold text-sm text-neutral-600">હજુ સુધી કોઈ પોર્ટલ ખર્ચ નોંધાયેલ નથી</p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-neutral-100 text-neutral-700 font-black sticky top-0 border-b border-neutral-200">
                    <tr>
                      <th className="p-2.5">તારીખ</th>
                      <th className="p-2.5">ખર્ચનું નામ / વિગત</th>
                      <th className="p-2.5">કેટેગરી</th>
                      <th className="p-2.5 text-right">રકમ (₹)</th>
                      <th className="p-2.5 text-center">પેમેન્ટ મોડ</th>
                      <th className="p-2.5 text-center">એક્શન</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 font-medium">
                    {expenses.map(exp => (
                      <tr key={exp.id} className="hover:bg-red-50/40">
                        <td className="p-2.5 font-mono text-neutral-600">{exp.date}</td>
                        <td className="p-2.5 font-black text-neutral-900">{exp.title}</td>
                        <td className="p-2.5">
                          <span className="bg-neutral-100 text-neutral-800 px-2 py-0.5 rounded font-bold text-[10px]">
                            {exp.category}
                          </span>
                        </td>
                        <td className="p-2.5 text-right font-mono font-black text-red-600">
                          -₹{fmtFixed(exp.amount)}
                        </td>
                        <td className="p-2.5 text-center font-bold text-neutral-700">{exp.paymentMode}</td>
                        <td className="p-2.5 text-center">
                          <button
                            onClick={() => {
                              setDeleteConfirmState({
                                isOpen: true,
                                type: 'expense',
                                id: exp.id,
                                title: exp.title
                              });
                            }}
                            className="p-1.5 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg cursor-pointer"
                            title="ખર્ચ ડિલીટ કરો"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: DAILY, MONTHLY & YEARLY CLOSING + DIRECT DAILY EXPENSES (દુકાન ભાડું, ઘર ભાડું, ચા-પાણી, પેપર) */}
        {activeTab === 'daily_closing' && (
          <div className="flex-1 flex flex-col p-4 overflow-y-auto space-y-4">
            
            {/* 3-Period High-Level Comparison Banner (Today, This Month, This Year) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white p-3 rounded-xl shadow-xs border border-blue-800">
                <span className="text-[11px] font-bold text-blue-200 uppercase">📅 આજનો હિસાબ</span>
                <div className="flex items-baseline justify-between mt-0.5">
                  <span className="text-lg font-black text-white">₹{fmtFixed(overviewStats.todayRev, 0)}</span>
                  <span className={`text-xs font-black px-2 py-0.5 rounded ${overviewStats.todayNet >= 0 ? 'bg-emerald-500/25 text-emerald-300' : 'bg-red-500/25 text-red-300'}`}>
                    નફો: ₹{fmtFixed(overviewStats.todayNet, 0)}
                  </span>
                </div>
                <span className="text-[10px] text-blue-300 font-bold block mt-0.5">ખર્ચ: ₹{fmtFixed(overviewStats.todayExp, 0)}</span>
              </div>

              <div className="bg-gradient-to-r from-emerald-900 to-teal-900 text-white p-3 rounded-xl shadow-xs border border-emerald-800">
                <span className="text-[11px] font-bold text-emerald-200 uppercase">📈 આ મહિનો ({overviewStats.monthName})</span>
                <div className="flex items-baseline justify-between mt-0.5">
                  <span className="text-lg font-black text-white">₹{fmtFixed(overviewStats.monthRev, 0)}</span>
                  <span className={`text-xs font-black px-2 py-0.5 rounded ${overviewStats.monthNet >= 0 ? 'bg-emerald-500/25 text-emerald-300' : 'bg-red-500/25 text-red-300'}`}>
                    નફો: ₹{fmtFixed(overviewStats.monthNet, 0)}
                  </span>
                </div>
                <span className="text-[10px] text-emerald-300 font-bold block mt-0.5">ખર્ચ: ₹{fmtFixed(overviewStats.monthExp, 0)}</span>
              </div>

              <div className="bg-gradient-to-r from-purple-900 to-slate-900 text-white p-3 rounded-xl shadow-xs border border-purple-800">
                <span className="text-[11px] font-bold text-purple-200 uppercase">🏆 વાર્ષિક હિસાબ (વર્ષ {overviewStats.yearNum})</span>
                <div className="flex items-baseline justify-between mt-0.5">
                  <span className="text-lg font-black text-white">₹{fmtFixed(overviewStats.yearRev, 0)}</span>
                  <span className={`text-xs font-black px-2 py-0.5 rounded ${overviewStats.yearNet >= 0 ? 'bg-emerald-500/25 text-emerald-300' : 'bg-red-500/25 text-red-300'}`}>
                    નફો: ₹{fmtFixed(overviewStats.yearNet, 0)}
                  </span>
                </div>
                <span className="text-[10px] text-purple-300 font-bold block mt-0.5">ખર્ચ: ₹{fmtFixed(overviewStats.yearExp, 0)}</span>
              </div>
            </div>

            {/* Filter Control Bar with Daily / Monthly / Yearly Period Switcher */}
            <div className="bg-slate-900 text-white p-3 rounded-2xl border border-slate-800 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex rounded-xl overflow-hidden border border-slate-700 bg-neutral-800 p-0.5">
                  {([
                    { id: 'daily', label: '📅 દૈનિક' },
                    { id: 'month', label: '📈 માસિક' },
                    { id: 'year', label: '🏆 વાર્ષિક' },
                    { id: 'all', label: '🗂️ કુલ' }
                  ] as const).map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setClosingPeriod(p.id)}
                      className={`px-2.5 py-1 text-xs font-black rounded-lg transition-colors cursor-pointer ${
                        closingPeriod === p.id ? 'bg-amber-400 text-black shadow-xs' : 'text-neutral-300 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-amber-400" />
                  <input
                    type="text"
                    placeholder="DD/MM/YYYY"
                    value={closingDate}
                    onChange={e => setClosingDate(e.target.value)}
                    className="bg-neutral-800 border border-neutral-700 text-amber-300 font-mono font-bold text-xs p-1.5 rounded-lg outline-none w-28 text-center"
                  />
                  <button
                    onClick={() => setClosingDate(todayStr)}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-black px-2 py-1.5 rounded-lg cursor-pointer"
                  >
                    આજ
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleSendDailySummaryWhatsApp}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>WhatsApp પર હિસાબ મોકલો</span>
                </button>
              </div>
            </div>

            {/* Live Stats Cards for selected Period */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div className="bg-blue-50 border border-blue-200 p-3 rounded-xl">
                <div className="text-[11px] font-bold text-blue-800">
                  {closingPeriod === 'daily' ? 'આજની' : closingPeriod === 'month' ? 'મહિનાની' : closingPeriod === 'year' ? 'વાર્ષિક' : 'કુલ'} આવક
                </div>
                <div className="text-lg font-black text-blue-950 font-mono mt-0.5">
                  ₹{fmtFixed(closingStats.totalRevenue)}
                </div>
                <div className="text-[10px] text-blue-600 font-bold">{closingStats.jobsCount} કામ થયા</div>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl">
                <div className="text-[11px] font-bold text-emerald-800">💵 કાઉન્ટર કેશ રોકડા</div>
                <div className="text-lg font-black text-emerald-950 font-mono mt-0.5">
                  ₹{fmtFixed(closingStats.cashRevenue)}
                </div>
                <div className="text-[10px] text-emerald-700 font-bold">ગલ્લામાં રોકડ</div>
              </div>

              <div className="bg-indigo-50 border border-indigo-200 p-3 rounded-xl">
                <div className="text-[11px] font-bold text-indigo-800">📱 UPI / ઓનલાઇન</div>
                <div className="text-lg font-black text-indigo-950 font-mono mt-0.5">
                  ₹{fmtFixed(closingStats.upiRevenue)}
                </div>
                <div className="text-[10px] text-indigo-700 font-bold">બેંક ખાતામાં જમા</div>
              </div>

              <div className="bg-amber-50 border border-amber-300 p-3 rounded-xl">
                <div className="text-[11px] font-bold text-amber-900">⚠️ ગ્રાહક બાકી રકમ</div>
                <div className="text-lg font-black text-amber-950 font-mono mt-0.5">
                  ₹{fmtFixed(closingStats.unpaidDue)}
                </div>
                <div className="text-[10px] text-amber-700 font-bold">લેવાના બાકી</div>
              </div>

              <div className="bg-red-50 border border-red-200 p-3 rounded-xl">
                <div className="text-[11px] font-bold text-red-800">💸 પોર્ટલ & દુકાન ખર્ચા</div>
                <div className="text-lg font-black text-red-950 font-mono mt-0.5">
                  ₹{fmtFixed(closingStats.totalExpenses)}
                </div>
                <div className="text-[10px] text-red-600 font-bold">{closingStats.expensesCount} ખર્ચા નોંધાયા</div>
              </div>

              <div className={`p-3 rounded-xl border ${
                closingStats.netProfit >= 0
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-950'
                  : 'bg-red-100 border-red-400 text-red-950'
              }`}>
                <div className="text-[11px] font-bold">
                  📈 ચોખ્ખો {closingPeriod === 'daily' ? 'દૈનિક' : closingPeriod === 'month' ? 'માસિક' : closingPeriod === 'year' ? 'વાર્ષિક' : 'કુલ'} નફો
                </div>
                <div className="text-lg font-black font-mono mt-0.5">
                  ₹{fmtFixed(closingStats.netProfit)}
                </div>
                <div className="text-[10px] font-bold">આવક - ખર્ચ</div>
              </div>
            </div>

            {/* DIRECT EMBEDDED EXPENSE MANAGER (દુકાન ભાડું, ઘર ભાડું, ચા-પાણી, પેપર, વગેરે) */}
            <div className="bg-white p-3.5 rounded-2xl border-2 border-red-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b pb-2">
                <div className="flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-red-600" />
                  <h3 className="text-xs sm:text-sm font-black text-neutral-900">
                    💸 રોજના ખર્ચા નોંધો (દુકાન ભાડું, ઘર ભાડું, ચા-પાણી, પેપર, લાઈટ બિલ)
                  </h3>
                </div>
                <span className="text-[11px] font-black text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-lg">
                  કુલ ખર્ચ: ₹{fmtFixed(closingStats.totalExpenses)}
                </span>
              </div>

              {/* Quick Preset Buttons for 1-Click Common Expenses */}
              <div className="space-y-1">
                <span className="text-[10.5px] font-bold text-neutral-500">ઝડપી ખર્ચ શોર્ટકટ:</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { title: 'ચા-પાણી / નાસ્તો', cat: 'ચા-પાણી', defAmt: 30 },
                    { title: 'ઝેરોક્ષ / પ્રિન્ટિંગ પેપર', cat: 'પેપર', defAmt: 250 },
                    { title: 'દુકાન ભાડું', cat: 'દુકાન ભાડું', defAmt: '' },
                    { title: 'ઘર ભાડું', cat: 'ઘર ભાડું', defAmt: '' },
                    { title: 'લાઈટ બિલ', cat: 'લાઈટ બિલ', defAmt: '' },
                    { title: 'ઇન્ટરનેટ / પોર્ટલ રિચાર્જ', cat: 'CSC વોલેટ', defAmt: 499 },
                    { title: 'પેટ્રોલ / મુસાફરી', cat: 'મુસાફરી', defAmt: 100 },
                    { title: 'અન્ય સ્ટેશનરી ખર્ચ', cat: 'અન્ય', defAmt: '' }
                  ].map(preset => (
                    <button
                      key={preset.title}
                      type="button"
                      onClick={() => {
                        setQuickExpTitle(preset.title);
                        setQuickExpCategory(preset.cat);
                        if (typeof preset.defAmt === 'number') setQuickExpAmount(preset.defAmt);
                      }}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg border border-neutral-300 bg-neutral-50 hover:bg-red-50 hover:border-red-300 hover:text-red-800 transition-colors cursor-pointer"
                    >
                      {preset.title}
                    </button>
                  ))}
                </div>
              </div>

              {/* Inline Quick Add Expense Form */}
              <form onSubmit={handleQuickAddExpense} className="bg-red-50/60 p-2.5 rounded-xl border border-red-200 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="ખર્ચનું નામ (દા.ત. ચા-પાણી / દુકાન ભાડું / પેપર રીમ)"
                  value={quickExpTitle}
                  onChange={e => setQuickExpTitle(e.target.value)}
                  className="flex-1 min-w-[180px] text-xs font-bold p-2 bg-white border border-red-300 rounded-lg outline-none focus:border-red-600"
                />
                <input
                  type="number"
                  min="1"
                  step="any"
                  placeholder="રકમ ₹"
                  value={quickExpAmount}
                  onChange={e => setQuickExpAmount(e.target.value === '' ? '' : parseFloat(e.target.value) || 0)}
                  className="w-24 text-xs font-black p-2 bg-white border border-red-300 rounded-lg outline-none text-right"
                />
                <select
                  value={quickExpMode}
                  onChange={e => setQuickExpMode(e.target.value as any)}
                  className="text-xs font-bold p-2 bg-white border border-red-300 rounded-lg outline-none"
                >
                  <option value="Cash">💵 રોકડા (Cash)</option>
                  <option value="UPI">📱 UPI</option>
                  <option value="Bank">🏦 બેંક (Bank)</option>
                </select>
                <button
                  type="submit"
                  className="bg-red-700 hover:bg-red-800 text-white font-black text-xs px-3.5 py-2 rounded-lg cursor-pointer transition-colors shadow-2xs"
                >
                  + ખર્ચ ઉમેરો
                </button>
              </form>

              {/* List of expenses for this period */}
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-neutral-500">
                  નોંધાયેલ ખર્ચાની યાદી ({closingExpenses.length}):
                </span>
                {closingExpenses.length === 0 ? (
                  <p className="text-xs text-neutral-400 font-bold py-2 text-center bg-neutral-50 rounded-lg border border-dashed border-neutral-200">
                    આ સમયગાળામાં હજુ કોઈ ખર્ચ નોંધાયેલ નથી. ઉપરથી સીધો ઉમેરી શકો છો.
                  </p>
                ) : (
                  <div className="max-h-48 overflow-y-auto divide-y divide-neutral-100 border border-neutral-200 rounded-xl bg-neutral-50">
                    {closingExpenses.map(exp => (
                      <div key={exp.id} className="p-2 flex items-center justify-between text-xs hover:bg-white transition-colors">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-red-600 font-black">💸</span>
                          <div className="min-w-0">
                            <span className="font-bold text-neutral-900 truncate block">{exp.title}</span>
                            <span className="text-[10px] text-neutral-500 font-bold">
                              {exp.date} • {exp.category} • {exp.paymentMode}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-black text-red-700 font-mono">₹{fmtFixed(exp.amount)}</span>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateExpenses(prev => prev.filter(e => e.id !== exp.id));
                              showToast(`🗑️ ખર્ચ કાઢી નાખ્યો: ${exp.title}`);
                            }}
                            className="text-neutral-400 hover:text-red-600 p-1 cursor-pointer"
                            title="ખર્ચ કાઢી નાખો"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

          </div>
        )}

        {/* TAB 4: SERVICES & PRICING MASTER (સર્વિસ રેટ લિસ્ટ & ફોર્મ એડિટ) */}
        {activeTab === 'services_master' && (
          <div className="flex-1 p-4 overflow-y-auto space-y-4">
            
            <div className="bg-purple-50 p-4 rounded-2xl border border-purple-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-purple-950 flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-purple-600" />
                  <span>સરકારી ફોર્મ, વાસ્તુ ફોર્મ, ઝેરોક્ષ, લેમિનેશન અને સેવા રેટ માસ્ટર</span>
                </h3>
                <p className="text-xs text-purple-800 font-bold mt-1">
                  તમે અહીં કોઈપણ નવી સેવા, વાસ્તુ ફોર્મ, ઝેરોક્ષ ભાવ કે કલર પ્રિન્ટ રેટ ઉમેરી, સુધારી કે ડિલીટ કરી શકો છો.
                </p>
              </div>
            </div>

            {/* Add / Edit Service Form */}
            <form onSubmit={handleSaveCatalogService} className="bg-white p-4 rounded-2xl border-2 border-purple-300 shadow-sm space-y-3">
              <h4 className="text-xs font-black text-purple-900">
                {editingCatalogService ? '✏️ સેવા અથવા ફોર્મમાં સુધારો કરો' : '➕ નવી સેવા / વાસ્તુ ફોર્મ / ઝેરોક્ષ રેટ ઉમેરો'}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold block mb-1 text-neutral-800">સેવા / ફોર્મ / ઝેરોક્ષ નામ *</label>
                  <input
                    type="text"
                    placeholder="દા.ત. વાસ્તુ ફોર્મ, કલર પ્રિન્ટ, ઝેરોક્ષ..."
                    value={newCatalogName}
                    onChange={e => setNewCatalogName(e.target.value)}
                    className="w-full text-xs font-black p-2.5 border border-neutral-300 rounded-xl outline-none focus:border-purple-600"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold block mb-1 text-neutral-800">માનક દર / ફી (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="50"
                    value={newCatalogRate}
                    onChange={e => setNewCatalogRate(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="w-full text-xs font-black p-2.5 border border-neutral-300 rounded-xl outline-none focus:border-purple-600 font-mono text-purple-900"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold block mb-1 text-neutral-800">કેટેગરી</label>
                  <input
                    type="text"
                    placeholder="સરકારી ફોર્મ, પ્રિન્ટ / ઝેરોક્ષ..."
                    value={newCatalogCategory}
                    onChange={e => setNewCatalogCategory(e.target.value)}
                    className="w-full text-xs font-black p-2.5 border border-neutral-300 rounded-xl outline-none focus:border-purple-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                {editingCatalogService && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatalogService(null);
                      setNewCatalogName('');
                      setNewCatalogRate(50);
                    }}
                    className="px-4 py-2 border rounded-xl text-xs font-bold hover:bg-neutral-100 cursor-pointer"
                  >
                    રદ કરો
                  </button>
                )}
                <button
                  type="submit"
                  className="px-6 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-black shadow-md cursor-pointer active:scale-95 transition-all"
                >
                  {editingCatalogService ? 'સેવા અપડેટ કરો' : '+ માસ્ટરમાં ઉમેરો'}
                </button>
              </div>
            </form>

            {/* Services List Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {customServices.map(srv => (
                <div
                  key={srv.id}
                  className="bg-white border border-neutral-200 p-3.5 rounded-2xl shadow-2xs hover:border-purple-400 transition-all flex items-center justify-between"
                >
                  <div>
                    <span className="text-[9px] bg-purple-100 text-purple-800 font-bold px-2 py-0.5 rounded">
                      {srv.category}
                    </span>
                    <h4 className="text-xs font-black text-neutral-900 mt-1">{srv.name}</h4>
                    <span className="text-sm font-black font-mono text-purple-900">
                      ₹{srv.defaultRate}
                    </span>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <button
                      onClick={() => {
                        setNewServiceName(srv.name);
                        setNewAmount(srv.defaultRate);
                        setActiveTab('jobs');
                        setShowAddJobModal(true);
                      }}
                      className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-black rounded-lg cursor-pointer shadow-2xs"
                    >
                      + કામ લો
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditingCatalogService(srv);
                          setNewCatalogName(srv.name);
                          setNewCatalogRate(srv.defaultRate);
                          setNewCatalogCategory(srv.category);
                        }}
                        className="p-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded text-[10px] cursor-pointer"
                        title="એડિટ"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => handleDeleteCatalogService(srv.id, srv.name)}
                        className="p-1 bg-red-50 hover:bg-red-100 text-red-600 rounded text-[10px] cursor-pointer"
                        title="ડિલીટ"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MODAL FOOTER */}
        <div className="bg-neutral-100 p-3 border-t border-neutral-200 flex items-center justify-between text-xs font-bold text-neutral-600 shrink-0">
          <div className="flex items-center gap-2">
            <span>🏪 પ્રિષા સ્ટેશનરી & ઓનલાઇન સેવાઓ, થરાદ</span>
            <span>•</span>
            <span className="text-emerald-700">સંચાલક: {storeSettings.ownerName || 'ભરત ચૌધરી'}</span>
          </div>

          <button
            onClick={onNavigateBack}
            className="px-4 py-1.5 bg-neutral-800 hover:bg-neutral-900 text-white rounded-xl text-xs font-black shadow-xs cursor-pointer"
          >
            બંધ કરો
          </button>
        </div>

      </div>

      {/* SUB-MODAL 1: CREATE NEW JOB */}
      {showAddJobModal && (
        <div className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-2xl border-2 border-blue-600 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b pb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-black">
                  +
                </div>
                <div>
                  <h3 className="text-sm font-black text-neutral-900">નવું ઓનલાઇન સેવા કામ ઉમેરો</h3>
                  <p className="text-[10px] text-neutral-500 font-bold">ટોકન નંબર ઓટો જનરેટ થશે</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddJobModal(false)}
                className="text-neutral-400 hover:text-black p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateJob} className="space-y-3 text-xs">
              
              {/* Quick Preset Buttons in Modal */}
              <div>
                <label className="font-bold block mb-1 text-neutral-800">⚡ ફાસ્ટ સર્વિસ પ્રીસેટ પસંદ કરો:</label>
                <div className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar">
                  {customServices.map(srv => (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => {
                        setNewServiceName(srv.name);
                        setNewAmount(srv.defaultRate);
                      }}
                      className="px-2 py-1 bg-neutral-100 hover:bg-blue-600 hover:text-white rounded border border-neutral-300 text-[10px] font-bold whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {srv.name} (₹{srv.defaultRate})
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1 text-neutral-800">સેવા / ફોર્મ / કામનું નામ *</label>
                <input
                  type="text"
                  placeholder="દા.ત. i-ખેડૂત અરજી, વાસ્તુ ફોર્મ, ઝેરોક્ષ..."
                  value={newServiceName}
                  onChange={e => setNewServiceName(e.target.value)}
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-600"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1 text-neutral-800">ગ્રાહકનું નામ</label>
                  <input
                    type="text"
                    placeholder="દા.ત. રમેશભાઈ પટેલ"
                    value={newCustomerName}
                    onChange={e => setNewCustomerName(e.target.value)}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1 text-neutral-800">ગ્રાહક મોબાઇલ નં</label>
                  <input
                    type="tel"
                    placeholder="દા.ત. 9876543210"
                    value={newCustomerMobile}
                    onChange={e => setNewCustomerMobile(e.target.value)}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-600 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-bold block mb-1 text-neutral-800">ભાવ / ફી (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    value={newAmount}
                    onChange={e => setNewAmount(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="w-full font-black text-sm p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-600 font-mono text-emerald-800"
                    required
                  />
                </div>

                <div>
                  <label className="font-bold block mb-1 text-neutral-800">પેમેન્ટ મોડ</label>
                  <select
                    value={newPaymentMode}
                    onChange={e => {
                      const mode = e.target.value as any;
                      setNewPaymentMode(mode);
                      if (mode === 'બાકી') setNewPaymentStatus('Pending');
                      else setNewPaymentStatus('Paid');
                    }}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-600 bg-white"
                  >
                    <option value="Cash">કેશ (Cash)</option>
                    <option value="UPI">UPI / ઓનલાઇન</option>
                    <option value="બાકી">બાકી (Due)</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold block mb-1 text-neutral-800">કામ સ્ટેટસ</label>
                  <select
                    value={newStatus}
                    onChange={e => setNewStatus(e.target.value as any)}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-600 bg-white"
                  >
                    <option value="completed">✅ થઈ ગયું</option>
                    <option value="in_progress">⚙️ પ્રોસેસમાં</option>
                    <option value="pending">⏳ બાકી છે</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1 text-neutral-800">અરજી / એકનોલેજમેન્ટ નં (જો હોય તો)</label>
                  <input
                    type="text"
                    placeholder="દા.ત. GJ2026-IKH-8921"
                    value={newAppNo}
                    onChange={e => setNewAppNo(e.target.value)}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-600 font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold block mb-1 text-neutral-800">તારીખ</label>
                  <input
                    type="text"
                    value={newJobDate}
                    onChange={e => setNewJobDate(e.target.value)}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-600 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1 text-neutral-800">વિશેષ નોંધ (વૈકલ્પિક)</label>
                <input
                  type="text"
                  placeholder="દા.ત. ૭/૧૨ કાગળ બાકી છે, સાંજે પ્રિન્ટ લેવા આવશે..."
                  value={newNotes}
                  onChange={e => setNewNotes(e.target.value)}
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-blue-600"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowAddJobModal(false)}
                  className="px-4 py-2 border rounded-xl font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl font-black shadow-md cursor-pointer active:scale-95 transition-all"
                >
                  સાચવો (+ Save Job)
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* SUB-MODAL 2: EDIT JOB */}
      {editingJob && (
        <div className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-2xl border-2 border-indigo-600 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b pb-2.5">
              <h3 className="text-sm font-black text-neutral-900">
                કામ સુધારો: #{editingJob.tokenNo}
              </h3>
              <button
                onClick={() => setEditingJob(null)}
                className="text-neutral-400 hover:text-black p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditJob} className="space-y-3 text-xs">
              <div>
                <label className="font-bold block mb-1">સેવા / કામનું નામ</label>
                <input
                  type="text"
                  value={editingJob.serviceName}
                  onChange={e => setEditingJob({ ...editingJob, serviceName: e.target.value })}
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1">ગ્રાહકનું નામ</label>
                  <input
                    type="text"
                    value={editingJob.customerName}
                    onChange={e => setEditingJob({ ...editingJob, customerName: e.target.value })}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">મોબાઇલ</label>
                  <input
                    type="text"
                    value={editingJob.mobile || ''}
                    onChange={e => setEditingJob({ ...editingJob, mobile: e.target.value })}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-bold block mb-1">ફી (₹)</label>
                  <input
                    type="number"
                    value={editingJob.amount}
                    onChange={e => setEditingJob({ ...editingJob, amount: parseFloat(e.target.value) || 0 })}
                    className="w-full font-black p-2 border border-neutral-300 rounded-lg outline-none font-mono text-emerald-800"
                    required
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">પેમેન્ટ મોડ</label>
                  <select
                    value={editingJob.paymentMode}
                    onChange={e => setEditingJob({ ...editingJob, paymentMode: e.target.value as any })}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none bg-white"
                  >
                    <option value="Cash">કેશ (Cash)</option>
                    <option value="UPI">UPI / ઓનલાઇન</option>
                    <option value="બાકી">બાકી (Due)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold block mb-1">પેમેન્ટ સ્થિતિ</label>
                  <select
                    value={editingJob.paymentStatus}
                    onChange={e => setEditingJob({ ...editingJob, paymentStatus: e.target.value as any })}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none bg-white"
                  >
                    <option value="Paid">ચૂકવાઈ ગયું</option>
                    <option value="Pending">બાકી છે</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1">કામ સ્ટેટસ</label>
                  <select
                    value={editingJob.status}
                    onChange={e => setEditingJob({ ...editingJob, status: e.target.value as any })}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none bg-white"
                  >
                    <option value="completed">✅ થઈ ગયું</option>
                    <option value="in_progress">⚙️ પ્રોસેસમાં</option>
                    <option value="pending">⏳ બાકી છે</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold block mb-1">અરજી નં</label>
                  <input
                    type="text"
                    value={editingJob.applicationNo || ''}
                    onChange={e => setEditingJob({ ...editingJob, applicationNo: e.target.value })}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1">વિશેષ નોંધ</label>
                <input
                  type="text"
                  value={editingJob.notes || ''}
                  onChange={e => setEditingJob({ ...editingJob, notes: e.target.value })}
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t">
                <button
                  type="button"
                  onClick={() => setEditingJob(null)}
                  className="px-4 py-2 border rounded-xl font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl font-black shadow-md cursor-pointer"
                >
                  અપડેટ કરો (Save)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SUB-MODAL 3: ADD EXPENSE */}
      {showAddExpenseModal && (
        <div className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border-2 border-red-600 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b pb-2.5">
              <h3 className="text-sm font-black text-neutral-900">+ નવો પોર્ટલ ખર્ચ ઉમેરો</h3>
              <button
                onClick={() => setShowAddExpenseModal(false)}
                className="text-neutral-400 hover:text-black p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExpense} className="space-y-3 text-xs">
              <div>
                <label className="font-bold block mb-1">ખર્ચનું નામ / વિગત *</label>
                <input
                  type="text"
                  placeholder="દા.ત. CSC વોલેટ રિચાર્જ ₹2000, બ્રોડબેન્ડ બિલ..."
                  value={newExpenseTitle}
                  onChange={e => setNewExpenseTitle(e.target.value)}
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-red-600"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1">રકમ (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="₹ 500"
                    value={newExpenseAmount}
                    onChange={e => setNewExpenseAmount(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    className="w-full font-black text-sm p-2 border border-neutral-300 rounded-lg outline-none focus:border-red-600 font-mono text-red-700"
                    required
                  />
                </div>

                <div>
                  <label className="font-bold block mb-1">કેટેગરી</label>
                  <select
                    value={newExpenseCategory}
                    onChange={e => setNewExpenseCategory(e.target.value)}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none focus:border-red-600 bg-white"
                  >
                    <option value="CSC / પોર્ટલ વોલેટ રિચાર્જ">CSC / વોલેટ રિચાર્જ</option>
                    <option value="ઇન્ટરનેટ / બ્રોડબેન્ડ બિલ">ઇન્ટરનેટ બિલ</option>
                    <option value="બાયોમેટ્રિક / મશીનરી ખર્ચ">બાયોમેટ્રિક / સાધનો</option>
                    <option value="પેપર / સ્માર્ટ કાર્ડ સામગ્રી">પેપર / કાર્ડ સામગ્રી</option>
                    <option value="અન્ય પરચૂરણ ખર્ચ">અન્ય ખર્ચ</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1">પેમેન્ટ મોડ</label>
                  <select
                    value={newExpenseMode}
                    onChange={e => setNewExpenseMode(e.target.value as any)}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none bg-white"
                  >
                    <option value="UPI">UPI / ઓનલાઇન</option>
                    <option value="Cash">કેશ (Cash)</option>
                    <option value="Bank">બેંક ટ્રાન્સફર</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold block mb-1">તારીખ</label>
                  <input
                    type="text"
                    value={newExpenseDate}
                    onChange={e => setNewExpenseDate(e.target.value)}
                    className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1">વિશેષ નોંધ (વૈકલ્પિક)</label>
                <input
                  type="text"
                  placeholder="નોંધ..."
                  value={newExpenseNotes}
                  onChange={e => setNewExpenseNotes(e.target.value)}
                  className="w-full font-bold p-2 border border-neutral-300 rounded-lg outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowAddExpenseModal(false)}
                  className="px-4 py-2 border rounded-xl font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl font-black shadow-md cursor-pointer"
                >
                  ખર્ચ સાચવો
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IN-APP CONFIRM DELETE MODAL */}
      {deleteConfirmState && deleteConfirmState.isOpen && (
        <div className="fixed inset-0 bg-black/75 z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full border-2 border-red-600 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between gap-3 text-red-600">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center font-black">
                  <Trash2 className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-neutral-900">ડિલીટ કરવાની પુષ્ટિ કરો</h3>
                  <p className="text-[10px] text-neutral-500 font-bold">આ રેકોર્ડ કાયમી ડિલીટ થશે</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteConfirmState(null)}
                className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-red-100 text-neutral-700 flex items-center justify-center cursor-pointer"
                title="બંધ કરો"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs font-bold text-neutral-700 bg-red-50 p-2.5 rounded-xl border border-red-200">
              શું તમે <b>"{deleteConfirmState.title}"</b> રેકોર્ડમાંથી ડિલીટ કરવા માંગો છો?
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setDeleteConfirmState(null)}
                className="px-4 py-2 border rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                રદ કરો
              </button>
              <button
                type="button"
                onClick={() => {
                  if (deleteConfirmState.type === 'catalog') {
                    setCustomServices(prev => prev.filter(s => s.id !== deleteConfirmState.id));
                    showToast('🗑️ સેવા માસ્ટર લિસ્ટમાંથી હટાવાઈ.');
                  } else if (deleteConfirmState.type === 'job') {
                    onUpdateJobs(prev => prev.filter(j => j.id !== deleteConfirmState.id));
                    showToast('🗑️ ઓનલાઇન કામ ડિલીટ થઈ ગયું.');
                  } else if (deleteConfirmState.type === 'expense') {
                    onUpdateExpenses(prev => prev.filter(e => e.id !== deleteConfirmState.id));
                    showToast('🗑️ ખર્ચ ડિલીટ થઈ ગયો.');
                  }
                  setDeleteConfirmState(null);
                }}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black shadow-md cursor-pointer active:scale-95 transition-all"
              >
                હા, ડિલીટ કરો
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
export default OnlineServicesPortal;
