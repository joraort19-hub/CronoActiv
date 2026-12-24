/* CronoActiv · 02_calendario.js · festivos de México y cuentas en días hábiles */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util;
  const C = (CA.cal = {});

  function nLunes(anio, mes, n) {
    const d1 = U.dia(anio, mes, 1);
    return d1 + ((8 - U.dow(d1)) % 7) + 7 * (n - 1);
  }
  function primerDomingo(anio, mes) {
    const d1 = U.dia(anio, mes, 1);
    return d1 + ((7 - U.dow(d1)) % 7);
  }

  /* Días de descanso obligatorio del artículo 74 de la Ley Federal del Trabajo
     (fracción VII según la reforma publicada en el DOF el 30 de septiembre de 2024). */
  C.festivosMX = function (anio) {
    const f = [
      [U.dia(anio, 1, 1), 'Año Nuevo'],
      [nLunes(anio, 2, 1), 'Día de la Constitución'],
      [nLunes(anio, 3, 3), 'Natalicio de Benito Juárez'],
      [U.dia(anio, 5, 1), 'Día del Trabajo'],
      [U.dia(anio, 9, 16), 'Día de la Independencia'],
      [nLunes(anio, 11, 3), 'Día de la Revolución'],
      [U.dia(anio, 12, 25), 'Navidad']
    ];
    if (anio >= 2024 && (anio - 2024) % 6 === 0) f.push([U.dia(anio, 10, 1), 'Transmisión del Poder Ejecutivo Federal']);
    if (anio < 2024 && anio >= 1934 && (anio - 2018) % 6 === 0) f.push([U.dia(anio, 12, 1), 'Transmisión del Poder Ejecutivo Federal']);
    if (anio >= 2024 && (anio - 2024) % 3 === 0) f.push([primerDomingo(anio, 6), 'Jornada electoral federal']);
    f.sort(function (a, b) { return a[0] - b[0]; });
    return f.map(function (x) { return { dia: x[0], fecha: U.deDia(x[0]), nombre: x[1] }; });
  };

  C.PREDETERMINADO = function () { return { modo: 'habiles', habiles: [0, 1, 1, 1, 1, 1, 0], festivosMX: true, extra: [] }; };

  /* cfg: { modo:'habiles'|'naturales', habiles:[dom..sáb], festivosMX:bool, extra:[{fecha,nombre}] } */
  C.crear = function (cfg) {
    cfg = cfg || {};
    const natural = cfg.modo === 'naturales';
    let hab = Array.isArray(cfg.habiles) && cfg.habiles.length === 7 ? cfg.habiles.map(Boolean) : [false, true, true, true, true, true, false];
    if (!hab.some(Boolean)) hab = [true, true, true, true, true, true, true];
    const usaMX = cfg.festivosMX !== false;
    const extra = new Map();
    (cfg.extra || []).forEach(function (x) {
      const n = U.aDia(typeof x === 'string' ? x : x && x.fecha);
      if (!isNaN(n)) extra.set(n, (x && x.nombre) || 'Día inhábil');
    });
    const cache = {};
    function mx(n) {
      const a = U.partes(n).a;
      let m = cache[a];
      if (!m) { m = cache[a] = new Map(); C.festivosMX(a).forEach(function (f) { m.set(f.dia, f.nombre); }); }
      return m.get(n) || null;
    }
    const TOPE = 4000;
    const cal = {
      natural: natural,
      habiles: hab,
      /* Nombre del festivo o inhábil propio de ese día, o null. */
      festivo: function (n) { return extra.get(n) || (usaMX ? mx(n) : null) || null; },
      esHabil: function (n) {
        if (natural) return true;
        if (!hab[U.dow(n)]) return false;
        if (extra.has(n)) return false;
        if (usaMX && mx(n)) return false;
        return true;
      },
      sig: function (n) { let i = 0; while (!cal.esHabil(n) && i++ < TOPE) n++; return n; },
      ant: function (n) { let i = 0; while (!cal.esHabil(n) && i++ < TOPE) n--; return n; },
      /* k días hábiles después de n (k puede ser negativo). sumar(n, 0) es el propio n o el siguiente hábil. */
      sumar: function (n, k) {
        let i = 0;
        if (k >= 0) { n = cal.sig(n); while (k > 0 && i++ < TOPE * 10) { n++; if (cal.esHabil(n)) k--; } return n; }
        n = cal.ant(n); while (k < 0 && i++ < TOPE * 10) { n--; if (cal.esHabil(n)) k++; } return n;
      },
      /* Días hábiles dentro de [a, b], ambos incluidos. */
      contar: function (a, b) {
        if (b < a) return 0;
        if (natural) return b - a + 1;
        let c = 0;
        for (let n = a; n <= b && n - a < TOPE * 10; n++) if (cal.esHabil(n)) c++;
        return c;
      },
      /* Distancia con signo en días hábiles de a hacia b (0 si caen en el mismo día hábil). */
      distancia: function (a, b) {
        a = cal.sig(a); b = cal.sig(b);
        if (b === a) return 0;
        return b > a ? cal.contar(a, b) - 1 : -(cal.contar(b, a) - 1);
      },
      /* Último día de una actividad que empieza en ini y dura dur días hábiles. */
      fin: function (ini, dur) { return dur <= 1 ? cal.sig(ini) : cal.sumar(ini, dur - 1); },
      diasPorSemana: function () { return natural ? 7 : hab.filter(Boolean).length; }
    };
    return cal;
  };
})();
