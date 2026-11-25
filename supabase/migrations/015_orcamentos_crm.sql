-- ============================================================
-- 015 — Sistema de Orçamentos + Mini CRM
-- ============================================================

-- Logo da proposta no perfil
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS logo_proposta_url TEXT,
  ADD COLUMN IF NOT EXISTS empresa_nome TEXT,
  ADD COLUMN IF NOT EXISTS empresa_cnpj TEXT,
  ADD COLUMN IF NOT EXISTS empresa_endereco TEXT;

-- ── CLIENTES (CRM) ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.clientes_crm (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prestador_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nome          TEXT NOT NULL CHECK (char_length(nome) BETWEEN 2 AND 120),
  email         TEXT CHECK (email ~* '^[^@]+@[^@]+\.[^@]+$'),
  telefone      TEXT CHECK (char_length(telefone) <= 20),
  cpf_cnpj      TEXT CHECK (char_length(cpf_cnpj) <= 20),
  endereco      TEXT CHECK (char_length(endereco) <= 200),
  cidade        TEXT CHECK (char_length(cidade) <= 80),
  estado        CHAR(2),
  observacoes   TEXT CHECK (char_length(observacoes) <= 1000),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── CATÁLOGO DE SERVIÇOS ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.servicos_catalogo (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prestador_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nome          TEXT NOT NULL CHECK (char_length(nome) BETWEEN 2 AND 120),
  descricao     TEXT CHECK (char_length(descricao) <= 500),
  unidade       TEXT NOT NULL DEFAULT 'un' CHECK (unidade IN ('un','hr','m²','m³','km','diária','semana','mês','kg','l','pacote','serviço')),
  preco         NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (preco >= 0),
  ativo         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── ORÇAMENTOS ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.orcamentos (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prestador_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  cliente_id          UUID REFERENCES public.clientes_crm(id) ON DELETE SET NULL,
  cliente_nome        TEXT NOT NULL CHECK (char_length(cliente_nome) BETWEEN 2 AND 120),
  cliente_email       TEXT CHECK (cliente_email ~* '^[^@]+@[^@]+\.[^@]+$'),
  cliente_telefone    TEXT CHECK (char_length(cliente_telefone) <= 20),
  numero              TEXT NOT NULL,
  status              TEXT NOT NULL DEFAULT 'rascunho'
                        CHECK (status IN ('rascunho','enviado','em_negociacao','fechado','cancelado')),
  validade_dias       INTEGER NOT NULL DEFAULT 30 CHECK (validade_dias BETWEEN 1 AND 365),
  observacoes         TEXT CHECK (char_length(observacoes) <= 2000),
  condicoes_pagamento TEXT CHECK (char_length(condicoes_pagamento) <= 500),
  desconto_percent    NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (desconto_percent BETWEEN 0 AND 100),
  share_token         TEXT UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  visualizado_em      TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (prestador_id, numero)
);

-- ── ITENS DO ORÇAMENTO ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.orcamento_itens (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  orcamento_id         UUID NOT NULL REFERENCES public.orcamentos(id) ON DELETE CASCADE,
  servico_catalogo_id  UUID REFERENCES public.servicos_catalogo(id) ON DELETE SET NULL,
  descricao            TEXT NOT NULL CHECK (char_length(descricao) BETWEEN 2 AND 200),
  unidade              TEXT NOT NULL DEFAULT 'un',
  quantidade           NUMERIC(10,3) NOT NULL DEFAULT 1 CHECK (quantidade > 0),
  preco_unitario       NUMERIC(10,2) NOT NULL CHECK (preco_unitario >= 0),
  ordem                INTEGER NOT NULL DEFAULT 0
);

-- ── ÍNDICES ──────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_clientes_prestador ON public.clientes_crm (prestador_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clientes_nome ON public.clientes_crm (prestador_id, lower(nome));
CREATE INDEX IF NOT EXISTS idx_servicos_prestador ON public.servicos_catalogo (prestador_id, ativo);
CREATE INDEX IF NOT EXISTS idx_orcamentos_prestador ON public.orcamentos (prestador_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orcamentos_status ON public.orcamentos (prestador_id, status);
CREATE INDEX IF NOT EXISTS idx_orcamentos_token ON public.orcamentos (share_token) WHERE share_token IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orcamento_itens_orcamento ON public.orcamento_itens (orcamento_id, ordem);

-- ── UPDATED_AT TRIGGERS ──────────────────────────────────────
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS trg_clientes_crm_updated_at ON public.clientes_crm;
CREATE TRIGGER trg_clientes_crm_updated_at
  BEFORE UPDATE ON public.clientes_crm
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_orcamentos_updated_at ON public.orcamentos;
CREATE TRIGGER trg_orcamentos_updated_at
  BEFORE UPDATE ON public.orcamentos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ── RLS ──────────────────────────────────────────────────────
ALTER TABLE public.clientes_crm    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.servicos_catalogo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orcamentos      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orcamento_itens ENABLE ROW LEVEL SECURITY;

-- clientes_crm: só o dono acessa
CREATE POLICY "clientes_owner" ON public.clientes_crm
  FOR ALL USING (prestador_id = auth.uid());

-- servicos_catalogo: só o dono acessa
CREATE POLICY "servicos_owner" ON public.servicos_catalogo
  FOR ALL USING (prestador_id = auth.uid());

-- orcamentos: dono tem acesso total
CREATE POLICY "orcamentos_owner" ON public.orcamentos
  FOR ALL USING (prestador_id = auth.uid());

-- orcamentos: leitura pública via share_token (para /proposta/[token])
CREATE POLICY "orcamentos_share_read" ON public.orcamentos
  FOR SELECT USING (share_token IS NOT NULL);

-- orcamento_itens: acompanha o dono do orçamento
CREATE POLICY "itens_owner" ON public.orcamento_itens
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.orcamentos o
      WHERE o.id = orcamento_id AND o.prestador_id = auth.uid()
    )
  );

-- orcamento_itens: leitura pública via join com orcamento share
CREATE POLICY "itens_share_read" ON public.orcamento_itens
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orcamentos o
      WHERE o.id = orcamento_id AND o.share_token IS NOT NULL
    )
  );

-- ── STORAGE BUCKET: logos-propostas ─────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'logos-propostas',
  'logos-propostas',
  TRUE,
  2097152,  -- 2MB
  ARRAY['image/jpeg','image/png','image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "logos_upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'logos-propostas' AND auth.role() = 'authenticated'
  );

CREATE POLICY "logos_owner_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'logos-propostas' AND auth.uid()::text = split_part(name, '/', 1)
  );

CREATE POLICY "logos_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'logos-propostas');
