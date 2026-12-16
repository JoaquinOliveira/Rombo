import { LegalPage } from "~/components/LegalPage";

export const meta = () => [{ title: "Privacidad · Rombo" }];

export default function Privacy() {
  return (
    <LegalPage title="Política de privacidad" updated="16 de diciembre de 2026">
      <p>Esta política explica qué datos guarda Rombo, para qué y cómo podés pedir que se borren. Cumplimos con la Ley 25.326 de Protección de Datos Personales de la República Argentina.</p>
      <h2>Qué datos guardamos</h2>
      <ul>
        <li><b>Del entrenador:</b> mail, nombre, club, rol, categorías y una foto opcional.</li>
        <li><b>De los jugadores</b> (los carga el entrenador): nombre, posición, grupos y notas del entrenador.</li>
        <li><b>Del entrenamiento</b> (los carga el entrenador): asistencia, esfuerzo percibido (1 a 10), minutos, pesos del gimnasio y notas.</li>
      </ul>
      <h2>Datos de salud</h2>
      <p>El esfuerzo percibido, las cargas y los comentarios pueden considerarse datos sensibles. Por eso: solo los ven el entrenador y el propio jugador; nunca se venden ni se comparten con terceros; y las notas privadas del entrenador no se muestran en el link del jugador. Recomendamos no cargar diagnósticos médicos en las notas.</p>
      <h2>Quién responde por los datos de los jugadores</h2>
      <p>El entrenador o club que los carga es responsable de tener el consentimiento del jugador (o de su familia, si es menor) y de usarlos solo para la actividad deportiva. Rombo los guarda y procesa por cuenta del entrenador.</p>
      <h2>Dónde se guardan</h2>
      <p>En servidores de Supabase (región San Pablo, Brasil), con acceso restringido por cuenta. La app se sirve desde Vercel. Ninguno de los dos usa los datos para fines propios.</p>
      <h2>El link personal</h2>
      <p>Cada jugador accede con un link secreto. Quien tenga el link ve el plan de ese jugador, por eso no hay que compartirlo. El entrenador puede cambiarlo en cualquier momento y el anterior deja de funcionar.</p>
      <h2>Tus derechos</h2>
      <p>Podés pedir acceso, corrección o borrado de tus datos en cualquier momento. Un jugador puede pedírselo a su entrenador, que puede borrar su ficha y todos sus registros desde la app, o escribirnos. La Agencia de Acceso a la Información Pública es el órgano de control de la Ley 25.326 y atiende denuncias por incumplimientos.</p>
      <h2>Cookies</h2>
      <p>Usamos solo el almacenamiento del navegador necesario para mantener tu sesión iniciada. No usamos cookies de publicidad.</p>
    </LegalPage>
  );
}
