import { createClient } from '@/lib/supabase/server';
import { exigirAdminPagina } from '@/lib/auth/acesso';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import Image from 'next/image';
import { Trash2, Eye, EyeOff, Plus } from 'lucide-react';
import type { Tables, TablesInsert } from '@/types/database';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

type Tutorial = Tables<'tutoriais'>;

const tutorialSchema = z.object({
  titulo: z.string().trim().min(3).max(120),
  descricao: z.string().trim().max(1000).optional(),
  youtube_id: z.string().trim().regex(/^[a-zA-Z0-9_-]{5,20}$/, 'ID do YouTube inválido'),
  categoria: z.string().trim().max(50).optional(),
  ordem: z.coerce.number().int().min(0).max(999).default(0),
});

async function assertAdmin() {
  await exigirAdminPagina('admin', '/admin/tutoriais');
  return createClient();
}

async function criar(formData: FormData) {
  'use server';
  const supabase = await assertAdmin();
  const parsed = tutorialSchema.safeParse({
    titulo: formData.get('titulo'),
    descricao: formData.get('descricao') || undefined,
    youtube_id: formData.get('youtube_id'),
    categoria: formData.get('categoria') || undefined,
    ordem: formData.get('ordem') || 0,
  });
  if (!parsed.success) return;
  const payload: TablesInsert<'tutoriais'> = {
    titulo: parsed.data.titulo,
    descricao: parsed.data.descricao ?? null,
    youtube_id: parsed.data.youtube_id,
    categoria: parsed.data.categoria ?? null,
    ordem: parsed.data.ordem,
    ativo: true,
  };
  await supabase.from('tutoriais').insert(payload);
  revalidatePath('/admin/tutoriais');
  revalidatePath('/treinamento');
}

async function alternarAtivo(id: string, ativo: boolean) {
  'use server';
  const supabase = await assertAdmin();
  await supabase.from('tutoriais').update({ ativo: !ativo }).eq('id', id);
  revalidatePath('/admin/tutoriais');
  revalidatePath('/treinamento');
}

async function excluir(id: string) {
  'use server';
  const supabase = await assertAdmin();
  await supabase.from('tutoriais').delete().eq('id', id);
  revalidatePath('/admin/tutoriais');
  revalidatePath('/treinamento');
}

export default async function AdminTutoriais() {
  const supabase = await assertAdmin();

  const { data: tutoriais } = await supabase
    .from('tutoriais')
    .select('*')
    .order('ordem', { ascending: true });

  const lista = (tutoriais ?? []) as Tutorial[];

  return (
    <>
      <h1 className="text-2xl font-bold text-brand-500">Gerenciar tutoriais</h1>
      <p className="mt-1 text-sm text-gray-600">
        Adicione vídeos do YouTube que aparecem na aba Treinamento dos prestadores.
      </p>

      {/* Formulário de criação */}
      <form
        action={criar}
        className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <label className="text-xs font-bold uppercase text-gray-500">Título *</label>
          <input
            name="titulo"
            required
            minLength={3}
            maxLength={120}
            className="input mt-1 w-full"
            placeholder="Como criar seu anúncio"
          />
        </div>
        <div>
          <label className="text-xs font-bold uppercase text-gray-500">ID do YouTube *</label>
          <input
            name="youtube_id"
            required
            className="input mt-1 w-full"
            placeholder="dQw4w9WgXcQ"
          />
        </div>
        <div>
          <label className="text-xs font-bold uppercase text-gray-500">Categoria</label>
          <input
            name="categoria"
            maxLength={50}
            className="input mt-1 w-full"
            placeholder="Primeiros passos"
          />
        </div>
        <div>
          <label className="text-xs font-bold uppercase text-gray-500">Ordem</label>
          <input
            name="ordem"
            type="number"
            min={0}
            max={999}
            defaultValue={0}
            className="input mt-1 w-full"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-bold uppercase text-gray-500">Descrição</label>
          <textarea
            name="descricao"
            maxLength={1000}
            rows={2}
            className="input mt-1 w-full"
            placeholder="Passo a passo para publicar seu primeiro anúncio."
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="btn-accent inline-flex items-center gap-1.5 text-sm"
          >
            <Plus className="h-4 w-4" /> Adicionar tutorial
          </button>
        </div>
      </form>

      {/* Lista */}
      <div className="mt-6 space-y-3">
        {lista.length === 0 ? (
          <p className="rounded-xl bg-white p-8 text-center text-gray-500 shadow-sm">
            Nenhum tutorial cadastrado.
          </p>
        ) : (
          lista.map((t) => (
            <div
              key={t.id}
              className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
            >
              <div className="aspect-video w-32 flex-shrink-0 overflow-hidden rounded-lg bg-black">
                <Image
                  src={`https://img.youtube.com/vi/${t.youtube_id}/mqdefault.jpg`}
                  alt={t.titulo}
                  width={128}
                  height={72}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      t.ativo
                        ? 'bg-green-100 text-green-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {t.ativo ? 'Ativo' : 'Oculto'}
                  </span>
                  {t.categoria && (
                    <span className="text-xs text-gray-500">{t.categoria}</span>
                  )}
                  <span className="text-xs text-gray-400">#{t.ordem}</span>
                </div>
                <h3 className="mt-1 truncate font-bold text-gray-900">{t.titulo}</h3>
                {t.descricao && (
                  <p className="truncate text-sm text-gray-600">{t.descricao}</p>
                )}
              </div>
              <div className="flex flex-shrink-0 flex-col gap-2">
                <form action={alternarAtivo.bind(null, t.id, t.ativo)}>
                  <button
                    className="flex items-center gap-1 rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-700 hover:bg-gray-200"
                    title={t.ativo ? 'Ocultar' : 'Exibir'}
                  >
                    {t.ativo ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> Ocultar
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" /> Exibir
                      </>
                    )}
                  </button>
                </form>
                <form action={excluir.bind(null, t.id)}>
                  <button className="flex items-center gap-1 rounded-lg bg-red-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-600">
                    <Trash2 className="h-3.5 w-3.5" /> Excluir
                  </button>
                </form>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}
