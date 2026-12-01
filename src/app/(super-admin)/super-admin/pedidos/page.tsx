'use client';

import { useState, useEffect, useCallback } from 'react';
import { ShoppingBag } from 'lucide-react';

interface Pedido {
  id: string;
  referencia_tipo: string;
  descricao: string;
  valor: number;
  provider: string;
  metodo: string;
  status: string;
  assinatura_id: string | null;
  created_at: string;
  pago_em: string | null;
  profiles: { nome: string | null; email: string | null } | null;
}

const STATUS_CORES: Record<string, string> = {
  pendente: 'bg-yellow-900/40 text-yellow-400',
  processando: 'bg-blue-900/40 text-blue-400',
  pago: 'bg-green-900/40 text-green-400',
  falhou: 'bg-red-900/40 text-red-400',
  cancelado: 'bg-gray-700 text-gray-400',
  estornado: 'bg-orange-900/40 text-orange-400',
  expirado: 'bg-gray-800 text-gray-500',
};

export default function PedidosPage() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFiltro, setStatusFiltro] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFiltro) params.set('status', statusFiltro);
    if (tipoFiltro) params.set('tipo', tipoFiltro);
    const res = await fetch(`/api/super-admin/pedidos?${params.toString()}`);
    const data = await res.json() as Pedido[];
    setPedidos(Array.isArray(data) ? data : []);
    setLoading(false);
  }, [statusFiltro, tipoFiltro]);

  useEffect(() => { void load(); }, [load]);

  const totalPago = pedidos
    .filter(p => p.status === 'pago')
    .reduce((acc, p) => acc + p.valor, 0);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Pedidos</h1>
          <p className="mt-1 text-sm text-gray-400">
            {loading ? '—' : `${pedidos.length} pedido(s) · R$ ${totalPago.toFixed(2)} confirmados`}
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="mb-4 flex flex-wrap gap-3">
        <select
          value={statusFiltro}
          onChange={e => setStatusFiltro(e.target.value)}
          className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white"
        >
          <option value="">Todos os status</option>
          <option value="pendente">Pendente</option>
          <option value="processando">Processando</option>
          <option value="pago">Pago</option>
          <option value="falhou">Falhou</option>
          <option value="cancelado">Cancelado</option>
          <option value="estornado">Estornado</option>
          <option value="expirado">Expirado</option>
        </select>
        <select
          value={tipoFiltro}
          onChange={e => setTipoFiltro(e.target.value)}
          className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white"
        >
          <option value="">Todos os tipos</option>
          <option value="assinatura">Assinatura</option>
          <option value="patrocinio">Patrocínio</option>
          <option value="boost">Boost</option>
          <option value="plano_mensal">Plano Mensal</option>
          <option value="lead_credito">Crédito de Lead</option>
        </select>
      </div>

      {loading ? (
        <p className="text-gray-400">Carregando...</p>
      ) : pedidos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-700 py-16 text-center">
          <ShoppingBag className="mb-3 h-10 w-10 text-gray-600" />
          <p className="text-gray-400">Nenhum pedido encontrado.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-700">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700 bg-gray-800">
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Cliente</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Descrição</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Valor</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Gateway</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Status</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-400">Data</th>
              </tr>
            </thead>
            <tbody>
              {pedidos.map(p => (
                <tr key={p.id} className="border-b border-gray-800 hover:bg-gray-800/50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-white">{p.profiles?.nome ?? '—'}</p>
                    <p className="text-xs text-gray-500">{p.profiles?.email ?? '—'}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-gray-200 max-w-xs truncate">{p.descricao}</p>
                    <p className="text-xs text-gray-600">{p.referencia_tipo} · {p.metodo}</p>
                  </td>
                  <td className="px-4 py-3 font-medium text-white">
                    R$ {p.valor.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{p.provider}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_CORES[p.status] ?? 'bg-gray-700 text-gray-400'}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {new Date(p.created_at).toLocaleDateString('pt-BR')}
                    {p.pago_em && (
                      <p className="text-green-500">pago {new Date(p.pago_em).toLocaleDateString('pt-BR')}</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
