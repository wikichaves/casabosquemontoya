// Vercel Pro: two properties per event. Never forward URLs or form contents.
(() => {
  // Preserve Vercel history and mirror actions to the existing GA4 destination.
  const names = {
    'Busqueda':'availability_search', 'Busqueda compartida':'shared_search',
    'Estadia':'stay_details', 'Grupo':'guest_group', 'Casas requeridas':'houses_needed',
    'Resultado':'availability_result', 'Sin disponibilidad':'no_availability',
    'Airbnb':'airbnb_click', 'Busqueda a Airbnb':'search_to_airbnb',
    'Enlace':'outbound_link', 'Idioma':'language_change',
    'Galeria abierta':'gallery_open', 'Galeria recorrida':'gallery_browse'
  };
  let pendingConversion;
  function track(name, data = {}) {
    if (name === 'Busqueda' || name === 'Busqueda compartida') pendingConversion = undefined;
    if (name === 'Resultado') {
      pendingConversion = ['casas', 'paquetes', 'parcial'].includes(data.estado) ? data.origen : undefined;
    }
    try {
      window.va?.('event', {name, data});
    } catch {
      // Analytics must never interrupt navigation or a booking enquiry.
    }
    try {
      const event = name === 'Formulario'
        ? (data.estado === 'enviado' ? 'contact_success' : 'contact_error')
        : names[name];
      if (!event) return;
      const params = {send_to:'G-71HME7Y0ML', site_language:document.documentElement.lang};
      for (const key of ['grupo','mes','noches','huespedes','composicion','casas','varias',
        'estado','origen','casa','tipo','destino','foto','idioma']) {
        if (data[key] !== undefined) params[key] = data[key];
      }
      window.gtag?.('event', event, params);
    } catch {
      // A blocked Google tag must not affect the site.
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
