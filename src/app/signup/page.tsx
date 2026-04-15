'use client';

import React, { useState, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { User, Mail, Phone, Calendar, Droplets, Lock, Camera, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { db, auth } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, query, where, getDocs, setDoc, doc } from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';

export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    mobile: '',
    dob: '',
    gender: '',
    bloodGroup: '',
    address: '',
    password: '',
    website: '', // Honeypot field - bots will fill this
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 1024 * 1024) {
        const sizeInMb = (file.size / (1024 * 1024)).toFixed(2);
        alert(`File is too large (${sizeInMb}MB). Maximum allowed size is 1MB.`);
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhoto(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // ── Honeypot Check ──────────────────────────────────────────────────────
    if (formData.website) {
      console.warn("Honeypot filled - Bot detected.");
      // Pretend to be loading/success to confuse the bot, but do nothing
      setLoading(true);
      setTimeout(() => {
        setLoading(false);
        setStep(3);
      }, 1000);
      return;
    }

    setLoading(true);

    
    try {
      // 1. Check for existing email or mobile
      const usersRef = collection(db, "users");
      const phoneFormatted = `+91${formData.mobile}`;

      // Email Check
      const emailQuery = query(usersRef, where("email", "==", formData.email));
      const emailSnapshot = await getDocs(emailQuery);
      
      // Mobile Check
      const mobileQuery = query(usersRef, where("mobile", "==", phoneFormatted));
      const mobileSnapshot = await getDocs(mobileQuery);

      if (!emailSnapshot.empty || !mobileSnapshot.empty) {
        alert("You are already signed up! Please login instead.");
        setLoading(false);
        return;
      }

      // 2. Create Firebase Auth
      const userCred = await createUserWithEmailAndPassword(auth, formData.email, formData.password);

      // 3. Save new user natively (Exclude password)
      const vaxId = `USR-${Math.floor(Math.random() * 90000) + 10000}`;
      const userData = { ...formData };
      delete (userData as any).password;
      
      await setDoc(doc(db, "users", userCred.user.uid), {
        ...userData,
        name: `${formData.firstName} ${formData.lastName}`.trim(),
        mobile: phoneFormatted,
        vaxId,
        photo,
        role: 'user',
        status: 'Unvaccinated',
        createdAt: serverTimestamp()
      });
      
      setStep(3); // Success step
    } catch (err) {
      console.error("Signup failed:", err);
      alert("Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-center bg-white text-black relative py-12">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-100 rounded-full blur-[100px] opacity-50" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-emerald-100 rounded-full blur-[100px] opacity-50" />

      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-card w-full max-w-[600px] p-8"
      >
        <div className="flex items-center gap-4 mb-8">
          <Image src="/logo.png" alt="COVAX Logo" width={48} height={48} />
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Registration</h1>
            <p className="text-slate-500 text-sm">Create your personal vaccination profile</p>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.form 
              key="step1"
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -20, opacity: 0 }}
              onSubmit={(e) => { e.preventDefault(); setStep(2); }}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 ml-1">First Name</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input 
                      type="text" 
                      required 
                      placeholder="John" 
                      className="input-field pl-11" 
                      value={formData.firstName} 
                      onChange={e => setFormData({...formData, firstName: e.target.value.trimStart()})} 
                      onBlur={e => setFormData({...formData, firstName: e.target.value.trim()})}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 ml-1">Last Name</label>
                  <div className="relative border-l md:border-l-0">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input 
                      type="text" 
                      required 
                      placeholder="Doe" 
                      className="input-field pl-11" 
                      value={formData.lastName} 
                      onChange={e => setFormData({...formData, lastName: e.target.value.trimStart()})} 
                      onBlur={e => setFormData({...formData, lastName: e.target.value.trim()})}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 ml-1">Mobile Number</label>
                  <div className="relative group">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none">
                      <Phone className="text-slate-400" size={18} />
                      <span className="text-slate-500 font-medium border-r border-slate-200 pr-2">+91</span>
                    </div>
                    <input 
                      type="tel" 
                      required 
                      maxLength={10}
                      pattern="[0-9]{10}"
                      placeholder="9876543210" 
                      className="input-field pl-[85px]" 
                      value={formData.mobile}
                      onChange={e => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                        setFormData({...formData, mobile: val});
                      }} 
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1 ml-1">Must be exactly 10 digits (India only)</p>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 ml-1">Email ID</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input 
                      type="email" 
                      required 
                      placeholder="john@example.com" 
                      className="input-field pl-11" 
                      onChange={e => setFormData({...formData, email: e.target.value.replace(/\s/g, '')})} 
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 ml-1">Date of Birth</label>
                  <div className="relative">
                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input type="date" required className="input-field pl-11" onChange={e => setFormData({...formData, dob: e.target.value})} />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 ml-1">Blood Group</label>
                  <div className="relative">
                    <Droplets className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <select required className="input-field pl-11 appearance-none" onChange={e => setFormData({...formData, bloodGroup: e.target.value})}>
                      <option value="">Select Group</option>
                      {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 ml-1">Set Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input 
                      type={showPassword ? "text" : "password"} 
                      required 
                      placeholder="••••••••" 
                      className="input-field pl-11 pr-12" 
                      onChange={e => setFormData({...formData, password: e.target.value})} 
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {/* Honeypot field (hidden from humans) */}
                <div style={{ display: 'none' }} aria-hidden="true">
                  <input 
                    type="text" 
                    name="website" 
                    tabIndex={-1} 
                    autoComplete="off" 
                    value={formData.website} 
                    onChange={e => setFormData({...formData, website: e.target.value})} 
                  />
                </div>
              </div>
              <div className="space-y-4">
                <button type="submit" className="btn-primary w-full">Next Step</button>
                <button 
                  type="button" 
                  onClick={() => router.push('/')}
                  className="w-full text-center text-slate-500 text-sm hover:text-blue-600 font-medium transition-colors"
                >
                  Already have an account? Login
                </button>
              </div>
            </motion.form>
          )}

          {step === 2 && (
            <motion.div 
              key="step2"
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -20, opacity: 0 }}
              className="space-y-6"
            >
              <h2 className="text-xl font-semibold text-slate-800 text-center">Upload Photograph</h2>
              <div className="flex flex-col items-center gap-4">
                <div className="w-full aspect-video bg-slate-900 rounded-2xl overflow-hidden relative shadow-2xl border-4 border-white flex items-center justify-center">
                  {!photo ? (
                    <label className="cursor-pointer text-white flex flex-col items-center opacity-70 hover:opacity-100 transition-opacity">
                      <Camera size={48} className="mb-2" />
                      <span>Select Image from Gallery</span>
                      <span className="text-[10px] uppercase font-bold tracking-widest mt-2 opacity-50">Max 1.0 MB</span>
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={handleFileUpload} 
                      />
                    </label>
                  ) : (
                    <img src={photo} alt="Upload" className="w-full h-full object-cover" />
                  )}
                </div>
                
                {photo && (
                  <div className="flex gap-4 w-full">
                    <button onClick={() => setPhoto(null)} className="btn-primary flex-1 bg-slate-500 hover:bg-slate-600">Remove Photo</button>
                  </div>
                )}
              </div>

              <div className="flex gap-4">
                <button onClick={() => setStep(1)} className="btn-primary bg-slate-200 text-slate-700 hover:bg-slate-300 flex-1">Back</button>
                <button 
                  onClick={handleSignup} 
                  disabled={!photo || loading} 
                  className="btn-primary flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                >
                  {loading ? 'Creating Profile...' : 'Complete Signup'}
                </button>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div 
              key="step3"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center py-10 space-y-6"
            >
              <div className="flex justify-center text-emerald-500">
                <CheckCircle2 size={100} strokeWidth={1} />
              </div>
              <div>
                <h2 className="text-3xl font-bold text-slate-800">Success!</h2>
                <p className="text-slate-500 mt-2">Your COVAX profile has been created.</p>
                <p className="text-slate-500">Now you can log in again to continue.</p>
              </div>
              <button 
                onClick={() => router.push('/')}
                className="btn-primary max-w-xs mx-auto w-full"
              >
                Go to Login
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </main>
  );
}
