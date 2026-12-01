import Link from 'next/link';
import { Package, Ticket, Users, ShoppingBag, LayoutDashboard, LogOut, CreditCard, Settings } from 'lucide-react';
import { exigirAdminPagina } from '@/lib/auth/acesso';

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  // Papel super_admin no banco + MFA (ADR-009). O e-mail fixo no código deixou de valer.
  await exigirAdminPagina('super_admin', '/super-admin');

  return (
    <div className="flex min-h-screen bg-gray-950">
      <aside className="flex w-60 flex-shrink-0 flex-col border-r border-gray-800 bg-gray-900 p-4">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-400">ServiçosFácil</p>
          <p className="mt-0.5 text-base font-bold text-white">Super Admin</p>
        </div>

        <nav className="flex flex-1 flex-col gap-1">
          <Link
            href="/super-admin"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white"
          >
            <LayoutDashboard className="h-4 w-4" /> Painel
          </Link>
          <Link
            href="/super-admin/pacotes"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white"
          >
            <Package className="h-4 w-4" /> Pacotes
          </Link>
          <Link
            href="/super-admin/cupons"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white"
          >
            <Ticket className="h-4 w-4" /> Cupons
          </Link>
          <Link
            href="/super-admin/clientes"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white"
          >
            <Users className="h-4 w-4" /> Clientes
          </Link>
          <Link
            href="/super-admin/pedidos"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white"
          >
            <ShoppingBag className="h-4 w-4" /> Pedidos
          </Link>
          <Link
            href="/super-admin/pagamentos"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white"
          >
            <CreditCard className="h-4 w-4" /> Pagamentos
          </Link>
          <Link
            href="/super-admin/configuracoes"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white"
          >
            <Settings className="h-4 w-4" /> Configurações
          </Link>
        </nav>

        <div className="border-t border-gray-800 pt-4">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-500 hover:bg-gray-800 hover:text-gray-300"
          >
            <LogOut className="h-4 w-4" /> Voltar ao painel
          </Link>
        </div>
      </aside>

      <main className="flex-1 overflow-auto p-8">
        {children}
      </main>
    </div>
  );
}
