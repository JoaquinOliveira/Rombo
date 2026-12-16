import type { GymCategory, GymExercise, Zone } from "./types";

/** Zonas del cuerpo que muestra el mapa. */
export const ZONES: Record<Zone, string> = {
  cua: "Cuádriceps",
  glu: "Glúteos",
  isq: "Isquiotibiales",
  adu: "Aductores",
  gem: "Gemelos y tobillo",
  cor: "Core",
  lum: "Zona lumbar",
  esp: "Espalda",
  pec: "Pecho",
  hom: "Hombros",
  bra: "Brazos",
};
export const ZONE_KEYS = Object.keys(ZONES) as Zone[];
/** Zonas clave para prevenir lesiones en el fútbol. */
export const KEY_ZONES: Zone[] = ["isq", "adu", "cor"];

export const GYM_CATEGORIES: Record<GymCategory, { name: string; color: string }> = {
  fue: { name: "Fuerza", color: "#2F6FDB" },
  pot: { name: "Potencia", color: "#E0322B" },
  pre: { name: "Prevención", color: "#0F9F8F" },
  cor: { name: "Core", color: "#F2A623" },
  sup: { name: "Tren superior", color: "#7B45C9" },
  mov: { name: "Movilidad", color: "#8A9AA6" },
};
export const GYM_CATEGORY_KEYS = Object.keys(GYM_CATEGORIES) as GymCategory[];

export const SEASON_PERIODS = ["Pretemporada", "En competencia", "Recuperación", "Prevención"];

interface RawGym {
  id: string;
  n: string;
  cat: GymCategory;
  z: Zone[];
  s: number;
  r: string;
  c: string;
  d: number;
  mat: string;
  how: string[];
  keys: string[];
  use: string;
}

