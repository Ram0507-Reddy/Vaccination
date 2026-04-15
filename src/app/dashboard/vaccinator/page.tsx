'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { 
  QrCode, 
  Search, 
  User, 
  Database, 
  ChevronRight, 
  CheckCircle2, 
  LogOut,
  ShieldCheck,
  Calendar,
  Clock,
  ExternalLink,
  ChevronDown,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, addDoc, updateDoc, doc, serverTimestamp, limit } from 'firebase/firestore';

export default function VaccinatorDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'scan' | 'manual'>('scan');
  const [actionType, setActionType] = useState<'log' | 'verify'>('log');
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [providerData, setProviderData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success'>('idle');
  const [mounted, setMounted] = useState(false);

  const [formData, setFormData] = useState({
    vaccine: 'Covishield',
    dose: '1'
  });
  const [manualId, setManualId] = useState('');
  const [isVaccineDropOpen, setIsVaccineDropOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    const identifier = sessionStorage.getItem('loginIdentifier');
    if (identifier) {
      const q = query(collection(db, "users"), where("employeeId", "==", identifier), limit(1));
      getDocs(q).then(snapshot => {
        if (!snapshot.empty) setProviderData(snapshot.docs[0].data());
      }).catch(err => console.error("Failed to fetch provider:", err));
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'scan' && !currentUser) {
      const scanner = new Html5QrcodeScanner("reader", { 
        fps: 10, 
        qrbox: { width: 250, height: 250 } 
      }, false);

      scanner.render((result) => {
        handleSearch(result);
        scanner.clear();
      }, (error) => {
        // quiet fail for scan noise
      });

      return () => {
        scanner.clear().catch(e => console.error("Scanner cleanup failed", e));
      };
    }
  }, [activeTab, currentUser]);

  const handleSearch = async (id: string) => {
    setLoading(true);
    try {
      const q = query(collection(db, "users"), where("vaxId", "==", id));
      const querySnapshot = await getDocs(q);
      
      if (!querySnapshot.empty) {
        const userDoc = querySnapshot.docs[0];
        const userData = userDoc.data();
        
        // Fetch vaccination history — simple query, sorted client-side
        const hSnapshot = await getDocs(query(collection(db, "vaccinations"), where("userId", "==", userDoc.id)));
        const history: any[] = hSnapshot.docs.map(d => {
          const data = d.data();
          return {
            ...data,
            // Safely format date: could be Firestore Timestamp or plain string
            date: data.date?.toDate ? data.date.toDate().toLocaleDateString() : (data.date || 'N/A'),
            _rawDate: data.date // Preserve for math
          };
        }).sort((a: any, b: any) => {
          // Sort by original timestamp if available (latest first)
          const aT = a._rawDate?.seconds || 0;
          const bT = b._rawDate?.seconds || 0;
          return bT - aT;
        });

        // Calculate days remaining since last dose
        let daysRemaining = 0;
        if (history.length > 0) {
          const lastDose = history[0]; // Already sorted latest first
          const lastDoseSec = lastDose._rawDate?.seconds || 0;
          const nowSec = Math.floor(Date.now() / 1000);
          const diffDays = Math.floor((nowSec - lastDoseSec) / (24 * 3600));
          daysRemaining = Math.max(0, 90 - diffDays);
        }

        setCurrentUser({
          ...userData,
          id: userDoc.id,
          realId: userDoc.id,
          history: history,
          nextDose: Math.min(history.length + 1, 3),
          daysRemaining
        });
        
        // Auto-select the next available dose
        setFormData(prev => {
          const nextDoseNum = Math.min(history.length + 1, 3);
          const lockedVaccine = history.length > 0 ? history[history.length - 1].vaccine : prev.vaccine;
          return {
             ...prev,
             dose: nextDoseNum.toString(),
             vaccine: lockedVaccine
          };
        });
      } else {
        alert("Patient not found!");
      }
    } catch (err) {
      console.error("Search failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSumbitDose = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      // Prevent duplicate dose logging
      const alreadyHasDose = currentUser.history.some((h: any) => h.dose === parseInt(formData.dose));
      if (alreadyHasDose) {
        alert(`Dose ${formData.dose} has already been logged for this patient.`);
        setLoading(false);
        return;
      }

      // Prevent out-of-order dosage
      if (parseInt(formData.dose) > currentUser.history.length + 1) {
        alert(`Cannot log Dose ${formData.dose} before Dose ${currentUser.history.length + 1} is completed.`);
        setLoading(false);
        return;
      }

      // Enforce vaccine brand consistency
      if (currentUser.history.length > 0) {
        const firstVax = currentUser.history[currentUser.history.length - 1].vaccine;
        if (formData.vaccine !== firstVax) {
          alert(`Patient must receive ${firstVax} to match their previous dose.`);
          setLoading(false);
          return;
        }
      }

      // Enforce 90-day interval
      if (currentUser.daysRemaining > 0) {
        alert(`Wait time not completed. Patient must wait ${currentUser.daysRemaining} more days.`);
        setLoading(false);
        return;
      }

      const nextDue = new Date();
      nextDue.setDate(nextDue.getDate() + 90); // 90 day interval

      // Check Inventory Stock
      if (!providerData) {
         alert("Provider session invalid.");
         setLoading(false); return;
      }
      const invQ = query(collection(db, "inventory"), where("center", "==", providerData.center), where("vaccine", "==", formData.vaccine), limit(1));
      const invSnap = await getDocs(invQ);
      if (invSnap.empty || invSnap.docs[0].data().stock <= 0) {
         alert(`Stock unavailable! 0 vials of ${formData.vaccine} remaining at ${providerData.center}.`);
         setLoading(false); return;
      }
      const invDocId = invSnap.docs[0].id;
      const currentStock = invSnap.docs[0].data().stock;

      // 1. Add vaccination record
      const providerString = providerData ? `${providerData.employeeId} - ${providerData.center}` : "VX-101 (Live Portal)";
      await addDoc(collection(db, "vaccinations"), {
        userId: currentUser.realId,
        vaccine: formData.vaccine,
        dose: parseInt(formData.dose),
        date: serverTimestamp(),
        provider: providerString
      });

      // Decrement stock
      await updateDoc(doc(db, "inventory", invDocId), { stock: currentStock - 1 });

      // 2. Update user status & next due date
      const userRef = doc(db, "users", currentUser.realId);
      await updateDoc(userRef, {
        status: parseInt(formData.dose) >= 3 ? 'Fully Vaccinated' : 'Partially Vaccinated',
        nextDue: nextDue.toISOString().split('T')[0]
      });

      // 3. Trigger Notification (non-blocking — don't let it break the flow)
      fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: currentUser.id,
          patientName: currentUser.name || currentUser.displayName || 'Patient',
          email: currentUser.email || '',
          mobile: currentUser.mobile || '',
          vaccine: formData.vaccine,
          dose: formData.dose,
          nextDueDate: nextDue.toISOString().split('T')[0],
          type: 'BOTH'
        })
      }).catch(err => console.warn('Notification failed (non-critical):', err));

      setStatus('success');
    } catch (err) {
      console.error("Submission failed:", err);
      alert("Failed to log vaccination.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-black">
      <nav className="glass-card sticky top-0 z-50 rounded-none border-t-0 border-x-0 bg-white/80 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Image src="/logo.png" alt="COVAX" width={32} height={32} />
          <span className="font-bold text-xl tracking-tight text-emerald-600">COVAX <span className="text-slate-400 font-medium text-sm">| Vaccinator</span></span>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden md:flex flex-col items-end mr-2">
            <span className="text-xs font-bold text-slate-800">
              {providerData ? `${providerData.employeeId.toUpperCase()} (${providerData.center})` : "Loading..."}
            </span>
            <span className="text-[10px] text-slate-500">Active Session</span>
          </div>
          <button onClick={() => router.push('/')} className="p-2 text-slate-500 hover:text-red-500 transition-colors"><LogOut size={20} /></button>
        </div>
      </nav>

      <main className="container py-8 max-w-4xl mx-auto">
        <AnimatePresence mode="wait">
          {status === 'success' ? (
            <motion.div 
              key="success"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="glass-card p-12 text-center space-y-6"
            >
              <div className="flex justify-center text-emerald-500">
                <CheckCircle2 size={80} />
              </div>
              <div>
                <h2 className="text-3xl font-bold text-slate-800">Dose Logged Successfully</h2>
                <p className="text-slate-500 mt-2">Notification sent to <strong>{currentUser?.name || currentUser?.displayName || 'Patient'}</strong>.</p>
                <div className="mt-6 p-4 bg-emerald-50 rounded-xl border border-emerald-100 inline-block text-emerald-700">
                  <span className="font-bold">Next Due Date:</span> {new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toDateString()}
                </div>
              </div>
              <button 
                onClick={() => { setStatus('idle'); setCurrentUser(null); }}
                className="btn-primary mx-auto"
              >
                Scan Next Patient
              </button>
            </motion.div>
          ) : !currentUser ? (
            <motion.section 
              key="lookup"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="space-y-6"
            >
              <div className="text-center space-y-2">
                <h1 className="text-3xl font-bold text-slate-800">Patient Lookup</h1>
                <p className="text-slate-500">Scan the identification QR code from the patient's phone.</p>
              </div>

              <div className="flex flex-col gap-4 max-w-md mx-auto">
                <div className="flex p-1 bg-slate-200/50 rounded-2xl w-full">
                  <button 
                    onClick={() => { setActionType('log'); setActiveTab('scan'); }}
                    className={`flex-1 py-3 flex items-center justify-center gap-2 rounded-xl font-bold transition-all ${actionType === 'log' && activeTab === 'scan' ? 'bg-white text-emerald-600 shadow-lg' : 'text-slate-500'}`}
                  >
                    <QrCode size={18} /> Scan to Log
                  </button>
                  <button 
                    onClick={() => { setActionType('log'); setActiveTab('manual'); }}
                    className={`flex-1 py-3 flex items-center justify-center gap-2 rounded-xl font-bold transition-all ${actionType === 'log' && activeTab === 'manual' ? 'bg-white text-emerald-600 shadow-lg' : 'text-slate-500'}`}
                  >
                    <Search size={18} /> Search Patient
                  </button>
                </div>
                <div className="flex p-1 bg-slate-200/50 rounded-2xl w-full">
                   <button 
                    onClick={() => { setActionType('verify'); setActiveTab('scan'); }}
                    className={`flex-1 py-3 flex items-center justify-center gap-2 rounded-xl font-bold transition-all ${actionType === 'verify' ? 'bg-blue-600 text-white shadow-lg' : 'text-blue-600 bg-blue-50 hover:bg-blue-100'}`}
                  >
                    <ShieldCheck size={18} /> Verify Certificate QR
                  </button>
                </div>
              </div>

              <div className="max-w-md mx-auto min-h-[350px] bg-white rounded-3xl overflow-hidden shadow-2xl relative border-8 border-white mt-4">
                {activeTab === 'scan' ? (
                  <div id="reader" className="w-full h-full"></div>
                ) : (
                  <div className="w-full h-full bg-slate-50 p-8 flex flex-col justify-center gap-6">
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-700">Patient ID</label>
                      <input 
                        type="text" 
                        placeholder="e.g. USR-60372" 
                        className="input-field" 
                        value={manualId}
                        onChange={(e) => setManualId(e.target.value.toUpperCase())}
                        onKeyDown={(e) => e.key === 'Enter' && manualId.trim() && handleSearch(manualId)}
                      />
                    </div>
                    <button 
                      onClick={() => handleSearch(manualId)} 
                      disabled={!manualId.trim()}
                      className="btn-primary w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Find Patient
                    </button>
                  </div>
                )}
              </div>
            </motion.section>
          ) : (
            <motion.section 
              key="details"
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              className={`grid grid-cols-1 ${actionType === 'log' ? 'md:grid-cols-2' : ''} gap-8 max-w-4xl mx-auto`}
            >
              {actionType === 'verify' ? (
                <div className="glass-card p-10 flex flex-col items-center justify-center text-center space-y-6 md:col-span-1 border-t-4 border-t-emerald-500 shadow-xl shadow-emerald-100/50">
                  <div className="bg-emerald-100 p-6 rounded-full inline-flex text-emerald-600 shadow-inner">
                     <ShieldCheck size={80} />
                  </div>
                  <div>
                    <h2 className="text-3xl font-black text-slate-800">Certificate Verified</h2>
                    <p className="text-slate-500 font-bold mt-2 font-mono bg-slate-100 inline-block px-3 py-1 rounded-lg">{currentUser.id}</p>
                  </div>
                  <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-100 shadow-lg p-6 text-left space-y-4">
                     <div className="border-b border-slate-100 pb-4">
                       <p className="text-xs font-bold tracking-widest text-slate-400 uppercase">Beneficiary Name</p>
                       <p className="text-2xl font-bold text-slate-800">{currentUser.name}</p>
                       <p className="text-emerald-600 font-bold flex items-center gap-1 mt-1">
                         <CheckCircle2 size={16} />
                         {currentUser.status}
                       </p>
                     </div>
                     <div>
                       <div className="text-xs font-bold tracking-widest text-slate-400 uppercase mb-3 border-b border-slate-100 pb-1">Vaccination Record</div>
                       {currentUser.history.length === 0 ? (
                          <p className="text-slate-400 italic text-sm">No doses logged for this patient yet.</p>
                       ) : (
                          <div className="space-y-3">
                            {currentUser.history.map((h: any, i: number) => (
                              <div key={i} className="flex justify-between items-center py-2 px-3 bg-slate-50 rounded-xl text-sm">
                                <div>
                                  <p className="font-bold text-blue-900">{h.vaccine} - Dose {h.dose}</p>
                                  <p className="text-slate-500 text-xs mt-0.5">{h.provider}</p>
                                </div>
                                <p className="font-bold text-slate-700 bg-white px-2 py-1 border border-slate-200 rounded">{h.date}</p>
                              </div>
                            ))}
                          </div>
                       )}
                     </div>
                  </div>
                  <button onClick={() => setCurrentUser(null)} className="btn-primary bg-slate-800 hover:bg-slate-900">
                    Verify Another Certificate
                  </button>
                </div>
              ) : (
                <>
                  {/* Patient Info Card */}
                  <div className="space-y-6">
                    <div className="glass-card p-6 space-y-4">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600">
                          <User size={32} />
                        </div>
                        <div>
                          <h2 className="text-xl font-bold text-slate-800">{currentUser.name}</h2>
                          <p className="text-sm text-slate-500">{currentUser.mobile}</p>
                        </div>
                      </div>
                      <div className="pt-4 border-t border-slate-100 space-y-3">
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-500">VaxID</span>
                          <span className="font-mono font-bold text-emerald-600">{currentUser.id}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-500">History</span>
                          <span className="font-bold">{currentUser.history.length ? `${currentUser.history.length} Dose(s) given` : 'No history'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="glass-card p-6 border-dashed border-2">
                      <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
                        <Clock size={16} /> Past Record
                      </h3>
                      {currentUser.history.map((h: any, i: number) => (
                        <div key={i} className="flex justify-between items-center text-sm p-2 bg-white rounded border border-slate-100">
                          <span className="font-bold">{h.vaccine}</span>
                          <span className="text-slate-500">Dose {h.dose} • {h.date}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Vaccination Form */}
                  <div className="glass-card p-8 border-2 border-emerald-500 shadow-2xl shadow-emerald-100 relative overflow-hidden">
                    {currentUser.daysRemaining > 0 && (
                       <motion.div 
                         initial={{ y: -20, opacity: 0 }}
                         animate={{ y: 0, opacity: 1 }}
                         className="absolute top-0 left-0 right-0 bg-amber-500 text-white py-2 px-4 text-center flex items-center justify-center gap-2 z-10 shadow-md"
                       >
                         <AlertCircle size={16} />
                         <span className="text-xs font-bold uppercase tracking-wider">
                           Cooldown Active: {currentUser.daysRemaining} Days Remaining
                         </span>
                       </motion.div>
                    )}
                    
                    <div className={currentUser.daysRemaining > 0 ? 'mt-6' : ''}>
                      <h2 className="text-2xl font-bold text-slate-800 mb-6 flex items-center justify-between">
                        Log Vaccination
                        {currentUser.daysRemaining > 0 && (
                          <span className="text-[10px] bg-amber-100 text-amber-700 font-black px-2 py-1 rounded">ON HOLD</span>
                        )}
                      </h2>
                      <form onSubmit={handleSumbitDose} className="space-y-6">
                      <div className="space-y-2">
                        <label className="text-sm font-bold text-slate-700">Vaccine Administered</label>
                        <div className="relative">
                          <div 
                            className={`input-field pl-4 pr-4 flex items-center justify-between ${currentUser.history.length > 0 ? 'bg-slate-50 cursor-not-allowed opacity-80' : 'bg-white cursor-pointer'}`}
                            onClick={() => currentUser.history.length === 0 && setIsVaccineDropOpen(!isVaccineDropOpen)}
                          >
                            <div className="flex items-center gap-3">
                              <ShieldCheck className={currentUser.history.length > 0 ? 'text-slate-400' : 'text-emerald-500'} size={18} />
                              <span className={`font-medium ${currentUser.history.length > 0 ? 'text-slate-500' : 'text-slate-800'}`}>
                                {formData.vaccine}
                              </span>
                            </div>
                            {currentUser.history.length === 0 ? (
                              <ChevronDown className={`text-slate-400 transition-transform ${isVaccineDropOpen ? 'rotate-180' : ''}`} size={18} />
                            ) : (
                              <div className="text-[10px] font-bold text-slate-400 bg-slate-200/50 px-2 py-1 rounded">LOCKED</div>
                            )}
                          </div>
                          
                          <AnimatePresence>
                            {isVaccineDropOpen && (
                              <motion.div 
                                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                                transition={{ duration: 0.15 }}
                                className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden z-20 transform origin-top"
                              >
                                {['Covishield', 'Covimed', 'Covirem', 'Covaxin'].map(v => (
                                  <div 
                                    key={v}
                                    className={`px-4 py-3 hover:bg-emerald-50 cursor-pointer transition-colors flex items-center justify-between ${
                                      formData.vaccine === v ? 'bg-emerald-50/50 text-emerald-700 font-bold' : 'text-slate-700 font-medium'
                                    }`}
                                    onClick={() => {
                                      setFormData({...formData, vaccine: v});
                                      setIsVaccineDropOpen(false);
                                    }}
                                  >
                                    {v}
                                    {formData.vaccine === v && <div className="w-2 h-2 rounded-full bg-emerald-500" />}
                                  </div>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>

                      <div className="space-y-2">
                         <label className="text-sm font-bold text-slate-700">Dose Number</label>
                         <div className="flex gap-4">
                             {[1, 2, 3].map(d => {
                                const isAlreadyDone = currentUser.history.some((h: any) => h.dose === d);
                                const isFutureDose = d > (currentUser.history.length + 1);
                                
                                return (
                                   <button 
                                     key={d}
                                     type="button"
                                     disabled={isAlreadyDone || isFutureDose}
                                     onClick={() => setFormData({...formData, dose: d.toString()})}
                                     className={`flex-1 py-1 px-1 rounded-xl border-2 font-bold transition-all min-h-[60px] flex flex-col items-center justify-center gap-1 ${
                                       formData.dose === d.toString() 
                                       ? 'bg-emerald-500 border-emerald-500 text-white shadow-lg' 
                                       : 'bg-white border-slate-200 text-slate-400 hover:border-emerald-200 disabled:opacity-30 disabled:cursor-not-allowed text-xs'
                                     }`}
                                   >
                                     <span className="text-sm">Dose {d}</span>
                                     {isAlreadyDone && <div className="text-[9px] font-black tracking-tighter text-emerald-600 bg-emerald-50 px-1 rounded">DONE</div>}
                                     {isFutureDose && <div className="text-[9px] font-black tracking-tighter opacity-40">LOCKED</div>}
                                   </button>
                                );
                             })}
                         </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-sm font-bold text-slate-700">Administered On</label>
                        <div className="flex gap-4 p-4 bg-slate-100 rounded-xl text-slate-500 font-mono text-sm leading-relaxed">
                           <Calendar size={18} className="shrink-0" />
                           <div>
                             {mounted ? new Date().toLocaleString() : 'Loading current time...'}
                             <p className="text-[10px] mt-1 text-slate-400 uppercase tracking-tighter">* Non-editable for audit purposes</p>
                           </div>
                        </div>
                      </div>

                      <button 
                        type="submit" 
                        disabled={loading || currentUser.history.length >= 3 || currentUser.history.some((h: any) => h.dose === parseInt(formData.dose)) || currentUser.daysRemaining > 0} 
                        className="btn-primary w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
                      >
                        {loading ? 'Processing...' : 
                         currentUser.history.length >= 3 ? 'Patient Fully Vaccinated' : 
                         currentUser.daysRemaining > 0 ? `Wait ${currentUser.daysRemaining} More Days` :
                         'Complete & Send Confirmation'}
                      </button>
                      <button 
                        type="button" 
                        onClick={() => setCurrentUser(null)}
                        className="w-full text-slate-400 text-sm hover:text-slate-600 transition-colors"
                      >
                        Cancel / Wrong Patient
                      </button>
                    </form>
                  </div>
                </div>
                </>
              )}
          </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
