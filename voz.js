/* Voz do Revalida Diário: interpretação de comandos, leitura e reconhecimento pela Web Speech API. */
(function () {
  const LETRA = '(a|b|be|c|ce|se|d|de|e)';
  const INDICE = { a: 0, b: 1, be: 1, c: 2, ce: 2, se: 2, d: 3, de: 3, e: 4 };
  const VERBO = '(?:le|ler|leia|repete|repetir|repita)';

  const normalizar = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[.,!?;:"'-]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:por favor|entao|agora) /, '').replace(/ por favor$/, '');

  /* A frase inteira precisa ser um comando. Conversa ou ruído em volta não executa nada. */
  const REGRAS = [
    ['parar', /^(?:para|pare|parar|pausa|pausar|silencio)(?: a leitura)?$/],
    ['sair', /^(?:sair|sai|fechar|fecha)$/],
    ['lerAlts', new RegExp('^(?:' + VERBO + '(?: de novo)?(?: as)? )?alternativas(?: de novo)?$')],
    ['ler', new RegExp('^' + VERBO + '(?: de novo| novamente)?(?:(?: a| o)? (?:pergunta|questao|enunciado))?(?: de novo| novamente)?$')],
    ['lerAlt', new RegExp('^(?:' + VERBO + '(?: de novo| novamente)?|o que diz)(?: a)?(?: alternativa| letra| opcao)? ' + LETRA + '(?: de novo)?$')],
    ['trocar', new RegExp('^(?:(?:muda|mudar|troca|trocar)(?: a resposta)? (?:para|pra)(?: a)?|nao(?: e)? a)(?: letra| alternativa)? ' + LETRA + '$')],
    ['chute', /^(?:estou chutando|to chutando|chute|chutei|marca chute|marcar chute)$/],
    ['confirmar', /^(?:confirma|confirmar|confirmo|responder|e essa|e essa mesmo)$/],
    ['proxima', /^(?:proxima|proximo|seguinte|avanca|avancar|continua|continuar)(?: questao)?$/],
    ['anterior', /^(?:(?:anterior|volta|voltar)(?: questao)?|questao anterior)$/],
    ['explicar', /^(?:explica|explicar|explique|por que|porque|comentario|(?:le|ler) o comentario)$/],
    ['marcar', new RegExp('^(?:(?:marca|marcar|e|resposta|letra|alternativa|opcao)(?: a)?(?: letra| alternativa)? )?' + LETRA + '$')]
  ];

  function interpretar(texto) {
    const t = normalizar(texto);
    for (const [cmd, re] of REGRAS) {
      const m = t.match(re);
      if (m) return m[1] !== undefined ? { cmd, k: INDICE[m[1]] } : { cmd };
    }
    return null;
  }

  const ehIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const ehFone = rotulo => /(fone|head|airpod|bluetooth|hands-?free|earbud|buds|auricular)/i.test(rotulo || '');

  /* Frases curtas: o Chrome corta falas longas. */
  function pedacos(texto, max = 180) {
    const out = [];
    let atual = '';
    const fecha = () => { if (atual.trim()) out.push(atual.trim()); atual = ''; };
    for (const frase of String(texto).replace(/\s+/g, ' ').match(/(?:[^.;?!]|[.;?!](?!\s|$))+[.;?!]*\s*/g) || [String(texto)]) {
      if ((atual + frase).trim().length <= max) { atual += frase; continue; }
      fecha();
      for (const palavra of frase.split(' ')) {
        if ((atual + ' ' + palavra).trim().length > max && atual.trim()) fecha();
        atual = atual ? atual + ' ' + palavra : palavra;
      }
    }
    fecha();
    return out;
  }

  /* Só para o áudio: o texto na tela continua igual ao do caderno. */
  const FALAS = [[/(\d) ?x ?(\d+) ?mmHg/g, '$1 por $2 milímetros de mercúrio'], [/\bmmHg\b/g, 'milímetros de mercúrio'], [/\bbpm\b/g, 'batimentos por minuto'],
    [/\birpm\b/g, 'incursões por minuto'], [/\bmg\/dL\b/g, 'miligramas por decilitro'], [/\bg\/dL\b/g, 'gramas por decilitro'], [/kg\/m(?:²|2)/g, 'quilos por metro quadrado'],
    [/\bS[pa]t?O(?:₂|2)(?![0-9])/g, 'saturação de oxigênio']];
  const falado = t => FALAS.reduce((s, [de, para]) => s.replace(de, para), String(t));

  /* As vozes "de brincadeira" do iPhone (Eddy, Flo, Grandma...) soam muito mal e ficam de fora. */
  const RUINS = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|albert|zarvox|jester|organ|bells|boing|bubbles|cellos|trinoids|whisper|wobble|bahh|superstar)\b/i;
  function nota(v) {
    const n = v.name + ' ' + (v.voiceURI || '');
    return (/premium/i.test(n) ? 50 : /enhanced|aprimorada|melhorada|natural|neural|siri/i.test(n) ? 40 : /google/i.test(n) ? 30 : /luciana|felipe|francisca|ant[oô]nio/i.test(n) ? 20 : 10)
      + (/pt[-_]BR/i.test(v.lang) ? 5 : 0);
  }
  function vozes() {
    const s = window.speechSynthesis;
    if (!s) return [];
    return s.getVoices().filter(v => /^pt/i.test(v.lang) && !RUINS.test(v.name)).sort((a, b) => nota(b) - nota(a));
  }

  function criarTTS(velocidade, escolhida) {
    const s = window.speechSynthesis;
    if (!s || !window.SpeechSynthesisUtterance) return null;
    let vez = 0, vivo = null;
    const voz = () => { const l = vozes(), id = escolhida && escolhida(); return l.find(x => x.voiceURI === id) || l[0] || null; };
    return {
      async speak(linhas) {
        const minha = ++vez; s.cancel();
        for (const l of linhas) for (const p of pedacos(falado(l.text))) {
          if (minha !== vez) return;
          await new Promise(ok => {
            const u = new SpeechSynthesisUtterance(p);
            u.lang = 'pt-BR'; u.rate = velocidade(); const v = voz(); if (v) u.voice = v;
            u.onend = u.onerror = ok; vivo = u; s.speak(u);
          });
        }
      },
      stop() { vez++; s.cancel(); }
    };
  }

  function criarDIC() {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R || ehIOS()) return null;
    let rec = null, querendo = false, pausado = false, stream = null, ctx = null, quadro = 0;
    const cb = { final: () => {}, partial: () => {}, state: () => {}, nivel: () => {}, entrada: () => {} };
    const d = { fone: false, rotulo: '' };

    async function abrirMicrofone() {
      fecharMicrofone();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const faixa = stream.getAudioTracks()[0];
      d.rotulo = faixa ? faixa.label : ''; d.fone = ehFone(d.rotulo);
      cb.entrada(d);
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC(); const an = ctx.createAnalyser(); an.fftSize = 256; ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.fftSize);
      const medir = () => { an.getByteTimeDomainData(buf); let s = 0; for (const v of buf) s += (v - 128) ** 2; cb.nivel(Math.min(1, Math.sqrt(s / buf.length) / 40)); quadro = requestAnimationFrame(medir); };
      medir();
    }
    function fecharMicrofone() {
      cancelAnimationFrame(quadro);
      if (stream) stream.getTracks().forEach(t => t.stop());
      if (ctx) ctx.close().catch(() => {});
      stream = ctx = null;
    }
    function ligar() {
      const r = new R(); rec = r; r.lang = 'pt-BR'; r.continuous = true; r.interimResults = true;
      r.onresult = e => {
        if (r !== rec) return;
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const x = e.results[i];
          if (x.isFinal) cb.final({ text: x[0].transcript, confidence: x[0].confidence });
          else cb.partial({ text: x[0].transcript });
        }
      };
      r.onerror = e => {
        if (r !== rec) return;
        if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error)) { querendo = false; fecharMicrofone(); cb.state({ state: 'off', reason: e.error }); }
      };
      r.onend = () => { if (r === rec && querendo && !pausado) setTimeout(() => { if (r === rec && querendo && !pausado) ligar(); }, 250); };
      try { r.start(); } catch (e) {}
    }
    function desligar() { const r = rec; rec = null; if (r) try { r.abort(); } catch (e) {} }

    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener)
      navigator.mediaDevices.addEventListener('devicechange', async () => {
        if (!querendo) return;
        desligar();
        try { await abrirMicrofone(); if (!pausado) ligar(); cb.state({ state: 'listening', reason: 'device_changed' }); }
        catch (e) { querendo = false; fecharMicrofone(); cb.state({ state: 'off', reason: 'device_lost' }); }
      });

    return Object.assign(d, {
      web: true,
      onFinal: f => cb.final = f, onPartial: f => cb.partial = f, onState: f => cb.state = f,
      onNivel: f => cb.nivel = f, onEntrada: f => cb.entrada = f,
      async start() {
        try { await abrirMicrofone(); } catch (e) { const erro = new Error('microfone'); erro.code = 'not_granted'; throw erro; }
        querendo = true; pausado = false; ligar(); cb.state({ state: 'listening' });
      },
      async stop() { querendo = false; desligar(); fecharMicrofone(); cb.state({ state: 'off', reason: 'stopped' }); },
      pausar() { if (querendo) { pausado = true; desligar(); } },
      retomar() { if (querendo && pausado) { pausado = false; ligar(); } }
    });
  }

  window.VOZ = { interpretar, normalizar, pedacos, falado, vozes, criarTTS, criarDIC, ehIOS, ehFone };
})();
