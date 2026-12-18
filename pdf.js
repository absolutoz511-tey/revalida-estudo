/* Relatório em PDF feito no próprio aparelho: A4 timbrado, fonte Century, texto justificado.
   A fonte vem de fonte_relatorio.js e o timbrado de timbrado.js (ver ferramentas/gerar_timbrado.py). */
(function () {
  const ANSI = { '€': 128, '–': 150, '—': 151, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '…': 133 };
  const TROCA = { '≥': '>=', '≤': '<=', '₀': '0', '₁': '1', '₂': '2', '₃': '3', '→': '->', '›': '>', '·': '–' };
  const bytes = t => [...String(t).replace(/[≥≤₀₁₂₃→›·]/g, c => TROCA[c])].map(c => ANSI[c] || (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63));
  const literal = t => bytes(t).map(b => b === 40 || b === 41 || b === 92 ? '\\' + String.fromCharCode(b) : b < 32 || b > 126 ? '\\' + b.toString(8).padStart(3, '0') : String.fromCharCode(b)).join('');

  /* Folha A4 em pontos. Cabeçalho, texto, tabelas e rodapé usam a mesma régua: ESQ e DIR. */
  const LARG = 595, ALT = 842, ESQ = 62, DIR = 533, UTIL = DIR - ESQ;
  const CAB_TOPO = ALT - 30, CAB_ALT = UTIL * 356 / 1932, ROD_BASE = 36, ROD_ALT = UTIL * 128 / 1932;
  const INICIO = CAB_TOPO - CAB_ALT - 30, FIM = ROD_BASE + ROD_ALT + 28;
  const VERDE = '0.043 0.431 0.373', TINTA = '0.09 0.13 0.13', CINZA = '0.36 0.41 0.40';
  const NEGRITO = 0.16; // folga por letra no negrito (a Century do Windows não tem arquivo de negrito)

  function medir(t, s, b) {
    const f = window.FONTE_PDF;
    let w = 0, n = 0;
    for (const c of bytes(t)) { w += f ? f.larguras[c - 32] || 500 : c === 32 ? 250 : 500; n++; }
    return w * s / 1000 + (b ? n * NEGRITO : 0);
  }

  /* "texto com **negrito**" vira lista de palavras */
  function palavras(texto, tudoNegrito) {
    const out = [];
    let b = false;
    for (const parte of String(texto).split('**')) {
      const colado = parte && !/^\s/.test(parte) && out.length && !out[out.length - 1].espaco;
      parte.split(/\s+/).filter(Boolean).forEach((p, i) => {
        if (i === 0 && colado) out[out.length - 1].pedacos.push({ t: p, b: b || tudoNegrito });
        else out.push({ pedacos: [{ t: p, b: b || tudoNegrito }] });
      });
      if (out.length) out[out.length - 1].espaco = /\s$/.test(parte) || !parte;
      b = !b;
    }
    return out;
  }
  const largura = (p, s) => p.pedacos.reduce((a, x) => a + medir(x.t, s, x.b), 0);

  function linhas(texto, s, max, negrito) {
    const out = [];
    let atual = [], w = 0;
    const esp = medir(' ', s);
    for (const p of palavras(texto, negrito)) {
      const lp = largura(p, s);
      if (atual.length && w + esp + lp > max) { out.push({ ps: atual, w }); atual = []; w = 0; }
      w += (atual.length ? esp : 0) + lp;
      atual.push(p);
    }
    if (atual.length) out.push({ ps: atual, w });
    return out;
  }

  /* Escreve uma linha; justificar = encosta nas duas margens. */
  function escrever(ops, ln, x, y, s, max, justificar, cor) {
    const vaos = ln.ps.length - 1;
    const extra = justificar && vaos > 0 ? (max - ln.w) / vaos : 0;
    const corridas = [];
    ln.ps.forEach((p, i) => p.pedacos.forEach((x2, j) => {
      const espaco = j === p.pedacos.length - 1 && i < vaos ? ' ' : '';
      const ult = corridas[corridas.length - 1];
      if (ult && ult.b === x2.b) ult.t += x2.t + espaco;
      else corridas.push({ t: x2.t + espaco, b: x2.b });
    }));
    let px = x;
    for (const c of corridas) {
      ops.push(`BT /F1 ${s} Tf ${cor} rg ${cor} RG ${c.b ? '2 Tr 0.32 w ' + NEGRITO + ' Tc' : '0 Tr 0 Tc'} ${extra.toFixed(3)} Tw ${px.toFixed(2)} ${y.toFixed(2)} Td (${literal(c.t)}) Tj ET`);
      px += medir(c.t, s, c.b) + extra * (c.t.split(' ').length - 1);
    }
  }

  const ponto = t => String(t).trim().replace(/[\s.;,:]+$/, '') + ';';

  /* blocos: {k:'titulo'|'secao'|'p'|'campo'|'topico'|'tabela'|'nota', t, cab, linhas, col} */
  function diagramar(blocos) {
    const paginas = [[]];
    let y = INICIO;
    const ops = () => paginas[paginas.length - 1];
    const nova = () => { paginas.push([]); y = INICIO; };
    const cabe = h => { if (y - h < FIM) nova(); };
    const texto = (t, o) => {
      const s = o.s || 10.5, passo = s * (o.passo || 1.5), recuo = o.recuo || 0, max = UTIL - recuo;
      const ls = linhas(t, s, max, o.b);
      ls.forEach((ln, i) => {
        cabe(passo);
        y -= passo;
        if (i === 0 && o.marca) ops().push(`${VERDE} rg ${(ESQ + 3).toFixed(2)} ${(y + s * 0.24).toFixed(2)} 3.4 3.4 re f`);
        const centro = o.centro ? (max - ln.w) / 2 : 0;
        escrever(ops(), ln, ESQ + recuo + centro, y, s, max, o.justo && i < ls.length - 1, o.cor || TINTA);
      });
    };
    for (const bl of blocos) {
      if (bl.k === 'titulo') {
        texto(bl.t, { s: 15, b: true, centro: true, cor: VERDE });
        y -= 8;
      } else if (bl.k === 'secao') {
        cabe(70);
        y -= 12;
        texto(bl.t, { s: 12, b: true, cor: VERDE });
        y -= 5;
        ops().push(`${VERDE} RG 0.8 w ${ESQ} ${y.toFixed(2)} m ${DIR} ${y.toFixed(2)} l S`);
        y -= 3;
      } else if (bl.k === 'campo') {
        texto(bl.t, {});
      } else if (bl.k === 'topico') {
        texto(ponto(bl.t), { recuo: 18, marca: true, justo: true });
        y -= 3;
      } else if (bl.k === 'tabela') {
        const col = bl.col; // larguras em fração da régua; a soma é 1
        const linha = (cel, i, cabecalho) => {
          const h = 18;
          cabe(h);
          y -= h;
          if (cabecalho) ops().push(`${VERDE} rg ${ESQ} ${y.toFixed(2)} ${UTIL} ${h} re f`);
          else if (i % 2) ops().push(`0.93 0.96 0.955 rg ${ESQ} ${y.toFixed(2)} ${UTIL} ${h} re f`);
          let x = ESQ;
          cel.forEach((c, j) => {
            const w = col[j] * UTIL, s = 9.5;
            const ln = linhas(c, s, 9999, cabecalho)[0];
            if (ln) escrever(ops(), ln, j === 0 || j === cel.length - 1 ? x + 6 : x + w - 8 - ln.w, y + 5.6, s, w, false, cabecalho ? '1 1 1' : TINTA);
            x += w;
          });
        };
        y -= 6;
        cabe(18 * 3);
        linha(bl.cab, 0, true);
        bl.linhas.forEach((l, i) => linha(l, i, false));
        ops().push(`${VERDE} RG 0.8 w ${ESQ} ${y.toFixed(2)} m ${DIR} ${y.toFixed(2)} l S`);
        y -= 5;
      } else if (bl.k === 'nota') {
        y -= 14;
        texto(bl.t, { s: 8.5, justo: true, cor: CINZA, passo: 1.45 });
      } else {
        texto(bl.t, { justo: true });
        y -= 4;
      }
    }
    return paginas;
  }

  function gerar(blocos) {
    const t = window.TIMBRADO, f = window.FONTE_PDF;
    const obj = [];
    const novo = corpo => { obj.push(corpo); return obj.length; };
    const fluxo = (dic, dados) => novo(`<< ${dic} /Length ${dados.length} >>\nstream\n${dados}\nendstream`);
    novo('<< /Type /Catalog /Pages 2 0 R >>');
    novo('');
    let fonte;
    if (f) {
      const arq = fluxo(`/Filter /FlateDecode /Length1 ${f.tamanho}`, atob(f.b64));
      const desc = novo(`<< /Type /FontDescriptor /FontName /RVLDAA+${f.nome} /Flags 34 /FontBBox [${f.caixa.join(' ')}] /ItalicAngle 0 /Ascent ${f.sobe} /Descent ${f.desce} /CapHeight ${f.maiuscula} /StemV 80 /FontFile2 ${arq} 0 R >>`);
      fonte = novo(`<< /Type /Font /Subtype /TrueType /BaseFont /RVLDAA+${f.nome} /FirstChar 32 /LastChar 255 /Widths [${f.larguras.join(' ')}] /Encoding /WinAnsiEncoding /FontDescriptor ${desc} 0 R >>`);
    } else fonte = novo('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>');
    const xo = {};
    if (t) for (const n of ['cab', 'rod', 'marca']) xo[n] = fluxo(`/Type /XObject /Subtype /Image /Width ${t[n].w} /Height ${t[n].h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, atob(t[n].b64));
    const desenhar = (n, x, y, w, h) => `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /${n} Do Q`;
    const paginas = diagramar(blocos);
    const filhas = paginas.map((conteudo, i) => {
      const pre = [], pos = [];
      if (t) {
        pre.push(desenhar('marca', (LARG - 270) / 2, 230, 270, 270 * t.marca.h / t.marca.w));
        pre.push(desenhar('cab', ESQ, CAB_TOPO - CAB_ALT, UTIL, CAB_ALT));
        pos.push(desenhar('rod', ESQ, ROD_BASE, UTIL, ROD_ALT));
      }
      const num = linhas('Revalida Diário · página ' + (i + 1) + ' de ' + paginas.length, 8.5, UTIL)[0];
      escrever(pos, num, DIR - num.w - 10, ROD_BASE + ROD_ALT / 2 - 3, 8.5, UTIL, false, t ? '1 1 1' : CINZA);
      const c = fluxo('', pre.concat(conteudo, pos).join('\n'));
      const imgs = Object.entries(xo).map(([n, id]) => `/${n} ${id} 0 R`).join(' ');
      return novo(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LARG} ${ALT}] /Resources << /Font << /F1 ${fonte} 0 R >> /XObject << ${imgs} >> >> /Contents ${c} 0 R >>`);
    });
    obj[1] = `<< /Type /Pages /Kids [${filhas.map(n => n + ' 0 R').join(' ')}] /Count ${filhas.length} >>`;
    // cada caractere do texto abaixo é um byte do arquivo
    let pdf = '%PDF-1.5\n%\xe2\xe3\xcf\xd3\n';
    const onde = obj.map((o, i) => { const p = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
    const xref = pdf.length;
    pdf += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n` + onde.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('');
    pdf += `trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return pdf;
  }

  async function baixar(nome, blocos) {
    const blob = new Blob([Uint8Array.from(gerar(blocos), c => c.charCodeAt(0))], { type: 'application/pdf' });
    if (window.claude && window.claude.use) { // dentro do Claude o arquivo é entregue pelo visualizador
      const d = await window.claude.use('downloads').catch(() => null);
      if (d) { await d.save({ filename: nome, data: blob }).catch(() => {}); return; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  window.PDF = { gerar, baixar };
})();
