// Vercel Pro: two properties per event. Never forward URLs or form contents.
(() => {
  let pendingConversion;
  function track(name, data = {}) {
    if (name === 'Resultado') {
      pendingConversion = ['casas', 'paquetes', 'parcial'].includes(data.estado) ? data.origen : undefined;
    }
    try {
      window.va?.('event', {name, data});
    } catch {
      // Analytics must never interrupt navigation or a booking enquiry.
    }
  }
  window.trackMontoya = track;

  const destinations = new Map([
    ['wa.me', 'WhatsApp'],
    ['www.lanacion.com.ar', 'Historia La Nacion'],
    ['agustinaperretta.com', 'Agus'],
    ['wikichaves.com', 'Wiki'],
    ['francobeverati.com', 'Franco Beverati'],
    ['maps.app.goo.gl', 'Google Maps'],
  ]);
  function outbound(event) {
    if (event.defaultPrevented || (event.type === 'auxclick' && event.button !== 1)) return;
    const link = event.target.closest('a[href]');
    if (!link) return;
    const {hostname, pathname, protocol} = link;
    const viaSearch = link.origin === location.origin && pathname === '/airbnb';
    if (hostname === 'airbnb.com' || viaSearch) {
      const house = /^\/h\/casabosquemontoya([1-4])\/?$/.exec(viaSearch ? link.hash.slice(1).split('?')[0] : pathname);
      if (!house) return;
      const origin = link.closest('.package') ? 'paquete' : link.closest('#matches') ? 'resultado' : 'catalogo';
      track('Airbnb', {casa: Number(house[1]), origen: origin});
      if (origin !== 'catalogo' && pendingConversion) {
        track('Busqueda a Airbnb', {origen: pendingConversion, tipo: origin});
        pendingConversion = undefined;
      }
      return;
    }
    let destination = destinations.get(hostname);
    if (hostname === 'www.instagram.com') {
      if (pathname === '/mot.constructora/') destination = 'Mot Constructora';
      if (pathname === '/casabosquemontoya/') destination = 'Instagram';
    }
    if (protocol === 'mailto:') destination = 'Email';
    if (destination) track('Enlace', {destino: destination});
  }
  document.addEventListener('click', outbound);
  document.addEventListener('auxclick', outbound);
})();
