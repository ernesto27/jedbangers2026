'use strict';

(() => {
  const ANIO = 2026;
  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio',
    'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const TAPAS_PROVISORIAS = 8;
  const formatoFecha = new Intl.DateTimeFormat('es-AR', { dateStyle: 'long', timeZone: 'UTC' });

  const $ = (id) => document.getElementById(id);
  const textoCantidad = (n) => (n === 0 ? 'Sin discos' : n === 1 ? '1 disco' : `${n} discos`);

  const crear = (etiqueta, clase, texto) => {
    const el = document.createElement(etiqueta);
    if (clase) el.className = clase;
    if (texto !== undefined) el.textContent = texto;
    return el;
  };

  // "Europe Come This Madness" -> "europe-come-this-madness"
  const aSlug = (texto) => texto.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // Prepara la lista: descarta meses mal escritos, ordena y da a cada disco su dirección
  const usados = {};
  const discos = DISCOS
    .filter((d) => {
      const valido = MESES.includes(d.mes);
      if (!valido) console.warn(`Mes no reconocido en "${d.titulo}": "${d.mes}"`);
      return valido;
    })
    .sort((a, b) => MESES.indexOf(a.mes) - MESES.indexOf(b.mes))
    .map((d, i) => {
      const base = aSlug(`${d.banda} ${d.titulo}`) || 'disco';
      usados[base] = (usados[base] || 0) + 1;
      const slug = usados[base] > 1 ? `${base}-${usados[base]}` : base;
      return { ...d, slug, provisoria: `tapas/provisoria-${(i % TAPAS_PROVISORIAS) + 1}.svg` };
    });

  if (!discos.length) {
    $('titulo').textContent = 'Todavía no hay discos';
    ['anterior', 'siguiente', 'spotify', 'youtube', 'bloque-canciones'].forEach((id) => { $(id).hidden = true; });
    return;
  }

  let actual = 0;
  let mesDibujado = null;

  const botonEscuchado = $('escuchado');
  const marcasTemporales = new Map();
  const claveEscuchado = () => `jedbangers:${ANIO}:escuchado:${discos[actual].slug}`;
  const estaEscuchado = (clave) => {
    if (marcasTemporales.has(clave)) return marcasTemporales.get(clave);
    try {
      return localStorage.getItem(clave) === '1';
    } catch {
      return false;
    }
  };

  const dibujarEscuchado = () => {
    const escuchado = estaEscuchado(claveEscuchado());
    botonEscuchado.setAttribute('aria-pressed', escuchado);
    botonEscuchado.textContent = escuchado ? 'Escuchado' : 'Marcar como escuchado';
    botonEscuchado.hidden = false;
  };

  botonEscuchado.addEventListener('click', () => {
    const clave = claveEscuchado();
    const escuchado = !estaEscuchado(clave);
    try {
      if (escuchado) localStorage.setItem(clave, '1');
      else localStorage.removeItem(clave);
      marcasTemporales.delete(clave);
    } catch {
      marcasTemporales.set(clave, escuchado);
    }
    dibujarEscuchado();
  });
  window.addEventListener('storage', (e) => {
    if (e.key === claveEscuchado() || e.key === null) dibujarEscuchado();
  });

  const ponerTapa = (img, disco) => {
    img.onerror = () => { img.onerror = null; img.src = disco.provisoria; };
    img.src = disco.tapa || disco.provisoria;
  };

  const caja = $('caja-cd');
  const frente = $('cd-frente');
  const visor = $('visor-tapa');
  const superficie = $('visor-imagen');
  const ampliada = $('tapa-ampliada');
  const zoomMaximo = 3;
  let zoom = 1;
  let arrastre = null;

  caja.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const rect = caja.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    frente.style.setProperty('--cd-x', `${(0.5 - y) * 9}deg`);
    frente.style.setProperty('--cd-y', `${(x - 0.5) * 11}deg`);
    frente.style.setProperty('--cd-brillo-x', `${x * 100}%`);
    frente.style.setProperty('--cd-brillo-y', `${y * 100}%`);
  });
  caja.addEventListener('pointerleave', () => { frente.removeAttribute('style'); });

  const fijarZoom = (nivel, x = superficie.clientWidth / 2, y = superficie.clientHeight / 2) => {
    const siguiente = Math.min(zoomMaximo, Math.max(1, nivel));
    const factor = siguiente / zoom;
    const izquierda = (superficie.scrollLeft + x) * factor - x;
    const arriba = (superficie.scrollTop + y) * factor - y;
    zoom = siguiente;
    superficie.style.setProperty('--zoom', zoom);
    superficie.classList.toggle('ampliada', zoom > 1);
    $('zoom-nivel').textContent = `${Math.round(zoom * 100)}%`;
    $('zoom-menos').disabled = zoom === 1;
    $('zoom-mas').disabled = zoom === zoomMaximo;
    superficie.scrollLeft = izquierda;
    superficie.scrollTop = arriba;
  };

  caja.addEventListener('click', () => {
    ampliada.alt = $('tapa').alt;
    ponerTapa(ampliada, discos[actual]);
    visor.showModal();
    fijarZoom(1);
    superficie.focus({ preventScroll: true });
  });
  $('zoom-menos').addEventListener('click', () => fijarZoom(zoom / 1.25));
  $('zoom-mas').addEventListener('click', () => fijarZoom(zoom * 1.25));
  $('zoom-cerrar').addEventListener('click', () => visor.close());
  visor.addEventListener('click', (e) => { if (e.target === visor) visor.close(); });
  visor.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const niveles = { '+': zoom * 1.25, '=': zoom * 1.25, '-': zoom / 1.25, '0': 1 };
    if (!Object.hasOwn(niveles, e.key)) return;
    e.preventDefault();
    fijarZoom(niveles[e.key]);
  });
  superficie.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey || e.deltaY === 0) return;
    e.preventDefault();
    const rect = superficie.getBoundingClientRect();
    fijarZoom(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX - rect.left, e.clientY - rect.top);
  }, { passive: false });
  superficie.addEventListener('dblclick', (e) => {
    const rect = superficie.getBoundingClientRect();
    fijarZoom(zoom > 1 ? 1 : 2, e.clientX - rect.left, e.clientY - rect.top);
  });
  superficie.addEventListener('pointerdown', (e) => {
    if (zoom === 1 || e.pointerType !== 'mouse' || e.button !== 0 || e.target !== ampliada) return;
    arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY,
      izquierda: superficie.scrollLeft, arriba: superficie.scrollTop };
    superficie.setPointerCapture(e.pointerId);
    superficie.classList.add('arrastrando');
  });
  superficie.addEventListener('pointermove', (e) => {
    if (e.pointerId !== arrastre?.id) return;
    superficie.scrollLeft = arrastre.izquierda + arrastre.x - e.clientX;
    superficie.scrollTop = arrastre.arriba + arrastre.y - e.clientY;
  });
  superficie.addEventListener('lostpointercapture', () => {
    arrastre = null;
    superficie.classList.remove('arrastrando');
  });

  const ponerEnlace = (el, url) => {
    el.hidden = !url;
    if (url) el.href = url; else el.removeAttribute('href');
  };

  const spotify = $('spotify');
  const spotifyWeb = $('spotify-web');
  spotify.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const album = /^https:\/\/open\.spotify\.com\/album\/([A-Za-z0-9]{22})\/?(?:[?#]|$)/.exec(spotify.href);
    if (!album) return;

    e.preventDefault();
    ponerEnlace(spotifyWeb, spotify.href);
    location.href = `spotify:album:${album[1]}`;
  });

  // Desplaza solo la tira horizontal, sin mover la página
  const centrar = (contenedor, el) => {
    const c = contenedor.getBoundingClientRect();
    const e = el.getBoundingClientRect();
    contenedor.scrollLeft += e.left - c.left - (c.width - e.width) / 2;
  };

  // Barra de meses: se crea una vez
  const botonesMes = MESES.map((mes) => {
    const cantidad = discos.filter((d) => d.mes === mes).length;
    const boton = crear('button', 'mes', mes);
    boton.type = 'button';
    boton.disabled = cantidad === 0;
    boton.append(' ', crear('span', '', textoCantidad(cantidad)));
    boton.addEventListener('click', () => ir(discos.findIndex((d) => d.mes === mes)));
    $('meses-grilla').append(boton);
    return boton;
  });

  const dibujarMiniaturas = (mes) => {
    const delMes = discos.map((d, i) => ({ d, i })).filter(({ d }) => d.mes === mes);
    $('titulo-mes').textContent = `${mes}, ${textoCantidad(delMes.length)}`;
    $('miniaturas').replaceChildren(...delMes.map(({ d, i }) => {
      const boton = crear('button', 'miniatura');
      boton.type = 'button';
      boton.dataset.indice = i;
      boton.setAttribute('aria-label', `${d.titulo}, ${d.banda}`);
      const img = crear('img');
      img.alt = '';
      ponerTapa(img, d);
      boton.append(img);
      boton.addEventListener('click', () => ir(i));
      return boton;
    }));
    mesDibujado = mes;
  };

  const dibujar = () => {
    const d = discos[actual];
    const raiz = document.documentElement.style;
    raiz.setProperty('--fondo', d.fondo || '#0a0a0b');
    raiz.setProperty('--acento', d.acento || '#ff5a4a');

    document.title = `${d.titulo}, ${d.banda} | Discos del año ${ANIO}`;
    $('contador').textContent = `${actual + 1} de ${discos.length}`;
    $('titulo').textContent = d.titulo;
    const lanzamiento = d.fecha ? formatoFecha.format(new Date(d.fecha)) : `${d.mes.toLowerCase()} de ${ANIO}`;
    $('banda').textContent = `${d.banda}, ${lanzamiento}`;
    $('descripcion').textContent = d.descripcion || '';
    $('tapa').alt = `Tapa de ${d.titulo}, de ${d.banda}`;
    ponerTapa($('tapa'), d);
    caja.setAttribute('aria-label', `Ampliar portada de ${d.titulo}, de ${d.banda}`);
    caja.hidden = false;
    spotify.textContent = d.spotify?.startsWith('https://open.spotify.com/search/')
      ? 'Buscar en Spotify'
      : 'Escuchar en Spotify';
    ponerEnlace(spotify, d.spotify);
    ponerEnlace(spotifyWeb);
    const youtube = $('youtube');
    youtube.textContent = d.youtube?.startsWith('https://www.youtube.com/results?')
      ? 'Buscar en YouTube'
      : 'Ver en YouTube';
    ponerEnlace(youtube, d.youtube);
    dibujarEscuchado();

    const canciones = d.canciones || [];
    $('bloque-canciones').hidden = canciones.length === 0;
    $('canciones').replaceChildren(...canciones.map((c) => {
      const [nombre, duracion, video] = [].concat(c);
      const li = crear('li');
      const fila = crear('div');
      const tema = crear(video ? 'a' : 'span', video ? 'video-tema' : '', nombre);
      if (video) {
        tema.href = video;
        tema.target = '_blank';
        tema.rel = 'noopener';
        tema.setAttribute('aria-label', `${nombre} · Ver video en YouTube`);
      }
      fila.append(tema);
      if (duracion) fila.append(crear('span', 'duracion', duracion));
      li.append(fila);
      return li;
    }));

    botonesMes.forEach((b, i) => {
      const activo = MESES[i] === d.mes;
      b.setAttribute('aria-current', activo);
      if (activo) centrar($('meses'), b);
    });

    if (mesDibujado !== d.mes) dibujarMiniaturas(d.mes);
    [...$('miniaturas').children].forEach((b) => {
      const activo = Number(b.dataset.indice) === actual;
      b.setAttribute('aria-current', activo);
      if (activo) centrar($('miniaturas'), b);
    });
  };

  // Da la vuelta: después del último viene el primero
  function ir(indice) {
    actual = (indice + discos.length) % discos.length;
    history.replaceState(null, '', `#${discos[actual].slug}`);
    dibujar();
  }

  const leerDireccion = () => {
    const slug = location.hash.slice(1);
    const i = discos.findIndex((d) => d.slug === slug || d.slugAnterior === slug);
    actual = i === -1 ? 0 : i;
    dibujar();
  };

  const buscador = $('buscador');
  const consulta = $('consulta-discos');
  const resultados = $('resultados-discos');
  const listaBusqueda = $('lista-busqueda');
  const normalizarBusqueda = (texto) => aSlug(texto.toLowerCase().replaceAll('ł', 'l').replaceAll('ø', 'o'));
  const indiceBusqueda = discos.map((d, i) => ({ d, i, texto: normalizarBusqueda(`${d.banda} ${d.titulo}`) }));

  const dibujarBusqueda = () => {
    const texto = normalizarBusqueda(consulta.value);
    resultados.hidden = !texto;
    if (!texto) {
      listaBusqueda.replaceChildren();
      $('estado-busqueda').textContent = '';
      return;
    }

    const palabras = texto.split('-');
    const encontrados = indiceBusqueda.filter((entrada) => palabras.every((palabra) => entrada.texto.includes(palabra)));
    $('estado-busqueda').textContent = encontrados.length === 0 ? 'No se encontraron discos' : textoCantidad(encontrados.length);
    listaBusqueda.replaceChildren(...encontrados.map(({ d, i }) => {
      const fila = crear('li');
      const boton = crear('button', 'busqueda-resultado');
      boton.type = 'button';
      boton.append(crear('strong', '', d.titulo), crear('span', '', `${d.banda} · ${d.mes}`));
      boton.addEventListener('click', () => {
        consulta.value = '';
        dibujarBusqueda();
        ir(i);
        $('ficha-disco').focus();
      });
      fila.append(boton);
      return fila;
    }));
  };

  consulta.addEventListener('input', dibujarBusqueda);
  consulta.addEventListener('focus', dibujarBusqueda);
  consulta.addEventListener('click', () => {
    if (resultados.hidden) dibujarBusqueda();
  });
  $('formulario-busqueda').addEventListener('submit', (e) => {
    e.preventDefault();
    listaBusqueda.querySelector('button')?.click();
  });
  // En pantallas táctiles, el campo puede perder el foco antes de que llegue el clic.
  const cerrarBusquedaDesdeFuera = (e) => {
    if (!buscador.contains(e.target)) resultados.hidden = true;
  };
  document.addEventListener('pointerdown', cerrarBusquedaDesdeFuera);
  document.addEventListener('focusin', cerrarBusquedaDesdeFuera);
  buscador.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !resultados.hidden) {
      e.preventDefault();
      consulta.value = '';
      dibujarBusqueda();
      consulta.focus();
      return;
    }

    if (resultados.hidden || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return;

    const botones = [...listaBusqueda.querySelectorAll('button')];
    if (botones.length === 0) return;

    e.preventDefault();
    const posicion = botones.indexOf(e.target);
    const siguiente = e.key === 'ArrowDown'
      ? botones[Math.min(posicion + 1, botones.length - 1)]
      : posicion === -1 ? botones.at(-1) : (botones[posicion - 1] ?? consulta);
    if (siguiente !== e.target) siguiente.focus();
  });
  buscador.hidden = false;

  $('anterior').addEventListener('click', () => ir(actual - 1));
  $('siguiente').addEventListener('click', () => ir(actual + 1));
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (visor.open || buscador.contains(e.target)) return;
    if (e.key === 'ArrowLeft') ir(actual - 1);
    if (e.key === 'ArrowRight') ir(actual + 1);
  });
  window.addEventListener('hashchange', leerDireccion);

  leerDireccion();
})();
