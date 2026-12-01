'use client';

/**
 * Gerador de PDF de orçamento — 100% client-side via jsPDF.
 * Não depende de servidor, sem custo extra, funciona offline.
 */

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface OrcamentoParaPDF {
  numero: string;
  created_at: string;
  validade_dias: number;
  status: string;
  cliente_nome: string;
  cliente_email?: string | null;
  cliente_telefone?: string | null;
  observacoes?: string | null;
  condicoes_pagamento?: string | null;
  desconto_percent: number;
  itens: Array<{
    descricao: string;
    unidade: string;
    quantidade: number;
    preco_unitario: number;
  }>;
  prestador: {
    nome: string;
    email?: string | null;
    telefone?: string | null;
    cidade?: string | null;
    estado?: string | null;
    empresa_nome?: string | null;
    empresa_cnpj?: string | null;
    empresa_endereco?: string | null;
    logo_proposta_url?: string | null;
  };
}

function formatBRL(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR');
}

function calcTotais(itens: OrcamentoParaPDF['itens'], descontoPercent: number) {
  const subtotal = itens.reduce((s, i) => s + i.preco_unitario * i.quantidade, 0);
  const desconto = subtotal * (descontoPercent / 100);
  return { subtotal, desconto, total: subtotal - desconto };
}

/** Carrega imagem como base64 para embed no PDF */
async function loadImageAsBase64(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function gerarPDFOrcamento(orc: OrcamentoParaPDF): Promise<void> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  const NAVY   = [26, 60, 94] as [number, number, number];
  const GREEN  = [22, 163, 74] as [number, number, number];
  const GRAY   = [107, 114, 128] as [number, number, number];
  const LGRAY  = [243, 244, 246] as [number, number, number];

  const pageW = doc.internal.pageSize.getWidth();
  let y = 18;

  // ── CABEÇALHO ───────────────────────────────────────────────
  // Fundo azul marinho
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, 40, 'F');

  // Logo (se houver)
  let logoLoaded = false;
  if (orc.prestador.logo_proposta_url) {
    const b64 = await loadImageAsBase64(orc.prestador.logo_proposta_url);
    if (b64) {
      try {
        doc.addImage(b64, 'AUTO', 14, 6, 28, 28);
        logoLoaded = true;
      } catch { /* logo corrompida — ignora */ }
    }
  }

  const textX = logoLoaded ? 48 : 14;

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  const empresa = orc.prestador.empresa_nome || orc.prestador.nome;
  doc.text(empresa, textX, 17);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  const linhas: string[] = [];
  if (orc.prestador.empresa_cnpj)    linhas.push(`CNPJ: ${orc.prestador.empresa_cnpj}`);
  if (orc.prestador.empresa_endereco) linhas.push(orc.prestador.empresa_endereco);
  if (orc.prestador.telefone)        linhas.push(orc.prestador.telefone);
  if (orc.prestador.email)           linhas.push(orc.prestador.email);
  linhas.forEach((l, i) => doc.text(l, textX, 24 + i * 5));

  // Número e data — canto direito
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Orçamento ${orc.numero}`, pageW - 14, 14, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Data: ${formatDate(orc.created_at)}`, pageW - 14, 21, { align: 'right' });
  const validade = new Date(orc.created_at);
  validade.setDate(validade.getDate() + orc.validade_dias);
  doc.text(`Válido até: ${formatDate(validade.toISOString())}`, pageW - 14, 28, { align: 'right' });

  y = 50;

  // ── CLIENTE ──────────────────────────────────────────────────
  doc.setFillColor(...LGRAY);
  doc.rect(14, y - 4, pageW - 28, 28, 'F');

  doc.setTextColor(...NAVY);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('CLIENTE', 18, y + 1);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(50, 50, 50);
  doc.setFontSize(11);
  doc.text(orc.cliente_nome, 18, y + 8);

  doc.setFontSize(8);
  const clienteInfo: string[] = [];
  if (orc.cliente_telefone) clienteInfo.push(`Tel: ${orc.cliente_telefone}`);
  if (orc.cliente_email)    clienteInfo.push(orc.cliente_email);
  doc.text(clienteInfo.join('   '), 18, y + 15);

  y += 36;

  // ── ITENS ────────────────────────────────────────────────────
  const tableBody = orc.itens.map((it) => [
    it.descricao,
    it.unidade,
    it.quantidade.toLocaleString('pt-BR'),
    formatBRL(it.preco_unitario),
    formatBRL(it.preco_unitario * it.quantidade),
  ]);

  autoTable(doc, {
    startY: y,
    head: [['Descrição', 'Un.', 'Qtd.', 'Vlr. Unit.', 'Total']],
    body: tableBody,
    theme: 'striped',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 3 },
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { halign: 'center', cellWidth: 18 },
      2: { halign: 'right',  cellWidth: 18 },
      3: { halign: 'right',  cellWidth: 28 },
      4: { halign: 'right',  cellWidth: 30 },
    },
    margin: { left: 14, right: 14 },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 6;

  // ── TOTAIS ────────────────────────────────────────────────────
  const { subtotal, desconto, total } = calcTotais(orc.itens, orc.desconto_percent);
  const totalW = 80;
  const totalX = pageW - 14 - totalW;

  const addTotalLine = (label: string, value: string, bold = false, color?: [number, number, number]) => {
    doc.setFontSize(9);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setTextColor(...(color ?? ([50, 50, 50] as [number, number, number])));
    doc.text(label, totalX + 2, y);
    doc.text(value, pageW - 16, y, { align: 'right' });
    y += 6;
  };

  doc.setDrawColor(...LGRAY);
  addTotalLine('Subtotal:', formatBRL(subtotal));
  if (desconto > 0) addTotalLine(`Desconto (${orc.desconto_percent}%):`, `- ${formatBRL(desconto)}`, false, GREEN);

  // Linha separadora
  doc.setDrawColor(...NAVY);
  doc.line(totalX, y - 2, pageW - 14, y - 2);

  addTotalLine('TOTAL:', formatBRL(total), true, NAVY);

  y += 4;

  // ── CONDIÇÕES / OBSERVAÇÕES ───────────────────────────────────
  if (orc.condicoes_pagamento) {
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...NAVY);
    doc.text('Condições de pagamento:', 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(50, 50, 50);
    const lines = doc.splitTextToSize(orc.condicoes_pagamento, pageW - 28);
    doc.text(lines, 14, y);
    y += lines.length * 5 + 4;
  }

  if (orc.observacoes) {
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...NAVY);
    doc.text('Observações:', 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(50, 50, 50);
    const lines = doc.splitTextToSize(orc.observacoes, pageW - 28);
    doc.text(lines, 14, y);
    y += lines.length * 5 + 4;
  }

  // ── RODAPÉ ────────────────────────────────────────────────────
  const pageH = doc.internal.pageSize.getHeight();
  doc.setFillColor(...LGRAY);
  doc.rect(0, pageH - 14, pageW, 14, 'F');
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...GRAY);
  doc.text(
    `Este orçamento é válido por ${orc.validade_dias} dias a partir de ${formatDate(orc.created_at)}.`,
    pageW / 2, pageH - 6, { align: 'center' }
  );

  // Download
  doc.save(`orcamento-${orc.numero}.pdf`);
}
