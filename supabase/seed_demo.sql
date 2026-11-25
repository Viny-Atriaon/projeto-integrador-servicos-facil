-- =============================================================
-- SEED DE DEMONSTRAÇÃO — ServiçosFácil
-- Prestadores realistas + avaliações + banners patrocinados
-- =============================================================

set session_replication_role = replica;

-- ─── 1. USUÁRIOS AUTH ────────────────────────────────────────
insert into auth.users (id, email, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values
  ('d1000000-0000-0000-0000-000000000001'::uuid, 'joao.encanador@demo.com',   now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"nome":"João Silva"}'),
  ('d1000000-0000-0000-0000-000000000002'::uuid, 'maria.eletricista@demo.com', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"nome":"Maria Fernandes"}'),
  ('d1000000-0000-0000-0000-000000000003'::uuid, 'carlos.pintor@demo.com',    now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"nome":"Carlos Andrade"}'),
  ('d1000000-0000-0000-0000-000000000004'::uuid, 'ana.diarista@demo.com',     now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"nome":"Ana Souza"}'),
  ('d1000000-0000-0000-0000-000000000005'::uuid, 'pedro.ar@demo.com',         now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"nome":"Pedro Costa"}'),
  ('d1000000-0000-0000-0000-000000000006'::uuid, 'lucia.beleza@demo.com',     now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"nome":"Lúcia Rocha"}'),
  ('d1000000-0000-0000-0000-000000000007'::uuid, 'roberto.marce@demo.com',    now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"nome":"Roberto Lima"}'),
  ('d1000000-0000-0000-0000-000000000008'::uuid, 'fernanda.jardin@demo.com',  now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"nome":"Fernanda Dias"}'),
  ('d1000000-0000-0000-0000-000000000009'::uuid, 'paulo.tec@demo.com',        now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"nome":"Paulo Tech"}'),
  ('d1000000-0000-0000-0000-000000000010'::uuid, 'marcos.pedreiro@demo.com',  now(), now(), now(), '{"provider":"email","providers":["email"]}', '{"nome":"Marcos Pereira"}')
on conflict (id) do nothing;

-- ─── 2. PROFILES ─────────────────────────────────────────────
insert into public.profiles (id, email, nome, role, created_at)
values
  ('d1000000-0000-0000-0000-000000000001'::uuid, 'joao.encanador@demo.com',   'João Silva',      'prestador', now()),
  ('d1000000-0000-0000-0000-000000000002'::uuid, 'maria.eletricista@demo.com','Maria Fernandes', 'prestador', now()),
  ('d1000000-0000-0000-0000-000000000003'::uuid, 'carlos.pintor@demo.com',    'Carlos Andrade',  'prestador', now()),
  ('d1000000-0000-0000-0000-000000000004'::uuid, 'ana.diarista@demo.com',     'Ana Souza',       'prestador', now()),
  ('d1000000-0000-0000-0000-000000000005'::uuid, 'pedro.ar@demo.com',         'Pedro Costa',     'prestador', now()),
  ('d1000000-0000-0000-0000-000000000006'::uuid, 'lucia.beleza@demo.com',     'Lúcia Rocha',     'prestador', now()),
  ('d1000000-0000-0000-0000-000000000007'::uuid, 'roberto.marce@demo.com',    'Roberto Lima',    'prestador', now()),
  ('d1000000-0000-0000-0000-000000000008'::uuid, 'fernanda.jardin@demo.com',  'Fernanda Dias',   'prestador', now()),
  ('d1000000-0000-0000-0000-000000000009'::uuid, 'paulo.tec@demo.com',        'Paulo Tech',      'prestador', now()),
  ('d1000000-0000-0000-0000-000000000010'::uuid, 'marcos.pedreiro@demo.com',  'Marcos Pereira',  'prestador', now())
on conflict (id) do nothing;

-- ─── 3. PRESTADORES ──────────────────────────────────────────
insert into public.prestadores (
  id, user_id, categoria_id, nome_exibicao, slug, descricao,
  servicos, telefone, whatsapp, cidade, estado,
  status, verificacao_status, destaque, visualizacoes, created_at
)
values
  -- 1. Encanador (verificado + destaque)
  ('e1000000-0000-0000-0000-000000000001'::uuid,
   'd1000000-0000-0000-0000-000000000001'::uuid,
   (select id from public.categorias where slug = 'encanador'),
   'João Silva Encanamentos', 'joao-silva-encanamentos',
   'Encanador com mais de 15 anos de experiência em residências e comércio. Especializado em consertos de vazamentos, instalação de aquecedores e reformas completas de banheiro. Atendo com rapidez e garantia em todos os serviços.',
   array['Conserto de vazamentos','Instalação de aquecedor','Reforma de banheiro','Desentupimento','Troca de canos'],
   '6799991001', '6799991001', 'Taguatinga', 'DF',
   'ativo', 'aprovada', true, 1842, now()),

  -- 2. Eletricista (verificado)
  ('e1000000-0000-0000-0000-000000000002'::uuid,
   'd1000000-0000-0000-0000-000000000002'::uuid,
   (select id from public.categorias where slug = 'eletricista'),
   'Maria Fernandes Elétrica', 'maria-fernandes-eletrica',
   'Eletricista certificada pelo CREA, atuando há 10 anos no DF. Realizo instalações elétricas, troca de disjuntores, laudos para seguro e projetos elétricos residenciais. Trabalho com material de qualidade e prazo garantido.',
   array['Instalação elétrica','Troca de disjuntores','Laudo elétrico','Quadro de distribuição','Iluminação LED'],
   '6199992002', '6199992002', 'Ceilândia', 'DF',
   'ativo', 'aprovada', false, 967, now()),

  -- 3. Pintor (destaque)
  ('e1000000-0000-0000-0000-000000000003'::uuid,
   'd1000000-0000-0000-0000-000000000003'::uuid,
   (select id from public.categorias where slug = 'pintor'),
   'Carlos Andrade Pinturas', 'carlos-andrade-pinturas',
   'Pintor profissional com 12 anos de experiência. Especializado em pinturas internas e externas, texturas, efeitos decorativos e grafismo. Uso tintas de primeira linha e entrego com acabamento impecável.',
   array['Pintura interna','Pintura externa','Textura','Massa corrida','Efeitos decorativos'],
   '6299993003', '6299993003', 'Gama', 'DF',
   'ativo', 'pendente', true, 754, now()),

  -- 4. Diarista (verificado)
  ('e1000000-0000-0000-0000-000000000004'::uuid,
   'd1000000-0000-0000-0000-000000000004'::uuid,
   (select id from public.categorias where slug = 'diarista'),
   'Ana Souza Limpeza', 'ana-souza-limpeza',
   'Diarista com 8 anos de experiência em limpeza residencial e comercial. Trabalho com produtos de qualidade e atenção aos detalhes. Tenho referências e disponibilidade nos finais de semana.',
   array['Limpeza residencial','Limpeza comercial','Organização','Limpeza pós-obra','Passadeira'],
   '6199994004', '6199994004', 'Brasília', 'DF',
   'ativo', 'aprovada', false, 1233, now()),

  -- 5. Ar-condicionado (verificado + destaque)
  ('e1000000-0000-0000-0000-000000000005'::uuid,
   'd1000000-0000-0000-0000-000000000005'::uuid,
   (select id from public.categorias where slug = 'ar-condicionado'),
   'Pedro Costa Climatização', 'pedro-costa-climatizacao',
   'Técnico em refrigeração com certificação, atuando há 9 anos. Instalação, manutenção e limpeza de ar-condicionado de todas as marcas. Emito nota fiscal e ofereço garantia de 6 meses nos serviços.',
   array['Instalação de ar-condicionado','Manutenção preventiva','Limpeza de filtros','Recarga de gás','Desinstalação'],
   '6199995005', '6199995005', 'Samambaia', 'DF',
   'ativo', 'aprovada', true, 2104, now()),

  -- 6. Beleza (verificado)
  ('e1000000-0000-0000-0000-000000000006'::uuid,
   'd1000000-0000-0000-0000-000000000006'::uuid,
   (select id from public.categorias where slug = 'beleza'),
   'Lúcia Rocha Beauty', 'lucia-rocha-beauty',
   'Profissional de beleza com 7 anos de experiência. Atendo em domicílio com todo o conforto. Especializada em corte, coloração, hidratação e tratamentos capilares.',
   array['Corte feminino','Coloração','Hidratação','Escova progressiva','Manicure e pedicure'],
   '6199996006', '6199996006', 'Águas Claras', 'DF',
   'ativo', 'aprovada', false, 612, now()),

  -- 7. Marceneiro
  ('e1000000-0000-0000-0000-000000000007'::uuid,
   'd1000000-0000-0000-0000-000000000007'::uuid,
   (select id from public.categorias where slug = 'marceneiro'),
   'Roberto Lima Marcenaria', 'roberto-lima-marcenaria',
   'Marceneiro com 20 anos de ofício. Fabrico e instalo móveis planejados sob medida para cozinha, quarto, sala e escritório. Trabalho com MDF e madeira maciça com acabamento premium.',
   array['Móveis planejados','Armários sob medida','Cozinhas planejadas','Reformas de móveis','Bancadas'],
   '6199997007', '6199997007', 'Vicente Pires', 'DF',
   'ativo', 'pendente', false, 445, now()),

  -- 8. Jardineiro (verificado)
  ('e1000000-0000-0000-0000-000000000008'::uuid,
   'd1000000-0000-0000-0000-000000000008'::uuid,
   (select id from public.categorias where slug = 'jardineiro'),
   'Fernanda Dias Jardins', 'fernanda-dias-jardins',
   'Paisagista e jardineira com formação técnica. Projeto, implanto e mantenho jardins residenciais e corporativos. Atendo quinzenalmente ou mensalmente com contrato de manutenção.',
   array['Paisagismo','Manutenção de jardins','Poda de árvores','Instalação de irrigação','Gramado'],
   '6199998008', '6199998008', 'Lago Sul', 'DF',
   'ativo', 'aprovada', false, 389, now()),

  -- 9. TI (verificado)
  ('e1000000-0000-0000-0000-000000000009'::uuid,
   'd1000000-0000-0000-0000-000000000009'::uuid,
   (select id from public.categorias where slug = 'tecnologia'),
   'Paulo Tech Soluções', 'paulo-tech-solucoes',
   'Técnico em informática com 11 anos de experiência. Formatação, manutenção, redes, câmeras de segurança e suporte remoto. Atendo empresas e residências com rapidez e preço justo.',
   array['Formatação de computadores','Redes Wi-Fi','Câmeras de segurança','Suporte remoto','Recuperação de dados'],
   '6199999009', '6199999009', 'Asa Norte', 'DF',
   'ativo', 'aprovada', false, 728, now()),

  -- 10. Pedreiro (destaque)
  ('e1000000-0000-0000-0000-000000000010'::uuid,
   'd1000000-0000-0000-0000-000000000010'::uuid,
   (select id from public.categorias where slug = 'pedreiro'),
   'Marcos Pereira Construções', 'marcos-pereira-construcoes',
   'Pedreiro e mestre de obras com 18 anos de experiência em reformas residenciais e comerciais. Faço desde pequenos reparos até reformas completas. Pontual, organizado e com garantia.',
   array['Reformas em geral','Revestimentos','Alvenaria','Impermeabilização','Reboco'],
   '6199990010', '6199990010', 'Taguatinga', 'DF',
   'ativo', 'pendente', true, 921, now())
on conflict (id) do nothing;

-- ─── 4. AVALIAÇÕES ───────────────────────────────────────────
insert into public.avaliacoes (
  prestador_id, nome_avaliador, nota, titulo, comentario,
  servico_realizado, recomenda, aprovado, created_at
)
values
  -- João Encanador (5+5+4 = média 4.7)
  ('e1000000-0000-0000-0000-000000000001'::uuid, 'Ricardo M.', 5, 'Excelente profissional!',
   'João resolveu o vazamento rapidinho, muito competente e preço justo.',
   'Conserto de vazamento', true, true, now() - interval '2 days'),
  ('e1000000-0000-0000-0000-000000000001'::uuid, 'Carla R.', 5, 'Super recomendo',
   'Atendimento impecável, chegou no horário e deixou tudo limpo.',
   'Instalação de aquecedor', true, true, now() - interval '7 days'),
  ('e1000000-0000-0000-0000-000000000001'::uuid, 'Sônia B.', 4, 'Muito bom',
   'Fez a reforma do banheiro com qualidade, pequeno atraso mas resolveu tudo.',
   'Reforma de banheiro', true, true, now() - interval '15 days'),

  -- Maria Eletricista (5+5 = média 5.0)
  ('e1000000-0000-0000-0000-000000000002'::uuid, 'Fernando L.', 5, 'Profissional incrível',
   'Maria fez o projeto elétrico completo da minha casa. Nota 10!',
   'Instalação elétrica', true, true, now() - interval '3 days'),
  ('e1000000-0000-0000-0000-000000000002'::uuid, 'Juliana S.', 5, 'Ótima eletricista',
   'Resolveu o curto-circuito rapidamente e identificou outros problemas.',
   'Quadro de distribuição', true, true, now() - interval '10 days'),

  -- Carlos Pintor (5+4 = média 4.5)
  ('e1000000-0000-0000-0000-000000000003'::uuid, 'Amanda C.', 5, 'Acabamento perfeito',
   'Carlos pintou toda a minha casa, ficou lindo! Muito caprichoso.',
   'Pintura interna', true, true, now() - interval '4 days'),
  ('e1000000-0000-0000-0000-000000000003'::uuid, 'Bruno F.', 4, 'Boa textura',
   'Fez textura na sala, ficou bonito. Demorou um pouco mais que o previsto.',
   'Textura', true, true, now() - interval '20 days'),

  -- Ana Diarista (5+5+5 = média 5.0)
  ('e1000000-0000-0000-0000-000000000004'::uuid, 'Patrícia M.', 5, 'Impecável!',
   'Ana é muito caprichosa e dedicada. Minha casa fica brilhando.',
   'Limpeza residencial', true, true, now() - interval '1 days'),
  ('e1000000-0000-0000-0000-000000000004'::uuid, 'Daniela T.', 5, 'Super organizada',
   'Além de limpar muito bem, ainda organizou os armários.',
   'Organização', true, true, now() - interval '8 days'),
  ('e1000000-0000-0000-0000-000000000004'::uuid, 'Renata V.', 5, 'A melhor diarista',
   'Já são 2 anos contratando a Ana, nunca decepcionou.',
   'Limpeza residencial', true, true, now() - interval '30 days'),

  -- Pedro Ar (5+5 = média 5.0)
  ('e1000000-0000-0000-0000-000000000005'::uuid, 'Gustavo P.', 5, 'Rápido e eficiente',
   'Pedro instalou o ar em menos de 1h e deixou tudo certinho.',
   'Instalação de ar-condicionado', true, true, now() - interval '2 days'),
  ('e1000000-0000-0000-0000-000000000005'::uuid, 'Viviane M.', 5, 'Manutenção top',
   'Faz a manutenção dos meus ares há 3 anos, sempre pontual.',
   'Manutenção preventiva', true, true, now() - interval '14 days'),

  -- Lúcia Beleza (5)
  ('e1000000-0000-0000-0000-000000000006'::uuid, 'Isabela N.', 5, 'Amei o resultado!',
   'Lúcia fez uma coloração incrível, ficou exatamente como eu queria.',
   'Coloração', true, true, now() - interval '5 days'),

  -- Marcos Pedreiro (5+4 = média 4.5)
  ('e1000000-0000-0000-0000-000000000010'::uuid, 'Edson K.', 5, 'Reforma impecável',
   'Marcos reformou minha cozinha e ficou maravilhosa. Cumpriu o prazo.',
   'Reformas em geral', true, true, now() - interval '6 days'),
  ('e1000000-0000-0000-0000-000000000010'::uuid, 'Clarice R.', 4, 'Bom trabalho',
   'Fez o revestimento do banheiro muito bem. Recomendo.',
   'Revestimentos', true, true, now() - interval '22 days')
on conflict do nothing;

-- ─── 5. PATROCINIOS ──────────────────────────────────────────

-- Banner Hero #1 — João Encanador
insert into public.patrocinios (
  id, prestador_id, tipo,
  banner_titulo, banner_subtitulo, link_url,
  status, data_inicio, data_fim,
  valor_pago, impressoes, cliques
) values (
  'b1000000-0000-0000-0000-000000000001'::uuid,
  'e1000000-0000-0000-0000-000000000001'::uuid,
  'banner_hero',
  '🔧 Encanador em Taguatinga — Atendimento em até 1h',
  'Vazamentos, aquecedores, reformas de banheiro. 15 anos de experiência. Orçamento grátis!',
  '/prestador/joao-silva-encanamentos',
  'ativo',
  current_date - 5,
  current_date + 25,
  97.90, 1247, 83
) on conflict (id) do nothing;

-- Banner Hero #2 — Pedro Ar-condicionado
insert into public.patrocinios (
  id, prestador_id, tipo,
  banner_titulo, banner_subtitulo, link_url,
  status, data_inicio, data_fim,
  valor_pago, impressoes, cliques
) values (
  'b1000000-0000-0000-0000-000000000002'::uuid,
  'e1000000-0000-0000-0000-000000000005'::uuid,
  'banner_hero',
  '❄️ Ar-condicionado instalado hoje mesmo',
  'Instalação, manutenção e recarga de gás. Nota fiscal e 6 meses de garantia. Todo o DF.',
  '/prestador/pedro-costa-climatizacao',
  'ativo',
  current_date - 3,
  current_date + 27,
  97.90, 892, 61
) on conflict (id) do nothing;

-- Banner Sidebar — Maria Eletricista
insert into public.patrocinios (
  id, prestador_id, tipo,
  banner_titulo, banner_subtitulo, link_url,
  status, data_inicio, data_fim,
  valor_pago, impressoes, cliques
) values (
  'b1000000-0000-0000-0000-000000000003'::uuid,
  'e1000000-0000-0000-0000-000000000002'::uuid,
  'banner_sidebar',
  'Eletricista certificada — CREA',
  'Instalações, laudos e projetos elétricos. Ceilândia e região.',
  '/prestador/maria-fernandes-eletrica',
  'ativo',
  current_date - 2,
  current_date + 28,
  49.90, 445, 29
) on conflict (id) do nothing;

-- Reabilita triggers
set session_replication_role = default;

select 'Seed de demonstração inserido com sucesso! ' ||
       (select count(*)::text from public.prestadores where id::text like 'e1%') ||
       ' prestadores, ' ||
       (select count(*)::text from public.avaliacoes) ||
       ' avaliações, ' ||
       (select count(*)::text from public.patrocinios where id::text like 'b1%') ||
       ' banners.' as resultado;
