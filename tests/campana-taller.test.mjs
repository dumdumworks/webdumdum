import assert from "node:assert/strict";
import { test } from "node:test";
import { atribuirEnlacesTaller, esCampanaTallerMeta, formulario } from "../src/islas/formulario.js";
const tags = "?utm_source=meta&utm_medium=paid_social&utm_campaign=team_building_web";
const origin = "https://dum-dum.es";
test("Meta tags survive the workshop CTA without leaking to other domains", () => {
  for (const [prefix, route] of [["", "/eventos"], ["/en", "/en/events"]]) {
    const href = origin + prefix + "/taller-team-building" + tags;
    const cta = { href: origin + route + "?extra=1#contact-eventos" };
    const external = { href: "https://elsewhere.example/eventos" };
    const doc = { querySelectorAll: selector => {
      assert.equal(selector, "a[data-campana-taller]"); return [cta, external];
    } };
    atribuirEnlacesTaller(doc, { origin, href, search: tags + "&fbclid=do-not-copy" });
    assert.equal(cta.href, origin + route + "?extra=1&" + tags.slice(1) + "#contact-eventos");
    assert.equal(external.href, "https://elsewhere.example/eventos");
  }
});
test("organic, incomplete, duplicate, and unrelated links stay unclassified", () => {
  for (const search of ["", "?utm_source=meta", tags + "&utm_source=meta", tags.replace("meta", "google")]) {
    assert.equal(esCampanaTallerMeta(search), false);
    atribuirEnlacesTaller({ querySelectorAll: () => { throw Error("unexpected rewrite"); } }, { search });
  }
});

test("the actual form forwards the fixed marker only on valid tagged submits", async t => {
  for (const [search, valid, marked] of [[tags, true, true], ["", true, false], [tags, false, false]]) {
    await t.test(JSON.stringify([search, valid]), async st => {
      const field = (etiqueta, value, ok = true) => ({ dataset: { etiqueta }, value, checkValidity: () => ok, focus() {} });
      const elements = [field("Nombre", "QA", valid), field("Correo electrónico", "qa@example.test")];
      elements.nombre = elements[0]; elements.email = elements[1]; elements.botcheck = { checked: false };
      const handlers = {}, error = {}, date = {}, label = { textContent: "Enviar" }, arrow = {};
      const button = { querySelector: key => ({ ".btn-label": label, ".btn-arrow": arrow })[key] };
      const form = {
        elements, dataset: { textos: '{"enviando":"Enviando","obligatorios":"Falta un dato"}', clave: "not-a-live-key" },
        querySelector: key => ({ ".ev-form-err": error, "button[type=submit]": button, "[data-fecha]": date })[key],
        addEventListener: (key, fn) => { handlers[key] = fn; }, reset() {},
      };
      const ok = { querySelector: () => ({ focus() {}, addEventListener() {} }) };
      const doc = { querySelectorAll: () => [], querySelector: key => key === "[data-formulario]" ? form : ok };
      st.mock.method(globalThis, "fetch", async (_u, options) => {
        const payload = JSON.parse(options.body);
        assert.equal(payload["Web campaign"], marked ? "meta_paid_social_team_building_web" : undefined);
        assert.match(payload.Referencia, /^\d{2}\/\d{2}\/[A-Z0-9]{4}$/);
        assert.equal(payload.utm_source, undefined);
        return {ok: true, json: async () => ({success: true})};
      });
      const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
      const originalLocation = Object.getOwnPropertyDescriptor(globalThis, "location");
      Object.defineProperty(globalThis, "document", {value: doc, configurable:true});
      Object.defineProperty(globalThis, "location", {value: {origin, search}, configurable:true});
      try {
        formulario();
        await handlers.submit({preventDefault() {}});
        assert.equal(fetch.mock.callCount(), valid ? 1 : 0);
        if (valid) assert.equal(form.hidden, true);
      } finally {
        if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument); else delete globalThis.document;
        if (originalLocation) Object.defineProperty(globalThis, "location", originalLocation); else delete globalThis.location;
      }
    });
  }
});
