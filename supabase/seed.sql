-- Categorias iniciais
insert into public.categorias (slug, nome, emoji, ordem) values
  ('encanador', 'Encanador', '🔧', 1),
  ('eletricista', 'Eletricista', '⚡', 2),
  ('pintor', 'Pintor', '🎨', 3),
  ('pedreiro', 'Pedreiro', '🧱', 4),
  ('jardineiro', 'Jardineiro', '🌿', 5),
  ('diarista', 'Diarista', '🏠', 6),
  ('marceneiro', 'Marceneiro', '🪚', 7),
  ('ar-condicionado', 'Ar-Condicionado', '❄️', 8),
  ('chaveiro', 'Chaveiro', '🔑', 9),
  ('mecanico', 'Mecânico', '🔩', 10),
  ('tecnologia', 'Tecnologia / TI', '💻', 11),
  ('beleza', 'Beleza & Estética', '💄', 12)
on conflict (slug) do nothing;
