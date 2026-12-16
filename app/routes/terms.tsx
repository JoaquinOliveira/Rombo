import { LegalPage } from "~/components/LegalPage";

export const meta = () => [{ title: "Términos · Rombo" }];

export default function Terms() {
  return (
    <LegalPage title="Términos y condiciones" updated="16 de diciembre de 2026">
      <p>Rombo es una herramienta para que entrenadores de fútbol planifiquen entrenamientos de cancha y gimnasio, los compartan con sus jugadores y sigan cómo los cumplen. Al crear tu cuenta aceptás estas condiciones.</p>
      <h2>1. Quién usa Rombo</h2>
      <p>La cuenta es del entrenador o del club. Los jugadores no crean cuenta: acceden a su plan con un link personal que les manda su entrenador. Sos responsable de a quién le mandás cada link y de cambiarlo si circula de más.</p>
      <h2>2. Los entrenamientos son responsabilidad del entrenador</h2>
      <ul>
        <li>Rombo no indica, prescribe ni supervisa entrenamientos. Los ejercicios, series, cargas y plantillas de la biblioteca son orientativos.</li>
        <li>Quien asigna un entrenamiento es responsable de que sea adecuado a la edad, la condición física y el estado de salud de cada jugador, y de que se haga con supervisión cuando corresponda.</li>
        <li>Las estadísticas y alertas de carga son una ayuda para mirar, no un diagnóstico médico. Ante un dolor o una lesión, el jugador tiene que consultar a un profesional de la salud.</li>
        <li>Cada jugador debe contar con su apto médico vigente según las reglas de su club, liga o federación.</li>
      </ul>
      <h2>3. Menores de edad</h2>
      <p>Si cargás a menores de 18 años, declarás contar con la autorización de sus padres, madres o tutores para registrar sus datos y para compartirles el plan. Te recomendamos mandar el link a la familia y no cargar datos de salud de menores.</p>
      <h2>4. Tu contenido</h2>
      <p>Los ejercicios, sesiones y rutinas que creás son tuyos. Nos das permiso para guardarlos y mostrarlos a vos y a los jugadores a los que se los asignás. No usamos tu contenido para otra cosa.</p>
      <h2>5. Planes y pagos</h2>
      <p>Hay un plan gratuito y planes pagos que amplían la cantidad de equipos y jugadores. Que los jugadores usen su link no tiene costo. Los precios y condiciones de los planes pagos se informan antes de contratarlos y podés darte de baja cuando quieras.</p>
      <h2>6. Uso correcto</h2>
      <p>No uses Rombo para cargar datos de personas sin su consentimiento, para acosar, ni para fines ajenos a la actividad deportiva. Podemos suspender cuentas que lo hagan.</p>
      <h2>7. Disponibilidad y responsabilidad</h2>
      <p>Trabajamos para que Rombo funcione siempre, pero puede tener interrupciones o errores. En la medida que lo permite la ley, Rombo no responde por lesiones ni daños derivados de los entrenamientos asignados por los entrenadores, ni por pérdidas de datos causadas por terceros.</p>
      <h2>8. Cambios y ley aplicable</h2>
      <p>Si cambiamos estos términos te avisamos dentro de la app. Se aplican las leyes de la República Argentina, incluida la Ley 24.240 de Defensa del Consumidor cuando corresponda.</p>
    </LegalPage>
  );
}