const RAW: RawGym[] = [
{id:'sentadilla',n:'Sentadilla con barra',cat:'fue',z:['cua','glu','cor'],s:4,r:'6',c:'RPE 7',d:120,mat:'Barra, discos, rack',
 how:['Barra apoyada sobre los trapecios, pies al ancho de hombros.','Bajar controlado hasta que el muslo quede paralelo al piso.','Subir empujando el piso con todo el pie.'],
 keys:['Rodillas en la línea de los pies','Espalda neutra, pecho arriba','Sin rebotar abajo'],
 use:'Base de fuerza para arrancar, frenar y saltar más fuerte.'},
{id:'bulgara',n:'Sentadilla búlgara',cat:'fue',z:['cua','glu','adu'],s:3,r:'8 c/pierna',c:'RPE 7',d:90,mat:'Banco, mancuernas',
 how:['Empeine de atrás apoyado en un banco.','Bajar hasta que la rodilla de atrás casi toque el piso.','Subir empujando con la pierna de adelante.'],
 keys:['Tronco apenas inclinado','Rodilla de adelante estable, sin irse hacia adentro','Misma cantidad con las dos piernas'],
 use:'Fuerza a una pierna, como se corre y se patea en la cancha.'},
{id:'rumano',n:'Peso muerto rumano',cat:'fue',z:['isq','glu','lum'],s:3,r:'8',c:'RPE 7',d:120,mat:'Barra o mancuernas',
 how:['De pie, barra a la altura de los muslos, rodillas apenas flexionadas.','Llevar la cadera hacia atrás bajando la barra pegada a las piernas.','Volver apretando glúteos.'],
 keys:['La espalda no se redondea','La barra roza las piernas','El movimiento sale de la cadera, no de la espalda'],
 use:'Isquios y glúteos fuertes para el sprint.'},
{id:'hipthrust',n:'Hip thrust',cat:'fue',z:['glu','isq'],s:3,r:'10',c:'RPE 7',d:90,mat:'Banco, barra con protector',
 how:['Espalda alta apoyada en un banco, barra sobre la cadera.','Subir la cadera hasta alinear rodillas, cadera y hombros.','Pausa de un segundo arriba y bajar lento.'],
 keys:['Mentón hacia el pecho','No arquear la zona lumbar','Empujar con los talones'],
 use:'Glúteos fuertes: aceleración y protección de los isquios.'},
{id:'estocada',n:'Estocada caminando',cat:'fue',z:['cua','glu','adu'],s:3,r:'10 c/pierna',c:'RPE 6',d:75,mat:'Mancuernas (opcional)',
 how:['Paso largo hacia adelante.','Bajar hasta que las dos rodillas queden a 90 grados.','Avanzar con la otra pierna.'],
 keys:['Paso largo y estable','Tronco erguido','Rodilla alineada con el pie'],
 use:'Fuerza y control en apoyos amplios, como en los cambios de dirección.'},
{id:'stepup',n:'Subida al cajón',cat:'fue',z:['cua','glu'],s:3,r:'8 c/pierna',c:'RPE 7',d:75,mat:'Cajón, mancuernas',
 how:['Un pie arriba del cajón, a la altura de la rodilla.','Subir empujando solo con la pierna de arriba.','Bajar lento.'],
 keys:['No impulsarse con la pierna de abajo','Rodilla alineada','Cadera nivelada'],
 use:'Fuerza a una pierna con poco riesgo, útil en competencia.'},
{id:'nordico',n:'Curl nórdico',cat:'pre',z:['isq'],s:3,r:'5',c:'Peso corporal',d:120,mat:'Compañero o banco con agarre',
 how:['De rodillas, un compañero sujeta los tobillos.','Dejarse caer hacia adelante lo más lento posible.','Frenar con las manos y volver empujando.'],
 keys:['Cadera extendida, cuerpo en bloque','Bajar en 3 a 5 segundos','Empezar con pocas repeticiones'],
 use:'El ejercicio con más respaldo para reducir desgarros de isquios.'},
{id:'copenhague',n:'Plancha Copenhague',cat:'pre',z:['adu','cor'],s:3,r:'20 s c/lado',c:'Peso corporal',d:60,mat:'Banco',
 how:['Plancha lateral con la pierna de arriba apoyada en un banco.','La pierna de abajo cuelga o se eleva hasta el banco.','Sostener la posición.'],
 keys:['Cuerpo en línea recta','Empezar con la rodilla apoyada (versión corta)','Subir el tiempo de a poco'],
 use:'Aductores fuertes para prevenir lesiones de ingle (pubalgia).'},
{id:'talones',n:'Elevación de talones a una pierna',cat:'pre',z:['gem'],s:3,r:'12 c/pierna',c:'Peso corporal',d:60,mat:'Escalón, mancuerna (opcional)',
 how:['Parado sobre un escalón con una pierna.','Subir lo más alto posible en puntas.','Bajar lento por debajo del nivel del escalón.'],
 keys:['Rango completo','Bajada en 3 segundos','Rodilla extendida y después flexionada'],
 use:'Gemelos y tendón de Aquiles preparados para correr y saltar.'},
{id:'equilibrio',n:'Equilibrio a una pierna con pelota',cat:'pre',z:['gem','cor','glu'],s:3,r:'30 s c/pierna',c:'Peso corporal',d:45,mat:'Pelota, superficie inestable (opcional)',
 how:['Parado en una pierna con la rodilla apenas flexionada.','Un compañero pasa la pelota y se devuelve con las manos o el pie.','Sumar dificultad: ojos cerrados o superficie inestable.'],
 keys:['Rodilla no se va hacia adentro','Cadera nivelada','Mirada al frente'],
 use:'Control de tobillo y rodilla para prevenir esguinces.'},
{id:'cajon',n:'Salto al cajón',cat:'pot',z:['cua','glu','gem'],s:4,r:'4',c:'Máxima intención',d:90,mat:'Cajón',
 how:['Frente al cajón, pies al ancho de cadera.','Contramovimiento rápido y salto explosivo.','Caer suave arriba y bajar caminando.'],
 keys:['Calidad máxima en cada salto','Caída silenciosa y estable','Bajar caminando, no saltando'],
 use:'Potencia para el salto y el primer paso.'},
{id:'patinador',n:'Saltos laterales de patinador',cat:'pot',z:['glu','adu','gem'],s:3,r:'6 c/lado',c:'Máxima intención',d:75,mat:'Nada',
 how:['Saltar de costado de una pierna a la otra.','Caer en una pierna y estabilizar un segundo.','Volver con el mismo impulso.'],
 keys:['Caída estable antes de volver','Rodilla alineada','Distancia antes que velocidad'],
 use:'Potencia lateral para los cambios de dirección.'},
{id:'medicinal',n:'Lanzamiento de balón medicinal',cat:'pot',z:['cor','hom','glu'],s:3,r:'6',c:'Balón de 3 a 5 kg',d:60,mat:'Balón medicinal, pared',
 how:['De costado a la pared, balón a la altura de la cadera.','Girar desde la cadera y lanzar fuerte contra la pared.','Recibir y repetir; después del otro lado.'],
 keys:['El giro sale de la cadera','Brazos casi extendidos','Velocidad máxima'],
 use:'Transferencia de fuerza del suelo al tronco: remate y pelea por la pelota.'},
{id:'plancha',n:'Plancha frontal',cat:'cor',z:['cor'],s:3,r:'40 s',c:'Peso corporal',d:45,mat:'Colchoneta',
 how:['Apoyo en antebrazos y puntas de pie.','Cuerpo recto de la cabeza a los talones.','Sostener respirando normal.'],
 keys:['No hundir la cadera','Glúteos apretados','Mejor menos tiempo bien hecho'],
 use:'Tronco estable para chocar y proteger la pelota.'},
{id:'lateral',n:'Plancha lateral',cat:'cor',z:['cor','adu'],s:3,r:'30 s c/lado',c:'Peso corporal',d:45,mat:'Colchoneta',
 how:['Apoyo en un antebrazo y el costado del pie.','Cadera arriba, cuerpo en línea recta.','Sostener y cambiar de lado.'],
 keys:['Codo debajo del hombro','La cadera no cae','Mirada al frente'],
 use:'Estabilidad lateral de cadera y tronco.'},
{id:'pallof',n:'Press Pallof',cat:'cor',z:['cor'],s:3,r:'10 c/lado',c:'Banda o polea liviana',d:45,mat:'Banda elástica o polea',
 how:['De costado a la polea, agarre a la altura del pecho.','Extender los brazos al frente sin dejar que el tronco gire.','Volver lento.'],
 keys:['El tronco no rota','Pies firmes al ancho de hombros','Movimiento lento'],
 use:'Core antirrotación: equilibrio en duelos y giros.'},
{id:'dominadas',n:'Dominadas',cat:'sup',z:['esp','bra'],s:3,r:'6 a 8',c:'Peso corporal',d:90,mat:'Barra fija, banda de asistencia',
 how:['Colgado con agarre al ancho de hombros.','Subir hasta pasar el mentón por arriba de la barra.','Bajar controlado hasta extender los brazos.'],
 keys:['Sin balanceo','Hombros abajo antes de tirar','Usar banda si no salen 6'],
 use:'Espalda fuerte para la lucha y la postura.'},
{id:'flexiones',n:'Flexiones de brazos',cat:'sup',z:['pec','hom','bra','cor'],s:3,r:'10 a 15',c:'Peso corporal',d:60,mat:'Nada',
 how:['Manos un poco más abiertas que los hombros.','Bajar el pecho casi hasta el piso.','Subir con el cuerpo en bloque.'],
 keys:['Codos a unos 45 grados del cuerpo','No hundir la cadera','Rango completo'],
 use:'Tren superior y core juntos, sin equipamiento.'},
{id:'remo',n:'Remo con mancuerna',cat:'sup',z:['esp','bra'],s:3,r:'10 c/brazo',c:'RPE 7',d:60,mat:'Mancuerna, banco',
 how:['Una mano y una rodilla apoyadas en el banco.','Llevar la mancuerna hacia la cadera.','Bajar controlado.'],
 keys:['Espalda plana','Codo pegado al cuerpo','Sin girar el tronco'],
 use:'Equilibra el trabajo de pecho y cuida los hombros.'},
{id:'cadera90',n:'Movilidad de cadera 90/90',cat:'mov',z:['glu','adu'],s:2,r:'6 c/lado',c:'—',d:30,mat:'Colchoneta',
 how:['Sentado con las dos rodillas a 90 grados, una adelante y otra al costado.','Girar las rodillas hacia el otro lado sin usar las manos.','Inclinarse sobre la pierna de adelante 2 segundos.'],
 keys:['Tronco erguido','Movimiento lento','Sin forzar el dolor'],
 use:'Cadera móvil para patear y girar con menos tensión.'},
{id:'tobillo',n:'Movilidad de tobillo en pared',cat:'mov',z:['gem'],s:2,r:'10 c/pie',c:'—',d:30,mat:'Pared',
 how:['Frente a la pared, un pie adelante a unos centímetros.','Llevar la rodilla hacia la pared sin levantar el talón.','Alejar el pie de a poco.'],
 keys:['Talón siempre apoyado','Rodilla sobre el dedo medio','Movimiento rítmico'],
 use:'Tobillo móvil para frenar, agacharse y saltar mejor.'}
];

