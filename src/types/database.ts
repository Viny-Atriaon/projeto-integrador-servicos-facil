export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      gateway_configs: {
        Row: {
          provider: string
          ativo: boolean
          config_encrypted: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          provider: string
          ativo?: boolean
          config_encrypted?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          provider?: string
          ativo?: boolean
          config_encrypted?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: Database["public"]["Enums"]["audit_action"]
          changes: Json | null
          created_at: string
          id: string
          ip_address: unknown
          record_id: string | null
          table_name: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action: Database["public"]["Enums"]["audit_action"]
          changes?: Json | null
          created_at?: string
          id?: string
          ip_address?: unknown
          record_id?: string | null
          table_name?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: Database["public"]["Enums"]["audit_action"]
          changes?: Json | null
          created_at?: string
          id?: string
          ip_address?: unknown
          record_id?: string | null
          table_name?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assinatura_eventos: {
        Row: {
          assinatura_id: string | null
          dados: Json
          event_id: string
          id: number
          ocorrido_em: string | null
          provider: string
          recebido_em: string
          status_antes: string | null
          status_depois: string | null
          tipo: string
        }
        Insert: {
          assinatura_id?: string | null
          dados?: Json
          event_id: string
          id?: number
          ocorrido_em?: string | null
          provider: string
          recebido_em?: string
          status_antes?: string | null
          status_depois?: string | null
          tipo: string
        }
        Update: {
          assinatura_id?: string | null
          dados?: Json
          event_id?: string
          id?: number
          ocorrido_em?: string | null
          provider?: string
          recebido_em?: string
          status_antes?: string | null
          status_depois?: string | null
          tipo?: string
        }
        Relationships: []
      }
      assinaturas: {
        Row: {
          cancelar_no_fim_do_ciclo: boolean
          carencia_ate: string | null
          em_teste_ate: string | null
          gateway_customer_id: string | null
          metodo: string | null
          proximo_plano_id: string | null
          ultimo_evento_em: string | null
          cancelado_em: string | null
          created_at: string
          cupom_id: string | null
          expira_em: string | null
          external_subscription_id: string | null
          gateway: string | null
          id: string
          inicio_em: string | null
          periodicidade: string
          plano_id: string
          renovacao_em: string | null
          status: string
          updated_at: string
          user_id: string
          valor_pago: number
        }
        Insert: {
          cancelar_no_fim_do_ciclo?: boolean
          carencia_ate?: string | null
          em_teste_ate?: string | null
          gateway_customer_id?: string | null
          metodo?: string | null
          proximo_plano_id?: string | null
          ultimo_evento_em?: string | null
          cancelado_em?: string | null
          created_at?: string
          cupom_id?: string | null
          expira_em?: string | null
          external_subscription_id?: string | null
          gateway?: string | null
          id?: string
          inicio_em?: string | null
          periodicidade?: string
          plano_id: string
          renovacao_em?: string | null
          status?: string
          updated_at?: string
          user_id: string
          valor_pago: number
        }
        Update: {
          cancelar_no_fim_do_ciclo?: boolean
          carencia_ate?: string | null
          em_teste_ate?: string | null
          gateway_customer_id?: string | null
          metodo?: string | null
          proximo_plano_id?: string | null
          ultimo_evento_em?: string | null
          cancelado_em?: string | null
          created_at?: string
          cupom_id?: string | null
          expira_em?: string | null
          external_subscription_id?: string | null
          gateway?: string | null
          id?: string
          inicio_em?: string | null
          periodicidade?: string
          plano_id?: string
          renovacao_em?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          valor_pago?: number
        }
        Relationships: [
          {
            foreignKeyName: "assinaturas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assinaturas_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assinaturas_cupom_id_fkey"
            columns: ["cupom_id"]
            isOneToOne: false
            referencedRelation: "cupons"
            referencedColumns: ["id"]
          },
        ]
      }
      avaliacoes: {
        Row: {
          aprovado: boolean
          avaliador_id: string | null
          comentario: string | null
          created_at: string
          id: string
          ip_hash: string | null
          nome_avaliador: string
          nota: number
          preco_estrelas: number | null
          prestador_id: string
          qualidade_estrelas: number | null
          recomenda: boolean | null
          resposta_em: string | null
          resposta_prestador: string | null
          servico_realizado: string | null
          tempo_resposta_estrelas: number | null
          titulo: string | null
        }
        Insert: {
          aprovado?: boolean
          avaliador_id?: string | null
          comentario?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          nome_avaliador: string
          nota: number
          preco_estrelas?: number | null
          prestador_id: string
          qualidade_estrelas?: number | null
          recomenda?: boolean | null
          resposta_em?: string | null
          resposta_prestador?: string | null
          servico_realizado?: string | null
          tempo_resposta_estrelas?: number | null
          titulo?: string | null
        }
        Update: {
          aprovado?: boolean
          avaliador_id?: string | null
          comentario?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          nome_avaliador?: string
          nota?: number
          preco_estrelas?: number | null
          prestador_id?: string
          qualidade_estrelas?: number | null
          recomenda?: boolean | null
          resposta_em?: string | null
          resposta_prestador?: string | null
          servico_realizado?: string | null
          tempo_resposta_estrelas?: number | null
          titulo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "avaliacoes_avaliador_id_fkey"
            columns: ["avaliador_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avaliacoes_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "prestadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avaliacoes_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "v_prestadores_mapa"
            referencedColumns: ["id"]
          },
        ]
      }
      categorias: {
        Row: {
          ativo: boolean
          created_at: string
          emoji: string | null
          id: string
          nome: string
          ordem: number
          slug: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          emoji?: string | null
          id?: string
          nome: string
          ordem?: number
          slug: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          emoji?: string | null
          id?: string
          nome?: string
          ordem?: number
          slug?: string
        }
        Relationships: []
      }
      clientes_crm: {
        Row: {
          id: string
          prestador_id: string
          nome: string
          email: string | null
          telefone: string | null
          cpf_cnpj: string | null
          endereco: string | null
          cidade: string | null
          estado: string | null
          observacoes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          prestador_id: string
          nome: string
          email?: string | null
          telefone?: string | null
          cpf_cnpj?: string | null
          endereco?: string | null
          cidade?: string | null
          estado?: string | null
          observacoes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          prestador_id?: string
          nome?: string
          email?: string | null
          telefone?: string | null
          cpf_cnpj?: string | null
          endereco?: string | null
          cidade?: string | null
          estado?: string | null
          observacoes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clientes_crm_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      configuracoes: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          chave: string
          valor: Json
        }
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          chave: string
          valor: Json
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          chave?: string
          valor?: Json
        }
        Relationships: []
      }
      cupons: {
        Row: {
          ativo: boolean
          codigo: string
          created_at: string
          descricao: string | null
          id: string
          plano_ids: string[] | null
          tipo_desconto: string
          updated_at: string
          uso_atual: number
          uso_maximo: number | null
          valido_ate: string | null
          valor_desconto: number
        }
        Insert: {
          ativo?: boolean
          codigo: string
          created_at?: string
          descricao?: string | null
          id?: string
          plano_ids?: string[] | null
          tipo_desconto: string
          updated_at?: string
          uso_atual?: number
          uso_maximo?: number | null
          valido_ate?: string | null
          valor_desconto: number
        }
        Update: {
          ativo?: boolean
          codigo?: string
          created_at?: string
          descricao?: string | null
          id?: string
          plano_ids?: string[] | null
          tipo_desconto?: string
          updated_at?: string
          uso_atual?: number
          uso_maximo?: number | null
          valido_ate?: string | null
          valor_desconto?: number
        }
        Relationships: []
      }
      conversas: {
        Row: {
          arquivado_cliente: boolean
          arquivado_prestador: boolean
          cliente_id: string
          cliente_unread: number
          created_at: string
          id: string
          lead_id: string | null
          prestador_id: string
          prestador_unread: number
          ultima_mensagem: string | null
          ultima_mensagem_de: string | null
          ultima_mensagem_em: string | null
        }
        Insert: {
          arquivado_cliente?: boolean
          arquivado_prestador?: boolean
          cliente_id: string
          cliente_unread?: number
          created_at?: string
          id?: string
          lead_id?: string | null
          prestador_id: string
          prestador_unread?: number
          ultima_mensagem?: string | null
          ultima_mensagem_de?: string | null
          ultima_mensagem_em?: string | null
        }
        Update: {
          arquivado_cliente?: boolean
          arquivado_prestador?: boolean
          cliente_id?: string
          cliente_unread?: number
          created_at?: string
          id?: string
          lead_id?: string | null
          prestador_id?: string
          prestador_unread?: number
          ultima_mensagem?: string | null
          ultima_mensagem_de?: string | null
          ultima_mensagem_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversas_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversas_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversas_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "prestadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversas_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "v_prestadores_mapa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversas_ultima_mensagem_de_fkey"
            columns: ["ultima_mensagem_de"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cotacoes: {
        Row: {
          created_at: string
          id: string
          job_id: string
          mensagem: string
          prazo_dias: number
          prestador_id: string
          status: Database["public"]["Enums"]["cotacao_status"]
          valor: number
        }
        Insert: {
          created_at?: string
          id?: string
          job_id: string
          mensagem: string
          prazo_dias: number
          prestador_id: string
          status?: Database["public"]["Enums"]["cotacao_status"]
          valor: number
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string
          mensagem?: string
          prazo_dias?: number
          prestador_id?: string
          status?: Database["public"]["Enums"]["cotacao_status"]
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "cotacoes_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotacoes_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "prestadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotacoes_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "v_prestadores_mapa"
            referencedColumns: ["id"]
          },
        ]
      }
      denuncias: {
        Row: {
          created_at: string
          denunciante_id: string | null
          descricao: string | null
          id: string
          ip_hash: string | null
          motivo: string
          prestador_id: string
          resolvido_em: string | null
          resolvido_por: string | null
          status: Database["public"]["Enums"]["denuncia_status"]
        }
        Insert: {
          created_at?: string
          denunciante_id?: string | null
          descricao?: string | null
          id?: string
          ip_hash?: string | null
          motivo: string
          prestador_id: string
          resolvido_em?: string | null
          resolvido_por?: string | null
          status?: Database["public"]["Enums"]["denuncia_status"]
        }
        Update: {
          created_at?: string
          denunciante_id?: string | null
          descricao?: string | null
          id?: string
          ip_hash?: string | null
          motivo?: string
          prestador_id?: string
          resolvido_em?: string | null
          resolvido_por?: string | null
          status?: Database["public"]["Enums"]["denuncia_status"]
        }
        Relationships: [
          {
            foreignKeyName: "denuncias_denunciante_id_fkey"
            columns: ["denunciante_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "denuncias_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "prestadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "denuncias_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "v_prestadores_mapa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "denuncias_resolvido_por_fkey"
            columns: ["resolvido_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      favoritos: {
        Row: {
          created_at: string
          prestador_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          prestador_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          prestador_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favoritos_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "prestadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favoritos_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "v_prestadores_mapa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favoritos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          categoria_id: string
          cidade: string
          cliente_id: string
          cotacoes_count: number
          created_at: string
          descricao: string
          estado: string
          expira_em: string
          fotos: string[] | null
          id: string
          latitude: number | null
          longitude: number | null
          orcamento_max: number | null
          orcamento_min: number | null
          prazo_dias: number | null
          prestador_escolhido: string | null
          status: Database["public"]["Enums"]["job_status"]
          titulo: string
          updated_at: string
          urgencia: string | null
        }
        Insert: {
          categoria_id: string
          cidade: string
          cliente_id: string
          cotacoes_count?: number
          created_at?: string
          descricao: string
          estado: string
          expira_em?: string
          fotos?: string[] | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          orcamento_max?: number | null
          orcamento_min?: number | null
          prazo_dias?: number | null
          prestador_escolhido?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          titulo: string
          updated_at?: string
          urgencia?: string | null
        }
        Update: {
          categoria_id?: string
          cidade?: string
          cliente_id?: string
          cotacoes_count?: number
          created_at?: string
          descricao?: string
          estado?: string
          expira_em?: string
          fotos?: string[] | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          orcamento_max?: number | null
          orcamento_min?: number | null
          prazo_dias?: number | null
          prestador_escolhido?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          titulo?: string
          updated_at?: string
          urgencia?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jobs_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_prestador_escolhido_fkey"
            columns: ["prestador_escolhido"]
            isOneToOne: false
            referencedRelation: "prestadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_prestador_escolhido_fkey"
            columns: ["prestador_escolhido"]
            isOneToOne: false
            referencedRelation: "v_prestadores_mapa"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          created_at: string
          descricao: string
          email: string | null
          id: string
          ip_hash: string | null
          nome: string
          orcamento_estimado: string | null
          prestador_id: string
          respondido_em: string | null
          status: Database["public"]["Enums"]["lead_status"]
          telefone: string
          urgencia: string | null
          visualizado_em: string | null
        }
        Insert: {
          created_at?: string
          descricao: string
          email?: string | null
          id?: string
          ip_hash?: string | null
          nome: string
          orcamento_estimado?: string | null
          prestador_id: string
          respondido_em?: string | null
          status?: Database["public"]["Enums"]["lead_status"]
          telefone: string
          urgencia?: string | null
          visualizado_em?: string | null
        }
        Update: {
          created_at?: string
          descricao?: string
          email?: string | null
          id?: string
          ip_hash?: string | null
          nome?: string
          orcamento_estimado?: string | null
          prestador_id?: string
          respondido_em?: string | null
          status?: Database["public"]["Enums"]["lead_status"]
          telefone?: string
          urgencia?: string | null
          visualizado_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "prestadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "v_prestadores_mapa"
            referencedColumns: ["id"]
          },
        ]
      }
      lancamentos: {
        Row: {
          categoria: string | null
          cliente_id: string | null
          cliente_nome: string | null
          created_at: string
          descricao: string
          forma: string | null
          id: string
          observacoes: string | null
          ordem_id: string | null
          pago_em: string | null
          prestador_id: string
          status: string
          tipo: string
          updated_at: string
          valor: number
          vencimento: string
        }
        Insert: {
          categoria?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          created_at?: string
          descricao: string
          forma?: string | null
          id?: string
          observacoes?: string | null
          ordem_id?: string | null
          pago_em?: string | null
          prestador_id: string
          status?: string
          tipo: string
          updated_at?: string
          valor: number
          vencimento?: string
        }
        Update: {
          categoria?: string | null
          cliente_id?: string | null
          cliente_nome?: string | null
          created_at?: string
          descricao?: string
          forma?: string | null
          id?: string
          observacoes?: string | null
          ordem_id?: string | null
          pago_em?: string | null
          prestador_id?: string
          status?: string
          tipo?: string
          updated_at?: string
          valor?: number
          vencimento?: string
        }
        Relationships: []
      }
      ordens_servico: {
        Row: {
          cliente_id: string | null
          cliente_nome: string
          cliente_telefone: string | null
          concluida_em: string | null
          created_at: string
          descricao: string | null
          endereco: string | null
          fim_em: string | null
          id: string
          inicio_em: string | null
          lembrete_enviado_em: string | null
          observacoes: string | null
          orcamento_id: string | null
          prestador_id: string
          status: string
          titulo: string
          updated_at: string
          valor: number
        }
        Insert: {
          cliente_id?: string | null
          cliente_nome: string
          cliente_telefone?: string | null
          concluida_em?: string | null
          created_at?: string
          descricao?: string | null
          endereco?: string | null
          fim_em?: string | null
          id?: string
          inicio_em?: string | null
          lembrete_enviado_em?: string | null
          observacoes?: string | null
          orcamento_id?: string | null
          prestador_id: string
          status?: string
          titulo: string
          updated_at?: string
          valor?: number
        }
        Update: {
          cliente_id?: string | null
          cliente_nome?: string
          cliente_telefone?: string | null
          concluida_em?: string | null
          created_at?: string
          descricao?: string | null
          endereco?: string | null
          fim_em?: string | null
          id?: string
          inicio_em?: string | null
          lembrete_enviado_em?: string | null
          observacoes?: string | null
          orcamento_id?: string | null
          prestador_id?: string
          status?: string
          titulo?: string
          updated_at?: string
          valor?: number
        }
        Relationships: []
      }
      whatsapp_conexoes: {
        Row: {
          ativo: boolean
          config_encrypted: string
          created_at: string
          id: string
          modo: string
          numero_exibicao: string | null
          prestador_id: string
          ultimo_evento_em: string | null
          ultimo_teste_em: string | null
          ultimo_teste_ok: boolean | null
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          config_encrypted: string
          created_at?: string
          id?: string
          modo: string
          numero_exibicao?: string | null
          prestador_id: string
          ultimo_evento_em?: string | null
          ultimo_teste_em?: string | null
          ultimo_teste_ok?: boolean | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          config_encrypted?: string
          created_at?: string
          id?: string
          modo?: string
          numero_exibicao?: string | null
          prestador_id?: string
          ultimo_evento_em?: string | null
          ultimo_teste_em?: string | null
          ultimo_teste_ok?: boolean | null
          updated_at?: string
        }
        Relationships: []
      }
      whatsapp_conversas: {
        Row: {
          contato_nome: string | null
          contato_wa: string
          created_at: string
          id: string
          nao_lidas: number
          prestador_id: string
          ultima_entrada_em: string | null
          ultima_mensagem: string | null
          ultima_mensagem_em: string | null
        }
        Insert: {
          contato_nome?: string | null
          contato_wa: string
          created_at?: string
          id?: string
          nao_lidas?: number
          prestador_id: string
          ultima_entrada_em?: string | null
          ultima_mensagem?: string | null
          ultima_mensagem_em?: string | null
        }
        Update: {
          contato_nome?: string | null
          contato_wa?: string
          created_at?: string
          id?: string
          nao_lidas?: number
          prestador_id?: string
          ultima_entrada_em?: string | null
          ultima_mensagem?: string | null
          ultima_mensagem_em?: string | null
        }
        Relationships: []
      }
      whatsapp_mensagens: {
        Row: {
          conversa_id: string
          criada_em: string
          direcao: string
          externo_id: string | null
          id: string
          prestador_id: string
          status: string | null
          texto: string | null
          tipo: string
        }
        Insert: {
          conversa_id: string
          criada_em?: string
          direcao: string
          externo_id?: string | null
          id?: string
          prestador_id: string
          status?: string | null
          texto?: string | null
          tipo?: string
        }
        Update: {
          conversa_id?: string
          criada_em?: string
          direcao?: string
          externo_id?: string | null
          id?: string
          prestador_id?: string
          status?: string | null
          texto?: string | null
          tipo?: string
        }
        Relationships: []
      }
      mensagens_prontas: {
        Row: {
          created_at: string
          id: string
          ordem: number
          prestador_id: string
          situacao: string
          texto: string
          titulo: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          ordem?: number
          prestador_id: string
          situacao?: string
          texto: string
          titulo: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          ordem?: number
          prestador_id?: string
          situacao?: string
          texto?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_prontas_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mensagens: {
        Row: {
          conversa_id: string
          created_at: string
          id: string
          lida: boolean
          remetente_id: string
          texto: string
        }
        Insert: {
          conversa_id: string
          created_at?: string
          id?: string
          lida?: boolean
          remetente_id: string
          texto: string
        }
        Update: {
          conversa_id?: string
          created_at?: string
          id?: string
          lida?: boolean
          remetente_id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_conversa_id_fkey"
            columns: ["conversa_id"]
            isOneToOne: false
            referencedRelation: "conversas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_remetente_id_fkey"
            columns: ["remetente_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      microsites: {
        Row: {
          ativo: boolean
          banner_url: string | null
          cor_destaque: string
          cor_primaria: string
          created_at: string
          depoimentos: Json
          diferenciais: Json
          dominio_personalizado: string | null
          dominio_verificado: boolean
          endereco_completo: string | null
          google_maps_url: string | null
          headline: string | null
          id: string
          latitude: number | null
          logo_fundo_cor: string | null
          logo_url: string | null
          longitude: number | null
          plano: Database["public"]["Enums"]["microsite_plano"]
          prestador_id: string
          servicos_ricos: Json
          sobre: string | null
          subtitulo: string | null
          telefone: string | null
          mensagem_whatsapp: string | null
          tema: Json
          updated_at: string
          videos: Json
          whatsapp: string | null
        }
        Insert: {
          ativo?: boolean
          banner_url?: string | null
          cor_destaque?: string
          cor_primaria?: string
          created_at?: string
          depoimentos?: Json
          diferenciais?: Json
          dominio_personalizado?: string | null
          dominio_verificado?: boolean
          endereco_completo?: string | null
          google_maps_url?: string | null
          headline?: string | null
          id?: string
          latitude?: number | null
          logo_fundo_cor?: string | null
          logo_url?: string | null
          longitude?: number | null
          plano?: Database["public"]["Enums"]["microsite_plano"]
          prestador_id: string
          servicos_ricos?: Json
          sobre?: string | null
          subtitulo?: string | null
          telefone?: string | null
          mensagem_whatsapp?: string | null
          tema?: Json
          updated_at?: string
          videos?: Json
          whatsapp?: string | null
        }
        Update: {
          ativo?: boolean
          banner_url?: string | null
          cor_destaque?: string
          cor_primaria?: string
          created_at?: string
          depoimentos?: Json
          diferenciais?: Json
          dominio_personalizado?: string | null
          dominio_verificado?: boolean
          endereco_completo?: string | null
          google_maps_url?: string | null
          headline?: string | null
          id?: string
          latitude?: number | null
          logo_fundo_cor?: string | null
          logo_url?: string | null
          longitude?: number | null
          plano?: Database["public"]["Enums"]["microsite_plano"]
          prestador_id?: string
          servicos_ricos?: Json
          sobre?: string | null
          subtitulo?: string | null
          telefone?: string | null
          mensagem_whatsapp?: string | null
          tema?: Json
          updated_at?: string
          videos?: Json
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "microsites_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: true
            referencedRelation: "prestadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "microsites_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: true
            referencedRelation: "v_prestadores_mapa"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacoes: {
        Row: {
          created_at: string
          id: string
          lida: boolean
          link: string | null
          mensagem: string | null
          tipo: Database["public"]["Enums"]["notificacao_tipo"]
          titulo: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          lida?: boolean
          link?: string | null
          mensagem?: string | null
          tipo: Database["public"]["Enums"]["notificacao_tipo"]
          titulo: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lida?: boolean
          link?: string | null
          mensagem?: string | null
          tipo?: Database["public"]["Enums"]["notificacao_tipo"]
          titulo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patrocinio_eventos: {
        Row: {
          created_at: string
          id: string
          ip_hash: string | null
          patrocinio_id: string
          referer: string | null
          tipo: string
          user_agent_hash: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          patrocinio_id: string
          referer?: string | null
          tipo: string
          user_agent_hash?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          patrocinio_id?: string
          referer?: string | null
          tipo?: string
          user_agent_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patrocinio_eventos_patrocinio_id_fkey"
            columns: ["patrocinio_id"]
            isOneToOne: false
            referencedRelation: "patrocinios"
            referencedColumns: ["id"]
          },
        ]
      }
      orcamentos: {
        Row: {
          id: string
          prestador_id: string
          cliente_id: string | null
          cliente_nome: string
          cliente_email: string | null
          cliente_telefone: string | null
          numero: string
          status: string
          validade_dias: number
          observacoes: string | null
          condicoes_pagamento: string | null
          desconto_percent: number
          share_token: string | null
          visualizado_em: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          prestador_id: string
          cliente_id?: string | null
          cliente_nome: string
          cliente_email?: string | null
          cliente_telefone?: string | null
          numero: string
          status?: string
          validade_dias?: number
          observacoes?: string | null
          condicoes_pagamento?: string | null
          desconto_percent?: number
          share_token?: string | null
          visualizado_em?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          prestador_id?: string
          cliente_id?: string | null
          cliente_nome?: string
          cliente_email?: string | null
          cliente_telefone?: string | null
          numero?: string
          status?: string
          validade_dias?: number
          observacoes?: string | null
          condicoes_pagamento?: string | null
          desconto_percent?: number
          share_token?: string | null
          visualizado_em?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orcamentos_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      orcamento_itens: {
        Row: {
          id: string
          orcamento_id: string
          servico_catalogo_id: string | null
          descricao: string
          unidade: string
          quantidade: number
          preco_unitario: number
          ordem: number
        }
        Insert: {
          id?: string
          orcamento_id: string
          servico_catalogo_id?: string | null
          descricao: string
          unidade?: string
          quantidade?: number
          preco_unitario: number
          ordem?: number
        }
        Update: {
          id?: string
          orcamento_id?: string
          servico_catalogo_id?: string | null
          descricao?: string
          unidade?: string
          quantidade?: number
          preco_unitario?: number
          ordem?: number
        }
        Relationships: [
          {
            foreignKeyName: "orcamento_itens_orcamento_id_fkey"
            columns: ["orcamento_id"]
            isOneToOne: false
            referencedRelation: "orcamentos"
            referencedColumns: ["id"]
          }
        ]
      }
      patrocinios: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          banner_subtitulo: string | null
          banner_titulo: string | null
          banner_url: string | null
          cliques: number
          contrato_url: string | null
          created_at: string
          data_fim: string
          data_inicio: string
          id: string
          impressoes: number
          link_url: string | null
          metodo_pagamento: string | null
          notas_admin: string | null
          prestador_id: string
          slot_categoria_id: string | null
          slot_cidade: string | null
          slot_regiao_id: string | null
          status: Database["public"]["Enums"]["patrocinio_status"]
          tipo: Database["public"]["Enums"]["patrocinio_tipo"]
          updated_at: string
          valor_pago: number
        }
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          banner_subtitulo?: string | null
          banner_titulo?: string | null
          banner_url?: string | null
          cliques?: number
          contrato_url?: string | null
          created_at?: string
          data_fim: string
          data_inicio: string
          id?: string
          impressoes?: number
          link_url?: string | null
          metodo_pagamento?: string | null
          notas_admin?: string | null
          prestador_id: string
          slot_categoria_id?: string | null
          slot_cidade?: string | null
          slot_regiao_id?: string | null
          status?: Database["public"]["Enums"]["patrocinio_status"]
          tipo: Database["public"]["Enums"]["patrocinio_tipo"]
          updated_at?: string
          valor_pago: number
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          banner_subtitulo?: string | null
          banner_titulo?: string | null
          banner_url?: string | null
          cliques?: number
          contrato_url?: string | null
          created_at?: string
          data_fim?: string
          data_inicio?: string
          id?: string
          impressoes?: number
          link_url?: string | null
          metodo_pagamento?: string | null
          notas_admin?: string | null
          prestador_id?: string
          slot_categoria_id?: string | null
          slot_cidade?: string | null
          slot_regiao_id?: string | null
          status?: Database["public"]["Enums"]["patrocinio_status"]
          tipo?: Database["public"]["Enums"]["patrocinio_tipo"]
          updated_at?: string
          valor_pago?: number
        }
        Relationships: [
          {
            foreignKeyName: "patrocinios_aprovado_por_fkey"
            columns: ["aprovado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patrocinios_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "prestadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patrocinios_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "v_prestadores_mapa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patrocinios_slot_categoria_id_fkey"
            columns: ["slot_categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patrocinios_slot_regiao_id_fkey"
            columns: ["slot_regiao_id"]
            isOneToOne: false
            referencedRelation: "regioes"
            referencedColumns: ["id"]
          },
        ]
      }
      prestador_fotos: {
        Row: {
          created_at: string
          id: string
          legenda: string | null
          ordem: number
          prestador_id: string
          url: string
        }
        Insert: {
          created_at?: string
          id?: string
          legenda?: string | null
          ordem?: number
          prestador_id: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          legenda?: string | null
          ordem?: number
          prestador_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "prestador_fotos_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "prestadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prestador_fotos_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "v_prestadores_mapa"
            referencedColumns: ["id"]
          },
        ]
      }
      prestador_tags: {
        Row: {
          prestador_id: string
          tag: string
        }
        Insert: {
          prestador_id: string
          tag: string
        }
        Update: {
          prestador_id?: string
          tag?: string
        }
        Relationships: [
          {
            foreignKeyName: "prestador_tags_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "prestadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prestador_tags_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "v_prestadores_mapa"
            referencedColumns: ["id"]
          },
        ]
      }
      prestadores: {
        Row: {
          bairros: string[] | null
          categoria_id: string
          cidade: string
          cliques_contato: number
          created_at: string
          deleted_at: string | null
          descricao: string
          destaque: boolean
          destaque_until: string | null
          email_contato: string | null
          endereco_completo: string | null
          estado: string
          fotos: string[] | null
          horario_atendimento: string | null
          id: string
          latitude: number | null
          logo_url: string | null
          longitude: number | null
          nome_exibicao: string
          raio_atendimento_km: number
          regiao_id: string | null
          rotation_score: number
          servicos: string[]
          slug: string
          status: Database["public"]["Enums"]["anuncio_status"]
          telefone: string
          updated_at: string
          user_id: string
          verificacao_aprovada_em: string | null
          verificacao_documento_url: string | null
          verificacao_notas: string | null
          verificacao_solicitada_em: string | null
          verificacao_status: Database["public"]["Enums"]["verificacao_status"]
          visualizacoes: number
          whatsapp: string | null
        }
        Insert: {
          bairros?: string[] | null
          categoria_id: string
          cidade: string
          cliques_contato?: number
          created_at?: string
          deleted_at?: string | null
          descricao: string
          destaque?: boolean
          destaque_until?: string | null
          email_contato?: string | null
          endereco_completo?: string | null
          estado: string
          fotos?: string[] | null
          horario_atendimento?: string | null
          id?: string
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          nome_exibicao: string
          raio_atendimento_km?: number
          regiao_id?: string | null
          rotation_score?: number
          servicos?: string[]
          slug: string
          status?: Database["public"]["Enums"]["anuncio_status"]
          telefone: string
          updated_at?: string
          user_id: string
          verificacao_aprovada_em?: string | null
          verificacao_documento_url?: string | null
          verificacao_notas?: string | null
          verificacao_solicitada_em?: string | null
          verificacao_status?: Database["public"]["Enums"]["verificacao_status"]
          visualizacoes?: number
          whatsapp?: string | null
        }
        Update: {
          bairros?: string[] | null
          categoria_id?: string
          cidade?: string
          cliques_contato?: number
          created_at?: string
          deleted_at?: string | null
          descricao?: string
          destaque?: boolean
          destaque_until?: string | null
          email_contato?: string | null
          endereco_completo?: string | null
          estado?: string
          fotos?: string[] | null
          horario_atendimento?: string | null
          id?: string
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          nome_exibicao?: string
          raio_atendimento_km?: number
          regiao_id?: string | null
          rotation_score?: number
          servicos?: string[]
          slug?: string
          status?: Database["public"]["Enums"]["anuncio_status"]
          telefone?: string
          updated_at?: string
          user_id?: string
          verificacao_aprovada_em?: string | null
          verificacao_documento_url?: string | null
          verificacao_notas?: string | null
          verificacao_solicitada_em?: string | null
          verificacao_status?: Database["public"]["Enums"]["verificacao_status"]
          visualizacoes?: number
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prestadores_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prestadores_regiao_id_fkey"
            columns: ["regiao_id"]
            isOneToOne: false
            referencedRelation: "regioes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prestadores_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      planos: {
        Row: {
          arquivado_em: string | null
          destaque: boolean
          dias_teste: number
          direitos: Json
          padrao_gratis: boolean
          publicado_em: string | null
          status: "rascunho" | "publicado" | "oculto" | "arquivado"
          acessos: Json
          ativo: boolean
          created_at: string
          descricao: string | null
          features: Json
          gateways_ativos: string[]
          id: string
          nome: string
          ordem: number
          slug: string
          updated_at: string
          valor_anual: number | null
          valor_mensal: number
        }
        Insert: {
          arquivado_em?: string | null
          destaque?: boolean
          dias_teste?: number
          direitos?: Json
          padrao_gratis?: boolean
          publicado_em?: string | null
          status?: "rascunho" | "publicado" | "oculto" | "arquivado"
          acessos?: Json
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          features?: Json
          gateways_ativos?: string[]
          id?: string
          nome: string
          ordem?: number
          slug: string
          updated_at?: string
          valor_anual?: number | null
          valor_mensal: number
        }
        Update: {
          arquivado_em?: string | null
          destaque?: boolean
          dias_teste?: number
          direitos?: Json
          padrao_gratis?: boolean
          publicado_em?: string | null
          status?: "rascunho" | "publicado" | "oculto" | "arquivado"
          acessos?: Json
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          features?: Json
          gateways_ativos?: string[]
          id?: string
          nome?: string
          ordem?: number
          slug?: string
          updated_at?: string
          valor_anual?: number | null
          valor_mensal?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          ativo: boolean
          avatar_url: string | null
          cidade: string | null
          created_at: string
          deleted_at: string | null
          email: string
          email_verificado: boolean
          empresa_cnpj: string | null
          empresa_endereco: string | null
          empresa_nome: string | null
          estado: string | null
          failed_login_attempts: number
          id: string
          locked_until: string | null
          logo_proposta_url: string | null
          nome: string
          role: Database["public"]["Enums"]["user_role"]
          telefone: string | null
          two_factor_enabled: boolean
          ultima_atividade: string | null
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          avatar_url?: string | null
          cidade?: string | null
          created_at?: string
          deleted_at?: string | null
          email: string
          email_verificado?: boolean
          empresa_cnpj?: string | null
          empresa_endereco?: string | null
          empresa_nome?: string | null
          estado?: string | null
          failed_login_attempts?: number
          id: string
          locked_until?: string | null
          logo_proposta_url?: string | null
          nome: string
          role?: Database["public"]["Enums"]["user_role"]
          telefone?: string | null
          two_factor_enabled?: boolean
          ultima_atividade?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          avatar_url?: string | null
          cidade?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string
          email_verificado?: boolean
          empresa_cnpj?: string | null
          empresa_endereco?: string | null
          empresa_nome?: string | null
          estado?: string | null
          failed_login_attempts?: number
          id?: string
          locked_until?: string | null
          logo_proposta_url?: string | null
          nome?: string
          role?: Database["public"]["Enums"]["user_role"]
          telefone?: string | null
          two_factor_enabled?: boolean
          ultima_atividade?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      rate_limit_log: {
        Row: {
          action: string
          blocked_until: string | null
          count: number
          created_at: string
          id: string
          identifier: string
          window_start: string
        }
        Insert: {
          action: string
          blocked_until?: string | null
          count?: number
          created_at?: string
          id?: string
          identifier: string
          window_start?: string
        }
        Update: {
          action?: string
          blocked_until?: string | null
          count?: number
          created_at?: string
          id?: string
          identifier?: string
          window_start?: string
        }
        Relationships: []
      }
      regioes: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          latitude: number | null
          longitude: number | null
          municipio: string
          nome_exibicao: string
          regiao: string | null
          slug: string
          uf: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          municipio: string
          nome_exibicao: string
          regiao?: string | null
          slug: string
          uf: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          municipio?: string
          nome_exibicao?: string
          regiao?: string | null
          slug?: string
          uf?: string
        }
        Relationships: []
      }
      transacoes: {
        Row: {
          assinatura_id: string | null
          cancelado_em: string | null
          created_at: string
          descricao: string
          expira_em: string | null
          external_id: string | null
          external_payment_url: string | null
          id: string
          ip_hash: string | null
          metodo: Database["public"]["Enums"]["payment_method"]
          pago_em: string | null
          provider: Database["public"]["Enums"]["payment_provider"]
          referencia_id: string
          referencia_tipo: string
          status: Database["public"]["Enums"]["payment_status"]
          taxa: number
          updated_at: string
          user_agent_hash: string | null
          user_id: string
          valor: number
          valor_liquido: number | null
          webhook_payload: Json | null
          webhook_recebido_em: string | null
        }
        Insert: {
          assinatura_id?: string | null
          cancelado_em?: string | null
          created_at?: string
          descricao: string
          expira_em?: string | null
          external_id?: string | null
          external_payment_url?: string | null
          id?: string
          ip_hash?: string | null
          metodo: Database["public"]["Enums"]["payment_method"]
          pago_em?: string | null
          provider: Database["public"]["Enums"]["payment_provider"]
          referencia_id: string
          referencia_tipo: string
          status?: Database["public"]["Enums"]["payment_status"]
          taxa?: number
          updated_at?: string
          user_agent_hash?: string | null
          user_id: string
          valor: number
          valor_liquido?: number | null
          webhook_payload?: Json | null
          webhook_recebido_em?: string | null
        }
        Update: {
          assinatura_id?: string | null
          cancelado_em?: string | null
          created_at?: string
          descricao?: string
          expira_em?: string | null
          external_id?: string | null
          external_payment_url?: string | null
          id?: string
          ip_hash?: string | null
          metodo?: Database["public"]["Enums"]["payment_method"]
          pago_em?: string | null
          provider?: Database["public"]["Enums"]["payment_provider"]
          referencia_id?: string
          referencia_tipo?: string
          status?: Database["public"]["Enums"]["payment_status"]
          taxa?: number
          updated_at?: string
          user_agent_hash?: string | null
          user_id?: string
          valor?: number
          valor_liquido?: number | null
          webhook_payload?: Json | null
          webhook_recebido_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transacoes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transacoes_assinatura_id_fkey"
            columns: ["assinatura_id"]
            isOneToOne: false
            referencedRelation: "assinaturas"
            referencedColumns: ["id"]
          },
        ]
      }
      servicos_catalogo: {
        Row: {
          id: string
          prestador_id: string
          nome: string
          descricao: string | null
          unidade: string
          preco: number
          ativo: boolean
          created_at: string
        }
        Insert: {
          id?: string
          prestador_id: string
          nome: string
          descricao?: string | null
          unidade?: string
          preco?: number
          ativo?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          prestador_id?: string
          nome?: string
          descricao?: string | null
          unidade?: string
          preco?: number
          ativo?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "servicos_catalogo_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      tutoriais: {
        Row: {
          ativo: boolean
          categoria: string | null
          created_at: string
          descricao: string | null
          id: string
          ordem: number
          titulo: string
          youtube_id: string
        }
        Insert: {
          ativo?: boolean
          categoria?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          ordem?: number
          titulo: string
          youtube_id: string
        }
        Update: {
          ativo?: boolean
          categoria?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          ordem?: number
          titulo?: string
          youtube_id?: string
        }
        Relationships: []
      }
      webhook_events: {
        Row: {
          created_at: string
          erro: string | null
          evento_tipo: string | null
          external_event_id: string | null
          id: string
          payload: Json
          processado: boolean
          processado_em: string | null
          provider: Database["public"]["Enums"]["payment_provider"]
          signature_valid: boolean | null
        }
        Insert: {
          created_at?: string
          erro?: string | null
          evento_tipo?: string | null
          external_event_id?: string | null
          id?: string
          payload: Json
          processado?: boolean
          processado_em?: string | null
          provider: Database["public"]["Enums"]["payment_provider"]
          signature_valid?: boolean | null
        }
        Update: {
          created_at?: string
          erro?: string | null
          evento_tipo?: string | null
          external_event_id?: string | null
          id?: string
          payload?: Json
          processado?: boolean
          processado_em?: string | null
          provider?: Database["public"]["Enums"]["payment_provider"]
          signature_valid?: boolean | null
        }
        Relationships: []
      }
    }
    Views: {
      v_prestador_rating: {
        Row: {
          media_geral: number | null
          media_preco: number | null
          media_qualidade: number | null
          media_tempo_resposta: number | null
          prestador_id: string | null
          total_avaliacoes: number | null
          total_nao_recomenda: number | null
          total_recomenda: number | null
        }
        Relationships: [
          {
            foreignKeyName: "avaliacoes_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "prestadores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avaliacoes_prestador_id_fkey"
            columns: ["prestador_id"]
            isOneToOne: false
            referencedRelation: "v_prestadores_mapa"
            referencedColumns: ["id"]
          },
        ]
      }
      v_prestadores_mapa: {
        Row: {
          categoria_emoji: string | null
          categoria_nome: string | null
          cidade: string | null
          destaque: boolean | null
          estado: string | null
          id: string | null
          latitude: number | null
          longitude: number | null
          nome_exibicao: string | null
          slug: string | null
          verificado: boolean | null
        }
        Relationships: []
      }
    }
    Functions: {
      aplicar_evento_assinatura: {
        Args: { p_assinatura: string; p_provider: string; p_event_id: string; p_tipo: string; p_ocorrido: string; p_periodo_fim?: string | null; p_dados?: Json }
        Returns: string
      }
      rotina_cobranca: { Args: { p_agora?: string }; Returns: Json }
      reservar_cupom: { Args: { p_codigo: string; p_plano: string }; Returns: { id: string; tipo_desconto: string; valor_desconto: number }[] }
      liberar_cupom: { Args: { p_cupom: string }; Returns: undefined }
      proposta_publica: { Args: { p_token: string }; Returns: Json }
      marcar_proposta_vista: { Args: { p_token: string }; Returns: undefined }
      direitos_do_usuario: { Args: { p_user: string }; Returns: Json }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      meus_direitos: { Args: Record<PropertyKey, never>; Returns: Json }
      earth: { Args: never; Returns: number }
      get_banners_regiao: {
        Args: {
          p_categoria_id?: string
          p_regiao_id?: string
          p_tipo: Database["public"]["Enums"]["patrocinio_tipo"]
        }
        Returns: {
          banner_subtitulo: string
          banner_titulo: string
          banner_url: string
          categoria_emoji: string
          categoria_nome: string
          id: string
          link_url: string
          prestador_id: string
          prestador_logo: string
          prestador_nome: string
          prestador_slug: string
        }[]
      }
      get_patrocinio_ativo: {
        Args: {
          p_categoria_id?: string
          p_cidade?: string
          p_tipo: Database["public"]["Enums"]["patrocinio_tipo"]
        }
        Returns: {
          banner_subtitulo: string
          banner_titulo: string
          banner_url: string
          categoria_emoji: string
          categoria_nome: string
          id: string
          link_url: string
          prestador_id: string
          prestador_logo: string
          prestador_nome: string
          prestador_slug: string
        }[]
      }
      incrementar_clique_contato: {
        Args: { p_prestador_id: string }
        Returns: undefined
      }
      incrementar_visualizacao: {
        Args: { p_prestador_id: string }
        Returns: undefined
      }
      is_admin: { Args: never; Returns: boolean }
      listar_prestadores_aleatorio: {
        Args: {
          p_busca?: string
          p_categoria_slug?: string
          p_cidade?: string
          p_limit?: number
          p_offset?: number
        }
        Returns: {
          categoria_emoji: string
          categoria_id: string
          categoria_nome: string
          cidade: string
          descricao: string
          destaque: boolean
          estado: string
          id: string
          is_patrocinado: boolean
          latitude: number
          logo_url: string
          longitude: number
          nome_exibicao: string
          rating: number
          servicos: string[]
          slug: string
          total_avaliacoes: number
          verificado: boolean
          visualizacoes: number
        }[]
      }
      listar_prestadores_geo: {
        Args: {
          p_busca?: string
          p_categoria_slug?: string
          p_limit?: number
          p_municipio?: string
          p_offset?: number
          p_regiao_id?: string
          p_uf?: string
        }
        Returns: {
          categoria_emoji: string
          categoria_id: string
          categoria_nome: string
          cidade: string
          descricao: string
          destaque: boolean
          estado: string
          id: string
          is_patrocinado: boolean
          latitude: number
          logo_url: string
          longitude: number
          nivel_fallback: string
          nome_exibicao: string
          rating: number
          servicos: string[]
          slug: string
          total_avaliacoes: number
          verificado: boolean
          visualizacoes: number
        }[]
      }
      regiao_mais_proxima: {
        Args: { p_lat: number; p_lng: number }
        Returns: {
          distancia_km: number
          id: string
          municipio: string
          nome_exibicao: string
          regiao: string
          slug: string
          uf: string
        }[]
      }
      prestadores_no_raio: {
        Args: {
          p_busca?: string
          p_categoria_slug?: string
          p_lat: number
          p_limit?: number
          p_lng: number
          p_offset?: number
          p_raio_km?: number
        }
        Returns: {
          categoria_emoji: string
          categoria_nome: string
          cidade: string
          descricao: string
          destaque: boolean
          distancia_km: number
          estado: string
          id: string
          is_patrocinado: boolean
          latitude: number
          logo_url: string
          longitude: number
          nome_exibicao: string
          rating: number
          servicos: string[]
          slug: string
          total_avaliacoes: number
          verificado: boolean
          visualizacoes: number
        }[]
      }
      registrar_clique_patrocinio: {
        Args: { p_id: string }
        Returns: undefined
      }
      registrar_impressao_patrocinio: {
        Args: { p_id: string }
        Returns: undefined
      }
      unaccent: { Args: { "": string }; Returns: string }
    }
    Enums: {
      anuncio_status:
        | "rascunho"
        | "pendente"
        | "ativo"
        | "pausado"
        | "bloqueado"
      audit_action:
        | "insert"
        | "update"
        | "delete"
        | "login"
        | "logout"
        | "failed_login"
      cotacao_status: "enviada" | "aceita" | "recusada"
      denuncia_status: "aberta" | "em_analise" | "resolvida" | "descartada"
      job_status:
        | "aberto"
        | "em_negociacao"
        | "fechado"
        | "cancelado"
        | "expirado"
      lead_status:
        | "novo"
        | "visualizado"
        | "respondido"
        | "convertido"
        | "descartado"
      microsite_plano: "nenhum" | "basico" | "premium"
      notificacao_tipo:
        | "nova_mensagem"
        | "novo_lead"
        | "nova_avaliacao"
        | "anuncio_aprovado"
        | "anuncio_bloqueado"
        | "patrocinio_ativo"
        | "patrocinio_expirando"
        | "assinatura_ativa"
      patrocinio_status:
        | "pendente_pagamento"
        | "ativo"
        | "pausado"
        | "expirado"
        | "cancelado"
      patrocinio_tipo:
        | "destaque_premium"
        | "banner_hero"
        | "banner_categoria"
        | "banner_sidebar"
        | "pin_cidade"
        | "boost_7d"
      payment_method: "pix" | "boleto" | "cartao_credito" | "cartao_debito"
      payment_provider: "mercadopago" | "pagarme" | "pagbank" | "stripe" | "paypal"
      payment_status:
        | "pendente"
        | "processando"
        | "pago"
        | "falhou"
        | "cancelado"
        | "estornado"
        | "expirado"
      user_role: "cliente" | "prestador" | "admin"
      verificacao_status:
        | "nao_solicitada"
        | "pendente"
        | "aprovada"
        | "rejeitada"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  storage: {
    Tables: {
      buckets: {
        Row: {
          allowed_mime_types: string[] | null
          avif_autodetection: boolean | null
          created_at: string | null
          file_size_limit: number | null
          id: string
          name: string
          owner: string | null
          owner_id: string | null
          public: boolean | null
          type: Database["storage"]["Enums"]["buckettype"]
          updated_at: string | null
        }
        Insert: {
          allowed_mime_types?: string[] | null
          avif_autodetection?: boolean | null
          created_at?: string | null
          file_size_limit?: number | null
          id: string
          name: string
          owner?: string | null
          owner_id?: string | null
          public?: boolean | null
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string | null
        }
        Update: {
          allowed_mime_types?: string[] | null
          avif_autodetection?: boolean | null
          created_at?: string | null
          file_size_limit?: number | null
          id?: string
          name?: string
          owner?: string | null
          owner_id?: string | null
          public?: boolean | null
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string | null
        }
        Relationships: []
      }
      buckets_analytics: {
        Row: {
          created_at: string
          deleted_at: string | null
          format: string
          id: string
          name: string
          type: Database["storage"]["Enums"]["buckettype"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          format?: string
          id?: string
          name: string
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          format?: string
          id?: string
          name?: string
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string
        }
        Relationships: []
      }
      buckets_vectors: {
        Row: {
          created_at: string
          id: string
          type: Database["storage"]["Enums"]["buckettype"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          id: string
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string
        }
        Relationships: []
      }
      iceberg_namespaces: {
        Row: {
          bucket_name: string
          catalog_id: string
          created_at: string
          id: string
          metadata: Json
          name: string
          updated_at: string
        }
        Insert: {
          bucket_name: string
          catalog_id: string
          created_at?: string
          id?: string
          metadata?: Json
          name: string
          updated_at?: string
        }
        Update: {
          bucket_name?: string
          catalog_id?: string
          created_at?: string
          id?: string
          metadata?: Json
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "iceberg_namespaces_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "buckets_analytics"
            referencedColumns: ["id"]
          },
        ]
      }
      iceberg_tables: {
        Row: {
          bucket_name: string
          catalog_id: string
          created_at: string
          id: string
          location: string
          name: string
          namespace_id: string
          remote_table_id: string | null
          shard_id: string | null
          shard_key: string | null
          updated_at: string
        }
        Insert: {
          bucket_name: string
          catalog_id: string
          created_at?: string
          id?: string
          location: string
          name: string
          namespace_id: string
          remote_table_id?: string | null
          shard_id?: string | null
          shard_key?: string | null
          updated_at?: string
        }
        Update: {
          bucket_name?: string
          catalog_id?: string
          created_at?: string
          id?: string
          location?: string
          name?: string
          namespace_id?: string
          remote_table_id?: string | null
          shard_id?: string | null
          shard_key?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "iceberg_tables_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "buckets_analytics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "iceberg_tables_namespace_id_fkey"
            columns: ["namespace_id"]
            isOneToOne: false
            referencedRelation: "iceberg_namespaces"
            referencedColumns: ["id"]
          },
        ]
      }
      migrations: {
        Row: {
          executed_at: string | null
          hash: string
          id: number
          name: string
        }
        Insert: {
          executed_at?: string | null
          hash: string
          id: number
          name: string
        }
        Update: {
          executed_at?: string | null
          hash?: string
          id?: number
          name?: string
        }
        Relationships: []
      }
      objects: {
        Row: {
          bucket_id: string | null
          created_at: string | null
          id: string
          last_accessed_at: string | null
          metadata: Json | null
          name: string | null
          owner: string | null
          owner_id: string | null
          path_tokens: string[] | null
          updated_at: string | null
          user_metadata: Json | null
          version: string | null
        }
        Insert: {
          bucket_id?: string | null
          created_at?: string | null
          id?: string
          last_accessed_at?: string | null
          metadata?: Json | null
          name?: string | null
          owner?: string | null
          owner_id?: string | null
          path_tokens?: string[] | null
          updated_at?: string | null
          user_metadata?: Json | null
          version?: string | null
        }
        Update: {
          bucket_id?: string | null
          created_at?: string | null
          id?: string
          last_accessed_at?: string | null
          metadata?: Json | null
          name?: string | null
          owner?: string | null
          owner_id?: string | null
          path_tokens?: string[] | null
          updated_at?: string | null
          user_metadata?: Json | null
          version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "objects_bucketId_fkey"
            columns: ["bucket_id"]
            isOneToOne: false
            referencedRelation: "buckets"
            referencedColumns: ["id"]
          },
        ]
      }
      s3_multipart_uploads: {
        Row: {
          bucket_id: string
          created_at: string
          id: string
          in_progress_size: number
          key: string
          metadata: Json | null
          owner_id: string | null
          upload_signature: string
          user_metadata: Json | null
          version: string
        }
        Insert: {
          bucket_id: string
          created_at?: string
          id: string
          in_progress_size?: number
          key: string
          metadata?: Json | null
          owner_id?: string | null
          upload_signature: string
          user_metadata?: Json | null
          version: string
        }
        Update: {
          bucket_id?: string
          created_at?: string
          id?: string
          in_progress_size?: number
          key?: string
          metadata?: Json | null
          owner_id?: string | null
          upload_signature?: string
          user_metadata?: Json | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "s3_multipart_uploads_bucket_id_fkey"
            columns: ["bucket_id"]
            isOneToOne: false
            referencedRelation: "buckets"
            referencedColumns: ["id"]
          },
        ]
      }
      s3_multipart_uploads_parts: {
        Row: {
          bucket_id: string
          created_at: string
          etag: string
          id: string
          key: string
          owner_id: string | null
          part_number: number
          size: number
          upload_id: string
          version: string
        }
        Insert: {
          bucket_id: string
          created_at?: string
          etag: string
          id?: string
          key: string
          owner_id?: string | null
          part_number: number
          size?: number
          upload_id: string
          version: string
        }
        Update: {
          bucket_id?: string
          created_at?: string
          etag?: string
          id?: string
          key?: string
          owner_id?: string | null
          part_number?: number
          size?: number
          upload_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "s3_multipart_uploads_parts_bucket_id_fkey"
            columns: ["bucket_id"]
            isOneToOne: false
            referencedRelation: "buckets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "s3_multipart_uploads_parts_upload_id_fkey"
            columns: ["upload_id"]
            isOneToOne: false
            referencedRelation: "s3_multipart_uploads"
            referencedColumns: ["id"]
          },
        ]
      }
      vector_indexes: {
        Row: {
          bucket_id: string
          created_at: string
          data_type: string
          dimension: number
          distance_metric: string
          id: string
          metadata_configuration: Json | null
          name: string
          updated_at: string
        }
        Insert: {
          bucket_id: string
          created_at?: string
          data_type: string
          dimension: number
          distance_metric: string
          id?: string
          metadata_configuration?: Json | null
          name: string
          updated_at?: string
        }
        Update: {
          bucket_id?: string
          created_at?: string
          data_type?: string
          dimension?: number
          distance_metric?: string
          id?: string
          metadata_configuration?: Json | null
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vector_indexes_bucket_id_fkey"
            columns: ["bucket_id"]
            isOneToOne: false
            referencedRelation: "buckets_vectors"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      allow_any_operation: {
        Args: { expected_operations: string[] }
        Returns: boolean
      }
      allow_only_operation: {
        Args: { expected_operation: string }
        Returns: boolean
      }
      can_insert_object: {
        Args: { bucketid: string; metadata: Json; name: string; owner: string }
        Returns: undefined
      }
      extension: { Args: { name: string }; Returns: string }
      filename: { Args: { name: string }; Returns: string }
      foldername: { Args: { name: string }; Returns: string[] }
      get_common_prefix: {
        Args: { p_delimiter: string; p_key: string; p_prefix: string }
        Returns: string
      }
      get_size_by_bucket: {
        Args: never
        Returns: {
          bucket_id: string
          size: number
        }[]
      }
      list_multipart_uploads_with_delimiter: {
        Args: {
          bucket_id: string
          delimiter_param: string
          max_keys?: number
          next_key_token?: string
          next_upload_token?: string
          prefix_param: string
        }
        Returns: {
          created_at: string
          id: string
          key: string
        }[]
      }
      list_objects_with_delimiter: {
        Args: {
          _bucket_id: string
          delimiter_param: string
          max_keys?: number
          next_token?: string
          prefix_param: string
          sort_order?: string
          start_after?: string
        }
        Returns: {
          created_at: string
          id: string
          last_accessed_at: string
          metadata: Json
          name: string
          updated_at: string
        }[]
      }
      operation: { Args: never; Returns: string }
      search: {
        Args: {
          bucketname: string
          levels?: number
          limits?: number
          offsets?: number
          prefix: string
          search?: string
          sortcolumn?: string
          sortorder?: string
        }
        Returns: {
          created_at: string
          id: string
          last_accessed_at: string
          metadata: Json
          name: string
          updated_at: string
        }[]
      }
      search_by_timestamp: {
        Args: {
          p_bucket_id: string
          p_level: number
          p_limit: number
          p_prefix: string
          p_sort_column: string
          p_sort_column_after: string
          p_sort_order: string
          p_start_after: string
        }
        Returns: {
          created_at: string
          id: string
          key: string
          last_accessed_at: string
          metadata: Json
          name: string
          updated_at: string
        }[]
      }
      search_v2: {
        Args: {
          bucket_name: string
          levels?: number
          limits?: number
          prefix: string
          sort_column?: string
          sort_column_after?: string
          sort_order?: string
          start_after?: string
        }
        Returns: {
          created_at: string
          id: string
          key: string
          last_accessed_at: string
          metadata: Json
          name: string
          updated_at: string
        }[]
      }
    }
    Enums: {
      buckettype: "STANDARD" | "ANALYTICS" | "VECTOR"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      anuncio_status: ["rascunho", "pendente", "ativo", "pausado", "bloqueado"],
      audit_action: [
        "insert",
        "update",
        "delete",
        "login",
        "logout",
        "failed_login",
      ],
      cotacao_status: ["enviada", "aceita", "recusada"],
      denuncia_status: ["aberta", "em_analise", "resolvida", "descartada"],
      job_status: [
        "aberto",
        "em_negociacao",
        "fechado",
        "cancelado",
        "expirado",
      ],
      lead_status: [
        "novo",
        "visualizado",
        "respondido",
        "convertido",
        "descartado",
      ],
      microsite_plano: ["nenhum", "basico", "premium"],
      notificacao_tipo: [
        "nova_mensagem",
        "novo_lead",
        "nova_avaliacao",
        "anuncio_aprovado",
        "anuncio_bloqueado",
        "patrocinio_ativo",
        "patrocinio_expirando",
        "assinatura_ativa",
      ],
      patrocinio_status: [
        "pendente_pagamento",
        "ativo",
        "pausado",
        "expirado",
        "cancelado",
      ],
      patrocinio_tipo: [
        "destaque_premium",
        "banner_hero",
        "banner_categoria",
        "banner_sidebar",
        "pin_cidade",
        "boost_7d",
      ],
      payment_method: ["pix", "boleto", "cartao_credito", "cartao_debito"],
      payment_provider: ["mercadopago", "pagarme", "pagbank", "stripe", "paypal"],
      payment_status: [
        "pendente",
        "processando",
        "pago",
        "falhou",
        "cancelado",
        "estornado",
        "expirado",
      ],
      user_role: ["cliente", "prestador", "admin"],
      verificacao_status: [
        "nao_solicitada",
        "pendente",
        "aprovada",
        "rejeitada",
      ],
    },
  },
  storage: {
    Enums: {
      buckettype: ["STANDARD", "ANALYTICS", "VECTOR"],
    },
  },
} as const

