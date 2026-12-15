import type { Age, Diagram, DiagramItem, DiagramLine, Exercise, FieldKind, ItemKind, LineKind, Phase } from "./types";

/*
 * Biblioteca base de Rombo. Los diagramas usan una notación corta:
 *   ['a', x, y] jugador propio · ['d', x, y] rival · ['k', x, y] arquero · ['j', x, y] comodín
 *   ['c', x, y] cono · ['b', x, y] pelota · ['g', x, y, w, h] mini arco · ['z', x, y, w, h] zona
 *   ['pa', x1, y1, x2, y2, ...] pase · ['ru', ...] movimiento · ['sh', ...] remate
 */
type RawEl = [string, ...number[]];
interface RawExercise {
  id: string;
  n: string;
  ph: Phase;
  min: number;
  jug: string;
  ed: string;
  mat: string;
  f: "z" | "h" | "f";
  how: string[];
  keys: string[];
  v: string;
  el: RawEl[];
}

const RAW: RawExercise[] = [
{id:'rondo41',n:'Rondo 4 contra 1',ph:'cal',min:10,jug:'5 por grupo',ed:'ija',mat:'4 conos, 1 pelota',f:'z',
 how:['Cuadrado de 10 x 10 m con un cono en cada esquina.','Cuatro jugadores en los lados y uno en el medio.','Los de afuera hacen circular la pelota a uno o dos toques; el del medio intenta interceptar.','Si la toca, cambia con el que la perdió.'],
 keys:['Perfil abierto antes de recibir','Pase al pie más lejano del defensor','Moverse por el lado para dar línea de pase'],
 v:'Limitar a un toque o sumar un segundo defensor.',
 el:[['z',30,12,40,40],['c',30,12],['c',70,12],['c',30,52],['c',70,52],['pa',30,32,50,12],['pa',50,12,70,32],['a',30,32],['a',50,12],['a',70,32],['a',50,52],['d',50,32],['b',33,34]]},
{id:'conduccion',n:'Conducción con cambios de dirección',ph:'cal',min:10,jug:'8 a 16',ed:'ija',mat:'4 conos, 1 pelota por jugador',f:'z',
 how:['Cuadrado de 20 x 20 m, cada jugador con una pelota.','Conducen libres por el espacio sin chocarse.','A la voz del entrenador: cambio de dirección, pisada, frenar o acelerar.','Sumar consignas: solo pierna menos hábil, solo borde externo.'],
 keys:['Cabeza levantada','Pelota cerca del pie en el tráfico','Cambio de ritmo después de girar'],
 v:'Dos jugadores sin pelota intentan robar; el que pierde la suya pasa a robar.',
 el:[['z',20,8,60,48],['c',20,8],['c',80,8],['c',20,56],['c',80,56],['ru',32,21,40,30,36,40],['ru',60,19,50,26],['ru',68,41,58,34],['ru',38,44,52,46],['a',30,18],['a',62,16],['a',70,44],['a',36,46],['a',50,32],['b',32.5,20],['b',64.5,18],['b',72.5,46],['b',38.5,48],['b',52.5,34]]},
{id:'paseysigo',n:'Pase y sigo en Y',ph:'tec',min:15,jug:'6 a 10',ed:'ija',mat:'4 conos, 2 pelotas',f:'z',
 how:['Cuatro conos en forma de Y: uno de salida, uno central y dos en las puntas.','El primero pasa al central y corre a ocupar su lugar.','El central abre a una punta y sigue su pase.','Alternar las puntas y cambiar de pierna en cada vuelta.'],
 keys:['Pase firme y raso','Control orientado hacia el próximo pase','Pedir la pelota en voz alta'],
 v:'Agregar una pared entre el central y la punta antes del pase final.',
 el:[['c',18,36],['c',48,36],['c',78,14],['c',78,54],['pa',18,32,48,32],['ru',18,40,45,40],['pa',48,32,78,14],['ru',51,29,75,15],['a',12,32],['a',18,32],['a',48,32],['a',78,14],['a',78,54],['b',20.5,34]]},
{id:'rondo52',n:'Rondo 5 contra 2 con transición',ph:'tec',min:12,jug:'7 por grupo',ed:'ja',mat:'4 conos, 1 pelota, pecheras',f:'z',
 how:['Cuadrado de 15 x 15 m.','Cinco afuera y dos adentro con pechera.','Diez pases seguidos de los de afuera suman un punto.','Si los defensores recuperan, tienen que sacar la pelota del cuadrado en tres pases o menos.'],
 keys:['Pases que rompan la línea de los dos defensores','Los defensores presionan en pareja: uno va y el otro cubre','Reacción inmediata tras la pérdida'],
 v:'Dos toques obligatorios.',
 el:[['z',25,8,50,48],['c',25,8],['c',75,8],['c',25,56],['c',75,56],['pa',25,22,50,8],['pa',50,8,75,32],['a',25,22],['a',25,44],['a',50,8],['a',75,32],['a',50,56],['d',45,28],['d',56,37],['b',27.5,24]]},
{id:'pared',n:'Pared y remate al arco',ph:'tec',min:15,jug:'6 a 12 + arquero',ed:'ija',mat:'Arco, conos, 6 pelotas',f:'h',
 how:['Fila de jugadores a 25 m del arco y un pivote de espaldas al arco.','El primero pasa al pivote y pica al espacio.','El pivote devuelve de primera (pared) y el jugador remata.','Rotan: el que remata pasa a pivote y el pivote va a la fila.'],
 keys:['Pase al pie del pivote, no al cuerpo','Picar apenas sale el pase','Remate de primera o con un solo control'],
 v:'Sumar un defensor pasivo que después pasa a activo.',
 el:[['pa',35,54,58,31],['ru',35,51,44,25],['pa',58,31,44,25],['sh',44,24,50,2.5],['k',50,5],['a',35,54],['a',58,31],['b',37.5,56]]},
{id:'centro',n:'Centro y remate',ph:'tec',min:15,jug:'8 a 12 + arquero',ed:'ja',mat:'Arco, conos, pelotas',f:'h',
 how:['Extremo con pelota en la banda y dos delanteros a la altura de la medialuna.','El extremo conduce hasta cerca de la línea de fondo y tira el centro.','Un delantero ataca el primer palo y el otro el segundo.','Alternar banda derecha e izquierda.'],
 keys:['Centro atrás, rasante o a media altura','Los delanteros cruzan sus carreras','Llegar en carrera, no esperar parado'],
 v:'Sumar un central para jugar 2 contra 1 en el área.',
 el:[['ru',88,41,88,15],['pa',88,14,57,11],['ru',40,35,46,12],['ru',62,37,58,14],['sh',57,11,53,2.5],['k',50,5],['a',88,44],['a',40,38],['a',62,40],['b',90.5,46]]},
{id:'posesion',n:'Posesión 4 contra 4 con 2 comodines',ph:'tac',min:15,jug:'10',ed:'ja',mat:'Conos, pecheras de 3 colores, pelotas',f:'z',
 how:['Espacio de 30 x 25 m.','Dos equipos de cuatro y dos comodines en los extremos que juegan siempre con el que tiene la pelota.','Ocho pases seguidos suman un punto.','Series de 3 minutos con 1 de pausa.'],
 keys:['Amplitud: abrir la cancha cuando tenemos la pelota','Apoyos cerca del poseedor','Presión inmediata al perderla'],
 v:'El punto vale doble si la pelota va de un comodín al otro.',
 el:[['z',15,6,70,52],['c',15,6],['c',85,6],['c',15,58],['c',85,58],['pa',30,18,62,20],['pa',62,20,85,32],['a',30,18],['a',45,42],['a',62,20],['a',70,47],['d',38,29],['d',52,30],['d',58,44],['d',28,44],['j',15,32],['j',85,32],['b',32.5,20]]},
{id:'tres2',n:'Transición 3 contra 2',ph:'tac',min:15,jug:'5 por ronda + arquero',ed:'ja',mat:'Arco, 2 mini arcos, conos, pelotas',f:'h',
 how:['Tres atacantes salen desde mitad de cancha contra dos defensores.','Tienen 10 segundos para terminar la jugada.','Si los defensores recuperan, contraatacan a dos mini arcos en mitad de cancha.','Rotar roles cada tres ataques.'],
 keys:['Atacar el espacio rápido','El que lleva la pelota fija a un defensor','Defensores: retrasar y cerrar el centro'],
 v:'4 contra 3 con un defensor que entra desde atrás.',
 el:[['g',18,61.5,10,2],['g',72,61.5,10,2],['ru',30,52,33,31],['ru',70,52,67,31],['ru',50,52,50,40],['pa',50,38,66,31],['k',50,5],['d',41,28],['d',59,28],['a',30,55],['a',50,56],['a',70,55],['b',50,52.5]]},
{id:'salida',n:'Salida desde el fondo 4 contra 2',ph:'tac',min:15,jug:'7 + arquero',ed:'ja',mat:'Arco, conos, pelotas',f:'h',
 how:['El arquero inicia y cuatro jugadores abren para recibir.','Dos rivales presionan.','Objetivo: llegar conduciendo a la zona marcada.','Si los rivales roban, tienen 8 segundos para rematar.'],
 keys:['Centrales bien abiertos, a la altura del área','Recibir perfilado hacia adelante','Si no hay salida limpia, volver al arquero'],
 v:'Sumar un tercer rival que presiona.',
 el:[['z',2,44,96,18],['pa',50,5,23,14],['pa',23,14,39,23],['ru',39,26,37,49],['k',50,5],['a',23,14],['a',77,14],['a',39,23],['a',61,23],['d',46,31],['d',64,33],['b',52.5,7]]},
{id:'partido',n:'Partido reducido 5 contra 5',ph:'jue',min:20,jug:'10',ed:'ija',mat:'Mini arcos, pecheras, pelotas',f:'f',
 how:['Cancha de 30 x 20 m con mini arcos o arcos de fútbol 5.','Partido libre o con la consigna del día.','Tiempos de 4 a 5 minutos con pausas cortas.','Cerrar la sesión con el mismo objetivo trabajado antes.'],
 keys:['Aplicar la consigna del día','Corregir en las pausas, no en cada jugada','Todos juegan el mismo tiempo'],
 v:'El gol vale doble si llega después de una pared.',
 el:[['g',0.5,26,1.8,12],['g',97.7,26,1.8,12],['a',14,20],['a',14,44],['a',32,32],['a',42,16],['a',44,47],['d',58,18],['d',56,45],['d',68,32],['d',84,20],['d',84,44],['b',34.5,34]]},
{id:'coord',n:'Circuito de coordinación',ph:'fis',min:12,jug:'6 a 16',ed:'ija',mat:'12 conos (o aros y escalera)',f:'z',
 how:['Dos estaciones paralelas de 6 conos.','Estación 1: zigzag entre conos con pasos cortos.','Estación 2: saltos laterales y skipping entre conos.','Volver trotando y cambiar de estación.'],
 keys:['Apoyos cortos y rápidos','Los brazos acompañan el movimiento','Calidad antes que velocidad'],
 v:'Terminar cada pasada con un pase o un remate.',
 el:[[ 'ru',18,22,30,26,40,18,50,26,60,18,70,26,84,22],['ru',18,44,84,44],['c',25,22],['c',35,22],['c',45,22],['c',55,22],['c',65,22],['c',75,22],['c',25,44],['c',35,44],['c',45,44],['c',55,44],['c',65,44],['c',75,44],['a',13,22],['a',13,44]]},
{id:'reaccion',n:'Sprints de reacción',ph:'fis',min:10,jug:'En parejas',ed:'ija',mat:'6 conos',f:'z',
 how:['Parejas enfrentadas en el centro, cada una entre dos conos separados por 10 m.','El entrenador dice un color o un número.','El nombrado corre a su cono; el otro lo persigue e intenta tocarlo.','Seis a ocho repeticiones con pausa completa.'],
 keys:['Arranque explosivo, primeros pasos cortos','Pausa completa entre repeticiones','Variar la posición de salida: sentados, de espaldas'],
 v:'Con pelota: el perseguido sale conduciendo.',
 el:[['c',20,16],['c',20,32],['c',20,48],['c',80,16],['c',80,32],['c',80,48],['ru',43,16,24,16],['ru',56,19,30,19],['a',46,16],['d',54,16],['a',46,32],['d',54,32],['a',46,48],['d',54,48]]},
{id:'losdiez',n:'Los 10 pases',ph:'jue',min:12,jug:'8 a 14',ed:'ij',mat:'Conos, pecheras, 1 pelota',f:'z',
 how:['Dos equipos en un espacio de 25 x 20 m, sin arcos.','El equipo con la pelota cuenta los pases en voz alta.','Diez pases seguidos valen un punto.','Si el rival roba, empieza a contar desde cero.'],
 keys:['Desmarcarse hacia un espacio libre','Contar en voz alta mantiene a todos atentos','Todos tocan la pelota'],
 v:'Prohibido devolverle la pelota a quien te la pasó.',
 el:[['z',15,8,70,48],['c',15,8],['c',85,8],['c',15,56],['c',85,56],['pa',25,20,55,16],['pa',55,16,72,35],['a',25,20],['a',42,40],['a',55,16],['a',72,35],['a',35,50],['d',34,28],['d',50,28],['d',62,45],['d',70,20],['d',24,40],['b',27.5,22]]},
{id:'uno1',n:'1 contra 1 a mini arcos',ph:'tec',min:12,jug:'En parejas o filas',ed:'ija',mat:'2 mini arcos, conos, pelotas',f:'z',
 how:['Espacio de 15 x 10 m con un mini arco en cada punta.','El entrenador pasa la pelota al atacante y el defensor sale a cerrar.','El gol vale solo si se pasa conduciendo por el arco.','Duelos cortos de 10 a 15 segundos.'],
 keys:['Encarar con velocidad y amagar','Defensor perfilado, sin tirarse','Cambio de ritmo después del amague'],
 v:'2 contra 1 para trabajar la descarga.',
 el:[['z',20,10,60,44],['g',18.2,26,1.8,12],['g',80,26,1.8,12],['ru',39,36,50,46,76,34],['a',36,32],['d',62,32],['b',38.5,34]]},
{id:'calma',n:'Elongación y charla final',ph:'vca',min:8,jug:'Todo el plantel',ed:'ija',mat:'Nada',f:'z',
 how:['Ronda con todo el plantel.','Elongación suave de cuádriceps, isquiotibiales, aductores y gemelos (20 a 30 segundos cada uno).','Hidratación.','Charla corta: qué salió bien y qué se trabaja el próximo día.'],
 keys:['Sin rebotes al elongar','Que hablen los jugadores, no solo el DT','Cerrar con algo positivo'],
 v:'En infantiles, cerrar con un juego tranquilo de pases en ronda.',
 el:[...Array.from({length:9},(_,i):RawEl=>['a',+(50+20*Math.cos(i*2*Math.PI/9)).toFixed(1),+(32+20*Math.sin(i*2*Math.PI/9)).toFixed(1)]),['j',50,32]]}
];

