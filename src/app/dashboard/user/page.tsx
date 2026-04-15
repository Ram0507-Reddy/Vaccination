'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { 
  Calendar, 
  MapPin, 
  Phone, 
  Clock, 
  ShieldCheck, 
  ChevronRight, 
  AlertCircle,
  QrCode,
  LogOut,
  Bell,
  User,
  Download,
  Award
} from 'lucide-react';
import { motion } from 'framer-motion';
import QRCode from 'react-qr-code';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, limit, onSnapshot } from 'firebase/firestore';

export default function UserDashboard() {
  const router = useRouter();
  
  // Real State
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeHistory: () => void;
    let unsubscribeUser: () => void;

    // Realtime listener for User Profile
    const loginIdentifier = sessionStorage.getItem('loginIdentifier');
    
    let q1;
    if (loginIdentifier) {
      q1 = query(collection(db, "users"), where("email", "==", loginIdentifier), limit(1));
    } else {
      q1 = query(collection(db, "users"), where("role", "==", "user"), limit(1)); // Fallback
    }

    unsubscribeUser = onSnapshot(q1, (querySnapshot) => {
      if (!querySnapshot.empty) {
        const userDoc = querySnapshot.docs[0].data();
        const userId = querySnapshot.docs[0].id;
        
        const q2 = query(collection(db, "vaccinations"), where("userId", "==", userId));
        
        if (unsubscribeHistory) unsubscribeHistory();
        
        unsubscribeHistory = onSnapshot(q2, (hSnap) => {
          const history = hSnap.docs.map(d => {
            const data = d.data();
            return {
              ...data,
              _ts: data.date?.seconds || 0,
              date: data.date?.toDate ? data.date.toDate().toLocaleDateString() : (data.date || 'N/A')
            };
          }).sort((a: any, b: any) => b._ts - a._ts);

          setUserData({
            ...userDoc,
            id: userId,
            name: userDoc.name || userDoc.displayName || 'User',
            status: userDoc.status || 'Unvaccinated',
            vaxId: userDoc.vaxId || userId,
            dosesReceived: history.length,
            nextDue: userDoc.nextDue || null,
            emergencyContacts: userDoc.emergencyContacts || [
              { name: 'Global Health Support', phone: '1-800-VAX-HELP' }
            ],
            history: history
          });
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    }, (err) => {
      console.error("Failed to fetch user:", err);
      setLoading(false);
    });

    return () => {
      if (unsubscribeUser) unsubscribeUser();
      if (unsubscribeHistory) unsubscribeHistory();
    };
  }, []);

  const getDaysRemaining = (dateStr: string) => {
    if (!dateStr) return 90;
    const diff = new Date(dateStr).getTime() - new Date().getTime();
    return Math.ceil(diff / (1000 * 3600 * 24));
  };

  if (loading) return <div className="page-center">Loading Profile...</div>;
  if (!userData) return <div className="page-center text-center">No profile found. Please <button onClick={() => router.push('/signup')} className="text-blue-600 underline">Sign up</button> first.</div>;


  return (
    <div className="min-h-screen bg-white text-black">
      
      {/* --- PRINT ONLY: CERTIFICATE --- */}
      <div className="hidden print:flex w-full h-[98vh] flex-col items-center justify-center p-8 font-sans m-0">
        <div className="border-8 border-double border-blue-900 p-8 rounded-3xl relative w-full h-full flex flex-col justify-between overflow-hidden">
          
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-5 pointer-events-none">
             <ShieldCheck size={450} />
          </div>

          <div className="relative z-10 flex flex-col items-center border-b-2 border-blue-100 pb-4 text-center shrink-0">
            <Image src="/logo.png" alt="COVAX" width={60} height={60} className="mb-2" />
            <h1 className="text-4xl font-black text-blue-900 uppercase tracking-widest leading-none">COVAX Portal</h1>
            <h2 className="text-xl font-bold text-slate-800 mt-2">Digital Health Pass</h2>
            <p className="text-slate-500 font-medium text-sm">Official Record of Vaccination</p>
          </div>

          <div className="relative z-10 flex gap-8 shrink-0">
            <div className="w-32 h-32 bg-slate-100 rounded-2xl overflow-hidden border-4 border-white shadow-xl shrink-0">
              {userData.photo ? (
                <img src={userData.photo} alt="Patient" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400">
                  <User size={48} />
                </div>
              )}
            </div>
            <div className="flex-1 space-y-2">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Beneficiary Name</p>
                <p className="text-2xl font-bold text-slate-800 leading-none">{userData.name}</p>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Pass ID</p>
                  <p className="text-base font-bold font-mono">{userData.vaxId}</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Status</p>
                  <p className="text-base font-bold text-emerald-600 flex items-center gap-1">
                    <ShieldCheck size={16} />
                    {userData.status}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex-1 py-4 flex flex-col overflow-hidden">
            <h3 className="text-lg font-bold text-slate-800 border-b-2 border-slate-800 pb-1 mb-4">Vaccination Record</h3>
            <div className="flex flex-col gap-3 overflow-hidden">
              {userData.history.slice(0, 3).map((h: any, i: number) => (
                <div key={i} className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div>
                    <p className="font-bold text-base text-blue-900 leading-tight">{h.vaccine} - Dose {h.dose}</p>
                    <p className="text-sm text-slate-600 mt-0.5">{h.provider}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-slate-800">{h.date}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 flex justify-between items-end pt-4 border-t-2 border-slate-100 shrink-0">
            <div className="flex items-center gap-3 text-slate-500">
              <Award size={40} className="text-emerald-500 opacity-50 shrink-0" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest leading-none mb-1">Verified Issuance</p>
                <p className="text-[10px] leading-tight">Generated dynamically via COVAX Network</p>
                <p className="text-[10px] leading-tight mt-0.5">{new Date().toLocaleString()}</p>
              </div>
            </div>
            <div className="shrink-0 bg-white p-2 rounded-xl">
              <QRCode value={userData.vaxId} size={80} />
            </div>
          </div>
        </div>
      </div>
      {/* ------------------------------- */}

      {/* Dashboard Nav */}
      <nav className="print:hidden glass-card sticky top-0 z-50 rounded-none border-t-0 border-x-0 bg-white/80 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Image src="/logo.png" alt="COVAX" width={32} height={32} />
          <span className="font-bold text-xl tracking-tight text-blue-600">COVAX</span>
        </div>
        <div className="flex items-center gap-4">
          <button className="p-2 text-slate-500 hover:text-blue-600 transition-colors"><Bell size={20} /></button>
          <button onClick={() => router.push('/')} className="flex items-center gap-2 text-slate-600 font-medium hover:text-red-500 transition-colors">
            <span className="hidden sm:inline text-sm">Sign Out</span>
            <LogOut size={18} />
          </button>
        </div>
      </nav>

      <main className="print:hidden container py-8 flex flex-col gap-8">
        {/* Welcome Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-800">Hello, {userData.name}!</h1>
            <p className="text-slate-500 mt-1">Welcome back to your health portal.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 bg-emerald-100 text-emerald-700 px-4 py-2 rounded-full font-semibold border border-emerald-200">
              <ShieldCheck size={20} />
              {userData.status}
            </div>
            {userData.history.length > 0 && (
              <button 
                onClick={() => window.print()}
                className="btn-primary"
              >
                <Download size={18} />
                Download Certificate
              </button>
            )}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Status Column */}
          <div className="lg:col-span-2 flex flex-col gap-8">
            
            {/* Status Card */}
            <motion.div 
              whileHover={{ y: -5 }}
              className="glass-card bg-gradient-to-br from-blue-600 to-indigo-700 text-white p-8 relative overflow-hidden"
            >
              <div className="absolute top-[-20%] right-[-10%] w-64 h-64 bg-white/10 rounded-full blur-3xl" />
              <div className="relative z-10 flex flex-col md:flex-row justify-between md:items-center gap-8">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-blue-100 uppercase tracking-widest text-xs font-bold">
                    <Clock size={14} /> Next Dose Due
                  </div>
                  <div className="text-5xl font-black">{userData.nextDue || "N/A"}</div>
                  <div className="text-lg text-blue-100">
                    Remaining: <span className="font-bold text-white">{userData.nextDue ? getDaysRemaining(userData.nextDue) : "--"} Days</span>
                  </div>
                </div>
                <div className="p-5 bg-white rounded-2xl shadow-xl w-fit mx-auto md:mx-0 shrink-0">
                  <QRCode value={userData.vaxId} size={140} style={{ height: "auto", maxWidth: "100%", width: "100%" }} />
                  <p className="text-slate-800 text-center mt-3 font-mono text-sm font-bold">{userData.vaxId}</p>
                </div>
              </div>
            </motion.div>

            {/* Timeline */}
            <section className="space-y-4">
              <h2 className="text-xl font-bold text-slate-800">Vaccination Timeline</h2>
              <div className="space-y-4">
                {userData.history.map((h: any, i: number) => (
                  <div key={i} className="glass-card p-6 flex items-start gap-4">
                    <div className="bg-blue-100 text-blue-600 p-3 rounded-xl">
                      <ShieldCheck size={24} />
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <h3 className="font-bold text-lg text-slate-800">{h.vaccine}</h3>
                        <span className="text-sm font-bold bg-slate-100 px-2 py-1 rounded">Dose {h.dose}</span>
                      </div>
                      <div className="flex flex-wrap gap-4 mt-2 text-sm text-slate-500">
                        <span className="flex items-center gap-1"><Calendar size={14} /> {h.date}</span>
                        <span className="flex items-center gap-1"><MapPin size={14} /> {h.provider}</span>
                      </div>
                    </div>
                  </div>
                ))}
                {userData.dosesReceived < 3 && (
                   <div className="glass-card p-6 border-dashed bg-slate-50/50 flex items-start gap-4 opacity-70">
                   <div className="bg-slate-200 text-slate-400 p-3 rounded-xl">
                     <Clock size={24} />
                   </div>
                   <div className="flex-1">
                     <h3 className="font-bold text-lg text-slate-400">Next Dose Scheduled</h3>
                     <p className="text-sm text-slate-400 mt-1">Automatically eligible on {userData.nextDue}</p>
                   </div>
                 </div>
                )}
              </div>
            </section>
          </div>

          {/* Sidebar */}
          <div className="flex flex-col gap-8">
            {/* Emergency Contacts */}
            <section className="glass-card p-6 space-y-4 border-amber-100 bg-amber-50/30">
              <div className="flex items-center gap-2 text-amber-600 font-bold">
                <AlertCircle size={20} />
                <h2>Emergency Support</h2>
              </div>
              <p className="text-xs text-slate-500">In case of uneasiness or record mismatch, contact the numbers below immediately.</p>
              <div className="space-y-3">
                {userData.emergencyContacts.map((c: any, i: number) => (
                  <a key={i} href={`tel:${c.phone}`} className="flex items-center justify-between p-3 bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow group">
                    <div>
                      <div className="text-sm font-bold text-slate-800">{c.name}</div>
                      <div className="text-xs text-slate-500">{c.phone}</div>
                    </div>
                    <Phone size={16} className="text-amber-500 group-hover:scale-110 transition-transform" />
                  </a>
                ))}
              </div>
            </section>

             {/* Profile Info */}
             <section className="glass-card p-6 space-y-4">
              <h2 className="font-bold text-slate-800">Profile Details</h2>
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-slate-200 rounded-full overflow-hidden shrink-0">
                    {userData.photo ? (
                      <img src={userData.photo} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-slate-300 flex items-center justify-center text-slate-500"><User size={24} /></div>
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-bold line-clamp-1">{userData.name}</div>
                    <div className="text-xs text-slate-500">Registered since March 2026</div>
                  </div>
                </div>
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Blood Group</span>
                    <span className="font-bold text-red-500">{userData.bloodGroup || "O+"}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Mobile</span>
                    <span className="font-bold">{userData.mobile || "N/A"}</span>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
