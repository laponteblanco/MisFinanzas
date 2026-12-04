"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { useAuth } from "@/hooks/useAuth";
import { useTransactions } from "@/store/useTransactions";
import { useSettings } from "@/store/useSettings";
import { cn, formatCurrency, parseLocalDate } from "@/lib/utils";
import {
    Plus,
    TrendingUp,
    TrendingDown,
    Wallet,
    Users,
    ChevronDown,
    ArrowUpRight,
    ArrowDownRight,
    Search,
    PieChart as PieIcon,
    BarChart3,
    AlertCircle
} from "lucide-react";
import Link from "next/link";
import { ModuleBook } from "@/components/features/Dashboard/ModuleBook";

// Anima un número desde 0 (o desde el valor mostrado) hasta el valor real
function useCountUp(target: number, duration = 1800) {
    const [value, setValue] = useState(0);
    const currentRef = useRef(0);

    useEffect(() => {
        const from = currentRef.current;
        if (from === target) return;
        const start = performance.now();
        let raf: number;
        const tick = (now: number) => {
            const p = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
            const v = p >= 1 ? target : Math.round(from + (target - from) * eased);
            currentRef.current = v;
            setValue(v);
            if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [target, duration]);

    return value;
}

export default function DashboardPage() {
    const { profile, user } = useAuth();
    const transactions = useTransactions(s => s.transactions);
    const historyLoaded = useTransactions(s => s.historyLoaded);
    const setIsFormOpen = useTransactions(s => s.setIsFormOpen);
    const fetchTransactions = useTransactions(s => s.fetchTransactions);
    const availableResponsibles = useSettings(s => s.responsibles);
    const categories = useSettings(s => s.categories);
    const fetchSettings = useSettings(s => s.fetchSettings);

    // Sincronización inicial de datos maestros para activar gráficos
    useEffect(() => {
        if (user?.id) {
            // ⭐ CARGA MAESTRA PARALELA: Disparar todas las consultas a la vez
            // Esto reduce la latencia total de N consultas a la duración de la consulta más lenta.
            Promise.all([
                fetchSettings(user.id),
                fetchTransactions(user.id)
            ]);
        }
    }, [user?.id, fetchSettings, fetchTransactions]);

    const displayName = profile?.display_name || "Usuario";

    // --- MOTOR DE CÁLCULO PRO: PARTICIPACIÓN ESTRUCTURAL COMPLETA ---
    const stats = useMemo(() => {
        let income = 0;
        let expense = 0;

        transactions.forEach(tx => {
            const effectiveAmount = Number(tx.amount);
            if (tx.type === 'income') income += effectiveAmount;
            else expense += effectiveAmount;
        });

        return {
            balance: income - expense,
            income,
            expense,
            count: transactions.length
        };
    }, [transactions]);

    // Hasta que no esté cargado TODO el historial, no mostramos totales parciales
    // (con solo las últimas transacciones el saldo salía negativo)
    const animBalance = useCountUp(historyLoaded ? stats.balance : 0);
    const animIncome = useCountUp(historyLoaded ? stats.income : 0);
    const animExpense = useCountUp(historyLoaded ? stats.expense : 0);

    // --- SPARKLINE: Generar datos de tendencia patrimonial ---
    const sparklinePoints = useMemo(() => {
        if (!historyLoaded || transactions.length === 0) return "";
        
        const sorted = [...transactions].sort((a, b) => 
            parseLocalDate(a.date).getTime() - parseLocalDate(b.date).getTime()
        );

        // Agrupar por día
        const grouped: Record<string, number> = {};
        sorted.forEach(t => {
            const d = parseLocalDate(t.date);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            if (!grouped[key]) grouped[key] = 0;
            grouped[key] += (t.type === 'income' ? Number(t.amount) : -Number(t.amount));
        });

        // Saldo acumulado
        let balance = 0;
        const values = Object.keys(grouped).sort().map(key => {
            balance += grouped[key];
            return balance;
        });

        // Tomar últimos 12 puntos activos
        const points = values.slice(-12);
        if (points.length < 2) return "";
        
        const width = 320;
        const height = 60;
        const padding = 4;
        const min = Math.min(...points);
        const max = Math.max(...points);
        const range = max - min || 1;
        
        return points.map((val, i) => {
            const x = padding + (i / (points.length - 1)) * (width - padding * 2);
            const y = padding + (1 - (val - min) / range) * (height - padding * 2);
            return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        }).join(' ');
    }, [transactions, historyLoaded]);

    return (
        <div className="p-4 md:p-10 max-w-5xl mx-auto space-y-8 landscape:space-y-4 animate-in fade-in duration-700">
            {/* HEADER ESTRATÉGICO ACTUALIZADO */}
            <header className="space-y-6 landscape:space-y-2 mb-2">
                <h1 className="text-xl font-black tracking-tighter">
                    MisFinanzas<span className="text-blue-600">Personales</span>
                </h1>
                
                <div className="space-y-1">
                    <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight flex items-center gap-3">
                        ¡Hola, {displayName}! <span className="inline-block animate-pulse">👋</span>
                    </h2>
                    <p className="text-[var(--theme-text-muted)] text-base font-medium opacity-90">
                        Aquí está el resumen de tu patrimonio hoy.
                    </p>
                </div>
            </header>

            <div className="flex flex-col gap-8">

                {/* MÓDULO 1: MASTER CARD — Tu Patrimonio Global */}
                <section
                    data-tour="balance-card"
                    className="relative overflow-hidden rounded-[2.5rem] landscape:rounded-[1.5rem] border border-white/10 bg-white/[0.02] p-6 sm:p-10 landscape:p-4 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9)] backdrop-blur-3xl"
                >
                    {/* Ambient glow */}
                    <div className="absolute -top-[40%] -left-[20%] w-[140%] h-[200%] bg-[radial-gradient(ellipse_at_top_left,rgba(56,189,248,0.15),transparent_60%)] pointer-events-none" />
                    <div className="absolute -bottom-[30%] -right-[20%] w-[100%] h-[160%] bg-[radial-gradient(ellipse_at_bottom_right,rgba(139,92,246,0.15),transparent_60%)] pointer-events-none" />
                    
                    {/* Grid overlay for futuristic vibe */}
                    <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))] opacity-5 pointer-events-none" />

                    {/* Inner glass card */}
                    <div className="relative bg-white/[0.03] backdrop-blur-2xl border border-white/[0.15] rounded-[2rem] landscape:rounded-[1.2rem] px-5 py-6 sm:px-10 sm:py-8 landscape:px-4 landscape:py-3 text-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.1),0_0_50px_rgba(0,0,0,0.4)] transition-all duration-500 hover:border-white/30 hover:bg-white/[0.05]">
                        
                        {/* Top LED edge */}
                        <div className="absolute inset-x-12 top-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent" />
                        <div className="absolute inset-x-12 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-purple-500/30 to-transparent" />

                        {/* Title */}
                        <div className="flex items-center justify-center gap-2 mb-4 landscape:mb-2">
                            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
                            <p className="text-sm sm:text-base font-black text-cyan-50 tracking-[0.2em] uppercase">
                                Tu Patrimonio Global
                            </p>
                        </div>

                        {/* Giant Balance — Glassy Glow Tone */}
                        <div className="w-full flex justify-center mb-3 overflow-hidden">
                            <h2 
                                className="text-[clamp(2rem,8vw,5.5rem)] landscape:text-[clamp(1.5rem,5vw,3rem)] font-black leading-none tracking-tighter whitespace-nowrap max-w-full"
                                style={{
                                    background: 'linear-gradient(180deg, #ffffff 0%, #e2e8f0 50%, #94a3b8 100%)',
                                    WebkitBackgroundClip: 'text',
                                    WebkitTextFillColor: 'transparent',
                                    filter: 'drop-shadow(0 4px 24px rgba(255,255,255,0.15))',
                                }}
                            >
                                {formatCurrency(animBalance).replace('$', '$ ')}
                            </h2>
                        </div>

                        {/* Sparkline Trend */}
                        {sparklinePoints && (
                            <div className="w-full flex justify-center my-4 sm:my-8 landscape:my-2 relative">
                                <svg 
                                    viewBox="0 0 320 60" 
                                    className="w-full max-w-[350px] h-[70px] landscape:h-[40px] drop-shadow-[0_0_12px_rgba(56,189,248,0.5)]"
                                    preserveAspectRatio="none"
                                >
                                    <defs>
                                        <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
                                            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                                        </linearGradient>
                                    </defs>
                                    {/* Fill area under the line */}
                                    <path
                                        d={`${sparklinePoints} L320,60 L0,60 Z`}
                                        fill="url(#sparkGrad)"
                                    />
                                    {/* Line */}
                                    <path
                                        d={sparklinePoints}
                                        fill="none"
                                        stroke="#38bdf8"
                                        strokeWidth="3"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </div>
                        )}

                        {/* Income / Expense Sub-cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 landscape:grid-cols-2 landscape:gap-2 mt-6 sm:mt-8 landscape:mt-3">
                            {/* Ingresos - Glassy */}
                            <div className="relative overflow-hidden flex items-center gap-3 sm:gap-4 landscape:gap-2 bg-emerald-500/[0.03] backdrop-blur-xl border border-emerald-500/30 rounded-[1.5rem] landscape:rounded-[1rem] px-4 py-3 sm:px-5 sm:py-4 landscape:px-3 landscape:py-2 transition-all duration-300 hover:bg-emerald-500/[0.08] hover:border-emerald-400/50 hover:shadow-[0_0_30px_-5px_rgba(16,185,129,0.3)] group">
                                <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                <div className="relative shrink-0 w-10 h-10 sm:w-12 sm:h-12 landscape:w-8 landscape:h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)] transition-transform group-hover:scale-110">
                                    <ArrowUpRight size={22} strokeWidth={2.5} className="text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                                </div>
                                <div className="relative flex flex-col items-start min-w-0">
                                    <span className="text-emerald-300 text-base sm:text-lg landscape:text-xs font-black tracking-tight leading-tight w-full drop-shadow-[0_0_10px_rgba(52,211,153,0.3)] truncate">
                                        + {formatCurrency(animIncome).replace('$', '$ ')}
                                    </span>
                                    <span className="text-[9px] sm:text-[10px] font-black text-emerald-500/70 uppercase tracking-[0.2em] mt-0.5">
                                        Ingresos Totales
                                    </span>
                                </div>
                            </div>

                            {/* Gastos - Glassy */}
                            <div className="relative overflow-hidden flex items-center gap-3 sm:gap-4 landscape:gap-2 bg-rose-500/[0.03] backdrop-blur-xl border border-rose-500/30 rounded-[1.5rem] landscape:rounded-[1rem] px-4 py-3 sm:px-5 sm:py-4 landscape:px-3 landscape:py-2 transition-all duration-300 hover:bg-rose-500/[0.08] hover:border-rose-400/50 hover:shadow-[0_0_30px_-5px_rgba(244,63,94,0.3)] group">
                                <div className="absolute inset-0 bg-gradient-to-br from-rose-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                <div className="relative shrink-0 w-10 h-10 sm:w-12 sm:h-12 landscape:w-8 landscape:h-8 rounded-xl bg-rose-500/20 border border-rose-400/30 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)] transition-transform group-hover:scale-110">
                                    <ArrowDownRight size={22} strokeWidth={2.5} className="text-rose-400 drop-shadow-[0_0_8px_rgba(251,113,133,0.8)]" />
                                </div>
                                <div className="relative flex flex-col items-start min-w-0">
                                    <span className="text-rose-300 text-base sm:text-lg landscape:text-xs font-black tracking-tight leading-tight w-full drop-shadow-[0_0_10px_rgba(251,113,133,0.3)] truncate">
                                        - {formatCurrency(animExpense).replace('$', '$ ')}
                                    </span>
                                    <span className="text-[9px] sm:text-[10px] font-black text-rose-500/70 uppercase tracking-[0.2em] mt-0.5">
                                        Gastos Totales
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
                
                {/* BITÁCORA FLOTANTE INTELIGENTE (ESTILO LIBRO 3D / JARVIS HUD) */}
                <ModuleBook />

                <div className="h-10" />
            </div>
        </div>
    );
}