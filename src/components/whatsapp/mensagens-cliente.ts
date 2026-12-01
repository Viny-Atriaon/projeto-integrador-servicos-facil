/**
 * Mensagens prontas no navegador (F15): busca uma vez por aba e cai nos modelos padrão quando o
 * prestador ainda não criou nenhuma (ou a busca falhar).
 */
import { MODELOS_PADRAO, type Situacao } from '@/lib/whatsapp/mensagens';

export type ItemMensagem = { titulo: string; situacao: string; texto: string };

let cache: Promise<ItemMensagem[]> | null = null;

export function carregarMensagens(): Promise<ItemMensagem[]> {
  cache ??= fetch('/api/mensagens-prontas')
    .then((r) => (r.ok ? r.json() : { mensagens: [] }))
    .then((j: { mensagens?: ItemMensagem[] }) => (j.mensagens?.length ? j.mensagens : MODELOS_PADRAO))
    .catch(() => {
      cache = null;
      return MODELOS_PADRAO;
    });
  return cache;
}

/** Primeira mensagem da situação (preferindo a que usa `{variavel}`); senão o modelo padrão dela. */
export function escolherMensagem(itens: ItemMensagem[], situacao: Situacao, preferirVariavel?: string): ItemMensagem | undefined {
  const da = itens.filter((m) => m.situacao === situacao);
  const comVar = preferirVariavel ? da.find((m) => m.texto.includes(`{${preferirVariavel}}`)) : undefined;
  return comVar ?? da[0] ?? MODELOS_PADRAO.find((m) => m.situacao === situacao);
}
