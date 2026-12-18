/* Divisão entre grátis e pago. Está DESLIGADA: com ativo:false tudo fica liberado.
   A divisão abaixo é uma sugestão e pode ser trocada à vontade.
   Atenção: este bloqueio roda no aparelho. Cobrança de verdade precisa ser conferida no servidor. */
window.PLANOS = {
  ativo: false,
  gratis: { provas: ['Revalida 2026/2 - Caderno 1'] },       // provas completas liberadas no grátis
  pago: ['simulado', 'voz', 'pdf', 'complementares', 'outrasProvas', 'maisQuestoes']
};
window.bloqueado = function (acao, estado, botao) {
  const P = window.PLANOS;
  if (!P.ativo || (estado && estado.plano === 'pago')) return false;
  const recurso = { gosim: 'simulado', gosimx: 'simulado', simp: 'simulado', leitura: 'voz', ouvir: 'voz', falar: 'voz',
    pdf: 'pdf', compl: 'complementares', extra: 'maisQuestoes' }[acao];
  if (recurso) return P.pago.includes(recurso);
  if (acao === 'qp') return P.pago.includes('outrasProvas') && !P.gratis.provas.includes(botao && botao.dataset.p);
  return false;
};