export const GYM_EXERCISES: GymExercise[] = RAW.map((r) => ({
  id: `gym-${r.id}`,
  title: r.n,
  category: r.cat,
  zones: r.z,
  sets: r.s,
  reps: r.r,
  load: r.c,
  rest: r.d,
  materials: r.mat,
  steps: r.how,
  keys: r.keys,
  use: r.use,
}));

/** Todos los ejercicios de gimnasio conocidos: los de Rombo y los propios del entrenador. */
export const gymById = new Map<string, GymExercise>(GYM_EXERCISES.map((e) => [e.id, e]));
let custom: GymExercise[] = [];

/** Suma los ejercicios propios del entrenador (o los que le compartieron al jugador). */
export function registerGymExercises(list: GymExercise[]) {
  for (const e of custom) gymById.delete(e.id);
  custom = [...list];
  for (const e of custom) gymById.set(e.id, e);
}
export function registerGymExercise(e: GymExercise) {
  registerGymExercises([e, ...custom.filter((x) => x.id !== e.id)]);
}
export function unregisterGymExercise(id: string) {
  registerGymExercises(custom.filter((x) => x.id !== id));
}
/** Propios primero, después la biblioteca de Rombo. */
export const allGymExercises = () => [...custom, ...GYM_EXERCISES];
export const isCustomGym = (id: string) => !id.startsWith("gym-");

