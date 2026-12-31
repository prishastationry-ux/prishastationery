import React, { useState } from 'react';
import {
  Store,
  X,
  Save,
  Layout,
  Grid,
  List,
  Sliders,
  Sparkles,
  Image as ImageIcon,
  Plus,
  Trash2,
  Eye,
  Smartphone,
  Check,
  Film,
  Newspaper,
  Crop,
  Printer,
  Download,
  Upload,
  ShieldCheck,
  Database,
  Truck,
  Package,
  Banknote,
  Tag,
  RefreshCw,
  Lock,
  Edit3,
  Clock,
  Wrench
} from 'lucide-react';
import { StoreSettings } from '../types';
import { compressAndResizeImage } from '../lib/invoiceUtils';
import { ImageCropModal } from './ImageCropModal';
import { MobilePosterWidget } from './MobilePosterWidget';

interface StoreSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: StoreSettings;
  onSave: (updated: Partial<StoreSettings>) => void;
  showToast: (msg: string) => void;
  onRescueData?: () => void;
}

export const StoreSettingsModal: React.FC<StoreSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSave,
  showToast,
  onRescueData
}) => {
  const [showAddSecInput, setShowAddSecInput] = useState(false);
  const [newSecPassword, setNewSecPassword] = useState('');
  const [editingSecIdx, setEditingSecIdx] = useState<number | null>(null);
  const [editingSecVal, setEditingSecVal] = useState('');
  const [confirmDeleteSecIdx, setConfirmDeleteSecIdx] = useState<number | null>(null);
  const [formData, setFormData] = useState<Partial<StoreSettings>>({
    storeNameGu: settings.storeNameGu || '',
    storeNameEn: settings.storeNameEn || '',
    tagline: settings.tagline || '',
    ownerName: settings.ownerName || '',
    phone: settings.phone || '',
    phoneDisplay: settings.phoneDisplay || '',
    address: settings.address || '',
    marqueeText: settings.marqueeText || '',
    bannerTitle: settings.bannerTitle || '',
    bannerSubtitle: settings.bannerSubtitle || '',
    bannerImageUrl: settings.bannerImageUrl || '',
    productCardSize: settings.productCardSize || 'medium',
    productLayoutMode: settings.productLayoutMode || 'grid',
    catalogFirstView: settings.catalogFirstView || 'categories',
    productGridColumns: settings.productGridColumns || '4',
    autoSlideBannerInterval: settings.autoSlideBannerInterval || 4,
    showStoriesWidget: settings.showStoriesWidget !== false,
    showBannerSlider: settings.showBannerSlider !== false,
    bannerSlides: settings.bannerSlides && settings.bannerSlides.length > 0 ? settings.bannerSlides : [
      {
        id: 'slide-1',
        imageUrl: settings.bannerImageUrl || '',
        title: settings.bannerTitle || 'ઓનલાઇન સરકારી સેવાઓ અને સ્ટેશનરી સામાન',
        subtitle: settings.bannerSubtitle || 'નોટબુક, પેન, ફાઇલ્સ, આધાર-પાન કાર્ડ, ઝેરોક્ષ પ્રિન્ટિંગ'
      }
    ],
    mobilePosters: settings.mobilePosters || [],
    newsBoxPosters: settings.newsBoxPosters || [],
    storeStories: settings.storeStories || [
      {
        id: 'story-1',
        title: 'નવો સ્ટોક આવ્યો!',
        mediaUrl: '',
        type: 'image',
        caption: 'Classmate નોટબુક્સ અને બધી સ્ટેશનરી હવે ઉપલબ્ધ છે',
        date: 'આજે',
        active: true
      }
    ],
    xeroxBwSingleRate: settings.xeroxBwSingleRate ?? 2,
    xeroxBwDoubleRate: settings.xeroxBwDoubleRate ?? 3,
    xeroxColorSingleRate: settings.xeroxColorSingleRate ?? 10,
    xeroxColorDoubleRate: settings.xeroxColorDoubleRate ?? 15,
    xeroxLaminationRate: settings.xeroxLaminationRate ?? 20,
    googleReviewUrl: settings.googleReviewUrl || 'https://maps.google.com/?q=Prisha+Stationery+Tharad',
    // Delivery & Platform Fees
    deliveryChargeEnabled: settings.deliveryChargeEnabled !== false,
    deliveryChargePerKg: settings.deliveryChargePerKg ?? 100,
    deliveryCoverCharge: settings.deliveryCoverCharge ?? 50,
    deliveryFreeAbove: settings.deliveryFreeAbove ?? 0,
    platformFeeEnabled: settings.platformFeeEnabled !== false,
    platformFeeAmount: settings.platformFeeAmount ?? 15,
    packingChargeEnabled: settings.packingChargeEnabled !== false,
    packingChargeAmount: settings.packingChargeAmount ?? 30,
    otherFeeEnabled: settings.otherFeeEnabled ?? false,
    otherFeeLabel: settings.otherFeeLabel || 'અન્ય સર્વિસ ચાર્જ',
    otherFeeAmount: settings.otherFeeAmount ?? 0,
    globalDiscount: settings.globalDiscount ?? 0,
    categoryDiscounts: settings.categoryDiscounts || {},
    secondaryPasswords: settings.secondaryPasswords || [],
    // Maintenance Settings
    maintenanceEnabled: settings.maintenanceEnabled ?? false,
    autoMaintenanceEnabled: settings.autoMaintenanceEnabled !== false,
    maintenanceMessage: settings.maintenanceMessage || '🛠️ પ્રિષા સ્ટેશનરી & ઓનલાઇન સેવા પોર્ટલ હાલ દૈનિક મેન્ટેનન્સ અને સ્ટોક અપડેટ અર્થે બંધ છે.',
    maintenanceReopenTime: settings.maintenanceReopenTime || 'ટૂંક સમયમાં શરૂ થશે'
  });

  const [activeTab, setActiveTab] = useState<'store_info' | 'layout' | 'delivery_fees' | 'xerox' | 'banners' | 'stories' | 'posters' | 'news' | 'offers' | 'security' | 'maintenance'>('store_info');
  const [newSlideTitle, setNewSlideTitle] = useState<string>('');
  const [newSlideSubtitle, setNewSlideSubtitle] = useState<string>('');
  const [newSlideImageUrl, setNewSlideImageUrl] = useState<string>('');
  const [newStoryTitle, setNewStoryTitle] = useState<string>('');
  const [newStoryCaption, setNewStoryCaption] = useState<string>('');
  const [newStoryMediaUrl, setNewStoryMediaUrl] = useState<string>('');
  
  const [newPosterTitle, setNewPosterTitle] = useState<string>('');
  const [newPosterSubtitle, setNewPosterSubtitle] = useState<string>('');
  const [newPosterImageUrl, setNewPosterImageUrl] = useState<string>('');
  const [cropModalData, setCropModalData] = useState<{isOpen: boolean; imageSrc: string; type: 'poster' | 'news' | null}>({ isOpen: false, imageSrc: '', type: null });


  if (!isOpen) return null;

  const handleSlideImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressAndResizeImage(file, 960, 480, 0.85);
      setNewSlideImageUrl(dataUrl);
      showToast('📸 બેનર ફોટો સફળતાપૂર્વક લોડ થયો!');
    } catch (err) {
      showToast('❌ ફોટો લોડ કરવામાં ભૂલ થઈ.');
    }
  };

  const handleStoryMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressAndResizeImage(file, 720, 1280, 0.85);
      setNewStoryMediaUrl(dataUrl);
      showToast('📱 સ્ટોરી ફોટો સફળતાપૂર્વક લોડ થયો!');
    } catch (err) {
      showToast('❌ સ્ટોરી ફોટો લોડ કરવામાં ભૂલ થઈ.');
    }
  };

  const handleAddSlide = () => {
    if (!newSlideTitle.trim()) {
      showToast('⚠️ કૃપા કરીને બેનરનું ટાઇટલ લખો.');
      return;
    }
    const newSlide = {
      id: `slide-${Date.now()}`,
      title: newSlideTitle,
      subtitle: newSlideSubtitle,
      imageUrl: newSlideImageUrl || formData.bannerImageUrl || ''
    };
    const updatedSlides = [...(formData.bannerSlides || []), newSlide];
    setFormData(prev => ({ ...prev, bannerSlides: updatedSlides }));
    setNewSlideTitle('');
    setNewSlideSubtitle('');
    setNewSlideImageUrl('');
    showToast('✅ નવું બેનર ઉમેરાયું!');
  };

  const handleDeleteSlide = (id: string) => {
    setFormData(prev => ({
      ...prev,
      bannerSlides: (prev.bannerSlides || []).filter(s => s.id !== id)
    }));
    showToast('🗑️ બેનર દૂર કર્યું.');
  };

  const handleAddStory = () => {
    if (!newStoryTitle.trim()) {
      showToast('⚠️ કૃપા કરીને સ્ટોરીનું નામ લખો.');
      return;
    }
    const newStory = {
      id: `story-${Date.now()}`,
      title: newStoryTitle,
      caption: newStoryCaption,
      mediaUrl: newStoryMediaUrl,
      type: 'image' as const,
      date: 'આજે',
      active: true
    };
    const updatedStories = [...(formData.storeStories || []), newStory];
    setFormData(prev => ({ ...prev, storeStories: updatedStories }));
    setNewStoryTitle('');
    setNewStoryCaption('');
    setNewStoryMediaUrl('');
    showToast('✅ નવી સ્ટેટસ/સ્ટોરી ઉમેરાઈ!');
  };

  const handleDeleteStory = (id: string) => {
    setFormData(prev => ({
      ...prev,
      storeStories: (prev.storeStories || []).filter(s => s.id !== id)
    }));
    showToast('🗑️ સ્ટોરી દૂર કરી.');
  };

    const handleAddPoster = (target: 'mobilePosters' | 'newsBoxPosters', imageUrl: string) => {
    const newEntry = {
      id: `${target}-${Date.now()}`,
      title: '', // no text required
      subtitle: '',
      imageUrl: imageUrl
    };
    setFormData(prev => ({
      ...prev,
      [target]: [...(prev[target] || []), newEntry]
    }));
    showToast('📱 નવો ફોટો ઉમેરવામાં આવ્યો!');
  };

  const handleDeletePoster = (target: 'mobilePosters' | 'newsBoxPosters', id: string) => {
    setFormData(prev => ({
      ...prev,
      [target]: (prev[target] || []).filter(p => p.id !== id)
    }));
    showToast('🗑️ ફોટો દૂર કર્યો.');
  };

  const handleMediaUploadInit = (e: React.ChangeEvent<HTMLInputElement>, type: 'poster' | 'news') => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCropModalData({ isOpen: true, imageSrc: reader.result as string, type });
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };
  
  const handleCropComplete = (croppedBase64: string) => {
    if (cropModalData.type === 'poster') {
      handleAddPoster('mobilePosters', croppedBase64);
    } else if (cropModalData.type === 'news') {
      handleAddPoster('newsBoxPosters', croppedBase64);
    }
    setCropModalData({ isOpen: false, imageSrc: '', type: null });
  };

  const handleSaveAll = () => {
    onSave(formData);
    showToast('✅ દુકાન અને વેબસાઇટ સેટિંગ્સ સફળતાપૂર્વક સાચવાઈ ગયા!');
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-2 sm:p-4 animate-fade-in no-print overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full border-2 border-neutral-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* HEADER */}
        <div className="bg-gradient-to-r from-[#0B1E48] via-blue-900 to-[#0B1E48] text-white p-4 flex items-center justify-between gap-3 border-b-2 border-orange-500">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-orange-500 text-black flex items-center justify-center font-black shadow">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight flex items-center gap-2">
                <span>🏪 દુકાન & વેબસાઇટ ડિઝાઇન સેટિંગ્સ (Store Front Power)</span>
              </h2>
              <p className="text-xs text-orange-300 font-bold">
                વેબસાઇટ પર પ્રોડક્ટ બોક્સ સાઇઝ, લિસ્ટ વ્યૂ, ઓટો સ્લાઇડર બેનર અને WhatsApp સ્ટોરી બોક્સ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* TABS BAR */}
        <div className="bg-neutral-100 p-2 border-b border-neutral-300 flex items-center gap-1.5 overflow-x-auto text-xs font-black">
          <button
            type="button"
            onClick={() => setActiveTab('store_info')}
            className={`px-3.5 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'store_info'
                ? 'bg-[#0B1E48] text-white shadow-xs'
                : 'bg-white text-neutral-700 hover:bg-neutral-200 border border-neutral-300'
            }`}
          >
            <Store className="w-3.5 h-3.5 text-orange-400" />
            <span>દુકાન વિગતો & નામ</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('layout')}
            className={`px-3.5 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'layout'
                ? 'bg-[#0B1E48] text-white shadow-xs'
                : 'bg-white text-neutral-700 hover:bg-neutral-200 border border-neutral-300'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-emerald-400" />
            <span>દુકાન પાવર સેટિંગ્સ</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('delivery_fees')}
            className={`px-3.5 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'delivery_fees'
                ? 'bg-[#0B1E48] text-white shadow-xs'
                : 'bg-white text-neutral-700 hover:bg-neutral-200 border border-neutral-300'
            }`}
          >
            <Truck className="w-3.5 h-3.5 text-blue-400" />
            <span>🚚 ડિલિવરી & પ્લેટફોર્મ ચાર્જ</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('xerox')}
            className={`px-3.5 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'xerox'
                ? 'bg-[#0B1E48] text-white shadow-xs'
                : 'bg-white text-neutral-700 hover:bg-neutral-200 border border-neutral-300'
            }`}
          >
            <Printer className="w-3.5 h-3.5 text-amber-400" />
            <span>🖨️ ઝેરોક્ષ / પ્રિન્ટિંગ ભાવ</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('banners')}
            className={`px-3.5 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'banners'
                ? 'bg-[#0B1E48] text-white shadow-xs'
                : 'bg-white text-neutral-700 hover:bg-neutral-200 border border-neutral-300'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>ઓટો સ્લાઇડર બેનર્સ (Multi-Banner)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('stories')}
            className={`px-3.5 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'stories'
                ? 'bg-[#0B1E48] text-white shadow-xs'
                : 'bg-white text-neutral-700 hover:bg-neutral-200 border border-neutral-300'
            }`}
          >
            <Film className="w-3.5 h-3.5 text-purple-400" />
            <span>WhatsApp / Insta સ્ટોરી બોક્સ</span>
          </button>
          
          <button
            type="button"
            onClick={() => setActiveTab('posters')}
            className={`px-3.5 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'posters'
                ? 'bg-[#0B1E48] text-white shadow-xs'
                : 'bg-white text-neutral-700 hover:bg-neutral-200 border border-neutral-300'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 text-rose-400" />
            <span>મોબાઇલ પોસ્ટર (જમણી બાજુનું સ્ક્રીન)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('offers')}
            className={`px-3.5 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'offers'
                ? 'bg-[#0B1E48] text-white shadow-xs'
                : 'bg-white text-neutral-700 hover:bg-neutral-200 border border-neutral-300'
            }`}
          >
            <Tag className="w-3.5 h-3.5 text-rose-400" />
            <span>🏷️ સેલ & ડિસ્કાઉન્ટ ઓફર્સ</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`px-3.5 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'security'
                ? 'bg-[#0B1E48] text-white shadow-xs'
                : 'bg-white text-neutral-700 hover:bg-neutral-200 border border-neutral-300'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
            <span>🔐 પ્રાઈવસી & સિક્યોરિટી</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('maintenance')}
            className={`px-3.5 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'maintenance'
                ? 'bg-rose-700 text-white shadow-xs'
                : 'bg-rose-50 text-rose-900 hover:bg-rose-100 border border-rose-300 font-bold'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
            <span>🛠️ મેન્ટેનન્સ & ઓટો શિડ્યુલ</span>
          </button>
        </div>

        {/* MODAL CONTENT */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 text-xs">
          
          {/* TAB 1: STORE BASIC INFO */}
          {activeTab === 'store_info' && (
            <div className="space-y-4">
              <div className="bg-blue-50/70 p-3 rounded-xl border border-blue-200">
                <h3 className="font-black text-blue-950 text-sm mb-1 flex items-center gap-1.5">
                  <span>🏪 દુકાનની મૂળભૂત ઓળખ અને સંપર્ક</span>
                </h3>
                <p className="text-neutral-600 font-bold text-[11px]">
                  અહીં જે પણ ફેરફાર કરશો તે ગ્રાહકની મુખ્ય વેબસાઇટ, હેડર, ફૂટર અને સર્ચમાં રિયલ-ટાઇમ દેખાશે.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-bold">
                <div>
                  <label className="block text-neutral-700 mb-1">દુકાનનું નામ (ગુજરાતી):</label>
                  <input
                    type="text"
                    value={formData.storeNameGu || ''}
                    onChange={e => setFormData({ ...formData, storeNameGu: e.target.value })}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl font-black text-neutral-900 outline-none focus:border-blue-700"
                    placeholder="પ્રિષા સ્ટેશનરી અને ઓનલાઇન સર્વિસ"
                  />
                </div>

                <div>
                  <label className="block text-neutral-700 mb-1">દુકાનનું નામ (English):</label>
                  <input
                    type="text"
                    value={formData.storeNameEn || ''}
                    onChange={e => setFormData({ ...formData, storeNameEn: e.target.value })}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl font-black text-neutral-900 outline-none focus:border-blue-700 uppercase"
                    placeholder="PRISHA STATIONERY & ONLINE SERVICES"
                  />
                </div>

                <div>
                  <label className="block text-neutral-700 mb-1">ટેગલાઇન / મુખ્ય સેવાઓ:</label>
                  <input
                    type="text"
                    value={formData.tagline || ''}
                    onChange={e => setFormData({ ...formData, tagline: e.target.value })}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl font-bold text-neutral-900 outline-none focus:border-blue-700"
                    placeholder="CSC ડિજિટલ સેવા કેન્દ્ર & સ્ટેશનરી માર્ટ"
                  />
                </div>

                <div>
                  <label className="block text-neutral-700 mb-1">સંચાલકનું નામ (Owner Name):</label>
                  <input
                    type="text"
                    value={formData.ownerName || ''}
                    onChange={e => setFormData({ ...formData, ownerName: e.target.value })}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl font-bold text-neutral-900 outline-none focus:border-blue-700"
                    placeholder="BHARAT CHAUDHARY"
                  />
                </div>

                <div>
                  <label className="block text-neutral-700 mb-1">હેલ્પલાઇન મોબાઇલ નંબર:</label>
                  <input
                    type="tel"
                    value={formData.phone || ''}
                    onChange={e => setFormData({ ...formData, phone: e.target.value, phoneDisplay: `+91 ${e.target.value}` })}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl font-mono font-bold text-neutral-900 outline-none focus:border-blue-700"
                    placeholder="8140430395"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-neutral-700 mb-1">દુકાનનું પૂરું સરનામું (Tharad):</label>
                  <textarea
                    rows={2}
                    value={formData.address || ''}
                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl font-medium text-neutral-900 outline-none focus:border-blue-700"
                    placeholder="106, 107 Prince Arcade, Taluka Panchayat Same, Tharad..."
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-neutral-700 mb-1">ટોપ પર ચાલતી લાઇન (Marquee Scroll Text):</label>
                  <input
                    type="text"
                    value={formData.marqueeText || ''}
                    onChange={e => setFormData({ ...formData, marqueeText: e.target.value })}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl font-bold text-neutral-900 outline-none focus:border-blue-700 text-xs"
                    placeholder="💥 ધમાકા ઓફર: સ્કૂલ સ્ટેશનરી, નોટબુક હોલસેલ ભાવે..."
                  />
                </div>

                {/* 1-CLICK COMPLETE STORE BACKUP & DATA SAFETY */}
                <div className="sm:col-span-2 bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-orange-300 rounded-2xl p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-orange-600 text-white flex items-center justify-center shadow">
                        <Database className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs sm:text-sm font-black text-neutral-900">
                          🛡️ સ્ટોર ડેટા બેકઅપ & સેફ્ટી (Data Backup & Stock Protection)
                        </h4>
                        <p className="text-[11px] text-neutral-600 font-bold">
                          તમારો તમામ સ્ટોક, પ્રોડક્ટ્સ, બિલો અને રોજમેળ ક્યારેય ન ખોવાય તે માટે ૧-ક્લિકમાં સુરક્ષિત બેકઅપ સાચવો.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          const backupKeys = [
                            'prisha_products_v4',
                            'prisha_orders_v4',
                            'prisha_store_settings_v4',
                            'prisha_expenses_v5',
                            'prisha_purchases_v5',
                            'prisha_rojmel_v1',
                            'prisha_khata_accounts_v2',
                            'prisha_khata_tx_v1',
                            'prisha_trash_v4',
                            'prisha_print_jobs_v1',
                            'prisha_products_v4_deleted_ids'
                          ];
                          const backupData: Record<string, any> = {
                            appName: 'PRISHA STATIONERY & ONLINE SERVICES',
                            backupDate: new Date().toISOString(),
                            data: {}
                          };
                          backupKeys.forEach(k => {
                            const val = localStorage.getItem(k);
                            if (val) {
                              try {
                                backupData.data[k] = JSON.parse(val);
                              } catch {
                                backupData.data[k] = val;
                              }
                            }
                          });
                          const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          const dateStr = new Date().toISOString().slice(0, 10);
                          a.href = url;
                          a.download = `prisha_stationery_full_backup_${dateStr}.json`;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          URL.revokeObjectURL(url);
                          showToast('💾 સંપૂર્ણ ડેટા બેકઅપ ફાઇલ ડાઉનલોડ થઈ ગઈ!');
                        } catch (err: any) {
                          showToast('❌ બેકઅપ ડાઉનલોડ કરવામાં ખામી આવી: ' + (err?.message || 'Error'));
                        }
                      }}
                      className="py-2.5 px-3 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-all"
                    >
                      <Download className="w-4 h-4 text-orange-400" />
                      <span>સંપૂર્ણ બેકઅપ ડાઉનલોડ કરો (Export)</span>
                    </button>

                    <label className="py-2.5 px-3 bg-white hover:bg-neutral-100 text-neutral-900 border-2 border-neutral-300 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-all">
                      <Upload className="w-4 h-4 text-blue-600" />
                      <span>બેકઅપ ફાઇલ રીસ્ટોર કરો (Restore)</span>
                      <input
                        type="file"
                        accept=".json"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = (event) => {
                            try {
                              const content = event.target?.result as string;
                              const parsed = JSON.parse(content);
                              if (parsed && parsed.data) {
                                Object.entries(parsed.data).forEach(([key, val]) => {
                                  if (typeof val === 'object') {
                                    localStorage.setItem(key, JSON.stringify(val));
                                  } else if (typeof val === 'string') {
                                    localStorage.setItem(key, val);
                                  }
                                });
                                showToast('✅ બેકઅપ સફળતાપૂર્વક રીસ્ટોર થઈ ગયું! પેજ રિફ્રેશ થઈ રહ્યું છે...');
                                setTimeout(() => window.location.reload(), 1500);
                              } else {
                                showToast('❌ અમાન્ય બેકઅપ ફાઇલ!');
                              }
                            } catch {
                              showToast('❌ બેકઅપ ફાઇલ વાંચવામાં ભૂલ થઈ!');
                            }
                          };
                          reader.readAsText(file);
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: WEBSITE LAYOUT & BOX SIZE (FULL ADMIN POWER) */}
          {activeTab === 'layout' && (
            <div className="space-y-4">
              <div className="bg-purple-50 p-3 rounded-xl border border-purple-200">
                <h3 className="font-black text-purple-950 text-sm mb-1 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-purple-700" />
                  <span>વેબસાઇટ લેઆઉટ, સાઇઝ & ગ્રાહક ડિસ્પ્લે પાવર કંટ્રોલ</span>
                </h3>
                <p className="text-neutral-600 font-bold text-[11px]">
                  ગ્રાહક જ્યારે વેબસાઇટ ખોલે ત્યારે પ્રોડક્ટ બોક્સ કેટલા મોટા દેખાવા જોઇએ, લિસ્ટમાં જોવું કે ગ્રીડમાં, અને પહેલા કેટેગરી દેખાવી જોઇએ કે પ્રોડક્ટ્સ તે પસંદ કરો.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-bold">
                {/* 1. Product Card Size */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-2">
                  <label className="block text-neutral-900 font-black">
                    📐 પ્રોડક્ટ બોક્સ સાઇઝ (Card Size):
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'small', label: 'નાની સાઇઝ', desc: 'વધુ વસ્તુઓ એક સ્ક્રીનમાં' },
                      { id: 'medium', label: 'મધ્યમ (સામાન્ય)', desc: 'સ્ટાન્ડર્ડ સુંદર દેખાવ' },
                      { id: 'large', label: 'મોટી સાઇઝ', desc: 'મોટો ફોટો & સ્પષ્ટ ભાવ' }
                    ].map(s => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setFormData({ ...formData, productCardSize: s.id as any })}
                        className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                          formData.productCardSize === s.id
                            ? 'bg-[#0B1E48] text-white border-blue-900 shadow-xs'
                            : 'bg-neutral-50 text-neutral-800 border-neutral-300 hover:bg-neutral-100'
                        }`}
                      >
                        <div className="font-black text-xs">{s.label}</div>
                        <div className="text-[9.5px] opacity-75 mt-0.5">{s.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Layout Mode: Grid vs List */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-2">
                  <label className="block text-neutral-900 font-black">
                    🔲 પ્રોડક્ટ ડિસ્પ્લે સ્ટાઇલ (Display View):
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, productLayoutMode: 'grid' })}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2 ${
                        formData.productLayoutMode === 'grid'
                          ? 'bg-[#0B1E48] text-white border-blue-900 shadow-xs'
                          : 'bg-neutral-50 text-neutral-800 border-neutral-300 hover:bg-neutral-100'
                      }`}
                    >
                      <Grid className="w-4 h-4" />
                      <div>
                        <div className="font-black text-xs">બોક્સ ગ્રીડ (Grid)</div>
                        <div className="text-[9.5px] opacity-75">ઈ-કોમર્સ શોપ સ્ટાઇલ</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, productLayoutMode: 'list' })}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex items-center justify-center gap-2 ${
                        formData.productLayoutMode === 'list'
                          ? 'bg-[#0B1E48] text-white border-blue-900 shadow-xs'
                          : 'bg-neutral-50 text-neutral-800 border-neutral-300 hover:bg-neutral-100'
                      }`}
                    >
                      <List className="w-4 h-4" />
                      <div>
                        <div className="font-black text-xs">સિંગલ લાઇન લિસ્ટ (List)</div>
                        <div className="text-[9.5px] opacity-75">એક નીચે એક લાઇન</div>
                      </div>
                    </button>
                  </div>
                </div>

                {/* 3. First View Hierarchy */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-2">
                  <label className="block text-neutral-900 font-black">
                    🏷️ ગ્રાહકને પહેલા શું બતાવવું (First Screen View):
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, catalogFirstView: 'categories' })}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                        formData.catalogFirstView === 'categories'
                          ? 'bg-blue-900 text-white border-blue-950 shadow-xs'
                          : 'bg-neutral-50 text-neutral-800 border-neutral-300 hover:bg-neutral-100'
                      }`}
                    >
                      <div className="font-black text-xs">૧. પહેલા કેટેગરી બોક્સ</div>
                      <div className="text-[9.5px] opacity-75 mt-0.5">ક્લિક કરવાથી વસ્તુઓ ખૂલે</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, catalogFirstView: 'products' })}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                        formData.catalogFirstView === 'products'
                          ? 'bg-blue-900 text-white border-blue-950 shadow-xs'
                          : 'bg-neutral-50 text-neutral-800 border-neutral-300 hover:bg-neutral-100'
                      }`}
                    >
                      <div className="font-black text-xs">૨. ડાયરેક્ટ બધી વસ્તુઓ</div>
                      <div className="text-[9.5px] opacity-75 mt-0.5">તરત જ બધો સામાન દેખાય</div>
                    </button>
                  </div>
                </div>

                {/* 4. Column Density on Desktop */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-2">
                  <label className="block text-neutral-900 font-black">
                    🖥️ કમ્પ્યુટર સ્ક્રીન કોલમ સંખ્યા (Columns):
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {['2', '3', '4', '5'].map(col => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setFormData({ ...formData, productGridColumns: col as any })}
                        className={`p-2 rounded-xl border text-center font-black text-xs transition-all cursor-pointer ${
                          formData.productGridColumns === col
                            ? 'bg-orange-500 text-black border-orange-600 shadow-xs'
                            : 'bg-neutral-50 text-neutral-800 border-neutral-300 hover:bg-neutral-100'
                        }`}
                      >
                        {col} કોલમ
                      </button>
                    ))}
                  </div>
                </div>
                {/* 4.B Header Title Display Mode (Gujarati / English Main) */}
                <div className="bg-amber-50/80 p-3.5 rounded-xl border border-amber-300 space-y-2">
                  <label className="block text-amber-950 font-black text-xs">
                    🌐 હેડર નામ દર્શાવવાની રીત (Header Display Language):
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'gu_first', label: '🟧 ગુજરાતી નામ મોટું (પ્રિષા સ્ટેશનરી)' },
                      { id: 'en_first', label: '🔷 અંગ્રેજી નામ મોટું (PRISHA)' },
                      { id: 'both', label: '🌟 બંને નામ મોટા દર્શાવો' }
                    ].map(m => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setFormData({ ...formData, headerLanguageMode: m.id as any })}
                        className={`py-2 px-2.5 rounded-xl border text-center font-black text-xs transition-all cursor-pointer ${
                          (formData.headerLanguageMode || 'gu_first') === m.id
                            ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                            : 'bg-white text-neutral-800 border-neutral-300 hover:bg-amber-100/50'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5. Header Title Size */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-2">
                  <label className="block text-neutral-900 font-black">
                    🅰️ હેડર અક્ષરોની સાઇઝ (Header Font Size):
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-1.5">
                    {[
                      { id: 'xs', label: 'એકદમ નાની' },
                      { id: 'small', label: 'નાની' },
                      { id: 'medium', label: 'મધ્યમ' },
                      { id: 'large', label: 'મોટી' },
                      { id: 'xl', label: 'બહુ મોટી' },
                      { id: 'xxl', label: '💥 XXL મોટી' },
                      { id: 'giant', label: '👑 મહાકાય (GIANT)' }
                    ].map(s => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setFormData({ ...formData, headerNameSize: s.id as any })}
                        className={`py-2 rounded-lg border text-center font-black text-xs transition-all cursor-pointer ${
                          (formData.headerNameSize || 'large') === s.id
                            ? 'bg-amber-500 text-black border-amber-600 shadow-xs font-black ring-2 ring-amber-400'
                            : 'bg-neutral-50 text-neutral-700 border-neutral-300 hover:bg-neutral-100'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5.A LOGO SIZE / HEIGHT ADJUSTMENT SLIDERS */}
                <div className="bg-orange-50/90 p-4 rounded-xl border-2 border-orange-300 space-y-3">
                  <h4 className="text-xs font-black text-orange-950 flex items-center gap-1.5">
                    🖼️ લોગો સાઇઝ એડજસ્ટમેન્ટ (Mouse Slider & Height Controls):
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Left Logo Size */}
                    <div className="bg-white p-3 rounded-lg border border-orange-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-neutral-800">👈 ડાબો લોગો (Left Logo Height):</span>
                        <span className="text-xs font-mono font-black text-orange-600 bg-orange-100 px-2 py-0.5 rounded">
                          {formData.leftLogoHeight || 64}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min="40"
                        max="140"
                        step="4"
                        value={formData.leftLogoHeight || 64}
                        onChange={e => setFormData({ ...formData, leftLogoHeight: parseInt(e.target.value, 10) })}
                        className="w-full accent-orange-600 cursor-pointer"
                      />
                      <div className="flex items-center gap-1">
                        {[
                          { px: 48, label: 'નાનો (48px)' },
                          { px: 64, label: 'મધ્યમ (64px)' },
                          { px: 85, label: 'મોટો (85px)' },
                          { px: 110, label: 'બહુ મોટો (110px)' }
                        ].map(b => (
                          <button
                            key={b.px}
                            type="button"
                            onClick={() => setFormData({ ...formData, leftLogoHeight: b.px })}
                            className={`flex-1 py-1 text-[10px] font-bold rounded border transition-colors ${
                              (formData.leftLogoHeight || 64) === b.px ? 'bg-orange-500 text-white border-orange-600 font-black' : 'bg-neutral-100 text-neutral-700 border-neutral-200'
                            }`}
                          >
                            {b.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Right Logo Size */}
                    <div className="bg-white p-3 rounded-lg border border-blue-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-neutral-800">👉 જમણો લોગો (Right Logo Height):</span>
                        <span className="text-xs font-mono font-black text-blue-600 bg-blue-100 px-2 py-0.5 rounded">
                          {formData.rightLogoHeight || 64}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min="40"
                        max="140"
                        step="4"
                        value={formData.rightLogoHeight || 64}
                        onChange={e => setFormData({ ...formData, rightLogoHeight: parseInt(e.target.value, 10) })}
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                      <div className="flex items-center gap-1">
                        {[
                          { px: 48, label: 'નાનો (48px)' },
                          { px: 64, label: 'મધ્યમ (64px)' },
                          { px: 85, label: 'મોટો (85px)' },
                          { px: 110, label: 'બહુ મોટો (110px)' }
                        ].map(b => (
                          <button
                            key={b.px}
                            type="button"
                            onClick={() => setFormData({ ...formData, rightLogoHeight: b.px })}
                            className={`flex-1 py-1 text-[10px] font-bold rounded border transition-colors ${
                              (formData.rightLogoHeight || 64) === b.px ? 'bg-blue-600 text-white border-blue-700 font-black' : 'bg-neutral-100 text-neutral-700 border-neutral-200'
                            }`}
                          >
                            {b.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 5.B Marquee Scroll Speed Control */}
                <div className="bg-blue-50/80 p-3.5 rounded-xl border border-blue-300 space-y-2">
                  <label className="block text-blue-950 font-black text-xs">
                    🏃 માહિતી લાઈનની સ્પીડ (Scrolling Text Speed):
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {[
                      { id: 'very_slow', label: '🐌 એકદમ ધીમી (45s)' },
                      { id: 'slow', label: '🐢 ધીમી - વંચાય તેવી (32s)' },
                      { id: 'medium', label: '⚡ મધ્યમ (22s)' },
                      { id: 'fast', label: '🚀 ઝડપી (14s)' }
                    ].map(sp => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => setFormData({ ...formData, marqueeSpeed: sp.id as any })}
                        className={`py-2 px-2 rounded-lg border text-center font-black text-xs transition-all cursor-pointer ${
                          (formData.marqueeSpeed || 'slow') === sp.id
                            ? 'bg-blue-800 text-white border-blue-900 shadow-xs'
                            : 'bg-white text-neutral-800 border-neutral-300 hover:bg-blue-100/50'
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5.C Marquee Bar Size/Height Control */}
                <div className="bg-indigo-50/80 p-3.5 rounded-xl border border-indigo-300 space-y-2">
                  <label className="block text-indigo-950 font-black text-xs">
                    📏 માહિતી પટ્ટીની સાઇઝ / પહોળાઈ (Marquee Bar Size):
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {[
                      { id: 'small', label: '▫️ નાની પટ્ટી' },
                      { id: 'medium', label: '⚡ મધ્યમ (પ્રમાણસર)' },
                      { id: 'large', label: '🟦 મોટી પટ્ટી' },
                      { id: 'xl', label: '💥 બહુ મોટી પટ્ટી (XL)' }
                    ].map(bs => (
                      <button
                        key={bs.id}
                        type="button"
                        onClick={() => setFormData({ ...formData, marqueeBarSize: bs.id as any })}
                        className={`py-2 px-2 rounded-lg border text-center font-black text-xs transition-all cursor-pointer ${
                          (formData.marqueeBarSize || 'medium') === bs.id
                            ? 'bg-indigo-800 text-white border-indigo-900 shadow-xs'
                            : 'bg-white text-neutral-800 border-neutral-300 hover:bg-indigo-100/50'
                        }`}
                      >
                        {bs.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 6. Product Text Size */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-2">
                  <label className="block text-neutral-900 font-black">
                    📝 પ્રોડક્ટ લખાણ સાઇઝ (Font Size):
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'small', label: 'નાના અક્ષરો' },
                      { id: 'medium', label: 'મધ્યમ અક્ષરો' },
                      { id: 'large', label: 'મોટા અક્ષરો' }
                    ].map(s => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setFormData({ ...formData, productTextSize: s.id as any })}
                        className={`py-1.5 rounded-lg border text-center font-black text-xs transition-all cursor-pointer ${
                          (formData.productTextSize || 'medium') === s.id
                            ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                            : 'bg-neutral-50 text-neutral-700 border-neutral-300 hover:bg-neutral-100'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: WEBSITE LAYOUT & BOX SIZE (FULL ADMIN POWER) */}
          {activeTab === 'layout' && (
            <div className="space-y-4">
              <div className="bg-purple-50 p-3 rounded-xl border border-purple-200">
                <h3 className="font-black text-purple-950 text-sm mb-1 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-purple-700" />
                  <span>વેબસાઇટ પાવર કંટ્રોલ (Layout & Sizes)</span>
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-bold">
                {/* Header/Logo Size */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-2">
                  <label className="block text-neutral-900 font-black text-xs">
                    🏷️ દુકાનનું નામ / લોગો સાઇઝ:
                  </label>
                  <div className="flex bg-neutral-100 rounded-lg p-1 w-full">
                    {['small', 'medium', 'large', 'xl'].map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setFormData({ ...formData, headerNameSize: size as any })}
                        className={`flex-1 py-1.5 rounded-md text-[11px] font-black transition-all cursor-pointer ${
                          formData.headerNameSize === size || (!formData.headerNameSize && size === 'medium')
                            ? 'bg-white text-emerald-700 shadow-sm border border-neutral-200'
                            : 'text-neutral-500 hover:text-neutral-700'
                        }`}
                      >
                        {size === 'small' ? 'નાનું' : size === 'medium' ? 'મધ્યમ' : size === 'large' ? 'મોટું' : 'ખૂબ મોટું'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Product Text Size */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-2">
                  <label className="block text-neutral-900 font-black text-xs">
                    📝 પ્રોડક્ટ લખાણ સાઇઝ:
                  </label>
                  <div className="flex bg-neutral-100 rounded-lg p-1 w-full">
                    {['small', 'medium', 'large'].map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setFormData({ ...formData, productTextSize: size as any })}
                        className={`flex-1 py-1.5 rounded-md text-[11px] font-black transition-all cursor-pointer ${
                          formData.productTextSize === size || (!formData.productTextSize && size === 'small')
                            ? 'bg-white text-emerald-700 shadow-sm border border-neutral-200'
                            : 'text-neutral-500 hover:text-neutral-700'
                        }`}
                      >
                        {size === 'small' ? 'નાનું' : size === 'medium' ? 'મધ્યમ' : 'મોટું'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Product Card Size */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-2">
                  <label className="block text-neutral-900 font-black text-xs">
                    📦 પ્રોડક્ટ બોક્સ સાઇઝ:
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'small', label: 'નાની સાઇઝ' },
                      { id: 'medium', label: 'મધ્યમ' },
                      { id: 'large', label: 'મોટી સાઇઝ' }
                    ].map(s => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setFormData({ ...formData, productCardSize: s.id as any })}
                        className={`p-1.5 rounded-xl border text-center transition-all cursor-pointer ${
                          formData.productCardSize === s.id || (!formData.productCardSize && s.id === 'medium')
                            ? 'bg-[#0B1E48] text-white border-blue-900 shadow-xs'
                            : 'bg-neutral-50 text-neutral-800 border-neutral-300 hover:bg-neutral-100'
                        }`}
                      >
                        <div className="font-black text-[11px]">{s.label}</div>
                      </button>
                    ))}
                  </div>
                </div>
                
                {/* Columns */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-2">
                  <label className="block text-neutral-900 font-black text-xs">
                    📱 મોબાઇલમાં ૧ લાઈનમાં કેટલી પ્રોડક્ટ્સ?
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {['2', '3', '4', '5'].map(cols => (
                      <button
                        key={cols}
                        type="button"
                        onClick={() => setFormData({ ...formData, productGridColumns: cols as any })}
                        className={`p-1.5 rounded-xl border text-center transition-all cursor-pointer ${
                          formData.productGridColumns === cols || (!formData.productGridColumns && cols === '4')
                            ? 'bg-[#0B1E48] text-white border-blue-900 shadow-xs'
                            : 'bg-neutral-50 text-neutral-800 border-neutral-300 hover:bg-neutral-100'
                        }`}
                      >
                        <div className="font-black text-[11px]">{cols}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Out of Stock Visibility Toggle */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-2 col-span-full">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="block text-neutral-900 font-black text-xs">
                        🚫 સ્ટોક ૦ (ખલાસ) હોય તેવી પ્રોડક્ટ્સ ગ્રાહકથી છુપાવવી:
                      </label>
                      <p className="text-[11px] text-neutral-500 font-bold">
                        જો ચાલુ કરશો તો જે વસ્તુનો સ્ટોક ૦ હશે તે ગ્રાહકને દેખાશે નહીં. બંધ હશે તો &quot;જલ્દી મળશે / પૂછપરછ&quot; દેખાશે.
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={formData.hideOutOfStock ?? false}
                        onChange={e => setFormData({ ...formData, hideOutOfStock: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-neutral-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-600"></div>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: ONLINE DELIVERY & PLATFORM CHARGES */}
          {activeTab === 'delivery_fees' && (
            <div className="space-y-4">
              {/* Header Info */}
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl border border-blue-200">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-black text-blue-950 text-sm">
                      🚚 ઓનલાઇન ઓર્ડર ડિલિવરી, પ્લેટફોર્મ & પેકિંગ ચાર્જ સેટિંગ્સ
                    </h3>
                    <p className="text-[11px] text-blue-800 font-bold">
                      ગ્રાહક ઓનલાઇન ખરીદી કરે ત્યારે પેમેન્ટ પહેલાં કયા ચાર્જ ઉમેરવા અને કેટલા રાખવા તે અહીંથી સંપૂર્ણ કંટ્રોલ કરો.
                    </p>
                  </div>
                </div>
              </div>

              {/* 1. DELIVERY CHARGE CARD */}
              <div className="bg-white p-4 rounded-xl border-2 border-neutral-300 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center font-black">
                      <Truck className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-neutral-900">૧. ડિલિવરી ચાર્જ (Delivery Charge)</h4>
                      <p className="text-[10px] text-neutral-500 font-bold">કવર અને પાર્સલ માટે અલગ-અલગ દર</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${formData.deliveryChargeEnabled !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600'}`}>
                      {formData.deliveryChargeEnabled !== false ? '🟢 ગ્રાહકને દેખાશે' : '⚪ બંધ છે'}
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.deliveryChargeEnabled ?? true}
                        onChange={e => setFormData({ ...formData, deliveryChargeEnabled: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-neutral-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-600"></div>
                    </label>
                  </div>
                </div>

                {formData.deliveryChargeEnabled !== false ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    {/* Cover charge */}
                    <div className="bg-neutral-50 p-2.5 rounded-xl border border-neutral-200 space-y-1.5">
                      <label className="block text-[11px] font-black text-neutral-800">
                        ✉️ કવર / એન્વલપ ચાર્જ (ડોક્યુમેન્ટ):
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-neutral-500 text-xs">₹</span>
                        <input
                          type="number"
                          min="0"
                          value={formData.deliveryCoverCharge ?? 50}
                          onChange={e => setFormData({ ...formData, deliveryCoverCharge: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full text-xs font-black pl-7 pr-3 py-2 bg-white border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
                        />
                      </div>
                      <div className="flex items-center gap-1 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, deliveryCoverCharge: Math.max(0, (formData.deliveryCoverCharge ?? 50) - 10) })}
                          className="flex-1 py-0.5 bg-neutral-200 hover:bg-neutral-300 rounded text-[10px] font-black text-neutral-700 cursor-pointer"
                        >
                          -10
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, deliveryCoverCharge: Math.max(0, (formData.deliveryCoverCharge ?? 50) - 5) })}
                          className="flex-1 py-0.5 bg-neutral-200 hover:bg-neutral-300 rounded text-[10px] font-black text-neutral-700 cursor-pointer"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, deliveryCoverCharge: (formData.deliveryCoverCharge ?? 50) + 5 })}
                          className="flex-1 py-0.5 bg-orange-100 hover:bg-orange-200 rounded text-[10px] font-black text-orange-900 cursor-pointer"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, deliveryCoverCharge: (formData.deliveryCoverCharge ?? 50) + 10 })}
                          className="flex-1 py-0.5 bg-orange-100 hover:bg-orange-200 rounded text-[10px] font-black text-orange-900 cursor-pointer"
                        >
                          +10
                        </button>
                      </div>
                      <p className="text-[10px] text-neutral-500">આધાર, પાન કાર્ડ, પ્રમાણપત્રો</p>
                    </div>

                    {/* Parcel per KG */}
                    <div className="bg-neutral-50 p-2.5 rounded-xl border border-neutral-200 space-y-1.5">
                      <label className="block text-[11px] font-black text-neutral-800">
                        📦 પાર્સલ પ્રતિ કિલો ચાર્જ (Per KG):
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-neutral-500 text-xs">₹</span>
                        <input
                          type="number"
                          min="0"
                          value={formData.deliveryChargePerKg ?? 100}
                          onChange={e => setFormData({ ...formData, deliveryChargePerKg: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full text-xs font-black pl-7 pr-3 py-2 bg-white border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
                        />
                      </div>
                      <div className="flex items-center gap-1 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, deliveryChargePerKg: Math.max(0, (formData.deliveryChargePerKg ?? 100) - 20) })}
                          className="flex-1 py-0.5 bg-neutral-200 hover:bg-neutral-300 rounded text-[10px] font-black text-neutral-700 cursor-pointer"
                        >
                          -20
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, deliveryChargePerKg: Math.max(0, (formData.deliveryChargePerKg ?? 100) - 10) })}
                          className="flex-1 py-0.5 bg-neutral-200 hover:bg-neutral-300 rounded text-[10px] font-black text-neutral-700 cursor-pointer"
                        >
                          -10
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, deliveryChargePerKg: (formData.deliveryChargePerKg ?? 100) + 10 })}
                          className="flex-1 py-0.5 bg-orange-100 hover:bg-orange-200 rounded text-[10px] font-black text-orange-900 cursor-pointer"
                        >
                          +10
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, deliveryChargePerKg: (formData.deliveryChargePerKg ?? 100) + 20 })}
                          className="flex-1 py-0.5 bg-orange-100 hover:bg-orange-200 rounded text-[10px] font-black text-orange-900 cursor-pointer"
                        >
                          +20
                        </button>
                      </div>
                      <p className="text-[10px] text-neutral-500">સ્ટેશનરી, નોટબુક, રીમ</p>
                    </div>

                    {/* Free above limit */}
                    <div className="bg-neutral-50 p-2.5 rounded-xl border border-neutral-200 space-y-1.5">
                      <label className="block text-[11px] font-black text-neutral-800">
                        🎉 ફ્રી ડિલિવરી લિમિટ (Free Above):
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-neutral-500 text-xs">₹</span>
                        <input
                          type="number"
                          min="0"
                          value={formData.deliveryFreeAbove ?? 0}
                          onChange={e => setFormData({ ...formData, deliveryFreeAbove: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full text-xs font-black pl-7 pr-3 py-2 bg-white border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
                          placeholder="0 = કોઈ ફ્રી લિમિટ નહિ"
                        />
                      </div>
                      <div className="flex items-center gap-1 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, deliveryFreeAbove: 0 })}
                          className="px-2 py-0.5 bg-neutral-200 hover:bg-neutral-300 rounded text-[10px] font-black text-neutral-700 cursor-pointer"
                        >
                          બંધ (0)
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, deliveryFreeAbove: 500 })}
                          className="px-2 py-0.5 bg-blue-100 hover:bg-blue-200 rounded text-[10px] font-black text-blue-900 cursor-pointer"
                        >
                          ₹500
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, deliveryFreeAbove: 1000 })}
                          className="px-2 py-0.5 bg-blue-100 hover:bg-blue-200 rounded text-[10px] font-black text-blue-900 cursor-pointer"
                        >
                          ₹1000
                        </button>
                      </div>
                      <p className="text-[10px] text-neutral-500">0 = બંધ, અથવા નિર્ધારિત રકમથી ફ્રી</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-neutral-500 font-bold bg-neutral-50 p-2.5 rounded-lg border border-dashed">
                    ⚠️ ડિલિવરી ચાર્જ બંધ છે. ગ્રાહકને ડિલિવરી મફત (Free) દેખાશે.
                  </p>
                )}
              </div>

              {/* 2. PLATFORM FEE CARD */}
              <div className="bg-white p-4 rounded-xl border-2 border-neutral-300 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-black">
                      <Banknote className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-neutral-900">૨. પ્લેટફોર્મ ફી (Platform Fee)</h4>
                      <p className="text-[10px] text-neutral-500 font-bold">ઓનલાઇન સિસ્ટમ સર્વિસ ચાર્જ (સુધારો / વધારો / ઘટાડો)</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${formData.platformFeeEnabled !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600'}`}>
                      {formData.platformFeeEnabled !== false ? '🟢 ગ્રાહકને દેખાશે' : '⚪ બંધ છે'}
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.platformFeeEnabled ?? true}
                        onChange={e => setFormData({ ...formData, platformFeeEnabled: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-neutral-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-600"></div>
                    </label>
                  </div>
                </div>

                {formData.platformFeeEnabled !== false ? (
                  <div className="max-w-sm bg-neutral-50 p-2.5 rounded-xl border border-neutral-200 space-y-1.5">
                    <label className="block text-[11px] font-black text-neutral-800">
                      પ્લેટફોર્મ ફી રકમ (₹):
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-neutral-500 text-xs">₹</span>
                        <input
                          type="number"
                          min="0"
                          value={formData.platformFeeAmount ?? 15}
                          onChange={e => setFormData({ ...formData, platformFeeAmount: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full text-xs font-black pl-7 pr-3 py-2 bg-white border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, platformFeeAmount: Math.max(0, (formData.platformFeeAmount ?? 15) - 5) })}
                        className="px-2.5 py-2 bg-neutral-200 hover:bg-neutral-300 rounded-lg text-xs font-black text-neutral-800 cursor-pointer"
                        title="-₹5 ઘટાડો"
                      >
                        -5
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, platformFeeAmount: (formData.platformFeeAmount ?? 15) + 5 })}
                        className="px-2.5 py-2 bg-indigo-100 hover:bg-indigo-200 rounded-lg text-xs font-black text-indigo-900 cursor-pointer"
                        title="+₹5 વધારો"
                      >
                        +5
                      </button>
                    </div>
                    <p className="text-[10px] text-neutral-500">દરેક ઓનલાઇન ઓર્ડર પર ₹{formData.platformFeeAmount ?? 15} ઉમેરાશે</p>
                  </div>
                ) : (
                  <p className="text-xs text-neutral-500 font-bold bg-neutral-50 p-2.5 rounded-lg border border-dashed">
                    ⚠️ પ્લેટફોર્મ ફી બંધ છે.
                  </p>
                )}
              </div>

              {/* 3. SAFE PACKING CHARGE CARD */}
              <div className="bg-white p-4 rounded-xl border-2 border-neutral-300 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-black">
                      <Package className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-neutral-900">૩. સુરક્ષિત પેકિંગ ચાર્જ (Packing Charge)</h4>
                      <p className="text-[10px] text-neutral-500 font-bold">વોટરપ્રૂફ અને બબલ પેકિંગ ખર્ચ (સુધારો / વધારો / ઘટાડો)</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${formData.packingChargeEnabled !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600'}`}>
                      {formData.packingChargeEnabled !== false ? '🟢 ગ્રાહકને દેખાશે' : '⚪ બંધ છે'}
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.packingChargeEnabled ?? true}
                        onChange={e => setFormData({ ...formData, packingChargeEnabled: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-neutral-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-600"></div>
                    </label>
                  </div>
                </div>

                {formData.packingChargeEnabled !== false ? (
                  <div className="max-w-sm bg-neutral-50 p-2.5 rounded-xl border border-neutral-200 space-y-1.5">
                    <label className="block text-[11px] font-black text-neutral-800">
                      પેકિંગ ચાર્જ રકમ (₹):
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-neutral-500 text-xs">₹</span>
                        <input
                          type="number"
                          min="0"
                          value={formData.packingChargeAmount ?? 30}
                          onChange={e => setFormData({ ...formData, packingChargeAmount: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full text-xs font-black pl-7 pr-3 py-2 bg-white border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, packingChargeAmount: Math.max(0, (formData.packingChargeAmount ?? 30) - 10) })}
                        className="px-2.5 py-2 bg-neutral-200 hover:bg-neutral-300 rounded-lg text-xs font-black text-neutral-800 cursor-pointer"
                        title="-₹10 ઘટાડો"
                      >
                        -10
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, packingChargeAmount: Math.max(0, (formData.packingChargeAmount ?? 30) - 5) })}
                        className="px-2.5 py-2 bg-neutral-200 hover:bg-neutral-300 rounded-lg text-xs font-black text-neutral-800 cursor-pointer"
                        title="-₹5 ઘટાડો"
                      >
                        -5
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, packingChargeAmount: (formData.packingChargeAmount ?? 30) + 5 })}
                        className="px-2.5 py-2 bg-emerald-100 hover:bg-emerald-200 rounded-lg text-xs font-black text-emerald-900 cursor-pointer"
                        title="+₹5 વધારો"
                      >
                        +5
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, packingChargeAmount: (formData.packingChargeAmount ?? 30) + 10 })}
                        className="px-2.5 py-2 bg-emerald-100 hover:bg-emerald-200 rounded-lg text-xs font-black text-emerald-900 cursor-pointer"
                        title="+₹10 વધારો"
                      >
                        +10
                      </button>
                    </div>
                    <p className="text-[10px] text-neutral-500">દરેક ઓનલાઇન ઓર્ડર પર ₹{formData.packingChargeAmount ?? 30} પેકિંગ ફી લાગશે</p>
                  </div>
                ) : (
                  <p className="text-xs text-neutral-500 font-bold bg-neutral-50 p-2.5 rounded-lg border border-dashed">
                    ⚠️ પેકિંગ ચાર્જ બંધ છે.
                  </p>
                )}
              </div>

              {/* 4. OTHER / HANDLING CHARGE CARD */}
              <div className="bg-white p-4 rounded-xl border-2 border-neutral-300 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center font-black">
                      <Tag className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-neutral-900">૪. અન્ય વધારાનો ચાર્જ (Custom Other Fee)</h4>
                      <p className="text-[10px] text-neutral-500 font-bold">તમારી મરજી મુજબ નામ અને રકમ એડિટ કરી શકો છો</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${formData.otherFeeEnabled ? 'bg-purple-100 text-purple-800' : 'bg-neutral-200 text-neutral-600'}`}>
                      {formData.otherFeeEnabled ? '🟢 ગ્રાહકને દેખાશે' : '⚪ બંધ છે'}
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.otherFeeEnabled ?? false}
                        onChange={e => setFormData({ ...formData, otherFeeEnabled: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-neutral-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-600"></div>
                    </label>
                  </div>
                </div>

                {formData.otherFeeEnabled ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="bg-neutral-50 p-2.5 rounded-xl border border-neutral-200 space-y-1.5">
                      <label className="block text-[11px] font-black text-neutral-800">
                        ચાર્જનું નામ (Label):
                      </label>
                      <input
                        type="text"
                        value={formData.otherFeeLabel || ''}
                        onChange={e => setFormData({ ...formData, otherFeeLabel: e.target.value })}
                        className="w-full text-xs font-black p-2 bg-white border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
                        placeholder="દા.ત. અન્ય સર્વિસ ચાર્જ / હેન્ડલિંગ ફી / સ્પેશિયલ ડિલિવરી"
                      />
                      <p className="text-[10px] text-neutral-500">ગ્રાહકને બિલમાં આ નામ દેખાશે</p>
                    </div>
                    <div className="bg-neutral-50 p-2.5 rounded-xl border border-neutral-200 space-y-1.5">
                      <label className="block text-[11px] font-black text-neutral-800">
                        ચાર્જ રકમ (₹):
                      </label>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-neutral-500 text-xs">₹</span>
                          <input
                            type="number"
                            min="0"
                            value={formData.otherFeeAmount ?? 0}
                            onChange={e => setFormData({ ...formData, otherFeeAmount: Math.max(0, Number(e.target.value) || 0) })}
                            className="w-full text-xs font-black pl-7 pr-3 py-2 bg-white border border-neutral-300 rounded-lg outline-none focus:border-blue-700"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, otherFeeAmount: Math.max(0, (formData.otherFeeAmount ?? 0) - 10) })}
                          className="px-2.5 py-2 bg-neutral-200 hover:bg-neutral-300 rounded-lg text-xs font-black text-neutral-800 cursor-pointer"
                        >
                          -10
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, otherFeeAmount: (formData.otherFeeAmount ?? 0) + 10 })}
                          className="px-2.5 py-2 bg-purple-100 hover:bg-purple-200 rounded-lg text-xs font-black text-purple-900 cursor-pointer"
                        >
                          +10
                        </button>
                      </div>
                      <p className="text-[10px] text-neutral-500">બિલમાં આ રકમ ઉમેરાશે</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-neutral-500 font-bold bg-neutral-50 p-2.5 rounded-lg border border-dashed">
                    ⚠️ અન્ય ચાર્જ હાલ બંધ છે. ચાલુ કરવા ઉપર સ્વિચ દબાવો.
                  </p>
                )}
              </div>

              {/* 5. LIVE CHECKOUT PREVIEW BOX */}
              <div className="bg-neutral-900 text-white p-4 rounded-xl space-y-2 border border-neutral-700">
                <div className="flex items-center justify-between text-xs font-black text-orange-400 border-b border-neutral-800 pb-1.5">
                  <span>👁️ ગ્રાહકના ચેકઆઉટ બિલમાં આ રીતે દેખાશે (Live Preview):</span>
                  <span className="text-[10px] text-neutral-400">નમૂનો</span>
                </div>
                <div className="space-y-1.5 text-xs text-neutral-300 pt-1">
                  <div className="flex justify-between">
                    <span>સામાન કુલ (Cart Subtotal):</span>
                    <span className="font-bold text-white">₹250.00</span>
                  </div>
                  {formData.deliveryChargeEnabled !== false && (
                    <div className="flex justify-between text-blue-300">
                      <span>🚚 ડિલિવરી ચાર્જ:</span>
                      <span className="font-bold">
                        ₹{formData.deliveryCoverCharge ?? 50} (કવર) / ₹{formData.deliveryChargePerKg ?? 100} (1 KG પાર્સલ)
                      </span>
                    </div>
                  )}
                  {formData.platformFeeEnabled !== false && (
                    <div className="flex justify-between text-amber-300">
                      <span>📱 પ્લેટફોર્મ ફી:</span>
                      <span className="font-bold">+₹{formData.platformFeeAmount ?? 15}</span>
                    </div>
                  )}
                  {formData.packingChargeEnabled !== false && (
                    <div className="flex justify-between text-emerald-300">
                      <span>📦 સુરક્ષિત પેકિંગ ચાર્જ:</span>
                      <span className="font-bold">+₹{formData.packingChargeAmount ?? 30}</span>
                    </div>
                  )}
                  {formData.otherFeeEnabled && (formData.otherFeeAmount || 0) > 0 && (
                    <div className="flex justify-between text-purple-300">
                      <span>🏷️ {formData.otherFeeLabel || 'અન્ય ચાર્જ'}:</span>
                      <span className="font-bold">+₹{formData.otherFeeAmount}</span>
                    </div>
                  )}
                  <div className="border-t border-neutral-700 pt-2 flex justify-between text-sm font-black text-white">
                    <span>કુલ ચૂકવવાપાત્ર રકમ:</span>
                    <span className="text-orange-400 font-black">
                      ₹{
                        250 +
                        (formData.deliveryChargeEnabled !== false ? (formData.deliveryCoverCharge ?? 50) : 0) +
                        (formData.platformFeeEnabled !== false ? (formData.platformFeeAmount ?? 15) : 0) +
                        (formData.packingChargeEnabled !== false ? (formData.packingChargeAmount ?? 30) : 0) +
                        (formData.otherFeeEnabled ? (formData.otherFeeAmount ?? 0) : 0)
                      } (કવર) / ₹{
                        250 +
                        (formData.deliveryChargeEnabled !== false ? (formData.deliveryChargePerKg ?? 100) : 0) +
                        (formData.platformFeeEnabled !== false ? (formData.platformFeeAmount ?? 15) : 0) +
                        (formData.packingChargeEnabled !== false ? (formData.packingChargeAmount ?? 30) : 0) +
                        (formData.otherFeeEnabled ? (formData.otherFeeAmount ?? 0) : 0)
                      } (પાર્સલ)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: XEROX & PRINTING PRICING */}
          {activeTab === 'xerox' && (
            <div className="space-y-4">
              <div className="bg-amber-50 p-3.5 rounded-xl border border-amber-200">
                <h3 className="font-black text-amber-950 text-sm mb-1 flex items-center gap-1.5">
                  <Printer className="w-4 h-4 text-orange-600" />
                  <span>🖨️ ઓનલાઇન ઝેરોક્ષ અને પ્રિન્ટિંગ પ્રતિ પેજ ભાવ સેટિંગ્સ</span>
                </h3>
                <p className="text-neutral-600 font-bold text-[11px]">
                  તમે અહીં જે પ્રતિ પેજ ભાવ સેટ કરશો, તે ગ્રાહક ફાઇલ અપલોડ કરીને પેજ નાખશે ત્યારે લાઈવ ઓટોમેટિક ગણાઈ જશે.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-bold">
                {/* 1. B/W Single Side */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-1.5">
                  <label className="block text-neutral-900 font-black text-xs">
                    ⬛ બ્લેક & વ્હાઇટ - ૧ બાજુ (Single Sided Rate):
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-neutral-600">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={formData.xeroxBwSingleRate ?? 2}
                      onChange={e => setFormData({ ...formData, xeroxBwSingleRate: parseFloat(e.target.value) || 0 })}
                      className="w-full text-sm font-black px-3 py-2 rounded-xl border border-neutral-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-hidden bg-neutral-50 font-mono"
                    />
                    <span className="text-xs text-neutral-500 font-bold whitespace-nowrap">/ પેજ</span>
                  </div>
                </div>

                {/* 2. B/W Double Side */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-1.5">
                  <label className="block text-neutral-900 font-black text-xs">
                    ⬛ બ્લેક & વ્હાઇટ - ૨ બાજુ (Double Sided Rate):
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-neutral-600">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={formData.xeroxBwDoubleRate ?? 3}
                      onChange={e => setFormData({ ...formData, xeroxBwDoubleRate: parseFloat(e.target.value) || 0 })}
                      className="w-full text-sm font-black px-3 py-2 rounded-xl border border-neutral-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-hidden bg-neutral-50 font-mono"
                    />
                    <span className="text-xs text-neutral-500 font-bold whitespace-nowrap">/ પેજ</span>
                  </div>
                </div>

                {/* 3. Colour Single Side */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-1.5">
                  <label className="block text-neutral-900 font-black text-xs">
                    🌈 કલર પ્રિન્ટ - ૧ બાજુ (Colour Single Rate):
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-neutral-600">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={formData.xeroxColorSingleRate ?? 10}
                      onChange={e => setFormData({ ...formData, xeroxColorSingleRate: parseFloat(e.target.value) || 0 })}
                      className="w-full text-sm font-black px-3 py-2 rounded-xl border border-neutral-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-hidden bg-neutral-50 font-mono"
                    />
                    <span className="text-xs text-neutral-500 font-bold whitespace-nowrap">/ પેજ</span>
                  </div>
                </div>

                {/* 4. Colour Double Side */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-1.5">
                  <label className="block text-neutral-900 font-black text-xs">
                    🌈 કલર પ્રિન્ટ - ૨ બાજુ (Colour Double Rate):
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-neutral-600">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={formData.xeroxColorDoubleRate ?? 15}
                      onChange={e => setFormData({ ...formData, xeroxColorDoubleRate: parseFloat(e.target.value) || 0 })}
                      className="w-full text-sm font-black px-3 py-2 rounded-xl border border-neutral-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-hidden bg-neutral-50 font-mono"
                    />
                    <span className="text-xs text-neutral-500 font-bold whitespace-nowrap">/ પેજ</span>
                  </div>
                </div>

                {/* 5. Lamination Rate */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-1.5">
                  <label className="block text-neutral-900 font-black text-xs">
                    📑 લેમિનેશન પ્રતિ પેજ (Lamination Rate):
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-neutral-600">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={formData.xeroxLaminationRate ?? 20}
                      onChange={e => setFormData({ ...formData, xeroxLaminationRate: parseFloat(e.target.value) || 0 })}
                      className="w-full text-sm font-black px-3 py-2 rounded-xl border border-neutral-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-hidden bg-neutral-50 font-mono"
                    />
                    <span className="text-xs text-neutral-500 font-bold whitespace-nowrap">/ પેજ</span>
                  </div>
                </div>

                {/* 6. PVC Smart Card Rate (ગ્રાહક માટે ₹100) */}
                <div className="bg-white p-3.5 rounded-xl border-2 border-purple-300 bg-purple-50/30 space-y-1.5">
                  <label className="block text-purple-950 font-black text-xs flex items-center justify-between">
                    <span>💳 PVC સ્માર્ટ કાર્ડ પ્રિન્ટિંગ (આધાર, પાન, આયુષ્માન):</span>
                    <span className="text-[10px] bg-purple-200 text-purple-800 px-1.5 py-0.5 rounded font-black">નવું</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-neutral-600">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="5"
                      value={formData.pvcCardRate ?? 100}
                      onChange={e => setFormData({ ...formData, pvcCardRate: parseFloat(e.target.value) || 0 })}
                      className="w-full text-sm font-black px-3 py-2 rounded-xl border border-purple-300 focus:border-purple-600 outline-hidden bg-white font-mono"
                    />
                    <span className="text-xs text-purple-900 font-bold whitespace-nowrap">/ કાર્ડ</span>
                  </div>
                  <p className="text-[10px] text-purple-700 font-medium">
                    ગ્રાહક માટે સામાન્ય ભાવ ₹100 રાખેલ છે. જરૂર મુજબ તમે બદલી શકો છો.
                  </p>
                </div>

                {/* 7. Call Letter / Hall Ticket Rate (નવરાત્રી ફ્રી ઑફર) */}
                <div className="bg-white p-3.5 rounded-xl border-2 border-emerald-300 bg-emerald-50/30 space-y-2">
                  <label className="block text-emerald-950 font-black text-xs flex items-center justify-between">
                    <span>🎫 કોલ લેટર / હોલ ટિકિટ પ્રિન્ટિંગ ભાવ:</span>
                    <span className="text-[10px] bg-emerald-200 text-emerald-800 px-1.5 py-0.5 rounded font-black">ઓફર</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-neutral-600">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={formData.callLetterRate ?? 0}
                      onChange={e => setFormData({ ...formData, callLetterRate: parseFloat(e.target.value) || 0 })}
                      className="w-24 text-sm font-black px-3 py-2 rounded-xl border border-emerald-300 focus:border-emerald-600 outline-hidden bg-white font-mono"
                    />
                    <span className="text-xs text-emerald-900 font-bold whitespace-nowrap">
                      {Number(formData.callLetterRate || 0) === 0 ? '✨ મફત / ફ્રી' : 'પ્રતિ પેજ'}
                    </span>
                  </div>
                  <div>
                    <label className="block text-[11px] text-emerald-900 font-bold mb-1">
                      ઓફર મેસેજ / લખાણ (દા.ત. નવરાત્રી સ્પેશિયલ):
                    </label>
                    <input
                      type="text"
                      value={formData.callLetterOfferText || 'નવરાત્રી સ્પેશિયલ: કોલ લેટર પ્રિન્ટ ફ્રી!'}
                      onChange={e => setFormData({ ...formData, callLetterOfferText: e.target.value })}
                      className="w-full text-xs font-bold px-3 py-1.5 rounded-lg border border-emerald-300 bg-white"
                      placeholder="દા.ત. નવરાત્રી સ્પેશિયલ: કોલ લેટર પ્રિન્ટ ફ્રી!"
                    />
                  </div>
                </div>

                {/* 6. Google Review URL */}
                <div className="bg-white p-3.5 rounded-xl border border-neutral-300 space-y-1.5">
                  <label className="block text-neutral-900 font-black text-xs">
                    ⭐ ગૂગલ રિવ્યૂ લિંક (Google Maps Review Link):
                  </label>
                  <input
                    type="url"
                    value={formData.googleReviewUrl || ''}
                    onChange={e => setFormData({ ...formData, googleReviewUrl: e.target.value })}
                    placeholder="https://maps.google.com/?q=Prisha+Stationery+Tharad"
                    className="w-full text-xs font-bold px-3 py-2 rounded-xl border border-neutral-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 outline-hidden bg-neutral-50"
                  />
                  <p className="text-[10px] text-neutral-500 font-medium">
                    ગ્રાહકો આ લિંક પર ક્લિક કરીને તમારી દુકાનને ૫-સ્ટાર રેટિંગ આપી શકશે.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: AUTO SLIDER MULTI-BANNERS */}
          {activeTab === 'banners' && (
            <div className="space-y-4">
              <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-black text-emerald-950 text-sm mb-0.5 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-700" />
                    <span>ઓટો સ્લાઇડર બેનર્સ (Automatic Rotating Hero Banners)</span>
                  </h3>
                  <p className="text-neutral-600 font-bold text-[11px]">
                    વેબસાઇટના હોમ પેજ પર પોસ્ટર્સ એક પછી એક આપમેળે ફરતા રહેશે. તમે ગમે તેટલા નવા બેનર્સ ઉમેરી શકો છો.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-neutral-700">સ્પીડ:</span>
                  <select
                    value={formData.autoSlideBannerInterval || 4}
                    onChange={e => setFormData({ ...formData, autoSlideBannerInterval: Number(e.target.value) })}
                    className="p-1.5 border border-neutral-300 rounded-lg bg-white font-black text-xs outline-none"
                  >
                    <option value={3}>૩ સેકન્ડ</option>
                    <option value={4}>૪ સેકન્ડ</option>
                    <option value={6}>૬ સેકન્ડ</option>
                    <option value={8}>૮ સેકન્ડ</option>
                  </select>
                </div>
              </div>

              {/* CURRENT SLIDES LIST */}
              <div className="space-y-2">
                <h4 className="font-black text-neutral-800 text-xs">હાલના સક્રિય બેનર્સ (Active Slides):</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(formData.bannerSlides || []).map((slide, idx) => (
                    <div key={slide.id} className="bg-neutral-50 p-3 rounded-xl border border-neutral-300 flex items-start gap-3 relative group">
                      <div className="w-20 h-16 bg-neutral-200 rounded-lg overflow-hidden shrink-0 border border-neutral-300 flex items-center justify-center">
                        {slide.imageUrl ? (
                          <img src={slide.imageUrl} alt={slide.title} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-bold text-neutral-400">બેનર {idx + 1}</span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 pr-6">
                        <span className="text-[10px] font-black text-orange-600 bg-orange-100 px-1.5 py-0.2 rounded">
                          સ્લાઇડ #{idx + 1}
                        </span>
                        <h5 className="font-black text-neutral-900 text-xs truncate mt-0.5">{slide.title}</h5>
                        {slide.subtitle && <p className="text-[10.5px] text-neutral-500 truncate">{slide.subtitle}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSlide(slide.id)}
                        className="absolute top-2 right-2 text-red-600 hover:text-red-800 p-1 rounded-lg hover:bg-red-50 cursor-pointer"
                        title="આ બેનર દૂર કરો"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* ADD NEW SLIDE BOX */}
              <div className="bg-white p-4 rounded-xl border-2 border-dashed border-emerald-400 space-y-3">
                <h4 className="font-black text-emerald-950 text-xs flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-emerald-700" />
                  <span>+ નવું બેનર સ્લાઇડ ઉમેરો:</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-bold">
                  <div>
                    <label className="block text-neutral-700 mb-1">બેનર હેડિંગ (Title):</label>
                    <input
                      type="text"
                      value={newSlideTitle}
                      onChange={e => setNewSlideTitle(e.target.value)}
                      placeholder="દા.ત. ખાસ સ્કૂલ કિટ પર 20% છૂટ!"
                      className="w-full p-2 border border-neutral-300 rounded-lg outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-neutral-700 mb-1">સબ-ટાઇટલ (Subtitle):</label>
                    <input
                      type="text"
                      value={newSlideSubtitle}
                      onChange={e => setNewSlideSubtitle(e.target.value)}
                      placeholder="દા.ત. નોટબુક, પેન, પાઉચ સેટ હોલસેલ ભાવે"
                      className="w-full p-2 border border-neutral-300 rounded-lg outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-col sm:flex-row items-center justify-between gap-3 bg-emerald-50/50 p-2.5 rounded-lg border border-emerald-200">
                    <label className="bg-white hover:bg-neutral-100 text-emerald-900 border border-emerald-400 px-3 py-1.5 rounded-lg text-xs font-black shadow-xs cursor-pointer flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                      <span>બેનર ફોટો પસંદ કરો</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleSlideImageUpload} />
                    </label>
                    {newSlideImageUrl && (
                      <span className="text-xs font-bold text-emerald-700">✓ ફોટો સિલેક્ટ થયો</span>
                    )}
                    <button
                      type="button"
                      onClick={handleAddSlide}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 rounded-lg text-xs font-black shadow cursor-pointer ml-auto"
                    >
                      + બેનર સાચવો
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: WHATSAPP / INSTA STORIES WIDGET */}
          {activeTab === 'stories' && (
            <div className="space-y-4">
              <div className="bg-purple-50 p-3 rounded-xl border border-purple-200 flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-black text-purple-950 text-sm mb-0.5 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-purple-700" />
                    <span>WhatsApp / Instagram સ્ટોરી બોક્સ (Live Store Status)</span>
                  </h3>
                  <p className="text-neutral-600 font-bold text-[11px]">
                    દુકાન પર જે નવો સામાન આવે કે નવી ઓફર હોય તેનો ફોટો અહીં અપલોડ કરો. ગ્રાહક તેના પર ક્લિક કરીને ફૂલ સ્ક્રીનમાં જોઈ શકશે.
                  </p>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.showStoriesWidget !== false}
                    onChange={e => setFormData({ ...formData, showStoriesWidget: e.target.checked })}
                    className="w-4 h-4 rounded text-purple-600"
                  />
                  <span className="text-xs font-black text-purple-950">વેબસાઇટ પર બતાવો</span>
                </label>
              </div>

              {/* STORIES LIST */}
              <div className="space-y-2">
                <h4 className="font-black text-neutral-800 text-xs">હાલની સ્ટોરીઓ (Active Stories):</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(formData.storeStories || []).map((story) => (
                    <div key={story.id} className="bg-neutral-50 p-2.5 rounded-xl border border-neutral-300 relative group text-center space-y-1.5">
                      <div className="w-16 h-16 mx-auto rounded-full p-0.5 bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 shadow-sm flex items-center justify-center">
                        <div className="w-full h-full rounded-full bg-white overflow-hidden flex items-center justify-center">
                          {story.mediaUrl ? (
                            <img src={story.mediaUrl} alt={story.title} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-xl">✨</span>
                          )}
                        </div>
                      </div>
                      <div className="font-black text-neutral-900 text-xs truncate">{story.title}</div>
                      {story.caption && <p className="text-[10px] text-neutral-500 truncate">{story.caption}</p>}
                      <button
                        type="button"
                        onClick={() => handleDeleteStory(story.id)}
                        className="text-red-600 hover:text-red-800 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer pt-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>ડીલીટ</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* ADD NEW STORY */}
              <div className="bg-white p-4 rounded-xl border-2 border-dashed border-purple-400 space-y-3">
                <h4 className="font-black text-purple-950 text-xs flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-purple-700" />
                  <span>+ નવી WhatsApp / Insta સ્ટોરી અપલોડ કરો:</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-bold">
                  <div>
                    <label className="block text-neutral-700 mb-1">સ્ટોરીનું નામ / પ્રોડક્ટ:</label>
                    <input
                      type="text"
                      value={newStoryTitle}
                      onChange={e => setNewStoryTitle(e.target.value)}
                      placeholder="દા.ત. નવી વોટર બોટલ & લંચ બોક્સ"
                      className="w-full p-2 border border-neutral-300 rounded-lg outline-none focus:border-purple-600"
                    />
                  </div>
                  <div>
                    <label className="block text-neutral-700 mb-1">વિગત / કિંમત (Caption):</label>
                    <input
                      type="text"
                      value={newStoryCaption}
                      onChange={e => setNewStoryCaption(e.target.value)}
                      placeholder="દા.ત. માત્ર ₹150 થી શરૂ • પ્રિષા સ્ટેશનરી"
                      className="w-full p-2 border border-neutral-300 rounded-lg outline-none focus:border-purple-600"
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-col sm:flex-row items-center justify-between gap-3 bg-purple-50/50 p-2.5 rounded-lg border border-purple-200">
                    <label className="bg-white hover:bg-neutral-100 text-purple-900 border border-purple-400 px-3 py-1.5 rounded-lg text-xs font-black shadow-xs cursor-pointer flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-purple-600" />
                      <span>સ્ટોરી ફોટો અપલોડ કરો</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleStoryMediaUpload} />
                    </label>
                    {newStoryMediaUrl && (
                      <span className="text-xs font-bold text-purple-700">✓ ફોટો અપલોડ થયો</span>
                    )}
                    <button
                      type="button"
                      onClick={handleAddStory}
                      className="bg-purple-700 hover:bg-purple-800 text-white px-4 py-1.5 rounded-lg text-xs font-black shadow cursor-pointer ml-auto"
                    >
                      + સ્ટોરી પોસ્ટ કરો
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: MOBILE POSTERS */}
          {activeTab === 'posters' && (
            <div className="space-y-4">
              <div className="bg-rose-50 p-3 rounded-xl border border-rose-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-black text-rose-950 text-sm mb-1 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-rose-700" />
                    <span>મોબાઇલ પોસ્ટર (જમણી બાજુનું સ્ક્રીન)</span>
                  </h3>
                  <p className="text-rose-800 font-bold text-[11px]">
                    ગ્રાહકને જમણી બાજુ મોબાઈલ સ્ક્રીનમાં રોજ નવી ઓફર્સ, ફોટા કે વિડીયો બતાવો.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Left Side: Upload & Manage */}
                <div className="space-y-4">
                  <div className="bg-white p-3 sm:p-4 rounded-xl border border-neutral-300 shadow-sm space-y-3">
                    <h4 className="font-black text-neutral-900 text-xs border-b border-neutral-200 pb-2">
                      + નવો ફોટો ઉમેરો
                    </h4>
                    <div className="flex flex-col items-center justify-center p-4">
                      <label className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-2.5 rounded-lg text-sm font-black shadow-md cursor-pointer flex items-center gap-2 transition-all hover:-translate-y-0.5">
                        <Crop className="w-4 h-4" />
                        <span>ફોટો સિલેક્ટ અને ક્રોપ કરો</span>
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleMediaUploadInit(e, 'poster')} />
                      </label>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h4 className="font-black text-neutral-800 text-xs flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                      <span>અપલોડ કરેલા પોસ્ટર્સ ({(formData.mobilePosters || []).length})</span>
                    </h4>
                    {!(formData.mobilePosters || []).length ? (
                      <div className="p-4 rounded-xl border-2 border-dashed border-neutral-300 text-center text-neutral-500 text-xs font-bold bg-neutral-50">
                        કોઈ પોસ્ટર નથી. નવું પોસ્ટર ઉમેરો.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        {(formData.mobilePosters || []).map((poster) => (
                          <div key={poster.id} className="relative group rounded-xl border-2 border-neutral-200 overflow-hidden aspect-[4/5] bg-neutral-100 shadow-sm">
                            <img src={poster.imageUrl} alt="Poster" className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => handleDeletePoster('mobilePosters', poster.id)}
                              className="absolute top-2 right-2 w-8 h-8 rounded-full bg-red-500 text-white hover:bg-red-600 flex items-center justify-center cursor-pointer shadow opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                                {/* Right Side: Live Preview widget */}
                <div className="hidden lg:flex items-center justify-center p-4 bg-neutral-100 rounded-2xl border-2 border-dashed border-neutral-300">
                  <div className="w-64">
                     <MobilePosterWidget posters={formData.mobilePosters || []} />
                  </div>
                </div>
              </div>
            </div>
          )}
          {/* TAB 8: DISCOUNTS & OFFERS */}
          {activeTab === 'offers' && (
            <div className="space-y-6">
              <div className="bg-rose-50 p-4 rounded-xl border border-rose-200">
                <h3 className="font-black text-rose-950 text-sm mb-1 flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-rose-700" />
                  <span>🏷️ સેલ & ડિસ્કાઉન્ટ ઓફર્સ (Bulk Discount Management)</span>
                </h3>
                <p className="text-rose-800 font-bold text-[11px]">
                  તમે અહીંથી આખી સાઇટ પર અથવા ચોક્કસ કેટેગરી પર એકસાથે ડિસ્કાઉન્ટ આપી શકો છો. આ ડિસ્કાઉન્ટ ગ્રાહકને પ્રોડક્ટના ભાવ પર વધારાના ડિસ્કાઉન્ટ તરીકે દેખાશે.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Global Discount */}
                <div className="bg-white p-5 rounded-2xl border border-neutral-300 shadow-sm space-y-4">
                  <div className="flex items-center gap-2 border-b pb-3">
                    <Sparkles className="w-5 h-5 text-amber-500" />
                    <h4 className="font-black text-neutral-900 text-sm">આખી સાઇટ પર ડિસ્કાઉન્ટ (Global Sale)</h4>
                  </div>
                  
                  <div className="space-y-3">
                    <label className="block text-xs font-black text-neutral-700">ડિસ્કાઉન્ટ % (દરેક આઇટમ પર):</label>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        value={formData.globalDiscount || 0}
                        onChange={e => setFormData({ ...formData, globalDiscount: parseInt(e.target.value) })}
                        className="flex-1 h-2 bg-neutral-200 rounded-lg appearance-none cursor-pointer accent-[#0B1E48]"
                      />
                      <div className="w-16 flex items-center gap-1 bg-amber-50 border border-amber-300 rounded-lg px-2 py-1">
                        <input
                          type="number"
                          value={formData.globalDiscount || 0}
                          onChange={e => setFormData({ ...formData, globalDiscount: parseInt(e.target.value) || 0 })}
                          className="w-full text-center font-black text-sm bg-transparent outline-none"
                        />
                        <span className="text-xs font-black">%</span>
                      </div>
                    </div>
                    <p className="text-[10px] text-neutral-500 font-bold italic">
                      * આ સેટ કરવાથી તમારી દુકાનની બધી જ પ્રોડક્ટ્સ પર વધારાનું {formData.globalDiscount}% ડિસ્કાઉન્ટ લાગુ થશે.
                    </p>
                  </div>
                </div>

                {/* Category Wise Discount */}
                <div className="bg-white p-5 rounded-2xl border border-neutral-300 shadow-sm space-y-4">
                  <div className="flex items-center gap-2 border-b pb-3">
                    <Layout className="w-5 h-5 text-blue-500" />
                    <h4 className="font-black text-neutral-900 text-sm">કેટેગરી વાઈઝ સ્પેશિયલ ઓફર</h4>
                  </div>
                  
                  <div className="max-h-[300px] overflow-y-auto space-y-3 pr-2 custom-scrollbar">
                    {['books', 'stationery', 'service', 'printing', 'office', 'bags', 'other'].map(cat => {
                      const catLabel = cat === 'books' ? 'ચોપડા (Books)' : 
                                       cat === 'stationery' ? 'સ્ટેશનરી (Stationery)' : 
                                       cat === 'service' ? 'CSC ઓનલાઇન સેવાઓ' : 
                                       cat === 'printing' ? 'ઝેરોક્ષ & પ્રિન્ટિંગ' : 
                                       cat === 'office' ? 'ઓફિસ સપ્લાય' : 
                                       cat === 'bags' ? 'બેગ્સ & થેલા' : 'અન્ય';
                      
                      return (
                        <div key={cat} className="flex items-center justify-between gap-4 p-2 bg-neutral-50 rounded-xl border border-neutral-200">
                          <span className="text-[11px] font-black text-neutral-700">{catLabel}</span>
                          <div className="flex items-center gap-1.5 bg-white border border-neutral-300 rounded-lg px-2 py-1 w-20">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={formData.categoryDiscounts?.[cat] || 0}
                              onChange={e => {
                                const newDiscounts = { ...formData.categoryDiscounts, [cat]: parseInt(e.target.value) || 0 };
                                setFormData({ ...formData, categoryDiscounts: newDiscounts });
                              }}
                              className="w-full text-center font-black text-xs bg-transparent outline-none"
                              placeholder="0"
                            />
                            <span className="text-[10px] font-black text-neutral-500">%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
          {/* TAB 9: SECURITY & PASSWORDS */}
          {activeTab === 'security' && (
            <div className="space-y-6">
              <div className="bg-blue-50 p-4 rounded-xl border border-blue-200">
                <h3 className="font-black text-blue-950 text-sm mb-1 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-blue-700" />
                  <span>🔐 પ્રાઈવસી & સિક્યોરિટી સેટિંગ્સ</span>
                </h3>
                <p className="text-blue-800 font-bold text-[11px]">
                  અહીં તમે 'ખરીદ ભાવ જોવા' અને 'પ્રોડક્ટ એડિટ' કરવા માટેના વધારાના પાસવર્ડ્સ મેનેજ કરી શકો છો.
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-neutral-300 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b pb-3 gap-2 flex-wrap">
                  <h4 className="font-black text-neutral-900 text-sm">વધારાના સુરક્ષા પાસવર્ડ્સ (Secondary Passwords)</h4>
                  {!showAddSecInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddSecInput(true);
                        setNewSecPassword('');
                        setEditingSecIdx(null);
                        setConfirmDeleteSecIdx(null);
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-[10px] font-black shadow-xs flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>પાસવર્ડ ઉમેરો</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        value={newSecPassword}
                        onChange={(e) => setNewSecPassword(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newSecPassword.trim()) {
                            const current = formData.secondaryPasswords || [];
                            setFormData({ ...formData, secondaryPasswords: [...current, newSecPassword.trim()] });
                            setNewSecPassword('');
                            setShowAddSecInput(false);
                          } else if (e.key === 'Escape') {
                            setShowAddSecInput(false);
                            setNewSecPassword('');
                          }
                        }}
                        placeholder="નવો પાસવર્ડ લખો..."
                        className="px-2.5 py-1 text-xs font-mono font-bold border border-emerald-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-300"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = newSecPassword.trim();
                          if (!trimmed) return;
                          const current = formData.secondaryPasswords || [];
                          setFormData({ ...formData, secondaryPasswords: [...current, trimmed] });
                          setNewSecPassword('');
                          setShowAddSecInput(false);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer"
                      >
                        ઉમેરો
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddSecInput(false);
                          setNewSecPassword('');
                        }}
                        className="bg-neutral-200 hover:bg-neutral-300 text-neutral-700 px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer"
                      >
                        રદ
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  {!(formData.secondaryPasswords || []).length ? (
                    <p className="text-center py-4 text-neutral-400 font-bold italic">કોઈ વધારાના પાસવર્ડ નથી.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(formData.secondaryPasswords || []).map((pass, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2 p-2.5 bg-neutral-50 rounded-xl border border-neutral-200 group">
                          {editingSecIdx === idx ? (
                            <div className="flex items-center gap-1.5 flex-1 min-w-0">
                              <input
                                type="text"
                                autoFocus
                                value={editingSecVal}
                                onChange={(e) => setEditingSecVal(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && editingSecVal.trim()) {
                                    const current = [...(formData.secondaryPasswords || [])];
                                    current[idx] = editingSecVal.trim();
                                    setFormData({ ...formData, secondaryPasswords: current });
                                    setEditingSecIdx(null);
                                  } else if (e.key === 'Escape') {
                                    setEditingSecIdx(null);
                                  }
                                }}
                                className="flex-1 min-w-0 px-2 py-1 text-xs font-mono font-bold bg-white border border-blue-400 rounded-lg focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const trimmed = editingSecVal.trim();
                                  if (!trimmed) return;
                                  const current = [...(formData.secondaryPasswords || [])];
                                  current[idx] = trimmed;
                                  setFormData({ ...formData, secondaryPasswords: current });
                                  setEditingSecIdx(null);
                                }}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer shrink-0"
                              >
                                સેવ
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSecIdx(null)}
                                className="bg-neutral-200 hover:bg-neutral-300 text-neutral-700 px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer shrink-0"
                              >
                                રદ
                              </button>
                            </div>
                          ) : confirmDeleteSecIdx === idx ? (
                            <div className="flex items-center justify-between gap-2 flex-1">
                              <span className="text-[11px] font-black text-red-700">કાઢી નાખવું છે?</span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const current = (formData.secondaryPasswords || []).filter((_, i) => i !== idx);
                                    setFormData({ ...formData, secondaryPasswords: current });
                                    setConfirmDeleteSecIdx(null);
                                  }}
                                  className="bg-red-600 hover:bg-red-700 text-white px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer"
                                >
                                  હા, કાઢો
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSecIdx(null)}
                                  className="bg-neutral-200 hover:bg-neutral-300 text-neutral-700 px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer"
                                >
                                  ના
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-2 min-w-0">
                                <Lock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                <span className="font-mono font-bold text-neutral-800 truncate">{pass}</span>
                              </div>
                              <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSecIdx(idx);
                                    setEditingSecVal(pass);
                                    setConfirmDeleteSecIdx(null);
                                  }}
                                  className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                  title="બદલો"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteSecIdx(idx);
                                    setEditingSecIdx(null);
                                  }}
                                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                  title="દૂર કરો"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-neutral-100 space-y-4">
                  <p className="text-[10px] text-neutral-500 font-bold leading-relaxed">
                    💡 <b>નોંધ:</b> તમારો મુખ્ય એડમિન પાસવર્ડ પણ આ બધી જગ્યાએ કામ કરશે. અહીં ઉમેરેલા પાસવર્ડ્સ તમારા સ્ટાફ કે અન્ય સંચાલકો માટે વાપરી શકાય છે.
                  </p>

                  <div className="bg-amber-50 p-4 rounded-xl border-2 border-dashed border-amber-300 space-y-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-amber-600 text-white flex items-center justify-center shadow">
                        <Database className="w-4 h-4" />
                      </div>
                      <h4 className="font-black text-amber-950 text-sm">ડેટા રિકવરી (Rescue Mode)</h4>
                    </div>
                    <p className="text-[11px] text-amber-800 font-bold leading-relaxed">
                      જો તમે ભૂલથી બેકઅપ ઓવરરાઇટ કર્યો હોય અને આજની વસ્તુઓ જતી રહી હોય, તો આ બટન દબાવવાથી એ બધી વસ્તુઓ પાછી લાવવાનો પ્રયત્ન થશે.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (onRescueData) {
                          onRescueData();
                          showToast('🚀 રેસ્ક્યુ મોડ ચાલુ થયો! બધી વસ્તુઓ પાછી આવી રહી છે...');
                        }
                      }}
                      className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>ડેટા રિકવરી (વધારેલી વસ્તુઓ પાછી લાવો)</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 11: STORE MAINTENANCE & AUTO SCHEDULE */}
          {activeTab === 'maintenance' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="bg-rose-50 border-2 border-rose-300 p-4 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-rose-600 text-white flex items-center justify-center font-black text-2xl shadow">
                    🛠️
                  </div>
                  <div>
                    <h3 className="font-black text-sm text-rose-950">
                      ઇમરજન્સી મેન્ટેનન્સ મોડ (Manual Maintenance Close)
                    </h3>
                    <p className="text-[11px] font-bold text-rose-800">
                      કોઈ ભૂલ થઈ હોય કે તાત્કાલિક દુકાન બંધ કરવી હોય ત્યારે સ્વિચ ચાલુ કરો. તમામ ગ્રાહકો માટે એપ્લિકેશન બંધ થઈ જશે.
                    </p>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={formData.maintenanceEnabled || false}
                    onChange={e => setFormData({ ...formData, maintenanceEnabled: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-14 h-7 bg-neutral-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-rose-600"></div>
                </label>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="w-5 h-5 text-indigo-600" />
                    <div>
                      <h4 className="font-black text-neutral-900 text-xs">
                        દૈનિક ઓટોમેટિક મેન્ટેનન્સ શિડ્યુલ (Daily Auto Schedule)
                      </h4>
                      <p className="text-[10px] text-neutral-500 font-bold">
                        બપોરે ૨:૦૦ થી ૨:૩૦ અને રાત્રે ૧૧:૦0 થી સવારે ૬:૦૦ ઓટોમેટિક બંધ રાખવું
                      </p>
                    </div>
                  </div>

                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.autoMaintenanceEnabled !== false}
                      onChange={e => setFormData({ ...formData, autoMaintenanceEnabled: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-neutral-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-black block mb-1 text-neutral-800 flex items-center gap-1">
                      <span>⏰ શરૂ થવાનો સમય (જે ગ્રાહકની સ્ક્રીન પર બતાવવો છે):</span>
                    </label>
                    <input
                      type="text"
                      placeholder='દા.ત. "બપોરે ૨:૩૦ વાગ્યે" અથવા "સવારે ૬:૦૦ વાગ્યે" અથવા "સાંજે ૪:૦૦ વાગ્યે"'
                      value={formData.maintenanceReopenTime || ''}
                      onChange={e => setFormData({ ...formData, maintenanceReopenTime: e.target.value })}
                      className="w-full text-xs font-black p-2.5 border-2 border-neutral-300 rounded-xl focus:border-rose-600 outline-none"
                    />
                    <p className="text-[10px] text-neutral-500 font-bold mt-1">
                      💡 તમે જે સમય અહિયાં લખશો, તે જ સમય ગ્રાહકને સ્ક્રીન પર દેખાશે.
                    </p>
                  </div>

                  <div>
                    <label className="text-xs font-black block mb-1 text-neutral-800">
                      📝 મેન્ટેનન્સ મેસેજ (ગ્રાહકને બતાવવાની વિગત):
                    </label>
                    <textarea
                      rows={3}
                      placeholder="ગ્રાહક માટે સંદેશ..."
                      value={formData.maintenanceMessage || ''}
                      onChange={e => setFormData({ ...formData, maintenanceMessage: e.target.value })}
                      className="w-full text-xs font-bold p-2.5 border-2 border-neutral-300 rounded-xl focus:border-rose-600 outline-none"
                    />
                  </div>
                </div>

                <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-amber-900 text-[11px] font-bold space-y-1">
                  <p className="font-black text-amber-950">🔑 સંચાલક માટે અગત્યની સૂચના:</p>
                  <p>
                    જ્યારે પણ એપ્લિકેશન મેન્ટેનન્સ માટે બંધ હશે, ત્યારે ગ્રાહકો ખરીદી નહીં કરી શકે, પરંતુ <b>તમે એડમિન પાસવર્ડથી લોગિન કરીને કોઈપણ સમયે દુકાન ચલાવી શકશો, સ્ટોક સુધારી શકશો અને મેન્ટેનન્સ મોડ બંધ કરી શકશો</b>.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* FOOTER ACTIONS */}
        <div className="bg-neutral-100 p-3 sm:p-4 border-t border-neutral-300 flex items-center justify-between gap-3">
          <p className="text-xs text-neutral-500 font-bold hidden sm:block">
            💡 સેવ બટન દબાવતાની સાથે જ ગ્રાહકની લાઇવ વેબસાઇટ પર ફેરફાર લાગુ પડી જશે.
          </p>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="bg-white hover:bg-neutral-200 text-neutral-800 border border-neutral-300 px-4 py-2 rounded-xl text-xs font-black cursor-pointer"
            >
              રદ કરો
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              className="bg-[#0B1E48] hover:bg-blue-900 text-white px-6 py-2 rounded-xl text-xs font-black shadow flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4 text-orange-400" />
              <span>સેવ કરો (Save Settings)</span>
            </button>
          </div>
        </div>
      </div>

      {cropModalData.isOpen && (
        <ImageCropModal
          imageSrc={cropModalData.imageSrc}
          aspectPreset="free"
          title={cropModalData.type === 'poster' ? 'પોસ્ટર ક્રોપ કરો' : 'ન્યૂઝ ક્રોપ કરો'}
          onCropComplete={handleCropComplete}
          onClose={() => setCropModalData({ isOpen: false, imageSrc: '', type: null })}
        />
      )}
    </div>
  );
};