const ITEM: Record<string, ItemKind> = { a: "team", d: "rival", k: "keeper", j: "joker", c: "cone", b: "ball", g: "minigoal", z: "zone" };
const LINE: Record<string, LineKind> = { pa: "pass", ru: "run", sh: "shot" };
const FIELD: Record<string, FieldKind> = { z: "zone", h: "half", f: "full" };

export function rawToDiagram(f: string, el: RawEl[], prefix: string): Diagram {
  const items: DiagramItem[] = [];
  const lines: DiagramLine[] = [];
  el.forEach(([t, ...v], i) => {
    const id = `${prefix}-${i}`;
    if (LINE[t]) {
      const points: [number, number][] = [];
      for (let k = 0; k + 1 < v.length; k += 2) points.push([v[k]!, v[k + 1]!]);
      lines.push({ id, kind: LINE[t], points });
    } else if (ITEM[t]) {
      const it: DiagramItem = { id, kind: ITEM[t], x: v[0]!, y: v[1]! };
      if (t === "z" || t === "g") {
        it.w = v[2];
        it.h = v[3];
      }
      items.push(it);
    }
  });
  return { field: FIELD[f] ?? "zone", items, lines };
}

const EPOCH = "2026-12-01T00:00:00.000Z";

export const BASE_EXERCISES: Exercise[] = RAW.map((r) => ({
  id: `base-${r.id}`,
  ownerId: null,
  title: r.n,
  phase: r.ph,
  minutes: r.min,
  players: r.jug,
  ages: [...r.ed] as Age[],
  materials: r.mat,
  steps: r.how,
  keys: r.keys,
  variant: r.v,
  diagram: rawToDiagram(r.f, r.el, r.id),
  createdAt: EPOCH,
  updatedAt: EPOCH,
}));
