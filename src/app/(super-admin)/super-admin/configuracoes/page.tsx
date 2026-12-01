'use client';

import { useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import { mensagemDeErro } from '@/lib/api/mensagem-erro';

/** Super admin › Configurações da cobrança (ADR-005). */
export default function ConfiguracoesPage() {
  const [carencia, setCarencia] = useState('');
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'erro'>('carregando');
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let cancelado = false;
    fetch('/api/super-admin/configuracoes', { cache: 'no-store' })
      .then(async (res) => {
        const corpo = await res.json().catch(() => null);
        if (cancelado) return;
        if (!res.ok) {
          setMensagem(mensagemDeErro(corpo, 'Não foi possível carregar.'));
          setEstado('erro');
          return;
        }
        setCarencia(String(corpo.configuracoes['cobranca.carencia_dias'] ?? 7));
        setEstado('pronto');
      })
      .catch(() => !cancelado && setEstado('erro'));
    return () => {
      cancelado = true;
    };
  }, []);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const dias = Number(carencia);
    if (!Number.isInteger(dias) || dias < 0 || dias > 30) {
      setMensagem('Use um número de 0 a 30.');
      return;
    }
    setSalvando(true);
    const res = await fetch('/api/super-admin/configuracoes', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 'cobranca.carencia_dias': dias }),
    });
    const corpo = await res.json().catch(() => null);
    setSalvando(false);
    setMensagem(res.ok ? 'Salvo.' : mensagemDeErro(corpo, 'Não foi possível salvar.'));
  }

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
        <Settings className="h-6 w-6 text-indigo-400" aria-hidden /> Configurações da cobrança
      </h1>

      {estado === 'carregando' && <p className="text-sm text-gray-400">Carregando…</p>}
      {estado === 'erro' && <p className="text-sm text-red-400">{mensagem ?? 'Não foi possível carregar.'}</p>}

      {estado === 'pronto' && (
        <form onSubmit={salvar} className="space-y-4 rounded-2xl border border-gray-800 bg-gray-900 p-5">
          <div>
            <label htmlFor="carencia" className="block text-sm font-semibold text-white">
              Dias de carência
            </label>
            <p className="mt-1 text-xs text-gray-400">
              Quando a cobrança automática falha, o prestador continua com o pacote por esses dias, recebe aviso e o gateway tenta
              cobrar de novo. Passado o prazo sem pagamento, ele volta para o pacote grátis — nada é apagado.
            </p>
            <input
              id="carencia"
              inputMode="numeric"
              className="mt-2 w-24 rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white"
              value={carencia}
              onChange={(e) => setCarencia(e.target.value.replace(/\D/g, '').slice(0, 2))}
            />
          </div>
          {mensagem && (
            <p className="text-sm text-indigo-300" role="status">
              {mensagem}
            </p>
          )}
          <button type="submit" disabled={salvando} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </form>
      )}
    </div>
  );
}
