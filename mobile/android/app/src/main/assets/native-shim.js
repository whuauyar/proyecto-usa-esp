// Inyectado por la app Android solo en el origen de la web (ver DownloadsPlugin.java).
// El WebView no sabe bajar enlaces blob:/data: ni abrir pestañas nuevas: aquí se pasan a nativo.
(function () {
  if (window.__usaEspNativeShim) return;
  window.__usaEspNativeShim = true;

  function plugin() {
    var cap = window.Capacitor;
    return cap && cap.Plugins ? cap.Plugins.NativeDownloads : null;
  }

  function isLocalData(href) {
    return typeof href === 'string' && (href.indexOf('blob:') === 0 || href.indexOf('data:') === 0);
  }

  function save(href, name) {
    var p = plugin();
    if (!p) return false;
    fetch(href)
      .then(function (r) { return r.blob(); })
      .then(function (blob) {
        return new Promise(function (resolve, reject) {
          var reader = new FileReader();
          reader.onload = function () {
            var s = String(reader.result);
            resolve({ name: name || '', mime: blob.type || '', data: s.slice(s.indexOf(',') + 1) });
          };
          reader.onerror = function () { reject(reader.error); };
          reader.readAsDataURL(blob);
        });
      })
      .then(function (file) { return p.save(file); })
      .catch(function (e) { console.error('[native-shim] download failed', e); });
    return true;
  }

  // link.click() hecho por código (también con enlaces que no están en el documento)
  var nativeClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (isLocalData(this.href) && save(this.href, this.getAttribute('download'))) return;
    return nativeClick.apply(this, arguments);
  };

  // Clic del usuario en <a href="blob:|data:" download>
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a || !isLocalData(a.href)) return;
    if (save(a.href, a.getAttribute('download'))) ev.preventDefault();
  }, true);

  // window.open: sin pestañas en el WebView. Vacío -> null (la web baja el archivo en su lugar);
  // otro sitio -> navegador o app externa; mismo sitio -> se navega aquí.
  window.open = function (url) {
    if (!url || url === 'about:blank') return null;
    var target;
    try { target = new URL(String(url), location.href); } catch (e) { return null; }
    if (target.origin === location.origin) {
      location.assign(target.href);
      return null;
    }
    var p = plugin();
    if (p) p.openExternal({ url: target.href }).catch(function () {});
    return null;
  };
})();
