import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { TrendingUp, Eye, MessageSquare, Star, Users, BarChart3 } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AnalyticsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // Métricas do prestador
  const { data: prestadores } = await supabase
    .from('prestadores')
    .select('id, nome_exibicao, visualizacoes, cliques_contato, created_at')
    .eq('user_id', user.id)
    .is('deleted_at', null);

  const prestadorIds = (prestadores ?? []).map((p) => p.id);

  const [{ count: leadsTotal }, { count: leadsSemana }, { data: avaliacoes }, { count: conversasAtivas }] =
    await Promise.all([
      supabase.from('leads').select('*', { count: 'exact', head: true }).in('prestador_id', prestadorIds),
      supabase
        .from('leads').select('*', { count: 'exact', head: true })
        .in('prestador_id', prestadorIds)
        .gte('created_at', new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()),
      supabase
        .from('avaliacoes')
        .select('nota')
        .in('prestador_id', prestadorIds)
        .eq('aprovado', true),
      supabase
        .from('conversas')
        .select('*', { count: 'exact', head: true })
        .in('prestador_id', prestadorIds),
    ]);

  const totalViews = (prestadores ?? []).reduce((s, p) => s + p.visualizacoes, 0);
  const totalClicks = (prestadores ?? []).reduce((s, p) => s + p.cliques_contato, 0);
  const taxaConversao = totalViews > 0 ? ((totalClicks / totalViews) * 100).toFixed(1) : '0';

  const mediaRating =
    avaliacoes && avaliacoes.length > 0
      ? (avaliacoes.reduce((s, a) => s + a.nota, 0) / avaliacoes.length).toFixed(1)
      : '—';

  const COLOR_ICON_CLASS: Record<string, string> = {
    blue: 'text-blue-500',
    green: 'text-green-500',
    fuchsia: 'text-fuchsia-500',
    amber: 'text-amber-500',
    yellow: 'text-yellow-500',
    pink: 'text-pink-500',
  };

  const cards = [
    { icon: Eye, label: 'Visualizações totais', value: totalViews, color: 'blue' },
    { icon: MessageSquare, label: 'Cliques em contato', value: totalClicks, color: 'green' },
    { icon: TrendingUp, label: 'Taxa de conversão', value: `${taxaConversao}%`, color: 'fuchsia' },
    { icon: Users, label: 'Conversas', value: conversasAtivas ?? 0, color: 'amber' },
    { icon: Star, label: 'Média de avaliações', value: mediaRating, color: 'yellow' },
    { icon: BarChart3, label: 'Leads (7 dias)', value: leadsSemana ?? 0, color: 'pink' },
  ];

  return (
    <>
      <h1 className="flex items-center gap-2 text-2xl font-bold text-brand-500">
        <BarChart3 className="h-6 w-6" /> Analytics
      </h1>
      <p className="mt-1 text-sm text-gray-600">Veja o desempenho dos seus anúncios em tempo real.</p>

      {/* Cards de métricas */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
            <c.icon className={`h-6 w-6 ${COLOR_ICON_CLASS[c.color] ?? 'text-gray-500'}`} />
            <p className="mt-3 text-xs font-bold uppercase tracking-wider text-gray-500">{c.label}</p>
            <p className="mt-1 text-3xl font-extrabold text-brand-500">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Performance por anúncio */}
      <div className="mt-8 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-gray-900">Performance por anúncio</h2>
        <p className="text-xs text-gray-500">Comparativo entre seus anúncios.</p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wider text-gray-500">
                <th className="pb-2">Anúncio</th>
                <th className="pb-2">Views</th>
                <th className="pb-2">Contatos</th>
                <th className="pb-2">Conversão</th>
              </tr>
            </thead>
            <tbody>
              {(prestadores ?? []).map((p) => {
                const conv = p.visualizacoes > 0 ? ((p.cliques_contato / p.visualizacoes) * 100).toFixed(1) : '0';
                return (
                  <tr key={p.id} className="border-b border-gray-50">
                    <td className="py-3 font-semibold">{p.nome_exibicao}</td>
                    <td className="py-3">{p.visualizacoes}</td>
                    <td className="py-3">{p.cliques_contato}</td>
                    <td className="py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        Number(conv) > 5 ? 'bg-green-100 text-green-700' :
                        Number(conv) > 2 ? 'bg-yellow-100 text-yellow-700' :
                        'bg-red-100 text-red-700'
                      }`}>{conv}%</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dicas */}
      <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
        <p className="text-sm font-bold text-amber-900">💡 Dicas para melhorar:</p>
        <ul className="mt-2 space-y-1 text-xs text-amber-800">
          <li>• Adicione fotos do seu trabalho para aumentar a conversão</li>
          <li>• Peça avaliações aos clientes satisfeitos</li>
          <li>• Considere um patrocínio para alcançar mais pessoas</li>
          <li>• Solicite o selo Verificado para gerar confiança</li>
        </ul>
      </div>
    </>
  );
}
