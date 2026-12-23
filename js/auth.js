// Truth Pay: conta com e-mail e dados salvos na nuvem (Supabase).
// A chave abaixo é a chave PÚBLICA do projeto: ela pode ficar no site. Quem protege os dados
// são as regras do banco (cada conta só lê e grava a própria carteira).
(function () {
  'use strict';
  const SB_URL = 'https://uadmbwbjhnwbiwlkcsdu.supabase.co';
  const SB_KEY = 'sb_publishable_A9TE2IXqkataTcpts5P2Vw_ZL1oQPfM';
  const SITE = location.origin + location.pathname.replace(/index\.html$/, '');
  const K_DADOS = 'truthpay-v1', K_DONO = 'truthpay-dono', K_JA = 'truthpay-ja-entrou', K_PEND = 'truthpay-pendente', K_EMAIL = 'truthpay-email';
  const LIMITE = 1900000; // caracteres; o banco aceita até 2 MB

  const sb = window.supabase.createClient(SB_URL, SB_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce', storageKey: 'truthpay-sessao' }
  });

  let usuario = null, pronto = false, timer = null, pendente = false, salvando = false, versao = 0, versaoNuvem = null, offline = false;
  const ls = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
    del: k => { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- estilos da tela de entrada ----------
  const css = document.createElement('style');
  css.textContent = `
#tp-entrada{position:fixed;inset:0;z-index:200;background:var(--bg);color:var(--ink);display:grid;grid-template-columns:minmax(320px,.9fr) 1.1fr;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;font-family:var(--sans)}
body.t-dark #tp-entrada .lado{border-right:1px solid var(--line)}
#tp-entrada .lado{background:#000412;color:#fff;padding:48px 56px;display:flex;flex-direction:column;justify-content:space-between;gap:40px}
#tp-entrada .marca{display:flex;align-items:center;gap:12px;font-weight:800;font-size:20px;letter-spacing:-.01em}
#tp-entrada .marca img{width:40px;height:40px;border-radius:10px}
#tp-entrada .lado h1{font-size:clamp(30px,3.2vw,44px);line-height:1.08;letter-spacing:-.025em;font-weight:800;margin:0 0 18px;max-width:14ch}
#tp-entrada .lado p{color:rgba(255,255,255,.72);font-size:16px;line-height:1.55;margin:0;max-width:40ch}
#tp-entrada .lado ul{list-style:none;padding:0;margin:28px 0 0;display:grid;gap:12px;font-size:15px;color:rgba(255,255,255,.86)}
#tp-entrada .lado li{display:flex;gap:10px;align-items:flex-start}
#tp-entrada .lado li:before{content:"";flex:none;width:7px;height:7px;border-radius:50%;background:#fff;margin-top:8px;opacity:.85}
#tp-entrada .rodape{font-size:13px;color:rgba(255,255,255,.5)}
#tp-entrada .rodape a{color:rgba(255,255,255,.8)}
#tp-entrada .area{display:flex;align-items:center;justify-content:center;padding:40px 24px}
#tp-entrada .caixa{width:100%;max-width:400px}
#tp-entrada h2{font-size:26px;letter-spacing:-.02em;font-weight:800;margin:0 0 6px}
#tp-entrada .sub{color:var(--mut);margin:0 0 24px;font-size:15px}
#tp-entrada .abas{display:grid;grid-template-columns:1fr 1fr;background:var(--soft);border:1px solid var(--line);border-radius:10px;padding:4px;margin-bottom:24px}
#tp-entrada .abas button{border:0;background:transparent;color:var(--mut);min-height:38px;font-weight:600;border-radius:7px}
#tp-entrada .abas button[aria-selected=true]{background:var(--paper);color:var(--ink);box-shadow:0 1px 3px rgba(0,4,18,.12)}
#tp-entrada form{display:grid;gap:14px}
#tp-entrada label{margin-bottom:5px}
#tp-entrada input{min-height:46px}
#tp-entrada .dica{font-size:13px;color:var(--mut);margin-top:6px}
#tp-entrada .ok{display:flex;gap:10px;align-items:flex-start;font-size:14px;color:var(--ink);font-weight:400;margin:2px 0 0}
#tp-entrada .ok input{width:18px;height:18px;min-height:0;margin:2px 0 0;flex:none;accent-color:var(--pri)}
#tp-entrada .ok a,#tp-entrada .link{color:var(--pri-t);font-weight:700}
#tp-entrada .link{background:none;border:0;padding:0;min-height:0;font-size:14px;justify-self:start}
#tp-entrada .grande{width:100%;min-height:48px;font-size:15px;margin-top:4px}
#tp-entrada .erro{background:rgba(210,59,59,.1);background:color-mix(in srgb,var(--neg) 10%,transparent);color:var(--neg);border-radius:8px;padding:10px 12px;font-size:14px;margin:0}
#tp-entrada .aviso{background:var(--soft);border-radius:8px;padding:12px 14px;font-size:14px;margin:0;line-height:1.5}
#tp-entrada .olho{position:relative}#tp-entrada .olho input{padding-right:70px}
#tp-entrada .olho button{position:absolute;right:6px;top:6px;min-height:34px;border:0;background:transparent;color:var(--mut);font-size:13px}
#tp-carregando{position:fixed;inset:0;z-index:210;background:var(--bg);display:flex;align-items:center;justify-content:center;color:var(--mut);font-family:var(--sans);font-size:15px}
#tp-nuvem{position:fixed;left:12px;bottom:12px;z-index:90;font:600 12px var(--sans);padding:6px 10px;border-radius:20px;background:var(--paper);border:1px solid var(--line);color:var(--mut);display:none}
#tp-nuvem.erro{display:block;color:var(--neg)}
@media(max-width:820px){#tp-entrada{grid-template-columns:1fr;grid-template-rows:auto 1fr;align-content:start}#tp-entrada .lado{padding:calc(16px + env(safe-area-inset-top)) 20px 18px;gap:10px}#tp-entrada .lado h1{font-size:20px;margin:0;max-width:none}#tp-entrada .lado p,#tp-entrada .lado ul,#tp-entrada .rodape{display:none}#tp-entrada .marca{font-size:17px}#tp-entrada .marca img{width:32px;height:32px}#tp-entrada .area{align-items:flex-start;padding:22px 20px calc(32px + env(safe-area-inset-bottom))}#tp-entrada h2{font-size:23px}#tp-entrada .sub{margin-bottom:18px}#tp-entrada .abas{margin-bottom:18px}body.t-dark #tp-entrada .lado{border-right:0;border-bottom:1px solid var(--line)}}
@media(max-width:600px){#tp-nuvem{bottom:76px}}
`;
  document.head.appendChild(css);

  const selo = document.createElement('div');
  selo.id = 'tp-nuvem';
  selo.setAttribute('role', 'status');
  document.body.appendChild(selo);

  function inerte(sim) {
    document.querySelectorAll('body > *').forEach(el => {
      if (['tp-entrada', 'tp-carregando', 'tp-nuvem'].includes(el.id) || /^(SCRIPT|STYLE)$/.test(el.tagName)) return;
      if (sim) el.setAttribute('inert', ''); else el.removeAttribute('inert');
    });
  }
  function carregando(txt) {
    let c = document.getElementById('tp-carregando');
    if (!txt) { c && c.remove(); return; }
    if (!c) { c = document.createElement('div'); c.id = 'tp-carregando'; document.body.appendChild(c); inerte(true); }
    c.textContent = txt;
  }

  // ---------- mensagens de erro em português ----------
  function traduz(err) {
    const c = (err && (err.code || err.error_code)) || '';
    const m = ((err && err.message) || '').toLowerCase();
    if (!navigator.onLine || m.includes('failed to fetch') || m.includes('network')) return 'Sem conexão com a internet. Confira e tente de novo.';
    if (c === 'invalid_credentials' || m.includes('invalid login')) return 'E-mail ou senha incorretos.';
    if (c === 'user_already_exists' || c === 'email_exists' || m.includes('already registered')) return 'Já existe uma conta com esse e-mail. Use a aba Entrar.';
    if (c === 'weak_password' || m.includes('password should')) return 'Senha fraca. Use pelo menos 8 caracteres, com letras e números.';
    if (c === 'email_address_invalid' || m.includes('invalid format') || m.includes('is invalid')) return 'Esse e-mail não parece válido.';
    if (c === 'email_not_confirmed') return 'Falta confirmar o e-mail. Abra o link que enviamos para você.';
    if (c === 'over_email_send_rate_limit' || c === 'email_address_not_authorized' || m.includes('not authorized')) return 'Não conseguimos enviar o e-mail agora. Tente mais tarde ou fale com o suporte.';
    if (c === 'over_request_rate_limit' || m.includes('rate limit')) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
    if (c === 'signup_disabled') return 'Novos cadastros estão pausados no momento.';
    if (c === 'same_password') return 'A nova senha precisa ser diferente da anterior.';
    return 'Algo deu errado. Tente de novo em instantes.';
  }

  // ---------- tela de boas-vindas ----------
  function tela(modo, msg) {
    carregando('');
    inerte(true);
    let t = document.getElementById('tp-entrada');
    if (!t) {
      t = document.createElement('div');
      t.id = 'tp-entrada';
      t.setAttribute('role', 'dialog');
      t.setAttribute('aria-modal', 'true');
      t.setAttribute('aria-labelledby', 'tp-titulo');
      t.innerHTML = `<aside class="lado">
  <div class="marca"><img src="icons/favicon.svg" alt="">Truth Pay</div>
  <div><h1>O dinheiro da sua empresa, em ordem.</h1>
  <p>Contas a pagar e a receber, cartões, agenda e fluxo de caixa num lugar só, no celular e no computador.</p>
  <ul><li>Seus dados ficam guardados na sua conta e só você vê.</li><li>Entre de qualquer aparelho com seu e-mail e senha.</li><li>Grátis durante o beta.</li></ul></div>
  <div class="rodape">Versão beta · <a href="termos.html">Termos de uso</a> · <a href="privacidade.html">Privacidade</a></div>
</aside><main class="area"><div class="caixa" id="tp-caixa"></div></main>`;
      document.body.appendChild(t);
    }
    const cx = document.getElementById('tp-caixa');
    const erro = msg ? `<p class="erro" role="alert">${esc(msg)}</p>` : '';
    const abas = `<div class="abas" role="tablist"><button type="button" role="tab" aria-selected="${modo === 'criar'}" data-tp="criar">Criar conta</button><button type="button" role="tab" aria-selected="${modo === 'entrar'}" data-tp="entrar">Entrar</button></div>`;
    const senha = (id, auto, rot) => `<div><label for="${id}">${rot}</label><div class="olho"><input id="${id}" type="password" autocomplete="${auto}" required minlength="8" maxlength="72"><button type="button" data-tp="olho" data-alvo="${id}">Mostrar</button></div></div>`;
    if (modo === 'criar') {
      cx.innerHTML = `<h2 id="tp-titulo">Bem-vindo ao Truth Pay</h2><p class="sub">Crie sua conta grátis em menos de um minuto.</p>${abas}
<form id="tp-form" novalidate>${erro}
<div><label for="tp-emp">Nome da empresa</label><input id="tp-emp" autocomplete="organization" maxlength="80" placeholder="Ex.: Studio Lume"></div>
<div><label for="tp-email">E-mail</label><input id="tp-email" type="email" autocomplete="email" required maxlength="254" inputmode="email"></div>
${senha('tp-senha', 'new-password', 'Crie uma senha')}<p class="dica" style="margin-top:-8px">Pelo menos 8 caracteres, com letras e números.</p>
<label class="ok"><input id="tp-aceite" type="checkbox"><span>Li e concordo com os <a href="termos.html" target="_blank" rel="noopener">Termos de uso</a> e a <a href="privacidade.html" target="_blank" rel="noopener">Política de privacidade</a>.</span></label>
<button class="pri grande" type="submit">Criar minha conta</button></form>`;
    } else if (modo === 'entrar') {
      cx.innerHTML = `<h2 id="tp-titulo">Bem-vindo de volta</h2><p class="sub">Entre com o e-mail e a senha da sua conta.</p>${abas}
<form id="tp-form" novalidate>${erro}
<div><label for="tp-email">E-mail</label><input id="tp-email" type="email" autocomplete="email" required maxlength="254" inputmode="email"></div>
${senha('tp-senha', 'current-password', 'Senha')}
<button type="button" class="link" data-tp="esqueci">Esqueci minha senha</button>
<button class="pri grande" type="submit">Entrar</button></form>`;
    } else if (modo === 'esqueci') {
      cx.innerHTML = `<h2 id="tp-titulo">Recuperar senha</h2><p class="sub">Mandamos um link para você criar uma senha nova.</p>
<form id="tp-form" novalidate>${erro}
<div><label for="tp-email">E-mail da conta</label><input id="tp-email" type="email" autocomplete="email" required maxlength="254" inputmode="email"></div>
<button class="pri grande" type="submit">Enviar link</button>
<button type="button" class="link" data-tp="entrar">Voltar para Entrar</button></form>`;
    } else if (modo === 'enviado') {
      cx.innerHTML = `<h2 id="tp-titulo">Confira seu e-mail</h2><p class="aviso">${esc(msg)}</p><p style="margin-top:18px"><button type="button" class="link" data-tp="entrar">Voltar para Entrar</button></p>`;
    } else if (modo === 'nova-senha') {
      cx.innerHTML = `<h2 id="tp-titulo">Crie uma senha nova</h2><p class="sub">Depois disso você entra direto.</p>
<form id="tp-form" novalidate>${erro}${senha('tp-senha', 'new-password', 'Nova senha')}<p class="dica" style="margin-top:-8px">Pelo menos 8 caracteres, com letras e números.</p>
<button class="pri grande" type="submit">Salvar senha e entrar</button></form>`;
    }
    t.dataset.modo = modo;
    const f = cx.querySelector('input:not([type=checkbox])');
    if (f && matchMedia('(min-width:821px)').matches && !msg) f.focus();
    if (msg) { const e = cx.querySelector('.erro'); e && e.scrollIntoView({ block: 'center' }); }
  }

  function valida(modo) {
    const v = id => (document.getElementById(id) || {}).value || '';
    const email = v('tp-email').trim(), senha = v('tp-senha');
    if (modo !== 'nova-senha' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return 'Digite um e-mail válido.';
    if (modo === 'esqueci') return '';
    if (senha.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
    if ((modo === 'criar' || modo === 'nova-senha') && !(/[a-zA-Z]/.test(senha) && /\d/.test(senha))) return 'Use letras e números na senha.';
    if (modo === 'criar' && !document.getElementById('tp-aceite').checked) return 'Para criar a conta, marque que concorda com os Termos e a Política de privacidade.';
    return '';
  }

  document.addEventListener('submit', async e => {
    if (e.target.id !== 'tp-form') return;
    e.preventDefault();
    const modo = document.getElementById('tp-entrada').dataset.modo;
    const problema = valida(modo);
    if (problema) return mostraErro(e.target, problema);
    const dados = { email: (document.getElementById('tp-email') || {}).value?.trim(), senha: (document.getElementById('tp-senha') || {}).value, emp: ((document.getElementById('tp-emp') || {}).value || '').trim().slice(0, 80) };
    const botao = e.target.querySelector('button[type=submit]');
    const rotulo = botao.textContent;
    botao.disabled = true; botao.textContent = 'Aguarde…';
    try {
      if (modo === 'criar') {
        const { data, error } = await sb.auth.signUp({ email: dados.email, password: dados.senha, options: { emailRedirectTo: SITE, data: { empresa: dados.emp, aceite_termos: new Date().toISOString() } } });
        if (error) throw error;
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw { code: 'user_already_exists' };
        if (!data.session) return tela('enviado', `Enviamos um link de confirmação para ${dados.email}. Abra o e-mail e toque no link para ativar sua conta.`);
        await entrar(data.session.user);
      } else if (modo === 'entrar') {
        const { data, error } = await sb.auth.signInWithPassword({ email: dados.email, password: dados.senha });
        if (error) throw error;
        await entrar(data.user);
      } else if (modo === 'esqueci') {
        const { error } = await sb.auth.resetPasswordForEmail(dados.email, { redirectTo: SITE + '?recuperar=1' });
        if (error) throw error;
        tela('enviado', `Se existir uma conta com ${dados.email}, você vai receber um link para criar uma senha nova. Abra o link neste mesmo aparelho.`);
      } else if (modo === 'nova-senha') {
        const { data, error } = await sb.auth.updateUser({ password: dados.senha });
        if (error) throw error;
        history.replaceState(null, '', SITE);
        await entrar(data.user);
      }
    } catch (err) {
      const f = document.getElementById('tp-form');
      if (f) mostraErro(f, traduz(err)); else tela(modo, traduz(err));
    } finally {
      if (botao.isConnected) { botao.disabled = false; botao.textContent = rotulo; }
    }
  });

  function mostraErro(form, msg) {
    let p = form.querySelector('.erro');
    if (!p) { p = document.createElement('p'); p.className = 'erro'; p.setAttribute('role', 'alert'); form.prepend(p); }
    p.textContent = msg;
    p.scrollIntoView({ block: 'nearest' });
  }
  // ao trocar de aba, mantém o e-mail e o nome da empresa já digitados (nunca a senha)
  let ultimo = {};
  function preenche() {
    const set = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
    set('tp-email', ultimo.email); set('tp-emp', ultimo.emp);
  }
  document.addEventListener('input', e => {
    if (!e.target.closest || !e.target.closest('#tp-form')) return;
    ultimo = { email: document.getElementById('tp-email')?.value, emp: document.getElementById('tp-emp')?.value };
  });

  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-tp]');
    if (!b) return;
    const a = b.dataset.tp;
    if (a === 'olho') {
      const i = document.getElementById(b.dataset.alvo);
      const ver = i.type === 'password';
      i.type = ver ? 'text' : 'password';
      b.textContent = ver ? 'Ocultar' : 'Mostrar';
      return;
    }
    if (['criar', 'entrar', 'esqueci'].includes(a)) { tela(a); preenche(); }
  });

  // ---------- depois de entrar: carrega a carteira da nuvem ----------
  function base(empresa) {
    const d = window.TP.novo();
    if (empresa) d.empresa = empresa;
    return d;
  }

  function perguntaDadosLocais() {
    return new Promise(res => {
      const t = document.getElementById('tp-entrada') || (tela('entrar'), document.getElementById('tp-entrada'));
      document.getElementById('tp-caixa').innerHTML = `<h2 id="tp-titulo">Encontramos dados neste aparelho</h2>
<p class="sub">Você já usou o Truth Pay aqui antes de criar a conta. Quer levar esses lançamentos para a sua conta?</p>
<div style="display:grid;gap:10px"><button class="pri grande" id="tp-levar">Levar para minha conta</button><button class="grande" id="tp-zero">Começar do zero</button></div>`;
      t.dataset.modo = 'pergunta';
      document.getElementById('tp-levar').onclick = () => res(true);
      document.getElementById('tp-zero').onclick = () => res(false);
    });
  }

  async function entrar(user) {
    usuario = user;
    offline = false;
    ls.set(K_JA, '1');
    if (user.email) ls.set(K_EMAIL, user.email);
    pronto = false;
    carregando('Carregando seus dados…');
    const { data, error } = await sb.from('carteiras').select('dados,versao').maybeSingle();
    const local = ls.get(K_DADOS), dono = ls.get(K_DONO);
    // alterações feitas neste aparelho que não chegaram à nuvem (sem internet ou aba fechada rápido)
    if (!error && local && dono === user.id && ls.get(K_PEND) === '1') {
      try {
        const d = JSON.parse(local);
        versaoNuvem = data ? data.versao : null;
        window.TP.iniciar(d);
        pronto = true; pendente = true; versao++;
        await enviar();
        return fecha();
      } catch (e) {}
    }
    let dados;
    if (error) {
      // sem internet: usa a cópia deste aparelho, se for desta mesma conta
      if (local && dono === user.id) { try { dados = JSON.parse(local); } catch (e) {} }
      if (!dados) { carregando(''); return tela('entrar', traduz(error)); }
      offline = true;
      selo.className = 'erro'; selo.textContent = 'Sem internet: salvando só neste aparelho';
    } else if (data && data.dados) {
      dados = data.dados;
      versaoNuvem = data.versao;
    } else {
      // conta nova
      let levar = false;
      let antigo = null;
      try { antigo = local && !dono ? JSON.parse(local) : null; } catch (e) {}
      // os dados de exemplo da versão de teste não são oferecidos: conta nova começa limpa
      const exemplo = antigo && Array.isArray(antigo.pes) && antigo.pes.some(p => p && p.nome === 'Imobiliária Centro');
      if (antigo && !exemplo) { carregando(''); levar = await perguntaDadosLocais(); carregando('Preparando sua conta…'); }
      if (levar) { try { dados = JSON.parse(local); } catch (e) {} }
      if (!dados) dados = base(user.user_metadata && user.user_metadata.empresa);
      else if (user.user_metadata && user.user_metadata.empresa && dados.empresa === 'Minha empresa') dados.empresa = user.user_metadata.empresa;
      versaoNuvem = null;
      ls.set(K_DONO, user.id);
      window.TP.iniciar(dados);
      pronto = true; pendente = true; versao++;
      await enviar();
      return fecha();
    }
    ls.set(K_DONO, user.id);
    window.TP.iniciar(dados);
    pronto = true;
    fecha();
  }

  function fecha() {
    carregando('');
    inerte(false);
    const t = document.getElementById('tp-entrada');
    t && t.remove();
  }

  // ---------- gravação na nuvem ----------
  function avisa(txt, erro) {
    selo.className = erro ? 'erro' : 'erro aviso';
    selo.style.color = erro ? '' : 'var(--ink)';
    selo.textContent = txt;
  }
  function limpaAviso() { selo.className = ''; selo.textContent = ''; selo.style.color = ''; }
  function tentaDepois(ms) { clearTimeout(timer); timer = setTimeout(enviar, ms); }

  async function enviar() {
    if (!usuario || !pronto) return;
    if (offline) { pendente = true; return; }
    if (salvando) { pendente = true; return; }
    const S = window.TP.dados();
    if (!S) return;
    const v = versao;
    if (JSON.stringify(S).length > LIMITE) { avisa('Seus dados passaram do limite do beta. Faça um backup em Configurações.', true); return; }
    salvando = true;
    let res;
    try {
      res = versaoNuvem == null
        ? await sb.from('carteiras').insert({ user_id: usuario.id, dados: S }).select('versao').maybeSingle()
        : await sb.from('carteiras').update({ dados: S }).eq('user_id', usuario.id).eq('versao', versaoNuvem).select('versao').maybeSingle();
    } catch (e) { res = { error: e }; }
    salvando = false;
    if (res.error && res.error.code === '23505') return conflito(); // a carteira já foi criada em outro aparelho
    if (res.error) {
      pendente = true; ls.set(K_PEND, '1');
      avisa(navigator.onLine ? 'Não foi possível salvar na nuvem. Tentando de novo…' : 'Sem internet: salvando só neste aparelho', true);
      return tentaDepois(30000);
    }
    if (!res.data) return conflito(); // outra cópia gravou antes desta
    versaoNuvem = res.data.versao;
    if (versao === v) { pendente = false; ls.del(K_PEND); limpaAviso(); }
    else tentaDepois(300); // houve alteração durante o envio: manda de novo
  }

  // os dados foram alterados em outro aparelho: este aparelho passa a mostrar a versão da nuvem
  async function conflito() {
    const { data, error } = await sb.from('carteiras').select('dados,versao').maybeSingle();
    if (error || !data) { pendente = true; return tentaDepois(30000); }
    versaoNuvem = data.versao;
    pendente = false; ls.del(K_PEND);
    pronto = false; window.TP.iniciar(data.dados); pronto = true;
    avisa('Seus dados foram atualizados com o que estava salvo em outro aparelho.', false);
    setTimeout(limpaAviso, 7000);
  }

  function salvar() {
    if (!pronto || !usuario) return;
    pendente = true; versao++;
    ls.set(K_PEND, '1');
    tentaDepois(1200);
  }
  function descarregar() { if (pendente && usuario && !offline) { clearTimeout(timer); return enviar(); } }
  addEventListener('online', () => { if (offline) return location.reload(); if (pendente) enviar(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') descarregar(); });
  addEventListener('pagehide', descarregar);

  function limpaAparelho() { [K_DADOS, K_DONO, K_PEND, K_EMAIL].forEach(ls.del); }
  async function sair() {
    if (pendente && !offline) {
      await descarregar();
      if (pendente && !confirm('Algumas alterações ainda não chegaram à nuvem e serão perdidas se você sair agora. Sair mesmo assim?')) return;
    }
    await sb.auth.signOut().catch(() => {});
    limpaAparelho();
    pendente = false; usuario = null;
    location.replace(SITE);
  }

  async function excluir() {
    const r = prompt('Isso apaga sua conta e todos os seus dados da nuvem, para sempre.\n\nPara confirmar, digite EXCLUIR:');
    if (r === null) return;
    if (r.trim().toUpperCase() !== 'EXCLUIR') return alert('Nada foi apagado.');
    if (offline) return alert('Conecte-se à internet para excluir a conta.');
    pendente = false; clearTimeout(timer);
    const { error } = await sb.rpc('excluir_minha_conta');
    if (error) return alert(traduz(error));
    await sb.auth.signOut({ scope: 'local' }).catch(() => {});
    limpaAparelho();
    alert('Sua conta foi excluída.');
    location.replace(SITE);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-conta]');
    if (!b) return;
    e.preventDefault();
    b.dataset.conta === 'sair' ? sair() : excluir();
  });

  window.TPnuvem = { salvar, email: () => (usuario && usuario.email) || ls.get(K_EMAIL) || '' };

  // ---------- início ----------
  sb.auth.onAuthStateChange((evento, sessao) => {
    if (evento === 'PASSWORD_RECOVERY') setTimeout(() => tela('nova-senha'), 0);
    if (evento === 'SIGNED_OUT' && usuario && !offline) { usuario = null; limpaAparelho(); location.replace(SITE); }
  });

  (async function () {
    carregando('Abrindo o Truth Pay…');
    const recuperar = new URLSearchParams(location.search).has('recuperar');
    let r;
    try { r = await sb.auth.getSession(); } catch (e) { r = { data: {}, error: e }; }
    const sessao = r.data && r.data.session;
    if (new URLSearchParams(location.search).has('code')) history.replaceState(null, '', SITE + (recuperar ? '?recuperar=1' : ''));
    if (recuperar && sessao) return tela('nova-senha');
    if (recuperar) { history.replaceState(null, '', SITE); return tela('esqueci', 'Esse link expirou ou foi aberto em outro navegador. Peça um link novo e abra neste mesmo aparelho.'); }
    if (sessao) return entrar(sessao.user).catch(err => tela('entrar', traduz(err)));
    // sem internet e com a sessão vencida: abre a cópia deste aparelho e entra de novo quando a internet voltar
    const local = ls.get(K_DADOS), dono = ls.get(K_DONO);
    if ((r.error || !navigator.onLine) && local && dono) {
      try {
        usuario = { id: dono, email: ls.get(K_EMAIL) || '' };
        offline = true;
        window.TP.iniciar(JSON.parse(local));
        pronto = true;
        avisa('Sem internet: salvando só neste aparelho', true);
        return fecha();
      } catch (e) { usuario = null; offline = false; }
    }
    tela(ls.get(K_JA) ? 'entrar' : 'criar');
  })();
})();
