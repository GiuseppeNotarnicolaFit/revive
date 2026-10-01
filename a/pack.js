/* Pack de Inicio · Re·Vive Gran Canaria
   Cosa fa questo file, in parole semplici:
   1. legge dal link tre cose: per chi è la pagina (para), chi le scrive (de), quando preferisce (h);
   2. mette il nome in cima e prepara il bottone di WhatsApp verso la persona giusta, col messaggio già scritto;
   3. quando la scadenza vera è passata, toglie il prezzo degli invitati e lascia il valore normale;
   4. fa comparire la barra col bottone quando si scorre oltre la prima schermata.
   Niente cookie, niente tracciamento, nessun dato salvato: il nome sta solo nel link. */
(function () {
  'use strict';
  var body = document.body;
  var q = new URLSearchParams(location.search);

  /* 1. chi scrive: il bottone porta nella chat che la persona ha già aperta */
  var EQUIPO = {
    sara:   { nombre: 'Sara',   tel: '34672587073' },
    esther: { nombre: 'Esther', tel: '34670023698' }
  };
  var de = EQUIPO[(q.get('de') || '').toLowerCase()] || EQUIPO.esther;

  /* il nome: solo lettere, spazi, apostrofo e trattino, al massimo 24 caratteri */
  var para = (q.get('para') || '').trim();
  if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]{1,24}$/.test(para)) para = '';

  var h = (q.get('h') || '').toLowerCase();
  var cuando = h === 'tardes' ? ' Me vienen mejor las tardes.' : (h === 'mananas' ? ' Me vienen mejor las mañanas.' : '');

  var tema = body.getAttribute('data-tema') || '';
  var saludo = 'Hola ' + de.nombre + (para ? ', soy ' + para + '.' : ',');
  var reservar = saludo + (para ? ' He' : ' he') + ' leído la página del Pack de Inicio' + (tema ? ' (' + tema + ')' : '') +
    ' y me gustaría reservar mi valoración con Giuseppe.' + cuando;
  var preguntar = saludo + (para ? ' Antes' : ' antes') + ' de reservar el Pack de Inicio tengo una pregunta: ';

  function wa(texto) { return 'https://wa.me/' + de.tel + '?text=' + encodeURIComponent(texto); }

  document.querySelectorAll('[data-wa="reservar"]').forEach(function (a) { a.href = wa(reservar); });
  document.querySelectorAll('[data-wa="preguntar"]').forEach(function (a) { a.href = wa(preguntar); });
  document.querySelectorAll('[data-quien]').forEach(function (el) { el.textContent = de.nombre; });

  /* 2. il nome in cima */
  if (para) {
    document.querySelectorAll('[data-para]').forEach(function (el) {
      el.textContent = el.getAttribute('data-para').replace('{n}', para);
    });
    document.title = para + ' · ' + document.title;
  }

  /* 3. la scadenza vera: domenica 4 ottobre 2026, fine giornata, ora delle Canarie (UTC+1) */
  var cierre = body.getAttribute('data-cierre');
  if (cierre && Date.now() > Date.parse(cierre)) body.classList.add('cerrado');

  /* 4. la barra col bottone, dopo la prima schermata e fino al blocco del prezzo */
  var bar = document.querySelector('.bar');
  var hero = document.querySelector('.hero');
  var precio = document.querySelector('.price');
  if (bar && hero && 'IntersectionObserver' in window) {
    var fueraHero = false, enPrecio = false;
    var pinta = function () { bar.classList.toggle('on', fueraHero && !enPrecio); };
    new IntersectionObserver(function (e) { fueraHero = !e[0].isIntersecting; pinta(); }, { threshold: 0 }).observe(hero);
    if (precio) new IntersectionObserver(function (e) { enPrecio = e[0].isIntersecting; pinta(); }, { threshold: 0.25 }).observe(precio);
  }
})();
