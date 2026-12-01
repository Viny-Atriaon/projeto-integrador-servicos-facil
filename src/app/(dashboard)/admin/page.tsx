import { createClient } from '@/lib/supabase/server';
import { exigirAdminPagina } from '@/lib/auth/acesso';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import {
  FileCheck2,
  AlertTriangle,
  Sparkles,
  Star,
  Users,
  Briefcase,
  TrendingUp,
  GraduationCap,
  Globe,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminHome() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  await exigirAdminPagina('admin', '/admin');

  // Stats em paralelo
  const [pendentes, denuncias, patrociniosPendentes, avaliacoesPendentes, totalUsers, totalPrest] = await Promise.all([
    supabase.from('prestadores').select('*', { count: 'exact', head: true }).eq('status', 'pendente'),
    supabase.from('denuncias').select('*', { count: 'exact', head: true }).eq('status', 'aberta'),
    supabase.from('patrocinios').select('*', { count: 'exact', head: true }).eq('status', 'pendente_pagamento'),
    supabase.from('avaliacoes').select('*', { count: 'exact', head: true }).eq('aprovado', false),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).is('deleted_at', null),
    supabase.from('prestadores').select('*', { count: 'exact', head: true }).eq('status', 'ativo').is('deleted_at', null),
  ]);

  const cards = [
    { href: '/admin/prestadores', icon: FileCheck2, color: 'text-amber-500', label: 'Anúncios pendentes', value: pendentes.count ?? 0 },
    { href: '/admin/denuncias', icon: AlertTriangle, color: 'text-red-500', label: 'Denúncias abertas', value: denuncias.count ?? 0 },
    { href: '/admin/patrocinios', icon: Sparkles, color: 'text-fuchsia-500', label: 'Patrocínios aguardando', value: patrociniosPendentes.count ?? 0 },
    { href: '/admin/avaliacoes', icon: Star, color: 'text-yellow-500', label: 'Avaliações pendentes', value: avaliacoesPendentes.count ?? 0 },
  ];

  const metas = [
    { icon: Users, label: 'Usuários totais', value: totalUsers.count ?? 0 },
    { icon: Briefcase, label: 'Anúncios ativos', value: totalPrest.count ?? 0 },
    { icon: TrendingUp, label: 'Conversão', value: '—' },
  ];

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Painel administrativo</h1>
      <p className="mt-1 text-sm text-gray-600">Bem-vindo ao centro de controle da plataforma.</p>

      {/* Métricas resumidas */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {metas.map((m) => (
          <div key={m.label} className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="flex items-center gap-1 text-xs font-bold uppercase text-gray-500">
              <m.icon className="h-3 w-3" /> {m.label}
            </p>
            <p className="mt-1 text-3xl font-extrabold text-brand-500">{m.value}</p>
          </div>
        ))}
      </div>

      {/* Tarefas pendentes */}
      <h2 className="mt-8 text-lg font-bold text-brand-500">Pendências</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="group flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-5 shadow-sm transition hover:shadow-md"
          >
            <c.icon className={`h-8 w-8 flex-shrink-0 ${c.color}`} />
            <div>
              <p className="text-sm font-semibold text-gray-700 group-hover:text-brand-500">{c.label}</p>
              <p className="mt-1 text-3xl font-extrabold text-brand-500">{c.value}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Gestão de conteúdo */}
      <h2 className="mt-8 text-lg font-bold text-brand-500">Gestão</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/admin/tutoriais"
          className="group flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-5 shadow-sm transition hover:shadow-md"
        >
          <GraduationCap className="h-8 w-8 flex-shrink-0 text-indigo-500" />
          <div>
            <p className="text-sm font-semibold text-gray-700 group-hover:text-brand-500">
              Tutoriais
            </p>
            <p className="mt-1 text-xs text-gray-500">Vídeos da aba Treinamento</p>
          </div>
        </Link>
        <Link
          href="/admin/dominios"
          className="group flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-5 shadow-sm transition hover:shadow-md"
        >
          <Globe className="h-8 w-8 flex-shrink-0 text-emerald-500" />
          <div>
            <p className="text-sm font-semibold text-gray-700 group-hover:text-brand-500">
              Domínios
            </p>
            <p className="mt-1 text-xs text-gray-500">Verificar domínios premium</p>
          </div>
        </Link>
      </div>
    </>
  );
}