type RawTemplate = [string, string, [string, number, string, string][]];
const RAW_TEMPLATES: Record<string, RawTemplate> = {
 pre:['Pretemporada · fuerza','Pretemporada',[['sentadilla',4,'6','RPE 7'],['rumano',3,'8','RPE 7'],['bulgara',3,'8 c/pierna','RPE 7'],['nordico',3,'5','Peso corporal'],['copenhague',3,'20 s c/lado','Peso corporal'],['lateral',3,'30 s c/lado','Peso corporal'],['dominadas',3,'6 a 8','Peso corporal']]],
 com:['En competencia · mantenimiento','En competencia',[['cajon',3,'4','Máxima intención'],['bulgara',3,'6 c/pierna','RPE 6'],['hipthrust',3,'8','RPE 6'],['nordico',2,'5','Peso corporal'],['pallof',3,'10 c/lado','Banda liviana'],['talones',3,'12 c/pierna','Peso corporal']]],
 prev:['Prevención de lesiones','Prevención',[['tobillo',2,'10 c/pie','—'],['cadera90',2,'6 c/lado','—'],['nordico',3,'5','Peso corporal'],['copenhague',3,'20 s c/lado','Peso corporal'],['talones',3,'12 c/pierna','Peso corporal'],['equilibrio',3,'30 s c/pierna','Peso corporal'],['plancha',3,'40 s','Peso corporal']]]
};

export const GYM_TEMPLATES = Object.entries(RAW_TEMPLATES).map(([key, [name, period, items]]) => ({
  key,
  name,
  period,
  items: items.map(([id, sets, reps, load]) => ({ exerciseId: `gym-${id}`, sets, reps, load })),
}));

/** Minutos aproximados de una rutina: trabajo + pausa por serie, más un minuto de preparación por ejercicio. */
export function routineMinutes(items: { exerciseId: string; sets: number; reps: string }[]) {
  const secs = items.reduce((t, it) => {
    const e = gymById.get(it.exerciseId);
    if (!e) return t;
    const sides = /c\//.test(it.reps) ? 2 : 1;
    return t + it.sets * sides * (40 + e.rest) + 60;
  }, 0);
  return Math.round(secs / 60);
}
