/* A stand-in for the Claude artifact runtime, injected before the page script.
   The page asks for capabilities through claude.use(name) and is written to
   cope with null, so each fixture decides what exists and what does not.

   Injected with page.addInitScript, which runs in the browser, so this file is
   plain ES5 with no imports. Options are read from window.__FIXTURE, set by
   the test just before. */
(function () {
  var o = window.__FIXTURE || {};
  var sessions = o.sessions || [];
  var meals = o.meals || [];
  var weights = o.weights || [];
  var config = o.config || {};
  var has = o.has || { db: true, sample: true, dictation: true, user: true };

  function iso(d) {
    return new Date(d.getTime() - d.getTimezoneOffset() * 6e4)
      .toISOString().slice(0, 10);
  }
  window.__daysAgo = function (n) {
    var d = new Date(); d.setDate(d.getDate() - n); return iso(d);
  };

  var store = {
    sessions: sessions,
    meals: meals,
    weights: weights,
    config: Object.keys(config).map(function (k) {
      return Object.assign({ __id: k }, config[k]);
    })
  };

  function snap(v, id) {
    return { id: id, exists: v != null, data: function () { return v; } };
  }

  function docNode(path) {
    var parts = String(path).split("/");
    var coll = parts[0], id = parts.slice(1).join("/");
    return {
      get: function () {
        var rows = store[coll] || [];
        for (var i = 0; i < rows.length; i++) {
          if (rows[i].__id === id || rows[i].date === id || rows[i].id === id) {
            return Promise.resolve(snap(rows[i], id));
          }
        }
        return Promise.resolve(snap(null, id));
      },
      set: function (v) {
        var rows = store[coll] = store[coll] || [];
        for (var i = 0; i < rows.length; i++) {
          if (rows[i].__id === id || rows[i].date === id || rows[i].id === id) {
            rows[i] = Object.assign({ __id: id }, v); return Promise.resolve();
          }
        }
        rows.push(Object.assign({ __id: id }, v));
        return Promise.resolve();
      },
      update: function (v) { return this.set(v); },
      delete: function () {
        var rows = store[coll] || [];
        store[coll] = rows.filter(function (r) {
          return !(r.__id === id || r.date === id || r.id === id);
        });
        return Promise.resolve();
      }
    };
  }

  /* Enough of the query builder to be faithful: ==, in, < and > filters,
     ordering and limit. The app leans on where("day","==",...) to keep one
     training day's history apart from another's, so a builder that ignored
     filters would quietly mix them and make the fixtures lie. */
  function collection(name, filters, order, cap) {
    filters = filters || [];
    function q(f, o, c) { return collection(name, f, o, c); }
    return {
      where: function (field, op, value) {
        return q(filters.concat([[field, op, value]]), order, cap);
      },
      orderBy: function (field, dir) {
        return q(filters, [field, dir || "asc"], cap);
      },
      limit: function (n) { return q(filters, order, n); },
      doc: function (id) { return docNode(name + "/" + id); },
      get: function () {
        var rows = (store[name] || []).filter(function (r) {
          return filters.every(function (f) {
            var v = r[f[0]], op = f[1], want = f[2];
            if (op === "==") return v === want;
            if (op === "!=") return v !== want;
            if (op === "in") return (want || []).indexOf(v) !== -1;
            if (op === "<") return v < want;
            if (op === "<=") return v <= want;
            if (op === ">") return v > want;
            if (op === ">=") return v >= want;
            return true;
          });
        });
        if (order) {
          var k = order[0], sign = order[1] === "desc" ? -1 : 1;
          rows = rows.slice().sort(function (a, b) {
            return a[k] === b[k] ? 0 : (a[k] < b[k] ? -1 : 1) * sign;
          });
        }
        if (cap != null) rows = rows.slice(0, cap);
        return Promise.resolve({
          docs: rows.map(function (v) { return snap(v, v.__id || v.date || v.id); })
        });
      },
      onSnapshot: function () { return function () {}; }
    };
  }

  var db = { collection: collection, doc: docNode };

  var sample = function (input, opts) {
    var text = JSON.stringify(o.sampleReply || { items: [] });
    if (opts && opts.onText) opts.onText({ text: text, delta: text });
    window.__lastPrompt = typeof input === "string"
      ? input : JSON.stringify(input);
    return Promise.resolve({ text: text, truncated: false });
  };
  sample.json = function (input) {
    window.__lastPrompt = typeof input === "string"
      ? input : JSON.stringify(input);
    return Promise.resolve(o.sampleReply || { items: [] });
  };
  sample.limits = function () {
    return Promise.resolve({ images: !!o.images });
  };

  var dictation = {
    start: function () {
      setTimeout(function () {
        (window.__onFinal || []).forEach(function (fn) {
          fn({ text: o.spoken || "" });
        });
        (window.__onState || []).forEach(function (fn) {
          fn({ state: "idle", reason: "stopped" });
        });
      }, 120);
      return Promise.resolve();
    },
    stop: function () { return Promise.resolve(); },
    onPartial: function () {},
    onFinal: function (fn) { (window.__onFinal = window.__onFinal || []).push(fn); },
    onState: function (fn) { (window.__onState = window.__onState || []).push(fn); }
  };

  var user = {
    id: function () { return Promise.resolve("test-viewer"); },
    isOwner: function () { return true; },
    canEdit: function () { return true; }
  };

  var map = { db: db, sample: sample, dictation: dictation, user: user };

  window.claude = {
    use: function (name) {
      return Promise.resolve(has[name] ? (map[name] || null) : null);
    }
  };
  window.__store = store;
})();
