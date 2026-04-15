'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Lock, Mail, Shield, User, ChevronRight, Eye, EyeOff } from 'lucide-react';
import { motion } from 'framer-motion';
import { db, auth } from '@/lib/firebase';
import { collection, query, where, getDocs, limit, setDoc, doc } from 'firebase/firestore';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<'user' | 'giver' | 'admin'>('user');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const usersRef = collection(db, "users");
      const idField = role === 'giver' ? "employeeId" : "email";
      
      const q = query(usersRef, 
        where(idField, "==", identifier), 
        where("role", "==", role),
        limit(1)
      );
      
      const snapshot = await getDocs(q);

      let loginEmail = identifier;

      if (snapshot.empty) {
        if (role === 'admin' && identifier === 'admin@covax.gov.in' && password === 'vaxadmin2026') {
           // Auto-bootstrap the admin account natively
           try {
             const userCred = await createUserWithEmailAndPassword(auth, "admin@covax.gov.in", "vaxadmin2026");
             await setDoc(doc(db, "users", userCred.user.uid), {
                email: 'admin@covax.gov.in',
                role: 'admin',
                name: 'System Administrator',
                isActive: true
             });
             sessionStorage.setItem('loginIdentifier', 'admin@covax.gov.in');
             router.push('/dashboard/admin');
             return;
           } catch(e: any) {
             console.error(e);
             if (e.code === 'auth/email-already-in-use') {
                // If it exists in Auth but somehow not in firestore users collection (rare), just let it pass to the normal error
             } else {
                alert("Admin bootstrap failed. Try refreshing.");
                setLoading(false); return;
             }
           }
        }

        alert("Account not found. Please check your credentials or sign up.");
        setLoading(false);
        return;
      }

      const userDoc = snapshot.docs[0].data();

      if (role === 'giver') {
        loginEmail = userDoc.email; // Map employeeID to their underlying email
      }

      // Check if account is disabled by Admin
      if (userDoc.isActive === false) {
        alert("This account has been disabled by the administrator.");
        setLoading(false);
        return;
      }

      // 1. Authenticate with Firebase natively
      await signInWithEmailAndPassword(auth, loginEmail, password);

      // Success
      sessionStorage.setItem('loginIdentifier', identifier);
      
      if (role === 'user') router.push('/dashboard/user');
      else if (role === 'giver') router.push('/dashboard/vaccinator');
      else if (role === 'admin') router.push('/dashboard/admin');
      
    } catch (err) {
      console.error("Login Error:", err);
      alert("An error occurred during login. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-center bg-white text-black relative overflow-hidden">
      {/* Decorative Background Elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-100 rounded-full blur-[100px] opacity-50" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-emerald-100 rounded-full blur-[100px] opacity-50" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card w-full max-w-[450px] p-8 md:p-10"
      >
        <div className="flex flex-col items-center mb-8">
          <Image src="/logo.png" alt="COVAX Logo" width={64} height={64} className="mb-4" />
          <h1 className="text-3xl font-bold tracking-tight text-slate-800">COVAX Portal</h1>
          <p className="text-slate-500 mt-2">Secure Vaccination Management</p>
        </div>

        {/* Role Selector Tabs */}
        <div className="flex p-1 bg-slate-50 border border-slate-100 rounded-xl mb-8">
          {(['user', 'giver', 'admin'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRole(r)}
              className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all ${
                role === r 
                ? 'bg-white text-blue-600 shadow-sm' 
                : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {r.charAt(0).toUpperCase() + r.slice(1)}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1">
              {role === 'giver' ? 'Employee ID' : 'Email Address'}
            </label>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                {role === 'giver' ? <Shield size={18} /> : role === 'admin' ? <Shield size={18} /> : <Mail size={18} />}
              </div>
              <input
                type={role === 'user' ? 'email' : 'text'}
                required
                placeholder={role === 'giver' ? 'Enter VX-XXXX' : 'Enter your email'}
                className="input-field pl-11"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 ml-1">Password</label>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                <Lock size={18} />
              </div>
              <input
                type={showPassword ? "text" : "password"}
                required
                placeholder="••••••••"
                className="input-field pl-11 pr-12"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <div className="flex justify-end mt-1">
              <button 
                type="button"
                onClick={async () => {
                   if (!identifier || (!identifier.includes('@') && role !== 'giver')) {
                      alert("Please type your email address above to reset your password.");
                      return;
                   }
                   try {
                     // If role is giver, identifier is employeeId. In production, prompt for exact email instead.
                     // For now, we assume identifier is an email for user/admin roles.
                     await sendPasswordResetEmail(auth, identifier);
                     alert("Password reset email dispatched to " + identifier);
                   } catch(err: any) {
                     alert(err.message || "Failed to send reset email. Ensure the email is correct.");
                   }
                }}
                className="text-[11px] font-bold text-blue-600 hover:underline"
              >
                Forgot Password?
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full group">
            {loading ? 'Authenticating...' : (
              <>
                Sign In
                <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </>
            )}
          </button>
        </form>

        {role === 'user' && (
          <div className="mt-8 text-center">
            <p className="text-sm text-slate-500">
              New to the center?{' '}
              <button 
                onClick={() => router.push('/signup')}
                className="text-blue-600 font-semibold hover:underline"
              >
                Sign up here
              </button>
            </p>
          </div>
        )}
      </motion.div>
    </main>
  );
}
