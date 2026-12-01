'use client';

import { useState, useEffect, useCallback } from 'react';
import { Users, Search } from 'lucide-react';

interface AssinaturaInfo {
  id: string;
  status: string;
  periodicidade: string;
  valor_pago: number;
  inicio_em: string | null;
  expira_em: string | null;
  planos: { nome: string; slug: string } | null;
}

interface Cliente {
  id: string;
  nome: string | null;
  email: string | null;
  role: string;
  created_at: string;
  assinaturas: AssinaturaInfo[];
}

export default function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/super-admin/clientes');
    const data = await res.json() as Cliente[];
    setClientes(Array.isArray(data) ? data : []);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtrados = clientes.filter(c =>
    !busca ||
    c.nome?.toLowerCase().includes(busca.toLowerCase()) ||
    c.email?.toLowerCase().includes(busca.toLowerCase())
  );

  function assinaturaAtiva(c: Cliente): AssinaturaInfo | null {
    return c.assinaturas?.find(a => a.status === 'ativa') ?? null;
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Clientes</h1>
          <p className="mt-1 text-sm text-gray-400">
            {loading ? '—' : `${clientes.length} usuário(s) cadastrado(s)`}
          </p>
        </div>
      </div>

      <div className="mb-4 flex items-center gap-2 rounded-xl border border-gray-700 bg-gray-800 px-3">
        <Search className="h-4 w-4 text-gray-500" />
        <input
          value={busca}
          onChange={e => setBusca(e.target.value)}
          placeholder="Buscar por nome ou e-mail..."
          className="flex-1 bg-transparent py-2.5 text-sm text-white placeholder-gray-500 outline-none"
        />
      </div>

      {loading ? (
        <p className="text-gray-400">Carregando...</p>
      ) : filtrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-700 py-16 text-center">
          <Users className="mb-3 h-10 w-10 text-gray-600" />
          <p className="text-gray-400">{busca ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado.'}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-700">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700 bg-gray-800">
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Nome / E-mail</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Função</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Assinatura</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Expira em</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Cadastro</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map(c => {
                const ativa = assinaturaAtiva(c);
                return (
                  <tr key={c.id} className="border-b border-gray-800 hover:bg-gray-800/50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">{c.nome ?? '—'}</p>
                      <p className="text-xs text-gray-500">{c.email ?? '—'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        c.role === 'admin' ? 'bg-amber-900/40 text-amber-400' : 'bg-gray-700 text-gray-400'
                      }`}>{c.role}</span>
                    </td>
                    <td className="px-4 py-3">
                      {ativa ? (
                        <div>
                          <p className="font-medium text-indigo-300">{ativa.planos?.nome ?? '—'}</p>
                          <p className="text-xs text-gray-500">{ativa.periodicidade} · R$ {ativa.valor_pago.toFixed(2)}</p>
                        </div>
                      ) : (
                        <span className="text-gray-600">Sem assinatura</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-300 text-xs">
                      {ativa?.expira_em
                        ? new Date(ativa.expira_em).toLocaleDateString('pt-BR')
                        : <span className="text-gray-600">—</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">
                      {new Date(c.created_at).toLocaleDateString('pt-BR')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
