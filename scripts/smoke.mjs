// Prueba de humo contra una URL base (default: producción).
//   npm run smoke               → https://nakma-realty.vercel.app
//   npm run smoke -- https://nakmarealty.com
// Verifica: SSR real de una ficha, hreflang en páginas clave, y que los
// APIs respondan los códigos correctos. Sale con código 1 si algo falla.

const BASE = (process.argv[2] || process.env.SMOKE_BASE_URL || "https://nakma-realty.vercel.app").replace(/\/$/, "");

const results = [];
function ok(name, pass, detail = "") {
  results.push({ name, pass, detail });
  console.log(`${pass ? "✅" : "❌"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function getText(path) {
  const r = await fetch(`${BASE}${path}`, { redirect: "follow" });
  return { status: r.status, text: await r.text() };
}

async function main() {
  console.log(`Smoke test contra ${BASE}\n`);

  // 1. Ficha con SSR real: tomar el primer listing del sitemap.
  let listingPath = null;
  try {
    const sm = await getText("/sitemap.xml");
    const m = sm.text.match(/<loc>https?:\/\/[^<]*(\/listings\/[^<]+)<\/loc>/);
    listingPath = m ? m[1] : null;
  } catch {
    /* abajo se reporta */
  }
  if (!listingPath) {
    ok("sitemap con fichas", false, "no se encontró /listings/ en el sitemap");
  } else {
    const ficha = await getText(listingPath);
    const hasLd = ficha.text.includes("RealEstateListing");
    const notEmpty = !/does not exist|no existe/i.test(ficha.text);
    const hasPanel = /SEND INQUIRY|ENVIAR CONSULTA|Send inquiry|Enviar consulta/i.test(ficha.text);
    ok(`ficha ${listingPath} responde 200`, ficha.status === 200, `status ${ficha.status}`);
    ok("ficha: HTML inicial trae el contenido (SSR)", hasLd && notEmpty, hasPanel ? "con panel de conversión" : "");
  }

  // 1b. Slug inexistente → 404 real.
  const fake = await getText("/listings/no-existe-xyz-123");
  ok("slug inexistente devuelve 404", fake.status === 404, `status ${fake.status}`);

  // 2. hreflang en páginas clave.
  const pages = ["/", "/listings", "/sell", "/invest", "/es/vender", "/es/invertir"];
  for (const p of pages) {
    const r = await getText(p);
    // Next emite el atributo como hrefLang (el HTML es case-insensitive).
    const has = /hreflang="x-default"/i.test(r.text) && /hreflang="es"/i.test(r.text);
    ok(`hreflang en ${p}`, r.status === 200 && has, `status ${r.status}`);
  }

  // 3. APIs.
  const leadsGet = await fetch(`${BASE}/api/leads`, { method: "GET" });
  ok("GET /api/leads → 405", leadsGet.status === 405, `status ${leadsGet.status}`);

  const leadsEmpty = await fetch(`${BASE}/api/leads`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  ok("POST /api/leads vacío → 400", leadsEmpty.status === 400, `status ${leadsEmpty.status}`);

  const cron = await fetch(`${BASE}/api/cron/alerts`);
  ok("GET /api/cron/alerts sin secreto → 401", cron.status === 401, `status ${cron.status}`);

  const radarIngest = await fetch(`${BASE}/api/radar/ingest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: [] }),
  });
  ok("POST /api/radar/ingest sin llave → 401", radarIngest.status === 401, `status ${radarIngest.status}`);

  const radarRules = await fetch(`${BASE}/api/radar/rules`);
  ok("GET /api/radar/rules sin llave → 401", radarRules.status === 401, `status ${radarRules.status}`);

  const failed = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failed.length}/${results.length} pruebas en verde`);
  if (failed.length > 0) process.exit(1);
}

main().catch((e) => {
  console.error("Smoke test falló de raíz:", e.message);
  process.exit(1);
});
