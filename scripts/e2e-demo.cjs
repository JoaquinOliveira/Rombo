// Prueba de punta a punta en modo demo (sin base de datos).
// Uso: npm run dev  (en otra terminal)  y después  npm run e2e
// Otra dirección: E2E_URL=https://rombo-app.vercel.app npm run e2e
const { chromium } = require("playwright");

const U = process.env.E2E_URL || "http://localhost:5173";
const SHOTS = process.env.E2E_SHOTS || "";
const today = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
})();
let failures = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? "✓" : "✗"} ${msg}`);
  if (!cond) failures++;
};

(async () => {
  const proxy = process.env.https_proxy ? { server: process.env.https_proxy, bypass: "localhost,127.0.0.1" } : undefined;
  const browser = await chromium.launch({ proxy });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && !/favicon|fonts\./.test(m.text()) && errors.push(m.text()));
  p.on("dialog", (d) => d.accept());
  const shot = async (name, page = p) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  const seen = (sel, page = p) =>
    page
      .locator(sel)
      .first()
      .waitFor({ timeout: 8000 })
      .then(
        () => true,
        () => false,
      );
  const demo = () => p.evaluate(() => JSON.parse(localStorage.getItem("rombo.demo.v1")));

  // Alta en modo demo, con términos.
  await p.goto(U + "/entrar");
  await p.click("text=Probar sin cuenta (modo demo)");
  await p.waitForURL(/bienvenida/);
  await p.fill("#pf-name", "Profe Prueba");
  await p.click("text=Crear mi perfil");
  ok(await seen("text=marcá las dos casillas"), "sin aceptar términos no deja seguir");
  await p.check("text=Acepto los");
  await p.check("text=Si cargo a menores");
  await p.click("text=Crear mi perfil");
  await p.waitForURL(/\/app\/empezar$/);
  ok(await seen("text=Armá tu plantel"), "después del perfil propone armar el plantel");
  await p.click("text=Jugadores individuales");
  ok(await seen("text=+ Otro jugador"), "modo individual pide jugadores con sus días");
  await p.click("text=Lo hago después");
  await p.waitForURL(/\/app$/);
  ok(await seen("a:has-text('Armá tu plantel')"), "Hoy ofrece armar el plantel si está vacío");
  ok(!!(await demo()).profile.acceptedTermsAt, "guarda la aceptación de términos");

  // Grupos: hoy es gratis, se pueden armar varios.
  await p.goto(U + "/app/grupos");
  await p.click("text=+ Nuevo grupo");
  await p.fill("#group-name", "Sub-12 A");
  await p.fill("#group-cat", "Sub-12");
  await p.click("form button.btn-primary");
  await p.waitForSelector("a:has-text('Sub-12 A')");
  await p.click("text=+ Nuevo grupo");
  await p.fill("#group-name", "Quinta");
  await p.click("form button.btn-primary");
  await p.waitForSelector("a:has-text('Quinta')");
  ok((await p.locator("[role=alert]").count()) === 0, "deja armar un segundo grupo");
  for (const name of ["Juan Pérez", "Tomás Gómez", "Lucas Díaz"]) {
    if (await seen("text=+ Agregar jugador")) await p.click("text=+ Agregar jugador");
    await p.fill("#player-name", name);
    const chip = p.locator("form >> button:has-text('Sub-12 A')");
    if ((await chip.getAttribute("aria-pressed")) !== "true") await chip.click();
    await p.click("form button.btn-primary");
    await p.waitForSelector(`a:has-text('${name}')`);
  }
  const d1 = await demo();
  const gid = d1.groups.find((g) => g.name === "Sub-12 A").id;
  const juan = d1.players.find((x) => x.name === "Juan Pérez");
  const lucas = d1.players.find((x) => x.name === "Lucas Díaz");
  ok(d1.players.length === 3 && d1.players.every((x) => x.groupIds.includes(gid)), "3 jugadores en el grupo");

  // Ejercicio de gimnasio propio.
  await p.goto(U + "/app/gimnasio/nuevo");
  await p.fill("#gx-title", "Nórdico con banda");
  await p.click("button:has-text('Isquiotibiales')");
  await p.fill("#gx-steps", "Arrodillado, banda atada arriba.\nBajar lento.");
  await p.click("text=Guardar ejercicio");
  await p.waitForSelector("h1:has-text('Nórdico con banda')");
  const gx = p.url().split("/").pop();
  await p.goto(U + "/app/gimnasio");
  ok(await seen("a:has-text('Nórdico con banda') >> text=Mío"), "el ejercicio propio aparece en la biblioteca");

  // Rutina para el grupo de chicos: aviso de edad.
  await p.goto(`${U}/app/sesiones/nueva?tipo=gimnasio&grupo=${gid}&agregar=${gx}&fecha=${today}`);
  ok(await seen("text=asignás gimnasio a un grupo de chicos"), "avisa al asignar gimnasio a chicos");
  await p.fill("#ses-title", "Fuerza martes");
  await p.click("button:has-text('Guardar') >> nth=0");
  await p.waitForURL(/\/app\/sesiones\/[^n]/);
  await p.waitForSelector("text=Tomar asistencia");
  await shot("sesion");

  // Asistencia por jugador: Lucas faltó, Juan hizo 3 x 8 con 20 kg y le costó 8.
  await p.click("text=Tomar asistencia");
  await p.waitForSelector("text=Vinieron 3 de 3");
  await p.click("[aria-label^='Lucas Díaz:']");
  ok(await seen("text=Vinieron 2 de 3"), "marcar ausente descuenta");
  await p.click("text=Guardar asistencia");
  ok(await seen("[role=alert]:has-text('Falta el esfuerzo')"), "pide el esfuerzo de cada presente");
  await p.selectOption("#att-rpe-all", "7");
  const uid0 = (await demo()).sessions[0].gym[0].uid;
  await p.click(`[data-player="${juan.id}"] >> text=Juan Pérez`).catch(() => {});
  if (!(await p.locator(`#kg-${juan.id}-${uid0}`).isVisible())) await p.click(`[data-player="${juan.id}"] >> text=Juan Pérez`);
  await p.click(`[data-player="${juan.id}"] fieldset >> button:text-is("8")`);
  await p.fill(`#reps-${juan.id}-${uid0}`, "8");
  await p.fill(`#kg-${juan.id}-${uid0}`, "20");
  ok(!(await p.locator(`[id^="kg-${lucas.id}-"]`).count()), "al ausente no se le piden pesos");
  await shot("asistencia");
  await p.click("text=Guardar asistencia");
  await p.waitForURL(/estadisticas/);
  const d2 = await demo();
  ok(d2.logs.length === 3 && d2.logs.every((l) => l.source === "coach"), "asistencia guarda 3 registros del entrenador");
  ok(d2.logs.find((l) => l.playerId === lucas.id).done === false, "Lucas queda ausente");
  const jl = d2.logs.find((l) => l.playerId === juan.id);
  ok(jl.rpe === 8 && Object.values(jl.loads)[0] === "20 kg" && Object.values(jl.work)[0].reps === "8", "Juan: esfuerzo 8, 3 x 8 y 20 kg");
  ok(d2.logs.find((l) => l.playerId !== juan.id && l.done).rpe === 7, "el resto queda con esfuerzo 7");
  ok(await seen("text=jugadores activos"), "estadísticas muestran jugadores activos");
  await shot("stats");

  // Aviso.
  await p.goto(U + "/app/avisos");
  await p.fill("#notice-body", "Se suspende la práctica del jueves por lluvia.");
  await p.click("text=Publicar aviso");
  ok(await seen("text=Publicado: ya aparece"), "publica el aviso");

  // Calendario: hoy está elegido y muestra la sesión.
  await p.goto(U + "/app/calendario");
  ok(await seen("section[aria-label] >> text=Fuerza martes"), "la sesión de hoy aparece en el calendario");
  await shot("calendario");
  await p.goto(U + "/app/calendario?vista=semana");
  ok(await seen("text=Fuerza martes"), "y en la vista semana");

  // Link personal de Juan, sin cuenta.
  const link = `${U}/p/${juan.accessToken}`;
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  // Mismo navegador para la demo: copiamos los datos.
  const phone = await m.newPage();
  phone.on("pageerror", (e) => errors.push("jugador: " + e.message));
  phone.on("dialog", (d) => d.accept());
  await phone.goto(U + "/");
  await phone.evaluate((data) => localStorage.setItem("rombo.demo.v1", data), JSON.stringify(await demo()));
  await phone.evaluate(() => localStorage.setItem("rombo.mode", "demo"));
  await phone.goto(link);
  await phone.waitForSelector("text=Hola, Juan");
  ok(await seen("text=Se suspende la práctica", phone), "el jugador ve el aviso");
  ok(await seen("text=Fuerza martes", phone), "el jugador ve su entrenamiento");
  ok(await seen("text=Presente · 8/10", phone), "el jugador ve su asistencia confirmada");
  ok(await seen("text=Nórdico con banda 3 x 8 · 20 kg", phone), "el jugador ve series, repeticiones y kilos");
  ok(await seen("text=Tu progreso en el gimnasio", phone), "el jugador ve su progreso");
  ok((await phone.getByText(/Editar registro|Registrar entrenamiento|Listo, lo hice/).count()) === 0, "el jugador no puede cargar nada");
  await shot("jugador", phone);

  // La ficha del jugador muestra los pesos.
  await p.goto(`${U}/app/jugadores/${juan.id}?ver=gimnasio`);
  ok(await seen("text=Nórdico con banda 3 x 8 · 20 kg"), "la ficha muestra lo que hizo en el gimnasio");
  ok(await seen("h2:has-text('Progreso de kilos')"), "la ficha muestra el progreso");

  // Cambiar el link deja sin acceso al anterior.
  await p.evaluate((data) => localStorage.setItem("rombo.demo.v1", data), await phone.evaluate(() => localStorage.getItem("rombo.demo.v1")));
  await p.goto(`${U}/app/jugadores/${juan.id}`);
  await p.waitForSelector("text=Su link personal");
  ok(await seen("text=Entró hoy"), "la ficha muestra que entró");
  await p.click("text=Cambiar link");
  await p.waitForSelector("text=Link nuevo listo");
  await p.goto(link);
  ok(await seen("text=Este link no anda"), "el link viejo deja de andar");

  // Partido: se crea, se cargan convocados con minutos y goles.
  await p.goto(U + "/app/partidos/nuevo");
  await p.fill("#match-rival", "Club Rival");
  await p.click(`button:has-text('Sub-12 A')`);
  await p.fill("#match-ours", "2");
  await p.fill("#match-theirs", "1");
  await p.click("text=Guardar partido");
  await p.waitForURL(/\/app\/partidos\/[^n]/);
  const match = (await demo()).sessions.find((x) => x.kind === "match");
  ok(match && match.rival === "Club Rival" && match.result === "2-1", "guarda el partido con resultado");
  await p.click("text=Cargar convocados");
  await p.waitForSelector("text=Jugaron 0 de 3");
  await p.click("[aria-label^='Juan Pérez:']");
  await p.selectOption("#att-rpe-all", "8");
  await p.click(`[data-player="${juan.id}"] >> text=Juan Pérez`);
  await p.fill(`#goals-${juan.id}`, "1");
  await p.click("text=Guardar convocados");
  await p.waitForURL(/\/app\/partidos\/[^/]+$/);
  const ml = (await demo()).logs.filter((l) => l.sessionId === match.id);
  ok(ml.length === 3 && ml.find((l) => l.playerId === juan.id)?.goals === 1 && ml.filter((l) => l.done).length === 1, "convocados: jugó Juan con 1 gol");

  // Lesionado: no cuenta como falta y aparece en su ficha.
  await p.goto(`${U}/app/jugadores/${lucas.id}?ver=estado`);
  await p.click("[role=radio]:has-text('Lesionado')");
  await p.fill("#status-note", "Esguince de tobillo");
  await p.click("text=Guardar estado");
  await p.waitForSelector("text=Estado guardado");
  ok((await demo()).players.find((x) => x.id === lucas.id).status === "injured", "marca al jugador lesionado");

  // Tests físicos.
  await p.goto(U + "/app/tests");
  await p.fill(`#test-${juan.id}`, "38,5");
  await p.click("button:has-text('Guardar 1 resultado')");
  await p.waitForTimeout(500);
  const tt = (await demo()).tests || [];
  ok(tt.length === 1 && tt[0].value === 38.5 && tt[0].test === "cmj", "guarda el resultado del test");

  // Horarios: el inicio avisa qué sesión toca armar.
  await p.goto(`${U}/app/grupos/${gid}?ver=planificacion`);
  const dow = ((new Date().getDay() + 6) % 7) + 1;
  await p.selectOption("#slot-day", String(dow));
  await p.fill("#slot-time", "23:30");
  await p.click("button:text-is('Agregar')");
  await p.waitForSelector("text=23:30");
  await p.goto(U + "/app");
  ok(await seen("text=Hoy te toca"), "el inicio muestra lo que toca hoy");
  ok(await seen("text=23:30 · Sub-12 A"), "con el horario y el grupo");

  // Legales.
  for (const path of ["/terminos", "/privacidad"]) {
    await p.goto(U + path);
    ok(await seen("h1"), `página ${path}`);
  }

  ok(errors.length === 0, `sin errores en consola${errors.length ? ": " + errors.join(" | ") : ""}`);
  await browser.close();
  console.log(failures ? `\n${failures} fallas` : "\nTodo OK");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
