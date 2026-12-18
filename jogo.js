/* Camada de jogo: níveis, combo, comemoração e som. Só observa a tela; não altera o estudo nem os dados. */
(function () {
  const main = document.getElementById('app'), cab = document.querySelector('header');
  const NIVEIS = [[0, 'Interno'], [200, 'Plantonista'], [600, 'Residente R1'], [1400, 'Residente R2'], [2800, 'Residente R3'], [5000, 'Preceptor'], [9000, 'Chefe do plantão'], [15000, 'Lenda do plantão']];
  const ler = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  const placar = document.createElement('div');
  placar.id = 'placar'; placar.hidden = true;
  placar.innerHTML = '<span class="nv"></span><div><small><span></span><span></span></small><div class="xp"><i></i></div></div><span class="cb"></span>';
  cab.insertBefore(placar, cab.querySelector('.ecg'));

  let mudo = ler('jogo-mudo') === '1';
  const som = document.createElement('button');
  som.id = 'som'; som.className = 'btn ghost';
  const pintaSom = () => { som.textContent = mudo ? '🔇' : '🔊'; som.setAttribute('aria-label', mudo ? 'Ligar os sons do jogo' : 'Desligar os sons do jogo'); };
  som.onclick = () => { mudo = !mudo; gravar('jogo-mudo', mudo ? '1' : '0'); pintaSom(); if (!mudo) toca([660, 880]); };
  pintaSom(); cab.insertBefore(som, document.getElementById('thm'));

  let ac;
  function toca(notas, tipo) {
    if (mudo) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      ac.resume();
      notas.forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.085;
        o.type = tipo || 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.2);
      });
    } catch (e) {}
  }

  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const fx = document.createElement('canvas'); fx.id = 'fx'; document.body.appendChild(fx);
  let pecas = [];
  function festa(n) {
    if (calmo.matches) return;
    const x = fx.getContext('2d'), rodando = pecas.length;
    fx.width = innerWidth; fx.height = innerHeight;
    for (let i = 0; i < n; i++) pecas.push({ x: innerWidth / 2, y: innerHeight * 0.45, vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 13 - 3, v: 70, c: ['#35e0b5', '#ffc857', '#ff7a6e', '#6fb7ff'][i % 4], cruz: i % 6 === 0 });
    if (rodando) return;
    (function quadro() {
      x.clearRect(0, 0, fx.width, fx.height);
      pecas = pecas.filter(p => --p.v > 0);
      for (const p of pecas) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.45; x.fillStyle = p.c; x.globalAlpha = Math.min(1, p.v / 20);
        if (p.cruz) { x.fillRect(p.x - 2, p.y - 7, 5, 15); x.fillRect(p.x - 7, p.y - 2, 15, 5); }
        else x.fillRect(p.x, p.y, 7, 10);
      }
      if (pecas.length) requestAnimationFrame(quadro); else x.clearRect(0, 0, fx.width, fx.height);
    })();
  }

  function grito(texto, sub) {
    const d = document.createElement('div');
    d.id = 'grito'; d.setAttribute('role', 'status'); d.textContent = texto;
    if (sub) { const s = document.createElement('small'); s.textContent = sub; d.appendChild(s); }
    document.getElementById('grito')?.remove();
    document.body.appendChild(d); setTimeout(() => d.remove(), 1300);
  }

  let combo = 0, nivel = -1, tela = '', vista = '';
  function atualizar() {
    const txt = document.getElementById('pts').textContent;
    placar.hidden = !txt;
    if (txt) {
      const pts = parseInt(txt, 10) || 0;
      let i = 0; while (i + 1 < NIVEIS.length && pts >= NIVEIS[i + 1][0]) i++;
      const prox = NIVEIS[i + 1], base = NIVEIS[i][0];
      placar.querySelector('.nv').textContent = i + 1;
      const [a, b] = placar.querySelectorAll('small span');
      a.textContent = NIVEIS[i][1]; b.textContent = prox ? pts + ' / ' + prox[0] + ' pts' : pts + ' pts';
      placar.querySelector('.xp i').style.width = (prox ? Math.max(3, (pts - base) / (prox[0] - base) * 100) : 100) + '%';
      if (nivel >= 0 && i > nivel) setTimeout(() => { grito('Subiu de nível!', NIVEIS[i][1]); festa(140); toca([523, 659, 784, 1047]); }, 900);
      nivel = i;
    }
    placar.querySelector('.cb').textContent = combo > 1 ? '🔥 x' + combo : '';

    /* entrada animada só quando a tela muda de verdade */
    const agora = (main.querySelector('.qhead, h1')?.textContent || '') + (document.querySelector('nav .on')?.dataset.tab || '');
    if (agora !== tela) { tela = agora; main.classList.remove('entra'); void main.offsetWidth; main.classList.add('entra'); }

    const fb = main.querySelector('.fb.ok, .fb.no');
    if (!fb) { vista = ''; return; }
    const chave = (main.querySelector('.qhead')?.textContent || '') + (main.querySelector('.qtext')?.textContent.slice(0, 60) || '');
    if (chave === vista) return;
    vista = chave; main.classList.remove('entra');
    if (fb.classList.contains('ok')) {
      combo++;
      grito(combo >= 10 ? 'Imparável!' : combo >= 5 ? 'Plantão perfeito!' : combo >= 3 ? 'Em sequência!' : 'Acertou!', combo > 1 ? combo + ' seguidas' : '');
      festa(Math.min(40 + combo * 12, 140)); toca([523, 659, 784].map(f => f * (1 + Math.min(combo, 8) * 0.04)));
      if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(30);
    } else { combo = 0; toca([220, 165], 'sine'); if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([40, 40, 40]); }
    placar.querySelector('.cb').textContent = combo > 1 ? '🔥 x' + combo : '';
  }

  let marcado = false;
  const agendar = () => { if (marcado) return; marcado = true; queueMicrotask(() => { marcado = false; atualizar(); }); };
  new MutationObserver(agendar).observe(main, { childList: true, subtree: true });
  new MutationObserver(agendar).observe(document.getElementById('pts'), { childList: true, characterData: true, subtree: true });
  atualizar();
})();
