// Associazione Beato Agostino Novello ODV — script condiviso (prototipo dimostrativo)
document.addEventListener('DOMContentLoaded', function () {

  // Anno corrente nel piè di pagina
  var anno = document.getElementById('anno');
  if (anno) anno.textContent = new Date().getFullYear();

  // Ombra alla testata quando si scorre
  var testata = document.querySelector('.testata');
  if (testata) {
    window.addEventListener('scroll', function () {
      testata.classList.toggle('ombra', window.scrollY > 8);
    }, { passive: true });
  }

  // Menu da cellulare
  var toggle = document.querySelector('.menu-toggle');
  var menu = document.querySelector('.menu');
  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      menu.classList.toggle('aperto');
    });
    menu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { menu.classList.remove('aperto'); });
    });
  }

  // Animazione degli elementi allo scorrimento
  var elementi = document.querySelectorAll('.rivela');
  if ('IntersectionObserver' in window && elementi.length) {
    var osservatore = new IntersectionObserver(function (voci) {
      voci.forEach(function (voce) {
        if (voce.isIntersecting) {
          voce.target.classList.add('visibile');
          osservatore.unobserve(voce.target);
        }
      });
    }, { threshold: 0.12 });
    elementi.forEach(function (el) { osservatore.observe(el); });
  } else {
    elementi.forEach(function (el) { el.classList.add('visibile'); });
  }

  // FAQ a fisarmonica
  document.querySelectorAll('.faq-domanda').forEach(function (bottone) {
    bottone.addEventListener('click', function () {
      var item = bottone.parentElement;
      var risposta = item.querySelector('.faq-risposta');
      var aperto = item.classList.toggle('aperto');
      risposta.style.maxHeight = aperto ? risposta.scrollHeight + 'px' : '0px';
    });
  });

  // Modulo contatti dimostrativo: non invia nulla, mostra la conferma
  var modulo = document.getElementById('modulo-contatti');
  if (modulo) {
    modulo.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = document.getElementById('messaggio-ok');
      if (ok) {
        ok.style.display = 'block';
        ok.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      modulo.reset();
    });
  }
});
