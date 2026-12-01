import Link from 'next/link';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-gray-200 bg-gray-900 text-gray-300">
      <div className="container py-10">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          <div className="col-span-2 sm:col-span-1">
            <h3 className="text-base font-bold text-white">
              Serviços<span className="text-accent-400">Fácil</span>
            </h3>
            <p className="mt-2 text-sm">Conectando profissionais e clientes na sua região.</p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white">Plataforma</h4>
            <ul className="mt-2 space-y-1 text-sm">
              <li><Link href="/buscar" className="hover:text-white">Buscar Profissionais</Link></li>
              <li><Link href="/jobs" className="hover:text-white">Pedidos abertos</Link></li>
              <li><Link href="/cadastro" className="hover:text-white">Anunciar Serviço</Link></li>
              <li><Link href="/patrocinar" className="hover:text-white">Patrocinar</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white">Sobre</h4>
            <ul className="mt-2 space-y-1 text-sm">
              <li><Link href="/sobre" className="hover:text-white">Sobre nós</Link></li>
              <li><Link href="/contato" className="hover:text-white">Contato</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white">Legal</h4>
            <ul className="mt-2 space-y-1 text-sm">
              <li><Link href="/termos" className="hover:text-white">Termos de Uso</Link></li>
              <li><Link href="/privacidade" className="hover:text-white">Privacidade</Link></li>
              <li><Link href="/lgpd" className="hover:text-white">LGPD</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-gray-800 pt-4 text-center text-xs text-gray-500">
          © {new Date().getFullYear()} ServiçosFácil — Desenvolvido pela <strong className="text-white">Atriaon</strong>
        </div>
      </div>
    </footer>
  );
}
