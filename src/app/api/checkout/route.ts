import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getPaymentGateway, type PaymentProvider, type PaymentMethod } from '@/lib/payments';
import { logger } from '@/lib/logger';
import { z } from 'zod';

const PLANO_TIPOS = [
  'destaque_premium',
  'banner_hero',
  'banner_categoria',
  'banner_sidebar',
  'pin_cidade',
  'boost_7d',
] as const;

const schema = z.object({
  referencia_tipo: z.enum(['patrocinio', 'boost', 'plano_mensal', 'lead_credito']),
  /** id do prestador a ser impulsionado */
  prestador_id: z.string().uuid(),
  /** tipo do plano de patrocínio */
  plano_id: z.enum(PLANO_TIPOS),
  dias: z.number().int().min(1).max(365),
  valor: z.number().positive(),
  descricao: z.string().trim().min(3).max(200),
  provider: z.enum(['mercadopago', 'pagarme', 'pagbank', 'stripe']),
  metodo: z.enum(['pix', 'boleto', 'cartao_credito', 'cartao_debito']),
});

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0]?.message }, { status: 400 });
  }
  const d = parsed.data;

  // Verifica que o prestador pertence ao usuário (segurança)
  const { data: prestador } = await supabase
    .from('prestadores')
    .select('id, categoria_id, cidade')
    .eq('id', d.prestador_id)
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .single();

  if (!prestador) {
    return NextResponse.json({ error: 'Anúncio não encontrado ou sem permissão' }, { status: 403 });
  }

  // Pega dados do user
  const { data: profile } = await supabase
    .from('profiles')
    .select('nome, telefone')
    .eq('id', user.id)
    .single();

  // 1. Cria o patrocínio pendente de pagamento
  const inicio = new Date();
  const fim = new Date();
  fim.setDate(fim.getDate() + d.dias);

  const { data: patrocinio, error: patErr } = await supabase
    .from('patrocinios')
    .insert({
      prestador_id: prestador.id,
      tipo: d.plano_id,
      valor_pago: d.valor,
      data_inicio: inicio.toISOString().slice(0, 10),
      data_fim: fim.toISOString().slice(0, 10),
      status: 'pendente_pagamento',
      slot_categoria_id: d.plano_id === 'banner_categoria' ? prestador.categoria_id : null,
      slot_cidade: d.plano_id === 'pin_cidade' ? prestador.cidade : null,
    })
    .select('id')
    .single();

  if (patErr || !patrocinio) {
    logger.error('[checkout] patrocinio insert failed', { code: patErr?.code, message: patErr?.message });
    return NextResponse.json({ error: 'Erro ao criar patrocínio' }, { status: 500 });
  }

  // 2. Cria a transação referenciando o PATROCÍNIO (não o prestador)
  const { data: tx, error } = await supabase
    .from('transacoes')
    .insert({
      user_id: user.id,
      referencia_tipo: d.referencia_tipo,
      referencia_id: patrocinio.id,
      descricao: d.descricao,
      valor: d.valor,
      provider: d.provider,
      metodo: d.metodo,
    })
    .select()
    .single();

  if (error || !tx) {
    logger.error('[checkout] transacao insert failed', { code: error?.code, message: error?.message });
    // rollback do patrocínio órfão
    await supabase.from('patrocinios').delete().eq('id', patrocinio.id);
    return NextResponse.json({ error: 'Erro ao criar transação' }, { status: 500 });
  }

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

  try {
    const gateway = getPaymentGateway(d.provider as PaymentProvider);
    const result = await gateway.createPayment({
      transactionId: tx.id,
      valor: d.valor,
      descricao: d.descricao,
      metodo: d.metodo as PaymentMethod,
      cliente: {
        id: user.id,
        nome: profile?.nome ?? user.email!.split('@')[0]!,
        email: user.email!,
        telefone: profile?.telefone,
      },
      successUrl: `${baseUrl}/checkout/sucesso?tx=${tx.id}`,
      cancelUrl: `${baseUrl}/checkout/cancelado?tx=${tx.id}`,
      webhookUrl: `${baseUrl}/api/webhooks/${d.provider}`,
    });

    await supabase
      .from('transacoes')
      .update({
        external_id: result.externalId,
        external_payment_url: result.paymentUrl,
      })
      .eq('id', tx.id);

    return NextResponse.json({
      transactionId: tx.id,
      paymentUrl: result.paymentUrl,
      pixCode: result.pixCode,
      pixQrCodeBase64: result.pixQrCodeBase64,
      boletoUrl: result.boletoUrl,
    });
  } catch (err: unknown) {
    logger.error('[checkout] gateway error', { message: err instanceof Error ? err.message : String(err) });
    await supabase.from('transacoes').update({ status: 'falhou' }).eq('id', tx.id);
    const msg = err instanceof Error ? err.message : 'Erro no gateway';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
