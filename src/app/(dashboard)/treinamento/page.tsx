import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { GraduationCap, Settings } from 'lucide-react';
import type { Tables } from '@/types/database';

export const dynamic = 'force-dynamic';

type Tutorial = Tables<'tutoriais'>;

export default async function TreinamentoPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  const { data: tutoriais } = await supabase
    .from('tutoriais')
    .select('*')
    .eq('ativo', true)
    .order('ordem', { ascending: true });

  const lista = (tutoriais ?? []) as Tutorial[];

  // Agrupa por categoria
  const grupos = lista.reduce<Record<string, Tutorial[]>>((acc, t) => {
    const cat = t.categoria?.trim() || 'Geral';
    (acc[cat] ??= []).push(t);
    return acc;
  }, {});

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-brand-500">
            <GraduationCap className="h-6 w-6" /> Treinamento
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Aprenda a usar a plataforma e venda mais com nossos tutoriais.
          </p>
        </div>
        {profile?.role === 'admin' && (
          <Link
            href="/admin/tutoriais"
            className="btn-outline inline-flex items-center gap-1.5 text-sm"
          >
            <Settings className="h-4 w-4" /> Gerenciar tutoriais
          </Link>
        )}
      </div>

      {lista.length === 0 ? (
        <div className="mt-6 rounded-xl bg-white p-8 text-center shadow-sm">
          <p className="text-gray-500">Nenhum tutorial disponível no momento.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          {Object.entries(grupos).map(([categoria, itens]) => (
            <section key={categoria}>
              <h2 className="mb-3 text-lg font-bold text-gray-800">{categoria}</h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {itens.map((t) => (
                  <article
                    key={t.id}
                    className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm"
                  >
                    <div className="aspect-video w-full bg-black">
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${t.youtube_id}`}
                        title={t.titulo}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="h-full w-full"
                        loading="lazy"
                      />
                    </div>
                    <div className="p-4">
                      <h3 className="font-bold text-gray-900">{t.titulo}</h3>
                      {t.descricao && (
                        <p className="mt-1 text-sm text-gray-600">{t.descricao}</p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
