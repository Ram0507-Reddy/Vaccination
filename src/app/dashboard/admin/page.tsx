'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Users,
  ShieldCheck,
  Activity,
  TrendingUp,
  AlertTriangle,
  LogOut,
  LayoutDashboard,
  Search,
  Filter,
  Download,
  MoreVertical,
  Send,
  User
} from 'lucide-react';
import { motion } from 'framer-motion';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, onSnapshot, doc, limit } from 'firebase/firestore';

export default function AdminDashboard() {
  const router = useRouter();

  interface StatsState {
    totalUsers: number;
    fullyVaccinated: number;
    partiallyVaccinated: number;
    dueSoon: number;
    todayVaccinations: number;
    smsUsed: number;
    alerts: any[];
  }

  const [stats, setStats] = useState<StatsState>({
    totalUsers: 0,
    fullyVaccinated: 0,
    partiallyVaccinated: 0,
    dueSoon: 0,
    todayVaccinations: 0,
    smsUsed: 0,
    alerts: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Real-time listener for users
    const unsubUsers = onSnapshot(collection(db, "users"), (snapshot) => {
      const docs = snapshot.docs.map(d => d.data());
      const total = docs.filter(u => u.role === 'user').length;
      const fully = docs.filter(u => u.status === 'Fully Vaccinated').length;
      const partially = docs.filter(u => u.status === 'Partially Vaccinated').length;

      setStats(prev => ({
        ...prev,
        totalUsers: total,
        fullyVaccinated: fully,
        partiallyVaccinated: partially
      }));
      setLoading(false);
    });

    // Real-time listener for today's vaccinations
    const today = new Date().toISOString().split('T')[0];
    const unsubVax = onSnapshot(collection(db, "vaccinations"), (snapshot) => {
      const docs = snapshot.docs.map(d => d.data());
      const todayCount = docs.length;
      setStats(prev => ({ ...prev, todayVaccinations: todayCount }));
    });

    // Real-time listener for SMS Quota
    const unsubQuota = onSnapshot(doc(db, "system", "sms_stats"), (snapshot) => {
      if (snapshot.exists()) {
        setStats(prev => ({ ...prev, smsUsed: snapshot.data().current_count || 0 }));
      }
    });

    // Real-time listener for Errors
    const unsubLogs = onSnapshot(query(collection(db, "delivery_logs"), where("status", "==", "FAILED"), limit(5)), (snapshot) => {
      const failedLogs = snapshot.docs.map(d => d.data());
      setStats(prev => ({ ...prev, alerts: failedLogs }));
    });

    return () => {
      unsubUsers();
      unsubVax();
      unsubQuota();
      unsubLogs();
    };
  }, []);

  const [localStats, setLocalStats] = useState<any>({ alerts: [], smsUsed: 0 });
  useEffect(() => { setLocalStats(stats); }, [stats]);


  const overdueUsers: any[] = [];

  return (
    <div className="min-h-screen bg-white flex">
      {/* Static Sidebar for Admin */}
      <aside className="hidden lg:flex w-72 bg-slate-900 text-white flex-col">
        <div className="p-8 flex items-center gap-3">
          <Image src="/logo.png" alt="COVAX" width={40} height={40} className="invert" />
          <span className="font-bold text-2xl tracking-tight">COVAX Admin</span>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-2">
          {[
            { icon: LayoutDashboard, label: 'Overview', active: true },
            { icon: Users, label: 'User Directory' },
            { icon: AlertTriangle, label: 'Overdue List' },
            { icon: TrendingUp, label: 'Reports' },
          ].map((item) => (
            <button
              key={item.label}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${item.active ? 'bg-blue-600 shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:bg-slate-800'}`}
            >
              <item.icon size={20} />
              <span className="font-semibold">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 mt-auto">
          <button onClick={() => router.push('/')} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-400 hover:bg-red-500/10 transition-all font-semibold">
            <LogOut size={20} /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-screen overflow-y-auto">
        <header className="bg-white border-b border-slate-200 px-8 py-4 flex items-center justify-between sticky top-0 z-10">
          <h1 className="text-xl font-bold text-slate-800">Operational Overview</h1>
          <div className="flex items-center gap-4">
            <div className="relative hidden sm:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input type="text" placeholder="Global search..." className="bg-slate-100 rounded-lg px-10 py-2 text-sm outline-none focus:ring-2 ring-blue-500/20" />
            </div>
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center text-slate-600 font-bold border-2 border-white shadow-sm">AD</div>
            </div>
          </div>
        </header>

        <main className="p-8 space-y-8">
          {/* Health & Quota Alerts */}
          {stats.alerts && stats.alerts.length > 0 && (
            <div className="p-6 bg-rose-50 border-2 border-rose-100 rounded-3xl mb-8">
              <div className="flex items-center gap-3 text-rose-600 mb-4">
                <AlertTriangle size={24} />
                <h2 className="text-xl font-bold">System Health Alerts</h2>
              </div>
              <div className="space-y-3">
                {stats.alerts.map((alert: any, i: number) => (
                  <div key={i} className="flex justify-between items-center p-3 bg-white rounded-xl shadow-sm border border-rose-100">
                    <div className="flex items-center gap-3">
                      <span className="px-2 py-0.5 bg-rose-100 text-rose-600 text-[10px] font-black rounded uppercase">{alert.provider}</span>
                      <span className="text-sm font-semibold text-slate-700">{alert.errorMessage}</span>
                    </div>
                    <span className="text-[10px] font-medium text-slate-400">
                      {alert.timestamp?.toDate ? alert.timestamp.toDate().toLocaleString() : 'Just now'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stats Grid */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { label: 'Total Enrolled', value: stats.totalUsers, icon: Users, color: 'blue' },
              { label: 'Fully Vaccinated', value: stats.fullyVaccinated, icon: ShieldCheck, color: 'emerald' },
              { label: 'Today Administered', value: stats.todayVaccinations, icon: Activity, color: 'indigo' },
              { label: 'SMS Quota Used', value: `${stats.smsUsed || 0} / 100`, icon: Send, color: (stats.smsUsed || 0) >= 100 ? 'rose' : 'amber', isString: true }
            ].map((s: any) => (
              <motion.div
                whileHover={{ y: -4 }}
                key={s.label}
                className="glass-card p-6 bg-white"
              >
                <div className={`w-12 h-12 rounded-xl bg-${s.color}-100 flex items-center justify-center text-${s.color}-600 mb-4`}>
                  {React.createElement(s.icon, { size: 24 })}
                </div>
                <div className="text-sm font-semibold text-slate-500">{s.label}</div>
                <div className="text-3xl font-black text-slate-800 mt-1">{s.isString ? s.value : s.value.toLocaleString()}</div>
              </motion.div>
            ))}
          </section>

          {/* Charts Simulation Container */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
            <section className="glass-card p-8 min-h-[400px]">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-bold text-slate-800">Vaccination Trends</h2>
                <div className="flex gap-2">
                  <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded">+12% vs LW</span>
                </div>
              </div>
              <div className="w-full h-full flex flex-col justify-end gap-2 pr-8">
                <div className="flex items-end gap-4 h-48 w-full justify-between">
                  {[30, 45, 60, 50, 80, 70, 95].map((h, i) => (
                    <motion.div
                      key={i}
                      initial={{ height: 0 }}
                      animate={{ height: `${h}%` }}
                      className="bg-blue-500 w-full rounded-t-lg relative group"
                    >
                      <div className="absolute top-[-30px] left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">{(h * 5).toLocaleString()}</div>
                    </motion.div>
                  ))}
                </div>
                <div className="flex justify-between text-[10px] font-bold text-slate-400 mt-2 uppercase tracking-tighter">
                  <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
                </div>
              </div>
            </section>

            <section className="glass-card p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-800">Recent Overdue Alerts</h2>
                  <p className="text-xs text-slate-500">Action required for follow-up notifications</p>
                </div>
                <button className="text-sm font-bold text-blue-600 hover:underline">View All</button>
              </div>
              <div className="space-y-4">
                {overdueUsers.length === 0 ? (
                  <div className="text-sm text-slate-400 font-medium text-center py-8">No matching overdue users found in active directory.</div>
                ) : (
                  overdueUsers.map((user, i) => (
                    <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 group hover:border-blue-200 transition-colors">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center text-slate-500">
                          <User size={20} />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-slate-800">{user.name}</div>
                          <p className="text-[10px] text-slate-400 uppercase tracking-tighter">{user.id} • {user.lastDose} Given</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="text-[10px] font-bold text-red-500 uppercase">Overdue</div>
                          <div className="text-xs font-black text-slate-800">{user.overDueDays} Days</div>
                        </div>
                        <button className="p-2 text-slate-400 hover:text-blue-600 transition-colors"><MoreVertical size={16} /></button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Quick Actions */}
          <section className="flex flex-wrap gap-4">
            <button className="btn-primary flex-1 min-w-[200px] bg-slate-800 hover:bg-slate-700">
              <Download size={18} /> Export Full Report (.CSV)
            </button>
            <button className="btn-primary flex-1 min-w-[200px] bg-slate-800 hover:bg-slate-700">
              <Filter size={18} /> Manage Vaccines
            </button>
            <button className="btn-primary flex-1 min-w-[200px] bg-slate-800 hover:bg-slate-700">
              <Users size={18} /> Audit Giver Logs
            </button>
          </section>
        </main>
      </div>
    </div>
  );
}
