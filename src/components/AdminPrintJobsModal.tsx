import React, { useState, useEffect, useMemo } from 'react';
import {
  Printer,
  X,
  FileDown,
  Trash2,
  Share2,
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  FileCheck,
  CheckCircle,
  Clock,
  Send,
  AlertCircle,
  AlertTriangle,
  Edit3,
  Save,
  Plus,
  ArrowRight,
  ExternalLink,
  DollarSign,
  Eye,
  Loader2,
  Zap,
  UploadCloud,
  RefreshCw,
  QrCode,
  Smartphone
} from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db, auth, isAdminAuthUser } from '../lib/firebase';
import { CustomerUploadQrModal } from './CustomerUploadQrModal';
import { PrintJobRecord, PrintJobFile, StoreSettings, OrderRecord, BillItem } from '../types';
import { fmtFixed, safeNum } from '../lib/numberUtils';
import {
  getFileFromCloudStorage,
  getFileFromStorage,
  uploadFileObjectInChunks,
  deleteFileFromCloudStorage,
  getDeletedCloudFileIds,
  markCloudFileAsDeleted,
  isPurgedOrDeletedCloudFile,
  calculateFilePrice,
  isForeignBlobUrl,
  isCorruptedOrNeedsFetch,
  createBlobUrl,
  createBlobUrlAsync,
  downloadFileSafely,
  openFileInNewTab,
  formatFileSize,
  formatSpeed
} from '../lib/fileStorage';

interface AdminPrintJobsModalProps {
  isOpen: boolean;
  onClose: () => void;
  printJobs: PrintJobRecord[];
  storeSettings: StoreSettings;
  onUpdateJob: (jobId: string, updates: Partial<PrintJobRecord>) => void;
  onDeleteJob: (jobId: string) => void;
  onConvertToInvoice: (job: PrintJobRecord, billItems: BillItem[], total: number) => void;
  cloudFiles?: any[];
  onClearAllCloudFiles?: () => void;
}

