import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Header } from '@/components/ui/Header';
import { Footer } from '@/components/ui/Footer';
import { getRegiaoAtiva } from '@/lib/geo/server';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import Link from 'next/link';
import { LayoutDashboard, FilePlus, User, LogOut, Heart, Inbox, Sparkles, Shield, MessageSquare, BarChart3, Briefcase, Globe, GraduationCap, ClipboardList, CreditCard, MessageCircle, CalendarDays, Wallet } from 'lucide-react';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const [{ data: { user } }, regiao] = await Promise.all([
    supabase.auth.getUser(),
    getRegiaoAtiva(),
  ]);
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('nome, role')
    .eq('id', user.id)
    .single();

  if (!profile) redirect('/login');

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={profile} regiaoNome={regiao.nomeExibicao} />
      <div className="container flex-1 py-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]">
          <aside className="space-y-1 rounded-xl bg-white p-3 shadow-sm">
            <Link href="/dashboard" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <LayoutDashboard className="h-4 w-4" /> Painel
            </Link>
            <Link href="/anuncios" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <FilePlus className="h-4 w-4" /> Meus Anúncios
            </Link>
            <Link href="/orcamentos-crm" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <ClipboardList className="h-4 w-4" /> Orçamentos
            </Link>
            <Link href="/agenda" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <CalendarDays className="h-4 w-4" /> Agenda
            </Link>
            <Link href="/financeiro" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <Wallet className="h-4 w-4" /> Financeiro
            </Link>
            <Link href="/leads" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <Inbox className="h-4 w-4" /> Solicitações
            </Link>
            <Link href="/chat" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <MessageSquare className="h-4 w-4" /> Conversas
            </Link>
            <Link href="/whatsapp" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <MessageCircle className="h-4 w-4 text-[#25d366]" /> WhatsApp
            </Link>
            <Link href="/jobs" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <Briefcase className="h-4 w-4" /> Pedidos abertos
            </Link>
            <Link href="/analytics" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <BarChart3 className="h-4 w-4" /> Analytics
            </Link>
            <Link href="/site" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50">
              <Globe className="h-4 w-4" /> Meu Site
            </Link>
            <Link href="/treinamento" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <GraduationCap className="h-4 w-4" /> Treinamento
            </Link>
            <Link href="/patrocinar" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-fuchsia-600 hover:bg-fuchsia-50">
              <Sparkles className="h-4 w-4" /> Patrocinar ⚡
            </Link>
            <Link href="/favoritos" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <Heart className="h-4 w-4" /> Favoritos
            </Link>
            <Link href="/assinatura" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <CreditCard className="h-4 w-4" /> Minha assinatura
            </Link>
            <Link href="/perfil" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">
              <User className="h-4 w-4" /> Meu Perfil
            </Link>
            {(String(profile.role) === 'admin' || String(profile.role) === 'super_admin') && (
              <Link href="/admin" className="flex items-center gap-2 rounded-lg border-t border-gray-100 px-3 py-2 mt-2 pt-3 text-sm font-medium text-amber-700 hover:bg-amber-50">
                <Shield className="h-4 w-4" /> Moderação
              </Link>
            )}
            {String(profile.role) === 'super_admin' && (
              <Link href="/super-admin" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50">
                <Shield className="h-4 w-4" /> Super admin
              </Link>
            )}
            <form action="/api/auth/logout" method="POST">
              <button type="submit" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50">
                <LogOut className="h-4 w-4" /> Sair
              </button>
            </form>
          </aside>
          <main>
            <ErrorBoundary scope="dashboard">
              {children}
            </ErrorBoundary>
          </main>
        </div>
      </div>
      <Footer />
    </div>
  );
}
