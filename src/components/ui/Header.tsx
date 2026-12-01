'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Menu, X, Search, User, ChevronRight } from 'lucide-react';
import { NotificationBell } from './NotificationBell';
import { SeletorRegiao } from './SeletorRegiao';

export function Header({
  user,
  regiaoNome,
}: {
  user?: { nome: string; role: string } | null;
  regiaoNome: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-brand-500 text-white shadow-navy">
      <div className="container flex h-16 items-center justify-between">
        {/* Logo + região */}
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-1.5 text-xl font-extrabold tracking-tight">
            Serviços<span className="text-accent-400">Fácil</span>
          </Link>
          <span className="hidden h-5 w-px bg-white/20 sm:block" />
          <span className="hidden sm:block">
            <SeletorRegiao nomeAtual={regiaoNome} />
          </span>
        </div>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex">
          <Link href="/" className="rounded-full px-3.5 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white">
            Início
          </Link>
          <Link href="/buscar" className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white">
            <Search className="h-4 w-4" /> Buscar
          </Link>
          <Link href="/jobs" className="rounded-full px-3.5 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white">
            💼 Pedidos
          </Link>

          <span className="mx-2 h-5 w-px bg-white/20" />

          {user ? (
            <>
              <NotificationBell />
              <Link href="/dashboard" className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white">
                <User className="h-4 w-4" />
                {(user.nome || 'Usuário').split(' ')[0]}
              </Link>
              <Link href="/anuncios/novo" className="btn-accent text-sm">
                Novo Anúncio
              </Link>
            </>
          ) : (
            <>
              <Link href="/cadastro" className="rounded-full px-3.5 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white">
                Anunciar Serviço
              </Link>
              <Link href="/login" className="btn-accent text-sm">
                Entrar
              </Link>
            </>
          )}
        </nav>

        {/* Mobile burger */}
        <button
          className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/10 md:hidden"
          onClick={() => setOpen(!open)}
          aria-label="Menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Drawer mobile */}
      {open && (
        <div className="border-t border-white/10 bg-brand-600 px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {[
              { href: '/', label: 'Início' },
              { href: '/buscar', label: '🔍 Buscar profissionais' },
              { href: '/jobs', label: '💼 Pedidos abertos' },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium text-white/90 transition hover:bg-white/10"
              >
                {item.label}
                <ChevronRight className="h-4 w-4 opacity-50" />
              </Link>
            ))}

            <div className="my-2 h-px bg-white/10" />

            {user ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium text-white/90 transition hover:bg-white/10"
                >
                  Meu Painel <ChevronRight className="h-4 w-4 opacity-50" />
                </Link>
                <Link
                  href="/anuncios/novo"
                  onClick={() => setOpen(false)}
                  className="btn-accent mt-1 w-full justify-center"
                >
                  Novo Anúncio
                </Link>
              </>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  href="/cadastro"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between rounded-xl border border-white/20 px-4 py-3 text-sm font-medium text-white/90 transition hover:bg-white/10"
                >
                  Anunciar Serviço <ChevronRight className="h-4 w-4 opacity-50" />
                </Link>
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="btn-accent w-full justify-center"
                >
                  Entrar
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
