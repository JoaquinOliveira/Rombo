/** Tests físicos que se pueden tomar. "lower": menos es mejor (tiempos). */
export interface TestDef {
  key: string;
  name: string;
  unit: string;
  lower: boolean;
  how: string;
}

export const TESTS: TestDef[] = [
  { key: "cmj", name: "Salto con contramovimiento", unit: "cm", lower: false, how: "Mejor de 3 saltos, manos en la cintura." },
  { key: "sprint10", name: "Sprint 10 m", unit: "s", lower: true, how: "Salida parada, mejor de 2." },
  { key: "sprint30", name: "Sprint 30 m", unit: "s", lower: true, how: "Salida parada, mejor de 2." },
  { key: "agility", name: "Agilidad 5-0-5", unit: "s", lower: true, how: "Giro de 180° a los 5 m. Mejor de 2." },
  { key: "yoyo", name: "Yo-Yo intermitente (nivel 1)", unit: "m", lower: false, how: "Metros recorridos hasta fallar dos veces." },
  { key: "squat1rm", name: "Sentadilla (1RM estimado)", unit: "kg", lower: false, how: "Estimado con 3 a 5 repeticiones al fallo." },
];

export const testByKey = new Map(TESTS.map((t) => [t.key, t]));

/** "38,5 cm", "4,21 s". */
export const fmtTest = (key: string, v: number) => {
  const t = testByKey.get(key);
  const dec = t?.unit === "s" ? 2 : Number.isInteger(v) ? 0 : 1;
  return `${v.toFixed(dec).replace(".", ",")}${t ? ` ${t.unit}` : ""}`;
};

/** ¿b es mejor que a? */
export const isBetter = (key: string, a: number, b: number) => (testByKey.get(key)?.lower ? b < a : b > a);
