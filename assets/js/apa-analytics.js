/**
 * ============================================================================
 * SISTEMA INTEGRAL DE ANALÍTICA WEB Y MEDICIÓN DE EVENTOS - APA
 * Portal Oficial: Asociación de Plateras y Plateros Argentinos
 * ============================================================================
 * 1. Reemplazá 'G-XXXXXXXXXX' por tu ID real de Google Analytics 4 cuando lo crees.
 * 2. Reemplazá 'XXXXXXXXXX' por tu ID real de Microsoft Clarity cuando lo crees.
 * 3. Mientras tanto, el sistema funciona en Modo Prueba Local y podés ver
 *    todos los eventos en vivo abriendo la web con ?analytics=1 o pulsando Alt+Shift+A.
 */
window.APA_ANALYTICS_CONFIG = {
  ga4MeasurementId: 'G-0GD5ZFH5BH',
  clarityProjectId: 'ziad69y1pw',
  siteDomain: window.location.hostname || 'local',
  enableLocalInspector: true
};

(function () {
  'use strict';

  var STORAGE_KEY = 'apa_analytics_log';
  var INSPECTOR_SESSION_KEY = 'apa_inspector_open';
  var MAX_LOGS = 150;
  var memoryLogs = [];

  var cfg = window.APA_ANALYTICS_CONFIG || {};
  var gaId = String(cfg.ga4MeasurementId || '').trim();
  var clarityId = String(cfg.clarityProjectId || '').trim();

  var hostname = String(window.location.hostname || '').toLowerCase();
  var isProductionHost = hostname === 'platerosargentinos.org.ar' || hostname === 'www.platerosargentinos.org.ar';
  var forceTrack = false;
  try {
    var trackParam = new URLSearchParams(window.location.search).get('track');
    if (trackParam === '1') {
      window.sessionStorage.setItem('apa_force_track', '1');
      forceTrack = true;
    } else if (trackParam === '0') {
      window.sessionStorage.removeItem('apa_force_track');
      forceTrack = false;
    } else {
      forceTrack = window.sessionStorage.getItem('apa_force_track') === '1';
    }
  } catch (e) {
    forceTrack = /[?&]track=1(?:&|$)/.test(window.location.search);
  }
  var shouldTrackExternal = isProductionHost || forceTrack;

  var isGa4Active = shouldTrackExternal && /^(G|GTM|GT)-[A-Z0-9]+$/i.test(gaId) && !/^(G|GTM|GT)-X+$/i.test(gaId);
  var isClarityActive = shouldTrackExternal && Boolean(clarityId) && !/^X+$/i.test(clarityId);
  var isPulseActive = shouldTrackExternal;

  // --------------------------------------------------------------------------
  // 1. INICIALIZACIÓN DE PROVEEDORES EXTERNOS (GA4 + MICROSOFT CLARITY + PULSE)
  // --------------------------------------------------------------------------
  if (isPulseActive && !document.querySelector('script[data-site="platerosargentinos"]')) {
    var pulseScript = document.createElement('script');
    pulseScript.defer = true;
    pulseScript.src = 'https://ecomarvex.com/pulse/tracker.js';
    pulseScript.setAttribute('data-site', 'platerosargentinos');
    document.head.appendChild(pulseScript);
  }
  if (isGa4Active) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', gaId, { send_page_view: false });

    var gaScript = document.createElement('script');
    gaScript.async = true;
    gaScript.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(gaId);
    document.head.appendChild(gaScript);
  }

  if (isClarityActive) {
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () {
        (c[a].q = c[a].q || []).push(arguments);
      };
      t = l.createElement(r);
      t.async = 1;
      t.src = 'https://www.clarity.ms/tag/' + encodeURIComponent(i);
      y = l.getElementsByTagName(r)[0];
      if (y && y.parentNode) {
        y.parentNode.insertBefore(t, y);
      } else {
        l.head.appendChild(t);
      }
    })(window, document, 'clarity', 'script', clarityId);
  }

  // --------------------------------------------------------------------------
  // 2. UTILIDADES DE ALMACENAMIENTO Y DESPACHO CENTRAL
  // --------------------------------------------------------------------------
  function readLogs() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return memoryLogs.slice();
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : memoryLogs.slice();
    } catch (e) {
      return memoryLogs.slice();
    }
  }

  function writeLogs(logs) {
    var trimmed = logs.slice(-MAX_LOGS);
    memoryLogs = trimmed;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch (e) {
      // Fallback en memoria si localStorage está bloqueado
    }
  }

  function clearLogs() {
    memoryLogs = [];
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      // Ignorar
    }
    renderInspector();
  }

  function formatTime(date) {
    return date.toLocaleTimeString('es-AR', { hour12: false });
  }

  function cleanText(str, maxLen) {
    return String(str || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLen || 90);
  }

  function extractFileName(url) {
    try {
      var clean = String(url || '').split('#')[0].split('?')[0];
      var parts = clean.split('/');
      return decodeURIComponent(parts[parts.length - 1] || clean);
    } catch (e) {
      return String(url || '');
    }
  }

  function detectSection(el) {
    if (!el || !el.closest) return 'general';
    var container = el.closest('section, main, footer, .modal-card, .treasury-panel, .inscription-panel, .book-open-spread');
    if (!container) return 'general';
    if (container.id) return container.id;
    if (container.classList && container.classList.length > 0) {
      return container.classList[0];
    }
    return container.tagName.toLowerCase();
  }

  /**
   * Función pública central para registrar cualquier evento personalizado.
   */
  window.apaTrack = function (eventName, params) {
    var cleanParams = params && typeof params === 'object' ? params : {};
    var now = new Date();

    var payload = {
      event: String(eventName || 'custom_event'),
      timestamp: formatTime(now),
      iso_time: now.toISOString(),
      page_path: window.location.pathname || '/',
      page_title: document.title || '',
      device: window.innerWidth < 768 ? 'movil' : 'escritorio',
      domain: cfg.siteDomain || window.location.hostname || 'local',
      params: cleanParams
    };

    if (isGa4Active && typeof window.gtag === 'function') {
      var gaParams = Object.assign(
        {
          page_path: payload.page_path,
          page_title: payload.page_title,
          device_type: payload.device
        },
        cleanParams
      );
      if (payload.event === 'page_view') {
        gaParams.page_location = window.location.href;
      }
      window.gtag('event', payload.event, gaParams);
    }

    if (isClarityActive && typeof window.clarity === 'function') {
      window.clarity('event', payload.event);
    }

    if (cfg.enableLocalInspector !== false) {
      var logs = readLogs();
      logs.push(payload);
      writeLogs(logs);
      renderInspector();
    }

    return payload;
  };

  // --------------------------------------------------------------------------
  // 3. INSTRUMENTACIÓN AUTOMÁTICA DE EVENTOS
  // --------------------------------------------------------------------------
  function wrapGlobalFunction(fnName, onCall) {
    var currentFn = window[fnName];
    if (typeof currentFn !== 'function' || currentFn.__apaWrapped) return false;
    var wrapped = function () {
      try {
        onCall.apply(this, arguments);
      } catch (e) {
        // Nunca interrumpir la interacción original
      }
      return currentFn.apply(this, arguments);
    };
    wrapped.__apaWrapped = true;
    window[fnName] = wrapped;
    return true;
  }

  function setupVideoTracking() {
    var videos = document.querySelectorAll('video');
    videos.forEach(function (video) {
      if (video.classList.contains('hero-video-bg')) return;
      if (!video.hasAttribute('controls') && video.id !== 'playerLibroModal') return;
      if (video.__apaVideoBound) return;
      video.__apaVideoBound = true;

      var milestonesSent = {};

      function resetMilestones() {
        milestonesSent = {};
      }

      function getVideoTitle() {
        if (video.dataset && video.dataset.apaVideoTitle) {
          return video.dataset.apaVideoTitle;
        }
        var modalTitle = document.getElementById('modalVideoTitulo');
        if (modalTitle && modalTitle.textContent) {
          return cleanText(modalTitle.textContent, 100);
        }
        return cleanText(video.getAttribute('title') || extractFileName(video.currentSrc || video.src), 100);
      }

      function getVideoFile() {
        return extractFileName(video.currentSrc || video.getAttribute('src') || '');
      }

      video.addEventListener('loadedmetadata', resetMilestones);

      video.addEventListener('play', function () {
        window.apaTrack('video_play', {
          titulo: getVideoTitle(),
          archivo: getVideoFile()
        });
      });

      video.addEventListener('pause', function () {
        if (!video.ended && video.duration > 0 && video.currentTime > 0 && video.currentTime < video.duration) {
          var pct = Math.round((video.currentTime / video.duration) * 100);
          window.apaTrack('video_pause', {
            titulo: getVideoTitle(),
            archivo: getVideoFile(),
            porcentaje: pct
          });
        }
      });

      video.addEventListener('timeupdate', function () {
        if (!video.duration || video.duration <= 0) return;
        var pct = (video.currentTime / video.duration) * 100;
        [25, 50, 75].forEach(function (threshold) {
          if (pct >= threshold && !milestonesSent[threshold]) {
            milestonesSent[threshold] = true;
            window.apaTrack('video_progress', {
              titulo: getVideoTitle(),
              archivo: getVideoFile(),
              porcentaje: threshold
            });
          }
        });
      });

      video.addEventListener('ended', function () {
        window.apaTrack('video_complete', {
          titulo: getVideoTitle(),
          archivo: getVideoFile(),
          porcentaje: 100
        });
      });
    });
  }

  function setupClickTracking() {
    document.addEventListener('click', function (e) {
      var target = e.target;
      if (!target || !target.closest) return;

      // Ignorar clics dentro del propio Inspector de Analítica
      if (target.closest('#apa-analytics-inspector')) return;

      // Hotspot interactivo en la Muestra Digital
      var hotspot = target.closest('.interactive-hotspot');
      if (hotspot) {
        window.apaTrack('muestra_hotspot_click', {
          detalle: cleanText(hotspot.getAttribute('title') || 'hotspot', 100)
        });
        return;
      }

      var link = target.closest('a[href]');
      if (link) {
        var rawHref = (link.getAttribute('href') || '').trim();
        var resolvedHref = link.href || rawHref;
        var linkText = cleanText(link.textContent || link.getAttribute('title') || link.getAttribute('aria-label') || rawHref, 80);
        var cleanPath = rawHref.split('#')[0].split('?')[0].toLowerCase();

        // 1. Descargas de PDF y documentos
        if (/\.(pdf|docx?|zip)$/i.test(cleanPath) || link.hasAttribute('download')) {
          window.apaTrack('file_download', {
            archivo: extractFileName(rawHref),
            url: resolvedHref,
            texto_boton: linkText
          });
          return;
        }

        // 2. Clics a WhatsApp
        if (/wa\.me|whatsapp\.com/i.test(rawHref)) {
          window.apaTrack('whatsapp_click', {
            boton: linkText,
            destino_url: resolvedHref,
            seccion: detectSection(link)
          });
          return;
        }

        // 3. Formulario de carga de obras para socios
        if (/forms\.gle|docs\.google\.com\/forms/i.test(rawHref)) {
          window.apaTrack('formulario_socio_click', {
            boton: linkText,
            url: resolvedHref,
            seccion: detectSection(link)
          });
          return;
        }

        // 4. Redes sociales y correo oficial
        if (/instagram\.com|facebook\.com/i.test(rawHref) || /^mailto:/i.test(rawHref)) {
          var canal = 'otro';
          if (/instagram\.com/i.test(rawHref)) canal = 'instagram';
          else if (/facebook\.com/i.test(rawHref)) canal = 'facebook';
          else if (/^mailto:/i.test(rawHref)) canal = 'email';

          window.apaTrack('red_social_click', {
            canal: canal,
            boton: linkText,
            url: resolvedHref
          });
          return;
        }

        // 5. Botones CTA principales
        if (link.matches('.btn-hero-solid, .btn-hero-outline, .btn-download-pdf, .btn-dorso-primary')) {
          window.apaTrack('cta_click', {
            boton: linkText,
            destino: rawHref
          });
          return;
        }
      }

      // Botones CTA que no son enlaces <a>
      var ctaBtn = target.closest('.btn-hero-solid, .btn-hero-outline, .btn-download-pdf, .btn-dorso-primary');
      if (ctaBtn) {
        window.apaTrack('cta_click', {
          boton: cleanText(ctaBtn.textContent || ctaBtn.getAttribute('title'), 80),
          destino: 'accion_en_pagina'
        });
      }
    }, true);
  }

  function setupScrollTracking() {
    var scrollMilestones = {};
    var ticking = false;

    function checkScroll() {
      ticking = false;
      var docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) return;
      var pct = Math.min(100, Math.round((window.scrollY / docHeight) * 100));

      [25, 50, 75, 90].forEach(function (level) {
        if (pct >= level && !scrollMilestones[level]) {
          scrollMilestones[level] = true;
          window.apaTrack('scroll_depth', { porcentaje: level });
        }
      });
    }

    window.addEventListener(
      'scroll',
      function () {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(checkScroll);
        }
      },
      { passive: true }
    );
  }

  function setupWrappers() {
    // Modal de video en index.html
    wrapGlobalFunction('abrirVideoLibro', function (videoSrc, titulo, formato) {
      var player = document.getElementById('playerLibroModal');
      if (player) {
        player.dataset.apaVideoTitle = titulo || '';
      }
      window.apaTrack('video_modal_open', {
        titulo: titulo || '',
        archivo: extractFileName(videoSrc || ''),
        formato: formato || ''
      });
    });

    // Modal de consulta WhatsApp de obra en index.html
    wrapGlobalFunction('abrirConsultaWhatsApp', function (obra, autor, telefono) {
      window.apaTrack('whatsapp_modal_obra', {
        obra: obra || '',
        autor: autor || '',
        telefono: telefono || ''
      });
    });

    // Filtro de disciplinas/categorías en index.html
    wrapGlobalFunction('filtrarCategoria', function (cat, el) {
      var origin = el && el.classList && el.classList.contains('visual-category-card')
        ? 'carrusel_disciplinas'
        : 'barra_filtros';
      window.apaTrack('catalogo_filtro', {
        categoria: cat || 'todas',
        origen: origin
      });
    });

    // Navegación de pliegos en Muestra Digital Interactiva
    var hadRenderPage = wrapGlobalFunction('renderPage', function (idx) {
      window.apaTrack('muestra_pliego_vista', {
        pliego_numero: Number(idx) + 1
      });
    });

    // Si renderPage(0) ya corrió al cargar el script inline antes de este defer, registrar vista inicial del pliego 1
    if (hadRenderPage) {
      window.apaTrack('muestra_pliego_vista', {
        pliego_numero: 1
      });
    }
  }

  // --------------------------------------------------------------------------
  // 4. INSPECTOR VISUAL EN VIVO (MODO PRUEBA LOCAL)
  // --------------------------------------------------------------------------
  function isInspectorEnabled() {
    if (cfg.enableLocalInspector === false) return false;
    try {
      var search = new URLSearchParams(window.location.search);
      if (search.get('analytics') === '1' || search.get('debug') === '1') {
        window.sessionStorage.setItem(INSPECTOR_SESSION_KEY, '1');
        return true;
      }
      if (search.get('analytics') === '0') {
        window.sessionStorage.setItem(INSPECTOR_SESSION_KEY, '0');
        return false;
      }
      return window.sessionStorage.getItem(INSPECTOR_SESSION_KEY) === '1';
    } catch (e) {
      return /[?&](analytics|debug)=1/.test(window.location.search);
    }
  }

  var ADMIN_STORAGE_KEY = 'apa_admin_user';

  function isUserAdmin() {
    try {
      var search = new URLSearchParams(window.location.search);
      if (search.get('admin') === '1' || search.get('analytics') === '1') {
        window.localStorage.setItem(ADMIN_STORAGE_KEY, '1');
        return true;
      }
      if (search.get('admin') === '0' || search.get('analytics') === '0') {
        window.localStorage.removeItem(ADMIN_STORAGE_KEY);
        return false;
      }
      return window.localStorage.getItem(ADMIN_STORAGE_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function setInspectorOpen(open) {
    try {
      window.sessionStorage.setItem(INSPECTOR_SESSION_KEY, open ? '1' : '0');
    } catch (e) {
      // Ignorar
    }
    var panel = document.getElementById('apa-analytics-inspector');
    var badge = document.getElementById('apa-analytics-badge-btn');
    if (open) {
      if (!panel) buildInspector();
      else panel.style.display = 'flex';
      if (badge) badge.style.display = 'none';
      renderInspector();
    } else {
      if (panel) panel.style.display = 'none';
      if (badge && isUserAdmin()) badge.style.display = 'flex';
    }
  }

  window.apaToggleInspector = function () {
    var panel = document.getElementById('apa-analytics-inspector');
    var isCurrentlyOpen = panel && panel.style.display !== 'none';
    setInspectorOpen(!isCurrentlyOpen);
  };

  function escHtml(str) {
    return String(str || '').replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m];
    });
  }

  function buildInspector() {
    if (document.getElementById('apa-analytics-inspector') || !document.body) return;

    var style = document.createElement('style');
    style.id = 'apa-analytics-inspector-styles';
    style.textContent = [
      '#apa-analytics-badge-btn{position:fixed;bottom:18px;right:18px;z-index:99998;background:rgba(13,17,23,0.92);backdrop-filter:blur(10px);color:#cbd5e1;border:1px solid rgba(148,163,184,0.35);border-radius:30px;padding:8px 16px;font-size:12px;font-weight:700;display:flex;align-items:center;gap:7px;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,0.55);transition:all .25s ease;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;letter-spacing:0.3px;}',
      '#apa-analytics-badge-btn:hover{background:#1f437c;border-color:#4d79be;color:#ffffff;transform:translateY(-2px);box-shadow:0 8px 24px rgba(31,67,124,0.6);}',
      '#apa-analytics-badge-btn .apa-badge-dot{width:7px;height:7px;border-radius:50%;background:#4ade80;box-shadow:0 0 6px #4ade80;}',
      '#apa-analytics-inspector{position:fixed;bottom:18px;right:18px;z-index:99999;width:390px;max-width:calc(100vw - 24px);max-height:78vh;background:#0d1117;color:#e2e8f0;border:1px solid rgba(148,163,184,0.32);border-radius:10px;box-shadow:0 20px 50px rgba(0,0,0,0.65);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;display:flex;flex-direction:column;overflow:hidden;font-size:12px;line-height:1.4;}',
      '#apa-analytics-inspector .apa-insp-head{background:#161b22;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,0.1);display:flex;align-items:center;justify-content:space-between;gap:8px;}',
      '#apa-analytics-inspector .apa-insp-title{font-weight:700;font-size:12.5px;color:#ffffff;letter-spacing:0.3px;}',
      '#apa-analytics-inspector .apa-insp-sub{font-size:10.5px;color:#94a3b8;margin-top:2px;}',
      '#apa-analytics-inspector .apa-insp-close{background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);color:#cbd5e1;border-radius:4px;width:26px;height:26px;cursor:pointer;font-size:16px;line-height:1;display:inline-flex;align-items:center;justify-content:center;}',
      '#apa-analytics-inspector .apa-insp-close:hover{background:#e5103e;border-color:#e5103e;color:#fff;}',
      '#apa-analytics-inspector .apa-insp-status{display:flex;gap:6px;flex-wrap:wrap;padding:8px 14px;background:#10151d;border-bottom:1px solid rgba(255,255,255,0.08);}',
      '#apa-analytics-inspector .apa-badge{font-size:10px;font-weight:600;padding:3px 7px;border-radius:99px;letter-spacing:0.2px;}',
      '#apa-analytics-inspector .apa-badge-ok{background:rgba(25,135,84,0.22);color:#4ade80;border:1px solid rgba(74,222,128,0.35);}',
      '#apa-analytics-inspector .apa-badge-local{background:rgba(245,158,11,0.16);color:#fbbf24;border:1px solid rgba(251,191,36,0.3);}',
      '#apa-analytics-inspector .apa-insp-stats{display:grid;grid-template-columns:repeat(6,1fr);gap:5px;padding:10px 12px;background:#0d1117;border-bottom:1px solid rgba(255,255,255,0.08);text-align:center;}',
      '#apa-analytics-inspector .apa-stat-box{background:#161b22;border:1px solid rgba(255,255,255,0.08);border-radius:6px;padding:6px 4px;}',
      '#apa-analytics-inspector .apa-stat-num{font-size:14px;font-weight:800;color:#ffffff;}',
      '#apa-analytics-inspector .apa-stat-lbl{font-size:9.5px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.3px;margin-top:2px;}',
      '#apa-analytics-inspector .apa-insp-list{flex:1 1 auto;overflow-y:auto;padding:8px 14px;display:flex;flex-direction:column;gap:6px;min-height:140px;}',
      '#apa-analytics-inspector .apa-ev-item{background:#161b22;border:1px solid rgba(255,255,255,0.08);border-left:3px solid #4d79be;border-radius:5px;padding:7px 9px;}',
      '#apa-analytics-inspector .apa-ev-top{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px;}',
      '#apa-analytics-inspector .apa-ev-name{font-weight:700;color:#93c5fd;font-family:monospace;font-size:11.5px;}',
      '#apa-analytics-inspector .apa-ev-time{font-size:10px;color:#64748b;}',
      '#apa-analytics-inspector .apa-ev-meta{font-size:10.5px;color:#94a3b8;margin-bottom:2px;}',
      '#apa-analytics-inspector .apa-ev-params{font-size:10.5px;color:#cbd5e1;word-break:break-word;font-family:monospace;background:rgba(0,0,0,0.28);padding:3px 6px;border-radius:3px;}',
      '#apa-analytics-inspector .apa-insp-foot{padding:8px 14px;background:#161b22;border-top:1px solid rgba(255,255,255,0.08);display:flex;justify-content:space-between;align-items:center;gap:8px;}',
      '#apa-analytics-inspector .apa-btn{background:rgba(255,255,255,0.08);color:#e2e8f0;border:1px solid rgba(255,255,255,0.18);border-radius:4px;padding:5px 10px;font-size:11px;font-weight:600;cursor:pointer;}',
      '#apa-analytics-inspector .apa-btn:hover{background:rgba(255,255,255,0.16);}',
      '#apa-analytics-inspector .apa-hint{font-size:10px;color:#64748b;}'
    ].join('');
    document.head.appendChild(style);

    // Botón flotante para abrir con 1 clic (SOLO para administradores)
    var badgeBtn = document.createElement('button');
    badgeBtn.id = 'apa-analytics-badge-btn';
    badgeBtn.type = 'button';
    badgeBtn.setAttribute('aria-label', 'Abrir panel de analítica APA');
    badgeBtn.style.display = isUserAdmin() ? 'flex' : 'none';
    badgeBtn.innerHTML = '<span class="apa-badge-dot"></span><span>📊 Métricas APA</span>';
    badgeBtn.addEventListener('click', function () {
      setInspectorOpen(true);
    });
    document.body.appendChild(badgeBtn);

    var panel = document.createElement('aside');
    panel.id = 'apa-analytics-inspector';
    panel.setAttribute('aria-label', 'Inspector de Analítica APA');
    panel.style.display = 'none';
    panel.innerHTML = [
      '<div class="apa-insp-head">',
      '  <div>',
      '    <div class="apa-insp-title">Inspector de Analítica APA</div>',
      '    <div class="apa-insp-sub">Dominio: <span id="apa-insp-domain"></span></div>',
      '  </div>',
      '  <button type="button" class="apa-insp-close" id="apa-insp-close" title="Ocultar panel">&times;</button>',
      '</div>',
      '<div class="apa-insp-status" id="apa-insp-status"></div>',
      '<div class="apa-insp-stats" id="apa-insp-stats"></div>',
      '<div class="apa-insp-list" id="apa-insp-list"></div>',
      '<div class="apa-insp-foot">',
      '  <button type="button" class="apa-btn" id="apa-insp-clear">Limpiar historial</button>',
      '  <span class="apa-hint">Diagnóstico Local</span>',
      '  <button type="button" class="apa-btn" id="apa-insp-hide">Ocultar panel</button>',
      '</div>'
    ].join('');

    document.body.appendChild(panel);

    document.getElementById('apa-insp-close').addEventListener('click', function () {
      setInspectorOpen(false);
    });
    document.getElementById('apa-insp-hide').addEventListener('click', function () {
      setInspectorOpen(false);
    });
    document.getElementById('apa-insp-clear').addEventListener('click', function () {
      clearLogs();
    });
  }

  function renderInspector() {
    var panel = document.getElementById('apa-analytics-inspector');
    if (!panel || panel.style.display === 'none') return;

    var domainEl = document.getElementById('apa-insp-domain');
    if (domainEl) domainEl.textContent = cfg.siteDomain || window.location.hostname || 'local';

    var statusEl = document.getElementById('apa-insp-status');
    if (statusEl) {
      statusEl.innerHTML = [
        '<span class="apa-badge ' + (isGa4Active ? 'apa-badge-ok' : 'apa-badge-local') + '">',
        '  GA4: ' + (isGa4Active ? 'Conectado (' + escHtml(gaId) + ')' : (shouldTrackExternal ? 'Modo Prueba Local' : 'Aislado (Staging/Local)')),
        '</span>',
        '<span class="apa-badge ' + (isClarityActive ? 'apa-badge-ok' : 'apa-badge-local') + '">',
        '  Clarity: ' + (isClarityActive ? 'Conectado' : (shouldTrackExternal ? 'Modo Prueba Local' : 'Aislado (Staging/Local)')),
        '</span>',
        '<span class="apa-badge ' + (isPulseActive ? 'apa-badge-ok' : 'apa-badge-local') + '">',
        '  Pulse: ' + (isPulseActive ? 'Conectado' : 'Aislado (Staging/Local)'),
        '</span>'
      ].join('');
    }

    var logs = readLogs();
    var counts = {
      views: 0,
      downloads: 0,
      videos: 0,
      whatsapp: 0,
      redes: 0,
      total: logs.length
    };

    logs.forEach(function (ev) {
      if (ev.event === 'page_view') counts.views++;
      else if (ev.event === 'file_download') counts.downloads++;
      else if (ev.event === 'video_play') counts.videos++;
      else if (ev.event === 'whatsapp_click' || ev.event === 'whatsapp_modal_obra') counts.whatsapp++;
      else if (ev.event === 'red_social_click') counts.redes++;
    });

    var statsEl = document.getElementById('apa-insp-stats');
    if (statsEl) {
      statsEl.innerHTML = [
        '<div class="apa-stat-box"><div class="apa-stat-num">' + counts.views + '</div><div class="apa-stat-lbl">Visitas</div></div>',
        '<div class="apa-stat-box"><div class="apa-stat-num">' + counts.downloads + '</div><div class="apa-stat-lbl">PDFs</div></div>',
        '<div class="apa-stat-box"><div class="apa-stat-num">' + counts.videos + '</div><div class="apa-stat-lbl">Videos</div></div>',
        '<div class="apa-stat-box"><div class="apa-stat-num">' + counts.whatsapp + '</div><div class="apa-stat-lbl">WhatsApp</div></div>',
        '<div class="apa-stat-box"><div class="apa-stat-num">' + counts.redes + '</div><div class="apa-stat-lbl">Redes</div></div>',
        '<div class="apa-stat-box"><div class="apa-stat-num">' + counts.total + '</div><div class="apa-stat-lbl">Eventos</div></div>'
      ].join('');
    }

    var listEl = document.getElementById('apa-insp-list');
    if (listEl) {
      if (logs.length === 0) {
        listEl.innerHTML = '<div style="color:#64748b;text-align:center;padding:24px 8px;">Sin eventos registrados todavía. Navegá o hacé clic en la página para ver la medición en vivo.</div>';
        return;
      }

      var recent = logs.slice(-50).reverse();
      listEl.innerHTML = recent
        .map(function (ev) {
          var paramEntries = Object.keys(ev.params || {})
            .map(function (k) {
              return escHtml(k) + ': ' + escHtml(ev.params[k]);
            })
            .join(' • ');

          return [
            '<div class="apa-ev-item">',
            '  <div class="apa-ev-top">',
            '    <span class="apa-ev-name">' + escHtml(ev.event) + '</span>',
            '    <span class="apa-ev-time">' + escHtml(ev.timestamp) + '</span>',
            '  </div>',
            '  <div class="apa-ev-meta">' + escHtml(ev.page_path) + ' &bull; ' + escHtml(ev.device) + '</div>',
            paramEntries ? '  <div class="apa-ev-params">' + paramEntries + '</div>' : '',
            '</div>'
          ].join('');
        })
        .join('');
    }
  }

  function setupKeyboardShortcut() {
    document.addEventListener('keydown', function (e) {
      var isKeyA = (e.key === 'a' || e.key === 'A' || e.code === 'KeyA');
      if (isKeyA && e.ctrlKey && e.altKey && e.shiftKey) {
        e.preventDefault();
        try { window.localStorage.setItem(ADMIN_STORAGE_KEY, '1'); } catch (err) {}
        buildInspector();
        window.apaToggleInspector();
      }
    });
  }

  // --------------------------------------------------------------------------
  // 5. ARRANQUE DEL SISTEMA
  // --------------------------------------------------------------------------
  function initAnalytics() {
    if (cfg.enableLocalInspector !== false) {
      if (isUserAdmin()) {
        buildInspector();
        if (isInspectorEnabled()) {
          setInspectorOpen(true);
        }
      }
    }

    setupWrappers();
    setupVideoTracking();
    setupClickTracking();
    setupScrollTracking();
    setupKeyboardShortcut();

    // Evento de entrada a la página (page_view)
    window.apaTrack('page_view', {
      pagina: window.location.pathname || '/',
      titulo: document.title || '',
      origen: document.referrer || 'directo'
    });

    renderInspector();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAnalytics);
  } else {
    initAnalytics();
  }
})();

