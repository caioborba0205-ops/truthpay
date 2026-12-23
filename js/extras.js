// Registro do modo sem internet e aviso de primeiro uso.
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

(function () {
  const CHAVE = 'truthpay-aceite-v1';
  let ok = false;
  try { ok = localStorage.getItem(CHAVE) === 'sim'; } catch (e) {}
  if (ok) return;
  const fundo = document.createElement('div');
  fundo.setAttribute('role', 'dialog');
  fundo.setAttribute('aria-modal', 'true');
  fundo.setAttribute('aria-labelledby', 'aceite-t');
  fundo.style.cssText = 'position:fixed;inset:0;z-index:100;background:rgba(0,4,18,.55);display:flex;align-items:center;justify-content:center;padding:16px';
  fundo.innerHTML = '<div style="background:var(--paper);color:var(--ink);border-radius:16px;max-width:460px;width:100%;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,.3)">'
    + '<h2 id="aceite-t" style="font:800 22px/1.2 var(--sans);margin:0 0 12px">Bem-vindo ao Truth Pay</h2>'
    + '<p style="margin:0 0 10px">Esta é uma <b>versão beta</b>, gratuita. Antes de começar:</p>'
    + '<ul style="margin:0 0 14px;padding-left:20px;line-height:1.6">'
    + '<li>Seus dados ficam <b>só neste aparelho</b>. Faça cópias em Configurações.</li>'
    + '<li>O Truth Pay <b>não é banco</b> e não movimenta dinheiro.</li>'
    + '<li>Os relatórios ajudam na organização, mas <b>não substituem um contador</b>.</li>'
    + '</ul>'
    + '<p style="margin:0 0 18px;font-size:14px;color:var(--mut)">Ao continuar, você concorda com os <a href="termos.html" style="color:var(--pri-t);font-weight:700">Termos de uso</a> e a <a href="privacidade.html" style="color:var(--pri-t);font-weight:700">Política de privacidade</a>.</p>'
    + '<button id="aceite-ok" class="pri" style="width:100%;min-height:46px;font-size:15px">Concordo e quero começar</button></div>';
  document.body.appendChild(fundo);
  const b = document.getElementById('aceite-ok');
  b.focus();
  b.addEventListener('click', () => { try { localStorage.setItem(CHAVE, 'sim'); } catch (e) {} fundo.remove(); });
})();
