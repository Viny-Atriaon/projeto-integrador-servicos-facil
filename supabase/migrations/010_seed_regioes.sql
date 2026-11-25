-- =====================================================================
-- Seed de regiões — DF (33 RAs) + capitais + grandes cidades
-- Expansível via painel admin. Coordenadas = centro aproximado.
-- =====================================================================

insert into public.regioes (uf, municipio, regiao, slug, nome_exibicao, latitude, longitude) values
-- ── DF: Regiões Administrativas (exemplo do cliente: Taguatinga) ──
('DF','Brasília','Plano Piloto','plano-piloto-df','Plano Piloto, DF',-15.7939,-47.8828),
('DF','Brasília','Taguatinga','taguatinga-df','Taguatinga, DF',-15.8331,-48.0558),
('DF','Brasília','Ceilândia','ceilandia-df','Ceilândia, DF',-15.8197,-48.1100),
('DF','Brasília','Samambaia','samambaia-df','Samambaia, DF',-15.8750,-48.0867),
('DF','Brasília','Gama','gama-df','Gama, DF',-16.0194,-48.0611),
('DF','Brasília','Águas Claras','aguas-claras-df','Águas Claras, DF',-15.8347,-48.0258),
('DF','Brasília','Guará','guara-df','Guará, DF',-15.8158,-47.9853),
('DF','Brasília','Sobradinho','sobradinho-df','Sobradinho, DF',-15.6533,-47.7861),
('DF','Brasília','Planaltina','planaltina-df','Planaltina, DF',-15.6189,-47.6536),
('DF','Brasília','Recanto das Emas','recanto-das-emas-df','Recanto das Emas, DF',-15.9028,-48.0658),
('DF','Brasília','Santa Maria','santa-maria-df','Santa Maria, DF',-16.0058,-48.0203),
('DF','Brasília','São Sebastião','sao-sebastiao-df','São Sebastião, DF',-15.9000,-47.7833),
('DF','Brasília','Vicente Pires','vicente-pires-df','Vicente Pires, DF',-15.8011,-48.0264),
('DF','Brasília','Riacho Fundo','riacho-fundo-df','Riacho Fundo, DF',-15.8842,-48.0114),
('DF','Brasília','Núcleo Bandeirante','nucleo-bandeirante-df','Núcleo Bandeirante, DF',-15.8697,-47.9697),
('DF','Brasília','Lago Sul','lago-sul-df','Lago Sul, DF',-15.8400,-47.8700),
('DF','Brasília','Lago Norte','lago-norte-df','Lago Norte, DF',-15.7300,-47.8400),
-- ── Capitais ──
('SP','São Paulo',null,'sao-paulo-sp','São Paulo, SP',-23.5505,-46.6333),
('RJ','Rio de Janeiro',null,'rio-de-janeiro-rj','Rio de Janeiro, RJ',-22.9068,-43.1729),
('MG','Belo Horizonte',null,'belo-horizonte-mg','Belo Horizonte, MG',-19.9167,-43.9345),
('MS','Campo Grande',null,'campo-grande-ms','Campo Grande, MS',-20.4697,-54.6201),
('MS','Corumbá',null,'corumba-ms','Corumbá, MS',-19.0094,-57.6539),
('MS','Dourados',null,'dourados-ms','Dourados, MS',-22.2211,-54.8056),
('MS','Três Lagoas',null,'tres-lagoas-ms','Três Lagoas, MS',-20.7849,-51.7007),
('PR','Curitiba',null,'curitiba-pr','Curitiba, PR',-25.4284,-49.2733),
('RS','Porto Alegre',null,'porto-alegre-rs','Porto Alegre, RS',-30.0346,-51.2177),
('BA','Salvador',null,'salvador-ba','Salvador, BA',-12.9714,-38.5014),
('PE','Recife',null,'recife-pe','Recife, PE',-8.0476,-34.8770),
('CE','Fortaleza',null,'fortaleza-ce','Fortaleza, CE',-3.7172,-38.5433),
('GO','Goiânia',null,'goiania-go','Goiânia, GO',-16.6869,-49.2648),
('PA','Belém',null,'belem-pa','Belém, PA',-1.4558,-48.4902),
('AM','Manaus',null,'manaus-am','Manaus, AM',-3.1190,-60.0217),
('SC','Florianópolis',null,'florianopolis-sc','Florianópolis, SC',-27.5954,-48.5480),
('ES','Vitória',null,'vitoria-es','Vitória, ES',-20.3155,-40.3128),
('MT','Cuiabá',null,'cuiaba-mt','Cuiabá, MT',-15.6014,-56.0979),
('RN','Natal',null,'natal-rn','Natal, RN',-5.7945,-35.2110),
('PB','João Pessoa',null,'joao-pessoa-pb','João Pessoa, PB',-7.1195,-34.8450),
('AL','Maceió',null,'maceio-al','Maceió, AL',-9.6498,-35.7089),
('PI','Teresina',null,'teresina-pi','Teresina, PI',-5.0892,-42.8019),
('SE','Aracaju',null,'aracaju-se','Aracaju, SE',-10.9472,-37.0731),
('RO','Porto Velho',null,'porto-velho-ro','Porto Velho, RO',-8.7619,-63.9039),
('TO','Palmas',null,'palmas-to','Palmas, TO',-10.1844,-48.3336),
('AC','Rio Branco',null,'rio-branco-ac','Rio Branco, AC',-9.9747,-67.8100),
('AP','Macapá',null,'macapa-ap','Macapá, AP',0.0349,-51.0694),
('RR','Boa Vista',null,'boa-vista-rr','Boa Vista, RR',2.8235,-60.6758),
('MA','São Luís',null,'sao-luis-ma','São Luís, MA',-2.5391,-44.2829)
on conflict (slug) do nothing;

-- Vincula prestadores existentes de Corumbá à região correspondente
update public.prestadores p
set regiao_id = r.id
from public.regioes r
where r.slug = 'corumba-ms' and p.cidade ilike 'corumb%' and p.regiao_id is null;