export const AdminPrintJobsModal: React.FC<AdminPrintJobsModalProps> = ({
  isOpen,
  onClose,
  printJobs,
  storeSettings,
  onUpdateJob,
  onDeleteJob,
  onConvertToInvoice,
  cloudFiles: propCloudFiles,
  onClearAllCloudFiles
}) => {
  const [internalCloudFiles, setInternalCloudFiles] = useState<any[]>([]);

  // Continuous real-time listener for files uploaded directly to cloud storage (collection 'print_files')
  // Gated on verified Admin Google auth so unauthenticated/customer sessions never query private print_files.
  useEffect(() => {
    let unsub: (() => void) | null = null;

    const attach = () => {
      if (unsub) {
        unsub();
        unsub = null;
      }
      if (!isAdminAuthUser(auth.currentUser)) {
        setInternalCloudFiles([]);
        return;
      }
      unsub = onSnapshot(collection(db, 'print_files'), (snap) => {
        const files: any[] = [];
        snap.forEach(doc => {
          const data = doc.data();
          if (data && !isPurgedOrDeletedCloudFile({ ...data, id: doc.id })) {
            files.push({ ...data, id: doc.id });
          }
        });
        files.sort((a, b) => (b.uploadedAt || 0) - (a.uploadedAt || 0));
        setInternalCloudFiles(files);
      }, (err) => {
        console.warn('print_files sync notice:', err);
      });
    };

    attach();
    const handleAuthChanged = () => attach();
    window.addEventListener('prisha_admin_auth_changed', handleAuthChanged);
    return () => {
      window.removeEventListener('prisha_admin_auth_changed', handleAuthChanged);
      if (unsub) unsub();
    };
  }, []);

  const cloudFiles = (propCloudFiles !== undefined ? propCloudFiles : internalCloudFiles).filter(cf => !isPurgedOrDeletedCloudFile(cf));

  const effectiveJobs = useMemo(() => {
    const baseJobs = (Array.isArray(printJobs) ? [...printJobs] : []).filter(j => !isPurgedOrDeletedCloudFile(j?.id) && !isPurgedOrDeletedCloudFile(j?.jobNo));

    // 1. Gather existing file IDs in baseJobs
    const existingFileIds = new Set<string>();
    baseJobs.forEach(job => {
      (job.files || []).forEach(f => {
        if (f.id) existingFileIds.add(f.id);
      });
    });

    // 2. Filter unlinked files that are NOT in baseJobs and NOT marked deleted
    const unlinkedFiles = cloudFiles.filter(cf => 
      cf && 
      cf.id && 
      !existingFileIds.has(cf.id) && 
      !isPurgedOrDeletedCloudFile(cf) &&
      !cf.isCatalogProduct &&
      !cf.fileName?.includes('pwa-') &&
      !cf.fileName?.includes('apple-touch') &&
      !cf.fileName?.startsWith('default_')
    );

    // 3. GROUP unlinked files by jobId, or by (customerMobile + 15-min window)
    const groupsMap = new Map<string, any[]>();

    unlinkedFiles.forEach(cf => {
      let key = cf.jobId;
      if (!key) {
        const mob = (cf.mobile || cf.customerMobile || 'quick-upload').trim().replace(/\D/g, '');
        const dateObj = cf.uploadedAt ? new Date(cf.uploadedAt) : new Date();
        const dateStr = `${dateObj.getFullYear()}-${dateObj.getMonth() + 1}-${dateObj.getDate()}`;
        key = `day-group-${mob || 'unknown'}-${dateStr}`;
      }
      if (!groupsMap.has(key)) {
        groupsMap.set(key, []);
      }
      groupsMap.get(key)!.push(cf);
    });

    // 4. Synthesize ONE PrintJobRecord per group
    const synthesizedJobs: PrintJobRecord[] = [];

    groupsMap.forEach((filesInGroup, groupKey) => {
      const firstFile = filesInGroup[0];
      const isJobId = groupKey && !groupKey.startsWith('group-');
      const jobNo = isJobId ? groupKey : `PRN-${firstFile.id.slice(-4).toUpperCase()}`;

      const custName = filesInGroup.find(f => f.customerName)?.customerName || firstFile.customerName || 'ઓનલાઇન કસ્ટમર (મોબાઇલ ફાઇલ)';
      const custMobile = filesInGroup.find(f => f.mobile)?.mobile || firstFile.mobile || storeSettings?.phone || '9723712381';
      const custAddress = filesInGroup.find(f => f.address)?.address || firstFile.address || 'દુકાન પિકઅપ';

      const jobFiles: PrintJobFile[] = filesInGroup.map(cf => {
        const isImg = cf.fileType?.includes('image') || cf.fileName?.match(/\.(jpg|jpeg|png|webp|ico|bmp|svg|gif)$/i);
        const isPdf = cf.fileType?.includes('pdf') || cf.fileName?.toLowerCase().endsWith('.pdf');
        
        const fileObj: PrintJobFile = {
          id: cf.id,
          fileName: cf.fileName || 'ડોક્યુમેન્ટ ફાઇલ',
          fileSize: cf.fileSize || 0,
          fileType: cf.fileType || (isImg ? 'image/jpeg' : isPdf ? 'application/pdf' : 'application/octet-stream'),
          copies: cf.copies || 1,
          pages: cf.pages || 1,
          colorMode: cf.colorMode || (isImg ? 'color' : 'black_white'),
          sideOption: cf.sideOption || 'single_side',
          paperSize: cf.paperSize || (isImg ? '4x6 Photo' : 'A4'),
          lamination: cf.lamination || false,
          notes: cf.notes || 'મોબાઇલ લિંક પરથી સીધું અપલોડ',
          uploadedToCloud: true,
          uploadStatus: 'completed',
          uploadProgress: 100,
          fileDataUrl: ''
        };

        const calcPrice = calculateFilePrice(fileObj, storeSettings, filesInGroup);
        fileObj.pricePerUnit = calcPrice;
        fileObj.totalPrice = calcPrice;
        return fileObj;
      });

      const totalJobSize = jobFiles.reduce((s, f) => s + f.fileSize, 0);
      const subtotal = jobFiles.reduce((s, f) => s + (f.pricePerUnit || 0), 0);

      const earliestTime = Math.min(...filesInGroup.map(f => f.uploadedAt || Date.now()));
      const dateStr = new Date(earliestTime).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

      synthesizedJobs.push({
        id: `cloud-group-${groupKey}`,
        jobNo,
        customerName: custName,
        mobile: custMobile,
        address: custAddress,
        deliveryType: 'pickup',
        files: jobFiles,
        totalJobSize,
        createdAt: dateStr,
        status: 'received',
        subtotal,
        extraCharges: 0,
        discount: 0,
        totalAmount: subtotal,
        paymentStatus: 'Pending',
        paymentMode: 'UPI'
      });
    });

    return [...synthesizedJobs, ...baseJobs];
  }, [printJobs, cloudFiles, storeSettings]);

  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

  useEffect(() => {
    if ((!selectedJobId || !effectiveJobs.some(j => j.id === selectedJobId)) && effectiveJobs.length > 0) {
      setSelectedJobId(effectiveJobs[0].id);
    }
  }, [effectiveJobs, selectedJobId]);

  const [filterStatus, setFilterStatus] = useState<string>('all');
  
  // Custom price editing state for active job
  const [editingPrices, setEditingPrices] = useState<{ [fileId: string]: number }>({});
  const [extraCharge, setExtraCharge] = useState<number>(0);
  const [extraChargeNote, setExtraChargeNote] = useState<string>('બાઈન્ડિંગ / અન્ય ખર્ચ');
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [loadingFileId, setLoadingFileId] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<{
    fileId: string;
    percent: number;
    speed: string;
    loadedBytes?: number;
    totalBytes?: number;
  } | null>(null);
  const [viewingFile, setViewingFile] = useState<{
    file: PrintJobFile;
    blobUrl: string;
    dataUrl: string;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string>('');
  const [missingFileData, setMissingFileData] = useState<{
    file: PrintJobFile;
    job: PrintJobRecord;
  } | null>(null);
  const [showCustomerQrModal, setShowCustomerQrModal] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => void;
  } | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4500);
  };

  const handleDeleteJobWithCloud = async (job: PrintJobRecord) => {
    if (job.files && Array.isArray(job.files)) {
      for (const f of job.files) {
        if (f.id) {
          markCloudFileAsDeleted(f.id);
          deleteFileFromCloudStorage(f.id).catch(() => {});
        }
      }
    }
    if (job.id.startsWith('cloud-')) {
      const rawFileId = job.id.replace('cloud-', '');
      markCloudFileAsDeleted(rawFileId);
      deleteFileFromCloudStorage(rawFileId).catch(() => {});
      setInternalCloudFiles(prev => prev.filter(cf => cf.id !== rawFileId));
    }
    markCloudFileAsDeleted(job.id);
    onDeleteJob(job.id);
    showToast('🗑️ પ્રિન્ટ જોબ કાયમી ડિલીટ થઈ ગઈ!');
  };

  if (!isOpen) return null;

  const filteredJobs = effectiveJobs.filter(j => {
    if (filterStatus === 'all') return true;
    return j.status === filterStatus;
  });

  const activeJob = effectiveJobs.find(j => j.id === selectedJobId) || filteredJobs[0] || null;

  // Retrieve complete file dataUrl from memory, IndexedDB, or chunked cloud storage
  const getFullFileDataUrl = async (file: PrintJobFile): Promise<string | null> => {
    if (file.fileDataUrl && !isCorruptedOrNeedsFetch(file.fileDataUrl)) {
      return file.fileDataUrl;
    }
    return await getFileFromCloudStorage(file.id);
  };

  // Safe File Download directly to PC using Blob & ObjectURL
  const handleDownloadFile = async (file: PrintJobFile) => {
    setLoadingFileId(file.id);
    setDownloadProgress({ fileId: file.id, percent: 0, speed: 'શોધી રહ્યું છે...' });
    try {
      let fileUrl = file.fileDataUrl;
      const needsFreshFetch = isCorruptedOrNeedsFetch(fileUrl);
      if (needsFreshFetch) {
        fileUrl = await getFileFromCloudStorage(file.id, (prog) => {
          setDownloadProgress({
            fileId: file.id,
            percent: prog.percent,
            speed: prog.speed,
            loadedBytes: prog.loadedBytes,
            totalBytes: prog.totalBytes
          });
        });
      }

      if (!fileUrl) {
        // Fallback: check local IndexedDB
        fileUrl = await getFileFromStorage(file.id);
      }

      if (!fileUrl || isCorruptedOrNeedsFetch(fileUrl)) {
        // Fallback: lookup by fileName in cloud chunks
        fileUrl = await getFileFromCloudStorage(file.fileName, (prog) => {
          setDownloadProgress({
            fileId: file.id,
            percent: prog.percent,
            speed: prog.speed,
            loadedBytes: prog.loadedBytes,
            totalBytes: prog.totalBytes
          });
        });
      }

      if (!fileUrl || isCorruptedOrNeedsFetch(fileUrl)) {
        if (activeJob) {
          setMissingFileData({ file, job: activeJob });
        } else {
          showToast(`⚠️ આ ફાઇલ (${file.fileName}) નો ડેટા ક્લાઉડમાં મળ્યો નથી.`);
        }
        return;
      }

      setDownloadProgress({ fileId: file.id, percent: 100, speed: 'PC માં સાચવી રહ્યા છીએ...' });
      const success = await downloadFileSafely(fileUrl, file.fileName || `Print_Document_${Date.now()}`);
      if (success) {
        showToast(`✅ ફાઇલ "${file.fileName}" તમારા PC માં ડાઉનલોડ થઈ ગઈ!`);
      } else {
        showToast('⚠️ ફાઇલ ડાઉનલોડ કરવામાં સમસ્યા આવી.');
      }
    } catch (e) {
      console.error('Download error:', e);
      showToast('⚠️ ફાઇલ ડાઉનલોડ કરવામાં ભૂલ આવી.');
    } finally {
      setLoadingFileId(null);
      setDownloadProgress(null);
    }
  };

  // Open file in-screen document viewer (view right there without automatic download)
  const handleViewFileOnScreen = async (file: PrintJobFile) => {
    setLoadingFileId(file.id);
    setDownloadProgress({ fileId: file.id, percent: 0, speed: 'લોડ થઈ રહ્યું છે...' });
    try {
      let fileUrl = file.fileDataUrl;
      const needsFreshFetch = isCorruptedOrNeedsFetch(fileUrl);
      if (needsFreshFetch) {
        fileUrl = await getFileFromCloudStorage(file.id, (prog) => {
          setDownloadProgress({
            fileId: file.id,
            percent: prog.percent,
            speed: prog.speed,
            loadedBytes: prog.loadedBytes,
            totalBytes: prog.totalBytes
          });
        });
      }

      if (!fileUrl) {
        // Fallback: check local IndexedDB
        fileUrl = await getFileFromStorage(file.id);
      }

      if (!fileUrl || isCorruptedOrNeedsFetch(fileUrl)) {
        // Fallback: lookup by fileName in cloud storage
        fileUrl = await getFileFromCloudStorage(file.fileName, (prog) => {
          setDownloadProgress({
            fileId: file.id,
            percent: prog.percent,
            speed: prog.speed,
            loadedBytes: prog.loadedBytes,
            totalBytes: prog.totalBytes
          });
        });
      }

      if (!fileUrl || isCorruptedOrNeedsFetch(fileUrl)) {
        if (activeJob) {
          setMissingFileData({ file, job: activeJob });
        } else {
          showToast(`⚠️ આ ફાઇલ (${file.fileName}) નો ડેટા ક્લાઉડમાં મળ્યો નથી.`);
        }
        return;
      }

      setViewingFile({ file, blobUrl: fileUrl, dataUrl: fileUrl });
    } catch (e) {
      console.error('Error opening file on screen:', e);
      showToast('⚠️ ફાઇલ સ્ક્રીન પર ખોલવામાં ભૂલ આવી.');
    } finally {
      setLoadingFileId(null);
      setDownloadProgress(null);
    }
  };

  // Admin attach or replace file directly from PC (e.g. file received on WhatsApp Web)
  const handleAttachFileToJob = async (jobId: string, fileId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    setLoadingFileId(fileId);
    setDownloadProgress({ fileId, percent: 0, speed: 'અપલોડ શરૂ...' });

    try {
      const success = await uploadFileObjectInChunks(
        selected,
        fileId,
        selected.name,
        selected.type || 'application/octet-stream',
        (prog) => {
          setDownloadProgress({
            fileId,
            percent: prog.percent,
            speed: prog.speed,
            loadedBytes: prog.loadedBytes,
            totalBytes: prog.totalBytes
          });
        }
      );

      if (success) {
        const job = effectiveJobs.find(j => j.id === jobId);
        if (job) {
          const updatedFiles = job.files.map(f =>
            f.id === fileId
              ? {
                  ...f,
                  fileName: selected.name,
                  fileSize: selected.size,
                  fileType: selected.type || 'application/octet-stream',
                  uploadedToCloud: true,
                  fileDataUrl: ''
                }
              : f
          );
          onUpdateJob(jobId, { files: updatedFiles });
        }
        showToast(`✅ ફાઇલ "${selected.name}" ક્લાઉડમાં સેવ થઈ ગઈ! હવે તમે તેને ડાઉનલોડ કે જોઈ શકો છો.`);
      } else {
        showToast('⚠️ ફાઇલ અપલોડ કરવામાં નિષ્ફળતા મળી.');
      }
    } catch (err) {
      console.error('Attach file error:', err);
      showToast('⚠️ ફાઇલ અપલોડ કરવામાં ભૂલ આવી.');
    } finally {
      setLoadingFileId(null);
      setDownloadProgress(null);
      e.target.value = '';
    }
  };

  // Download All Files for Active Job
  const handleDownloadAllFiles = async (job: PrintJobRecord) => {
    for (let i = 0; i < job.files.length; i++) {
      await handleDownloadFile(job.files[i]);
      // brief delay between browser downloads
      await new Promise(res => setTimeout(res, 350));
    }
  };

  // Calculate live total based on edited prices or auto-calculated rates
  const calculateTotal = (job: PrintJobRecord) => {
    let subtotal = 0;
    job.files.forEach(f => {
      const unitPrice = editingPrices[f.id] !== undefined 
        ? editingPrices[f.id] 
        : (f.pricePerUnit || calculateFilePrice(f, storeSettings));
      subtotal += unitPrice;
    });

    const finalTotal = Math.max(0, subtotal + (extraCharge || 0) - (discountAmount || 0));
    return { subtotal, finalTotal };
  };

  const getFileIcon = (fileType: string, fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (fileType.includes('pdf') || ext === 'pdf') return <FileText className="w-5 h-5 text-red-600" />;
    if (fileType.includes('image') || ['jpg', 'jpeg', 'png', 'webp', 'bmp'].includes(ext || '')) return <ImageIcon className="w-5 h-5 text-blue-600" />;
    if (fileType.includes('sheet') || fileType.includes('excel') || ['xls', 'xlsx', 'csv'].includes(ext || '')) return <FileSpreadsheet className="w-5 h-5 text-emerald-600" />;
    return <FileCheck className="w-5 h-5 text-orange-600" />;
  };

  const handleSendWhatsAppBill = (job: PrintJobRecord) => {
    const { subtotal, finalTotal } = calculateTotal(job);
    let itemsText = job.files.map((f, i) => {
      const price = editingPrices[f.id] !== undefined ? editingPrices[f.id] : (f.pricePerUnit || calculateFilePrice(f, storeSettings));
      return `${i + 1}. ${f.fileName} (${f.paperSize}, ${f.colorMode === 'black_white' ? 'B&W' : f.colorMode === 'color' ? 'Color' : 'PVC Card'}): ₹${price}`;
    }).join('\n');

    if (extraCharge > 0) {
      itemsText += `\n• ${extraChargeNote || 'બાઈન્ડિંગ / અન્ય ખર્ચ'}: +₹${extraCharge}`;
    }
    if (discountAmount > 0) {
      itemsText += `\n• ડિસ્કાઉન્ટ: -₹${discountAmount}`;
    }

    const msg = `*પ્રીશા સ્ટેશનરી & પ્રિન્ટિંગ શૉપ*\n----------------------------------\n*પ્રિન્ટ ઓર્ડર બિલ:* #${job.jobNo}\n*ગ્રાહક:* ${job.customerName}\n*મોબાઇલ:* ${job.mobile}\n----------------------------------\n${itemsText}\n----------------------------------\n*કુલ ચૂકવવાપાત્ર રકમ: ₹${fmtFixed(finalTotal)}*\n\n*UPI ID for Payment:* ${storeSettings.upiId || '9723712381@okbizaxis'}\nઆભાર! 🙏`;

    window.open(`https://wa.me/91${job.mobile}?text=${encodeURIComponent(msg)}`, '_blank');
    showToast('📲 WhatsApp બિલ મેસેજ ખુલી ગયો!');
  };
  
  const handleSaveJobPricing = (job: PrintJobRecord) => {
    const { subtotal, finalTotal } = calculateTotal(job);
    const updatedFiles = job.files.map(f => {
      const price = editingPrices[f.id] !== undefined ? editingPrices[f.id] : (f.pricePerUnit || calculateFilePrice(f, storeSettings));
      return { ...f, pricePerUnit: price, totalPrice: price };
    });
    onUpdateJob(job.id, {
      subtotal,
      extraCharges: extraCharge,
      extraChargesNote: extraChargeNote,
      discount: discountAmount,
      totalAmount: finalTotal,
      files: updatedFiles
    });
    showToast('✅ ભાવ સફળતાપૂર્વક સેવ કરવામાં આવ્યા!');
  };

  const handleConvertJobToInvoice = (job: PrintJobRecord) => {
    const { subtotal, finalTotal } = calculateTotal(job);
    const billItems: BillItem[] = job.files.map((f, i) => {
      const price = editingPrices[f.id] !== undefined ? editingPrices[f.id] : (f.pricePerUnit || calculateFilePrice(f, storeSettings));
      return {
        id: `item-${Date.now()}-${i}`,
        name: `પ્રિન્ટ સર્વિસ: ${f.fileName} (${f.paperSize}, ${f.colorMode === 'black_white' ? 'B&W' : 'Color'}, ${f.sideOption === 'single_side' ? 'Single' : 'Double'})`,
        qty: f.copies || 1,
        price: price / (f.copies || 1),
        total: price
      };
    });

    if (extraCharge > 0) {
      billItems.push({
        id: `item-extra-${Date.now()}`,
        name: extraChargeNote || 'બાઈન્ડિંગ / અન્ય ચાર્જ',
        qty: 1,
        price: extraCharge,
        total: extraCharge
      });
    }

    onConvertToInvoice(job, billItems, finalTotal);
    showToast('📄 ૧ પેજ ઇન્વોઇસ બિલ બની ગયું!');
  };

  const handleConvertCombinedMobileJobsToInvoice = (job: PrintJobRecord) => {
    const targetMobile = (job.mobile || '').trim().replace(/\D/g, '');
    const matchingJobs = effectiveJobs.filter(j => (j.mobile || '').trim().replace(/\D/g, '') === targetMobile);

    const allFiles: PrintJobFile[] = [];
    matchingJobs.forEach(j => {
      if (j.files) j.files.forEach(f => allFiles.push(f));
    });

    const combinedJob: PrintJobRecord = {
      ...job,
      jobNo: `${job.jobNo} (કમ્બાઈન્ડ)`,
      files: allFiles
    };

    const billItems: BillItem[] = allFiles.map((f, i) => {
      const price = editingPrices[f.id] !== undefined ? editingPrices[f.id] : (f.pricePerUnit || calculateFilePrice(f, storeSettings));
      return {
        id: `item-comb-${Date.now()}-${i}`,
        name: `પ્રિન્ટ સર્વિસ: ${f.fileName} (${f.paperSize}, ${f.colorMode === 'black_white' ? 'B&W' : 'Color'}, ${f.sideOption})`,
        qty: f.copies || 1,
        price: price / (f.copies || 1),
        total: price
      };
    });

    const total = billItems.reduce((s, b) => s + b.total, 0);
    onConvertToInvoice(combinedJob, billItems, total);
    showToast(`📄 મોબાઈલ નં. ${job.mobile} ના તમામ ${matchingJobs.length} ઓર્ડર્સનું ભેગું કમ્બાઈન્ડ બિલ બની ગયું!`);
  };

  // Generate WhatsApp Invoice Message to Send to Customer
  const handleConfirmPayment = (job: PrintJobRecord) => {
    setConfirmDialog({
      title: 'પેમેન્ટ વેરિફાય કરો',
      message: 'શું તમે ખરેખર આ ઓર્ડરનું પેમેન્ટ વેરિફાય કરી લીધું છે? આનાથી ઓર્ડર "તૈયાર" ગણાશે.',
      confirmLabel: 'હા, પેમેન્ટ વેરિફાય કરો',
      danger: false,
      onConfirm: () => {
        onUpdateJob(job.id, { status: 'ready', paymentStatus: 'Verified' });
        showToast('✅ પેમેન્ટ વેરિફાય થયું! ઓર્ડર તૈયાર મોડમાં મૂકાયો છે.');
        setConfirmDialog(null);
      }
    });
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-5xl w-full shadow-2xl overflow-hidden border border-neutral-300 my-auto flex flex-col h-[90vh]">
        
        {/* TOP HEADER */}
        <div className="bg-[#0B1E48] text-white p-4 sm:p-5 flex items-center justify-between border-b border-blue-900 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-500/20 text-orange-400 flex items-center justify-center font-black border border-orange-500/30">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <span>🖨️ ઓનલાઇન પ્રિન્ટિંગ ઓર્ડર્સ મેનેજર</span>
                <span className="bg-orange-500 text-black text-[10px] font-black px-2 py-0.5 rounded-full">
                  {effectiveJobs.length} રિક્વેસ્ટ
                </span>
              </h2>
              <p className="text-xs text-blue-200 font-medium">
                ગ્રાહકો દ્વારા અપલોડ કરાયેલી ફાઇલો ૧-ક્લિકમાં PC માં ડાઉનલોડ કરો અને જાતે ભાવ એડિટ કરી બિલ મોકલો.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCustomerQrModal(true)}
              className="bg-orange-500 hover:bg-orange-400 text-black font-black px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              title="ગ્રાહક પોતાના મોબાઇલથી PDF/ફોટો મોકલી શકે તે માટે QR કોડ અને લિંક"
            >
              <Smartphone className="w-4 h-4" />
              <span>📲 ગ્રાહક અપલોડ QR & લિંક</span>
            </button>

            {(effectiveJobs.length > 0 || cloudFiles.length > 0) && (
              <button
                type="button"
                onClick={async () => {
                  for (const j of effectiveJobs) {
                    await handleDeleteJobWithCloud(j);
                  }
                  cloudFiles.forEach(cf => {
                    if (cf) {
                      if (cf.id) markCloudFileAsDeleted(cf.id);
                      if (cf.jobId) markCloudFileAsDeleted(cf.jobId);
                      if (cf.fileName) markCloudFileAsDeleted(cf.fileName);
                      deleteFileFromCloudStorage(cf.id || cf.fileName).catch(() => {});
                    }
                  });
                  setInternalCloudFiles([]);
                  if (onClearAllCloudFiles) {
                    onClearAllCloudFiles();
                  }
                  showToast('🧹 તમામ પ્રિન્ટ રિક્વેસ્ટ અને ક્લાઉડ ફાઇલો કાયમી ડિલીટ થઈ ગઈ!');
                }}
                className="bg-red-600/30 hover:bg-red-600 text-red-200 hover:text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer border border-red-500/40"
              >
                <Trash2 className="w-4 h-4" />
                <span>બધા ડીલીટ કરો</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-neutral-300 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* MAIN SPLIT VIEW: JOBS LIST (LEFT) + JOB DETAILS & BILL EDITOR (RIGHT) */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          
          {/* LEFT SIDEBAR: JOBS LIST */}
          <div className="w-full md:w-80 border-r border-neutral-200 flex flex-col bg-neutral-50 shrink-0 overflow-hidden">
            {/* Status Filter Tabs */}
            <div className="p-2 border-b border-neutral-200 bg-white flex items-center gap-1 overflow-x-auto text-[11px] font-black">
              {[
                { key: 'all', label: 'બધા' },
                { key: 'received', label: 'નવા' },
                { key: 'printed', label: 'પ્રિન્ટેડ' },
                { key: 'ready', label: 'તૈયાર' }
              ].map(tab => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterStatus(tab.key)}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                    filterStatus === tab.key
                      ? 'bg-[#0B1E48] text-white'
                      : 'text-neutral-600 hover:bg-neutral-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
              {filteredJobs.length === 0 ? (
                <div className="text-center py-12 px-4 text-neutral-400">
                  <Printer className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-xs font-bold">કોઈ પ્રિન્ટ રિક્વેસ્ટ નથી.</p>
                </div>
              ) : (
                filteredJobs.map(job => {
                  const isSelected = activeJob?.id === job.id;
                  return (
                    <div
                      key={job.id}
                      onClick={() => {
                        setSelectedJobId(job.id);
                        // Initialize price states
                        const prices: { [k: string]: number } = {};
                        job.files.forEach(f => {
                          prices[f.id] = f.pricePerUnit || calculateFilePrice(f, storeSettings);
                        });
                        setEditingPrices(prices);
                        setExtraCharge(job.extraCharges || 0);
                        setExtraChargeNote(job.extraChargesNote || 'બાઈન્ડિંગ / અન્ય ખર્ચ');
                        setDiscountAmount(job.discount || 0);
                      }}
                      className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-white border-blue-600 shadow-md ring-2 ring-blue-500/20'
                          : 'bg-white border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="font-mono text-xs font-black text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded">
                          {job.jobNo}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              job.status === 'received'
                                ? 'bg-blue-100 text-blue-800'
                                : job.status === 'printed'
                                ? 'bg-purple-100 text-purple-800'
                                : job.status === 'ready'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-neutral-100 text-neutral-700'
                            }`}
                          >
                            {job.status === 'received'
                              ? 'નવી રિક્વેસ્ટ'
                              : job.status === 'printed'
                              ? 'પ્રિન્ટેડ'
                              : job.status === 'ready'
                              ? 'તૈયાર છે'
                              : job.status}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteJobWithCloud(job);
                            }}
                            className="p-1 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            title="આ પ્રિન્ટ જોબ ડિલીટ કરો"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-xs font-black text-neutral-900 truncate">
                        {job.customerName}
                      </p>
                      <p className="text-[11px] text-neutral-500 font-bold">
                        📞 +91 {job.mobile}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-neutral-400 font-medium mt-1">
                        <span>
                          {job.files.length} ફાઇલો • {formatFileSize(job.totalJobSize || job.files.reduce((a, b) => a + (b.fileSize || 0), 0))}
                        </span>
                        <span>{job.createdAt.split(' ')[0]}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT SIDE: SELECTED JOB DETAILS & LIVE PRICE / BILL EDITOR */}
          {activeJob ? (
            <div className="flex-1 flex flex-col bg-white overflow-y-auto p-4 sm:p-6 space-y-6">
              
              {/* TOP ACTIONS & STATUS */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-neutral-50 p-4 rounded-2xl border border-neutral-200">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-black text-orange-700 bg-orange-100 px-2 py-0.5 rounded">
                      {activeJob.jobNo}
                    </span>
                    <span className="text-xs font-bold text-neutral-500">
                      • {activeJob.createdAt}
                    </span>
                  </div>
                  <h3 className="text-base font-black text-neutral-900 mt-1">
                    {activeJob.customerName} (📞 +91 {activeJob.mobile})
                  </h3>
                  <p className="text-xs text-neutral-600 font-medium">
                    ડિલિવરી: <span className="font-bold">{activeJob.deliveryType === 'pickup' ? '🏪 રૂબરૂ પિકઅપ' : `🛵 હોમ ડિલિવરી (${activeJob.address})`}</span>
                  </p>
                </div>

                {/* Status Switcher & Delete */}
                <div className="flex items-center gap-2 flex-wrap">
                  {activeJob.paymentStatus !== 'Verified' && (
                     <button
                        type="button"
                        onClick={() => handleConfirmPayment(activeJob)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-2xs"
                     >
                        <CheckCircle className="w-4 h-4" />
                        <span>પેમેન્ટ કન્ફર્મ કરો</span>
                     </button>
                  )}
                  <select
                    value={activeJob.status}
                    onChange={e => onUpdateJob(activeJob.id, { status: e.target.value as any })}
                    className="bg-white border border-neutral-300 rounded-xl px-3 py-1.5 text-xs font-black text-neutral-800 focus:outline-none focus:border-blue-700"
                  >
                    <option value="received">🔵 નવી રિક્વેસ્ટ (Received)</option>
                    <option value="in_progress">🟡 પ્રિન્ટિંગ ચાલુ (Printing)</option>
                    <option value="printed">🟣 પ્રિન્ટ થઈ ગયું (Printed)</option>
                    <option value="ready">🟢 તૈયાર છે (Ready for pickup)</option>
                    <option value="completed">✅ પૂર્ણ થયેલ (Completed)</option>
                    <option value="cancelled">❌ રદ કરેલ (Cancelled)</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => handleDownloadAllFiles(activeJob)}
                    className="bg-blue-900 hover:bg-blue-800 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    title="આ ઓર્ડરની તમામ ફાઇલો ડાઉનલોડ કરો"
                  >
                    <FileDown className="w-4 h-4 text-blue-200" />
                    <span>બધી ફાઇલો ડાઉનલોડ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleDeleteJobWithCloud(activeJob);
                    }}
                    className="bg-red-50 hover:bg-red-100 text-red-600 px-3 py-1.5 rounded-xl border border-red-200 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    title="આ જોબ ડિલીટ કરો"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>ડિલીટ</span>
                  </button>
                </div>
              </div>

              {/* UPLOADED FILES LIST & PRICE INPUT PER FILE */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs sm:text-sm font-black text-neutral-900 flex items-center gap-1.5">
                    <Printer className="w-4 h-4 text-orange-600" />
                    <span>અપલોડ કરાયેલી ફાઇલો & પ્રિન્ટિંગ રકમ (Live Price Editor):</span>
                  </h4>
                  <span className="text-xs font-bold text-neutral-500">
                    કુલ {activeJob.files.length} ફાઇલો
                  </span>
                </div>

                <div className="space-y-3">
                  {activeJob.files.map((file, idx) => {
                    const currentPrice =
                      editingPrices[file.id] !== undefined
                        ? editingPrices[file.id]
                        : (file.pricePerUnit || 0);

                    return (
                      <div
                        key={file.id}
                        className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-200 space-y-2.5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          {/* File info */}
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <div className="w-9 h-9 rounded-xl bg-white border border-neutral-200 flex items-center justify-center shrink-0">
                              {getFileIcon(file.fileType, file.fileName)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-black text-neutral-900 truncate">
                                {idx + 1}. {file.fileName}
                              </p>
                              <div className="flex items-center gap-2 text-[11px] font-bold text-neutral-600 flex-wrap">
                                <span className="font-black text-blue-900 bg-blue-100 px-1.5 py-0.5 rounded text-[10px]">
                                  {formatFileSize(file.fileSize)}
                                </span>
                                <span className="bg-neutral-200 px-1.5 py-0.5 rounded text-[10px]">
                                  {file.colorMode === 'black_white'
                                    ? '⚪⚫ B&W'
                                    : file.colorMode === 'color'
                                    ? '🌈 કલર'
                                    : '🪪 PVC કાર્ડ'}
                                </span>
                                <span>• {file.paperSize}</span>
                                <span>• {file.sideOption === 'single_side' ? 'સિંગલ સાઇડ' : 'ડબલ સાઇડ'}</span>
                                {file.lamination && (
                                  <span className="text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded text-[10px] font-black">
                                    ✨ લેમિનેશન
                                  </span>
                                )}
                                <span className="font-black text-neutral-900">• કોપી: {file.copies}</span>
                                {file.pages && file.pages > 1 && (
                                  <span className="font-black text-purple-900 bg-purple-100 border border-purple-300 px-2 py-0.5 rounded text-[10px] flex items-center gap-1 shadow-2xs">
                                    📄 {file.pages} પેજ {file.copies > 1 ? `(કુલ: ${file.pages * file.copies} પાના)` : ''}
                                  </span>
                                )}
                                {file.uploadedToCloud ? (
                                  <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded flex items-center gap-1">
                                    <CheckCircle className="w-3 h-3 text-emerald-600" />
                                    ક્લાઉડ તૈયાર
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-bold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded flex items-center gap-1">
                                    <AlertCircle className="w-3 h-3 text-amber-600" />
                                    ક્લાઉડ ડેટા બાકી
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Action: View on Screen, Download to PC & Price Input */}
                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleViewFileOnScreen(file)}
                              disabled={loadingFileId === file.id}
                              className="bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer shadow-2xs disabled:opacity-50 transition"
                              title="સ્ક્રીન પર જ આ ફાઇલ જુઓ (View On Screen)"
                            >
                              {loadingFileId === file.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                              <span>જુઓ</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDownloadFile(file)}
                              disabled={loadingFileId === file.id}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer shadow-2xs disabled:opacity-50 transition"
                              title="આ ઓરિજનલ ફાઇલ PC માં ડાઉનલોડ કરો"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              <span>ડાઉનલોડ</span>
                            </button>

                            {/* Attach or replace file directly from PC */}
                            <label
                              className="bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer shadow-2xs transition"
                              title="આ ફાઇલ PC માંથી અપલોડ / રિપ્લેસ કરો"
                            >
                              <UploadCloud className="w-3.5 h-3.5" />
                              <span>ફાઇલ જોડો</span>
                              <input
                                type="file"
                                className="hidden"
                                onChange={(e) => handleAttachFileToJob(activeJob.id, file.id, e)}
                              />
                            </label>

                            {/* Quick WhatsApp request for this file */}
                            <button
                              type="button"
                              onClick={() => {
                                const msg = `નમસ્તે ${activeJob.customerName}જી, પ્રીશા સ્ટેશનરીમાંથી.\nતમારા ઓર્ડર #${activeJob.jobNo} માટેની પ્રિન્ટ ફાઇલ (${file.fileName}) અહીં WhatsApp પર Document તરીકે મોકલી આપવા વિનંતી.`;
                                window.open(`https://wa.me/91${activeJob.mobile}?text=${encodeURIComponent(msg)}`, '_blank');
                              }}
                              className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition"
                              title="ગ્રાહક પાસેથી WhatsApp પર આ ફાઇલ મંગાવો"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </button>

                            {/* Price field */}
                            <div className="flex flex-col items-end">
                              <div className="flex items-center gap-1 bg-white border border-neutral-300 rounded-xl px-2 py-1">
                                <span className="text-xs font-black text-neutral-500">₹</span>
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={currentPrice === 0 ? '' : currentPrice}
                                  placeholder="ભાવ"
                                  onChange={e => {
                                    const val = parseFloat(e.target.value) || 0;
                                    setEditingPrices(prev => ({
                                      ...prev,
                                      [file.id]: val
                                    }));
                                  }}
                                  className="w-16 text-xs font-black text-neutral-900 focus:outline-none"
                                />
                              </div>
                                {file.pages && file.pages > 1 && safeNum(currentPrice) > 0 && (
                                  <span className="text-[9.5px] font-bold text-neutral-500 mt-0.5">
                                    ₹{fmtFixed(safeNum(currentPrice) / Math.max(1, safeNum(file.pages, 1) * safeNum(file.copies, 1)), 1)}/પેજ
                                  </span>
                                )}
                            </div>
                          </div>
                        </div>

                        {/* Download / View Speed and Progress Bar */}
                        {downloadProgress && downloadProgress.fileId === file.id && (
                          <div className="bg-blue-50/90 border border-blue-200 p-2.5 rounded-xl space-y-1.5">
                            <div className="flex items-center justify-between text-xs font-black text-blue-950">
                              <span className="flex items-center gap-1.5">
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                                ડાઉનલોડ / લોડિંગ થઈ રહ્યું છે: {downloadProgress.percent}%
                              </span>
                              <span className="font-mono text-blue-700 bg-white px-2 py-0.5 rounded border border-blue-200 text-[11px] flex items-center gap-1">
                                <Zap className="w-3 h-3 text-amber-500 fill-amber-500" />
                                સ્પીડ: {downloadProgress.speed}
                              </span>
                            </div>
                            <div className="w-full bg-neutral-200 h-2 rounded-full overflow-hidden">
                              <div
                                className="bg-gradient-to-r from-blue-600 to-indigo-600 h-full transition-all duration-200 rounded-full"
                                style={{ width: `${Math.max(5, downloadProgress.percent)}%` }}
                              />
                            </div>
                          </div>
                        )}

                        {file.notes && (
                          <p className="text-[11px] text-orange-900 bg-orange-50 border border-orange-200 px-2 py-1 rounded-lg font-bold">
                            📝 ગ્રાહકની સૂચના: {file.notes}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* EXTRA CHARGES & DISCOUNT BOX */}
              <div className="bg-neutral-50 rounded-2xl p-4 border border-neutral-200 space-y-3">
                <h4 className="text-xs font-black text-neutral-800">
                  અન્ય સર્વિસ / બાઈન્ડિંગ / ડિસ્કાઉન્ટ ચાર્જ ઉમેરો:
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block text-[10px] font-bold text-neutral-500 mb-1">
                      અન્ય ચાર્જ વિગત:
                    </label>
                    <input
                      type="text"
                      value={extraChargeNote}
                      onChange={e => setExtraChargeNote(e.target.value)}
                      placeholder="દા.ત. સ્પાઈરલ બાઈન્ડિંગ"
                      className="w-full bg-white border border-neutral-300 rounded-xl px-3 py-1.5 font-bold text-neutral-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-neutral-500 mb-1">
                      અન્ય ચાર્જ રકમ (+₹):
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={extraCharge === 0 ? '' : extraCharge}
                      onChange={e => setExtraCharge(parseFloat(e.target.value) || 0)}
                      placeholder="0"
                      className="w-full bg-white border border-neutral-300 rounded-xl px-3 py-1.5 font-black text-neutral-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-neutral-500 mb-1">
                      ડિસ્કાઉન્ટ (-₹):
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={discountAmount === 0 ? '' : discountAmount}
                      onChange={e => setDiscountAmount(parseFloat(e.target.value) || 0)}
                      placeholder="0"
                      className="w-full bg-white border border-neutral-300 rounded-xl px-3 py-1.5 font-black text-emerald-700"
                    />
                  </div>
                </div>

                {/* Final Total Calculation Display */}
                {(() => {
                  const { subtotal, finalTotal } = calculateTotal(activeJob);
                  return (
                    <div className="flex items-center justify-between border-t border-neutral-200 pt-3">
                      <div>
                        <p className="text-xs text-neutral-500 font-bold">
                          સબટોટલ: ₹{fmtFixed(subtotal)}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-bold text-neutral-500 mr-2">કુલ બિલ રકમ:</span>
                        <span className="text-lg sm:text-xl font-black text-orange-700">
                          ₹{fmtFixed(finalTotal)}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* BOTTOM ACTIONS: SAVE PRICE, WHATSAPP BILL & CREATE OFFICIAL INVOICE */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleSaveJobPricing(activeJob)}
                  className="w-full sm:w-auto bg-neutral-800 hover:bg-black text-white px-4 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>ભાવ સેવ કરો</span>
                </button>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => handleSendWhatsAppBill(activeJob)}
                    className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-emerald-600/20"
                    title="ગ્રાહકના WhatsApp પર આ બિલ મોકલો"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>WhatsApp બિલ મોકલો</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleConvertJobToInvoice(activeJob)}
                    className="flex-1 sm:flex-none bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-black px-4 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-orange-500/20"
                    title="સત્તાવાર ૧ પેજ ટેક્સ બિલ / ઇન્વોઇસ બનાવો"
                  >
                    <Printer className="w-4 h-4" />
                    <span>૧ પેજ બિલ બનાવો</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleConvertCombinedMobileJobsToInvoice(activeJob)}
                    className="flex-1 sm:flex-none bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                    title="આ મોબાઈલ નંબરના આજના તમામ ઓર્ડર્સ ભેગા કરીને કમ્બાઈન્ડ બિલ બનાવો"
                  >
                    <Plus className="w-4 h-4" />
                    <span>📱 આજના બધા ઓર્ડર ભેગા કરી કમ્બાઈન્ડ બિલ</span>
                  </button>
                </div>
              </div>

            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-neutral-400">
              <p className="text-sm font-bold">વિગત જોવા માટે ડાબી બાજુથી જોબ પસંદ કરો.</p>
            </div>
          )}

        </div>

      </div>

      {/* IN-APP TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-90 bg-neutral-900 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs sm:text-sm font-black border border-neutral-700 animate-in fade-in slide-in-from-top-4 duration-200">
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage('')}
            className="text-neutral-400 hover:text-white p-0.5 rounded cursor-pointer ml-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MODAL: MISSING CLOUD FILE ACTION DIALOG (1-Click WhatsApp Request or Attach from PC) */}
      {missingFileData && (
        <div className="fixed inset-0 z-80 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-neutral-200 animate-in zoom-in-95 duration-150">
            <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-inner">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <h3 className="text-base sm:text-lg font-black text-neutral-900 text-center mb-1">
              ફાઇલ ક્લાઉડમાં 100% અપલોડ થઈ શકી નથી
            </h3>
            <p className="text-xs text-neutral-600 text-center mb-4 leading-relaxed">
              ગ્રાહક <span className="font-bold text-neutral-800">{missingFileData.job.customerName}</span> (ઓર્ડર <span className="font-bold text-neutral-800">#{missingFileData.job.jobNo}</span>) ની ફાઇલ <span className="font-bold text-neutral-800">"{missingFileData.file.fileName}"</span> અપલોડ થતી વખતે ઈન્ટરનેટ કનેક્શન તૂટી ગયું હશે અથવા ગ્રાહકે વહેલા પેજ બંધ કરી દીધું હશે.
            </p>

            <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-3 mb-4 text-xs text-amber-900">
              <p className="font-black mb-1">👉 હવે શું કરવું?</p>
              <ul className="list-disc list-inside space-y-0.5 text-[11px] text-amber-800">
                <li>ગ્રાહકને ૧ ક્લિકમાં WhatsApp મેસેજ મોકલી ફાઇલ મંગાવી લો.</li>
                <li>WhatsApp માંથી ડાઉનલોડ કરી આ ફાઇલને અહીં જોડી દો (Attach File).</li>
                <li>અથવા આ ખામીયુક્ત ઓર્ડર/ફાઇલને સીધી ડિલીટ કરી દો.</li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  const msg = `નમસ્તે ${missingFileData.job.customerName}જી, પ્રીશા સ્ટેશનરીમાંથી.\nતમારા ઓનલાઇન પ્રિન્ટ ઓર્ડર #${missingFileData.job.jobNo} માં ઇન્ટરનેટના કારણે ફાઇલ પૂરી અપલોડ થઈ શકી નથી. કૃપા કરીને ફાઇલ (${missingFileData.file.fileName}) અહીં WhatsApp પર જ મોકલી આપવા વિનંતી.`;
                  window.open(`https://wa.me/91${missingFileData.job.mobile}?text=${encodeURIComponent(msg)}`, '_blank');
                  showToast('📲 WhatsApp ખુલી ગયું છે!');
                  setMissingFileData(null);
                }}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>૧. WhatsApp પરથી ફાઇલ મંગાવો</span>
              </button>

              <label className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer transition">
                <UploadCloud className="w-4 h-4" />
                <span>૨. PC માંથી આ ફાઇલ જોડો (Attach File)</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={async (e) => {
                    const f = missingFileData.file;
                    const j = missingFileData.job;
                    setMissingFileData(null);
                    await handleAttachFileToJob(j.id, f.id, e);
                  }}
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  const targetJob = missingFileData.job;
                  setConfirmDialog({
                    title: 'અધૂરો ઓર્ડર ડિલીટ કરો',
                    message: `શું તમે ખરેખર ઓર્ડર #${targetJob.jobNo} (${targetJob.customerName}) ને કાયમી ડિલીટ કરવા માંગો છો?`,
                    confirmLabel: 'હા, ડિલીટ કરો',
                    danger: true,
                    onConfirm: () => {
                      handleDeleteJobWithCloud(targetJob);
                      setMissingFileData(null);
                      setConfirmDialog(null);
                    }
                  });
                }}
                className="w-full bg-red-100 hover:bg-red-200 text-red-700 font-black py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>૩. આખો ઓર્ડર ડિલીટ કરો</span>
              </button>

              <button
                type="button"
                onClick={() => setMissingFileData(null)}
                className="w-full bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-black py-2 px-4 rounded-xl text-xs transition cursor-pointer"
              >
                બંધ કરો (Cancel)
              </button>
            </div>
          </div>
        </div>
      )}
      {viewingFile && (
        <div className="fixed inset-0 z-70 bg-black/85 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-3xl max-w-5xl w-full h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-neutral-300">
            {/* Viewer Top Bar */}
            <div className="bg-neutral-900 text-white px-4 py-3 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-neutral-800 flex items-center justify-center shrink-0">
                  {getFileIcon(viewingFile.file.fileType, viewingFile.file.fileName)}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black truncate">{viewingFile.file.fileName}</h3>
                  <p className="text-[11px] text-neutral-400 font-medium">
                    {viewingFile.file.paperSize} • {viewingFile.file.colorMode === 'black_white' ? '⚪⚫ B&W' : '🌈 કલર'} • {viewingFile.file.copies} કોપી
                    {viewingFile.file.fileSize ? ` • ${formatFileSize(viewingFile.file.fileSize)}` : ''}
                  </p>
                </div>
              </div>

              {/* Action Buttons: Print, Download, Close */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => window.open(viewingFile.blobUrl, '_blank')}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm transition"
                  title="નવી ટેબમાં પૂરી સ્ક્રીન સાથે PDF ખોલો"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span className="hidden sm:inline">નવી ટેબમાં ખોલો</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const printWin = window.open(viewingFile.blobUrl, '_blank');
                    if (printWin) {
                      setTimeout(() => printWin.print(), 500);
                    }
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm transition"
                  title="આ ફાઇલ પ્રિન્ટ કરો"
                >
                  <Printer className="w-4 h-4" />
                  <span className="hidden sm:inline">પ્રિન્ટ કરો</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    await downloadFileSafely(viewingFile.blobUrl || viewingFile.dataUrl, viewingFile.file.fileName);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm transition"
                  title="ઓરિજનલ ફાઇલ PC માં ડાઉનલોડ કરો"
                >
                  <FileDown className="w-4 h-4" />
                  <span>ડાઉનલોડ</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewingFile(null)}
                  className="bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white p-1.5 rounded-xl cursor-pointer transition"
                  title="બંધ કરો"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Viewer Content Body */}
            <div className="flex-1 bg-neutral-100 p-2 sm:p-4 overflow-auto flex items-center justify-center">
              {viewingFile.file.fileType.includes('pdf') || viewingFile.file.fileName.toLowerCase().endsWith('.pdf') ? (
                <div className="w-full h-full flex flex-col items-center justify-center relative bg-neutral-900 rounded-2xl overflow-hidden p-1">
                  <object
                    data={`${viewingFile.blobUrl}#toolbar=1&navpanes=0`}
                    type="application/pdf"
                    className="w-full h-full rounded-xl bg-white"
                  >
                    <iframe
                      src={`${viewingFile.blobUrl}#toolbar=1`}
                      className="w-full h-full rounded-xl bg-white"
                      title={viewingFile.file.fileName}
                    >
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-white rounded-xl">
                        <FileText className="w-16 h-16 text-red-500 mb-3" />
                        <h4 className="font-black text-neutral-900 mb-2">{viewingFile.file.fileName}</h4>
                        <p className="text-xs text-neutral-600 mb-4 max-w-sm">
                          પીડીએફ સીધી જોવા માટે અથવા પ્રિન્ટ કરવા માટે નીચેના બટન પર ક્લિક કરો.
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => window.open(viewingFile.blobUrl, '_blank')}
                            className="bg-blue-600 text-white font-black px-4 py-2 rounded-xl text-xs flex items-center gap-2 cursor-pointer"
                          >
                            <ExternalLink className="w-4 h-4" />
                            <span>નવી વિન્ડોમાં PDF ખોલો</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await downloadFileSafely(viewingFile.blobUrl, viewingFile.file.fileName);
                            }}
                            className="bg-emerald-600 text-white font-black px-4 py-2 rounded-xl text-xs flex items-center gap-2 cursor-pointer"
                          >
                            <FileDown className="w-4 h-4" />
                            <span>ડાઉનલોડ કરો</span>
                          </button>
                        </div>
                      </div>
                    </iframe>
                  </object>
                </div>
              ) : viewingFile.file.fileType?.includes('image') ||
                ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'ico', 'gif', 'svg'].some(ext => viewingFile.file.fileName.toLowerCase().endsWith(ext)) ? (
                <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 rounded-2xl p-3 overflow-auto relative">
                  <img
                    src={viewingFile.blobUrl}
                    alt={viewingFile.file.fileName}
                    className="max-h-full max-w-full object-contain rounded-lg shadow-2xl transition-all"
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                      const fallback = document.getElementById(`img-fb-${viewingFile.file.id}`);
                      if (fallback) fallback.style.display = 'flex';
                    }}
                  />
                  <div
                    id={`img-fb-${viewingFile.file.id}`}
                    style={{ display: 'none' }}
                    className="flex-col items-center justify-center text-center p-6 bg-slate-800 rounded-2xl max-w-md border border-slate-700 text-white shadow-xl"
                  >
                    <ImageIcon className="w-16 h-16 text-amber-400 mb-3" />
                    <h4 className="font-black text-base mb-1">{viewingFile.file.fileName}</h4>
                    <p className="text-xs text-slate-300 mb-4">
                      ફોટો સીધો સ્ક્રીન પર દેખાઈ રહ્યો નથી. તમે તેને ડાઉનલોડ કરીને અથવા નવી ટેબમાં ઓરિજિનલ ક્વોલિટીમાં જોઈ શકો છો.
                    </p>
                    <div className="flex gap-2 justify-center">
                      <button
                        type="button"
                        onClick={() => window.open(viewingFile.blobUrl, '_blank')}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>નવી વિન્ડોમાં જુઓ</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await downloadFileSafely(viewingFile.blobUrl, viewingFile.file.fileName, viewingFile.file.id);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileDown className="w-4 h-4" />
                        <span>ડાઉનલોડ કરો</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center p-8 bg-white rounded-2xl border border-neutral-300 max-w-md shadow-sm">
                  <FileText className="w-16 h-16 text-neutral-400 mx-auto mb-3" />
                  <h4 className="font-black text-neutral-900 mb-1">{viewingFile.file.fileName}</h4>
                  <p className="text-xs text-neutral-600 mb-4">
                    આ ફાઇલનું પ્રિવ્યૂ સીધું સ્ક્રીન પર જોઈ શકાય તેમ નથી. તમે નીચે આપેલ બટનથી તેને ડાઉનલોડ કરી શકો છો.
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      await downloadFileSafely(viewingFile.blobUrl || viewingFile.dataUrl, viewingFile.file.fileName);
                    }}
                    className="bg-emerald-600 text-white font-black px-4 py-2 rounded-xl text-xs flex items-center gap-2 mx-auto cursor-pointer"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>ડાઉનલોડ કરો</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMER MOBILE FILE UPLOAD QR & LINK MODAL */}
      <CustomerUploadQrModal
        isOpen={showCustomerQrModal}
        onClose={() => setShowCustomerQrModal(false)}
        showToast={showToast}
      />

      {/* IN-APP CONFIRMATION DIALOG */}
      {confirmDialog && (
        <div className="fixed inset-0 z-100 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-neutral-200 animate-in zoom-in-95 duration-150">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3 ${confirmDialog.danger ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>
              {confirmDialog.danger ? <AlertTriangle className="w-6 h-6" /> : <CheckCircle className="w-6 h-6" />}
            </div>
            <h3 className="text-base font-black text-neutral-900 text-center mb-1.5">
              {confirmDialog.title}
            </h3>
            <p className="text-xs text-neutral-600 text-center mb-5 leading-relaxed font-medium">
              {confirmDialog.message}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="flex-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-black py-2.5 px-3 rounded-xl text-xs transition cursor-pointer"
              >
                રદ કરો
              </button>
              <button
                type="button"
                onClick={confirmDialog.onConfirm}
                className={`flex-1 font-black py-2.5 px-3 rounded-xl text-xs text-white transition cursor-pointer shadow-sm ${
                  confirmDialog.danger
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
