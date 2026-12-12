# Picaditos

Las estadísticas del partido fijo con amigos, para cualquier grupo del mundo.
Cada grupo tiene su link (`/g/<nombre>`), su tabla por temporada, historial, jugadores
y la figura de cada partido votada por mail.

## Qué hace

- **Grupos**: cualquiera entra con Google y crea el suyo (día y hora fijos, zona horaria, nombre y color
  de los equipos, puntos por ganar/empatar/perder).
- **Roles**: el que crea el grupo es el **dueño**. Invita gente con un link y puede **nombrar admins**.
  Solo dueño y admins cargan/editan partidos y jugadores. Todo se ve público con el link, sin registrarse.
- **Cargar partido**: pantalla pensada para el celular: tocás en qué equipo jugó cada uno, sumás goles,
  y el resultado se calcula solo (o lo ajustás a mano).
- **Figura por votación**: al cargar el partido, a cada jugador con mail le llega un link personal para votar
  (no puede votarse a sí mismo; puede cambiar el voto). Los votos son secretos y el parcial solo lo ven los admins.
  A las 48 h (configurable) cierra sola y gana el más votado; si hay empate, les llega un mail a los admins para que definan.
  Los miembros que dijeron "yo soy tal jugador" también pueden votar desde la app.
- **Recordatorio**: si 1 h después del horario del partido no se cargó nada, a los admins les llega un mail.
  Si al día siguiente sigue sin cargarse, un segundo y último aviso.
- **Tabla**: PJ, PG, PE, PP, goles, veces figura, % de victorias, racha y puntos; por año o histórico.
  Líderes, campeón de cada temporada cerrada, figura y goleador del mes pasado, Claro vs Oscuro.
- **Pegar y listo**: se pega el mensaje del partido de WhatsApp (`Claro 5: Juan 2, Pedro…`, listas con números,
  `⚽⚽`, `x2`, `(3)`, `Figura: Nacho`, fecha `8/12`) y se completa la carga. Los nombres parecidos se reconocen
  ("Juancho" → Pancho) y los desconocidos se agregan como invitados. En Jugadores también se puede pegar una lista entera.
- **Armar equipos**: se pega la lista de los que vienen y arma dos equipos parejos según los puntos de cada uno
  en el último año (separa a los arqueros). Se pueden cambiar jugadores, pedir otra opción, mandarlo por WhatsApp
  y cargar el partido con esos equipos.
- **Estadísticas cruzadas**: Récords (más goles en un partido, rachas, presentismo, hat-tricks, mayor goleada),
  Duplas (las que más ganan juntas, las "malditas" y los clásicos), Cara a cara entre dos jugadores, y en el perfil:
  socio ideal, verdugo, cliente, rachas, presentismo, goles por partido y con qué camiseta le va mejor.
- **Fotos**: los admins suben la foto de cada jugador y cada uno puede cambiar la suya (se recorta y comprime en el celular).
- **Anuncio de la figura**: cuando se define la figura, les llega un mail a todos los jugadores con el resultado (una sola vez).
- **Compartir**: imagen del resultado lista para WhatsApp/Instagram y el texto para pegar en el grupo.
- **Resumen del año** (con suscripción): premios del año, dupla, clásico, el año de cada jugador e imagen para compartir.

## Simulación (todavía sin conexiones reales)

- **Anuncios de prueba**: banners en Inicio, Tabla, Historial, Jugadores y perfiles, y un anuncio de 5 s (se salta a los 3 s)
  al entrar al grupo (como mucho cada 30 min) y después de guardar un partido. Nunca en la pantalla de cargar ni de votar.
  Los anunciantes son inventados (`src/components/Ads.tsx`); para los reales se cambia ese archivo por AdSense / AdMob.
- **Suscripción por grupo con pago simulado** (`src/lib/plans.ts`):
  - Mirar (tabla, historial, estadísticas, armar equipos) es gratis siempre, para todos.
  - Cada grupo nuevo tiene **30 días de prueba** para cargar partidos, con un mínimo garantizado de **4 partidos**.
  - Después, para cargar partidos nuevos, un admin suscribe al grupo: **$2.990/mes o $24.990/año** (USD 2,99 / 24,99).
    La suscripción también saca los anuncios, desbloquea el resumen del año y la exportación a Excel.
  - Tarjeta `4242 4242 4242 4242` aprueba, `…0002` rechaza. No se cobra nada.
  - Con servidor lo hace la función `simulateCheckout`. En el plan gratis de Firebase (sin servidor) el admin escribe
    la suscripción directo, y las reglas solo lo permiten si está marcada `simulated: true` (MODO PRUEBA en
    `firestore.rules`). Para cobrar de verdad se saca eso y el plan lo escribe solo el webhook de Mercado Pago.
  - El límite de la prueba se controla en la app; con pagos reales conviene controlarlo también en el servidor.
- **Login simulado** (`VITE_FAKE_LOGIN=on`, `src/services/auth.tsx`): al tocar "Entrar" aparece un selector de cuentas
  de Google inventadas (o escribís un nombre). Crea una cuenta anónima de Firebase con ese nombre, para probar cómo es
  registrarse sin usar cuentas reales. Abajo hay un link para entrar con la cuenta de Google real.

## Estructura

```
src/                 Web (React + Vite + Tailwind)
  lib/stats.ts       Tabla y estadísticas (se calculan siempre desde los partidos)
  lib/schedule.ts    Horarios con zona horaria (cuenta regresiva y recordatorios)
  lib/crossStats.ts  Duplas, cara a cara, rachas y récords
  lib/paste.ts       Lectura del partido pegado de WhatsApp
  lib/teams.ts       Armado de equipos parejos
  lib/shareCard.ts   Imágenes para compartir (canvas)
  lib/plans.ts       Prueba gratis, suscripción y precios
  services/db.ts     Lecturas/escrituras a Firestore
  pages/             Pantallas
functions/src/       Servidor (Cloud Functions): mails, votación, cierre y recordatorios
firestore.rules      Reglas de seguridad (quién puede leer/escribir qué)
scripts/             Prueba de punta a punta y datos de ejemplo para los emuladores
```

## Versión de prueba publicada

- Página: https://picaditos-futbol.web.app (grupo de ejemplo: https://picaditos-futbol.web.app/g/demo)
- Proyecto de Firebase `picaditos-futbol`, en el **plan gratis (Spark)**: guarda datos, login con Google y la página.
  No tiene Cloud Functions, así que se compila con `VITE_SERVER=off` (está en `.env.production`):
  sin mails y con la figura elegida a mano. También usa `VITE_FAKE_LOGIN=on` (login simulado).
- Para volver a publicar: `npm run build && firebase deploy --only hosting,firestore`.
- Para pasar a la versión completa: plan Blaze, sacar `VITE_SERVER=off` y `firebase deploy` (ver abajo).

## Publicarlo (una sola vez)

1. **Proyecto de Firebase**: en <https://console.firebase.google.com> creá un proyecto nuevo (p. ej. `picaditos-app`)
   y poné ese id en `.firebaserc`.
2. **Plan Blaze** (pago por uso): lo necesitan las Cloud Functions y la tarea que corre cada hora.
   Con el uso de cientos de grupos queda dentro de la capa gratis; igual conviene poner una alerta de presupuesto de USD 1.
3. **Authentication** → Sign-in method → habilitá **Google**. En *Settings → Authorized domains* agregá tu dominio si usás uno propio.
4. **Firestore Database** → crear base (modo producción, región `southamerica-east1` o la que prefieras).
5. **App web**: Configuración del proyecto → Tus apps → Web. Copiá los valores a un archivo `.env` (ver `.env.example`).
6. **Mail**: con Gmail, creá una *contraseña de aplicación* (Cuenta de Google → Seguridad → Verificación en 2 pasos →
   Contraseñas de aplicaciones). Gmail permite unos 500 mails por día; si crece, cambiá `SMTP_HOST` por un servicio
   como Resend, Brevo o SendGrid (mismos datos: host, usuario, contraseña).
7. Deploy:
   ```bash
   npm install && npm --prefix functions install
   npx firebase-tools login
   npx firebase-tools functions:secrets:set SMTP_USER    # tu-mail@gmail.com
   npx firebase-tools functions:secrets:set SMTP_PASS    # la contraseña de aplicación
   npm run build
   npx firebase-tools deploy                               # pide APP_URL: https://<proyecto>.web.app
   ```

## Desarrollo local (sin tocar nada real)

```bash
npm install && npm --prefix functions install && npm --prefix functions run build
printf 'APP_URL=http://localhost:5173\nSMTP_HOST=smtp.gmail.com\nSMTP_PORT=465\nSMTP_FROM=\n' > functions/.env.local
printf 'SMTP_USER=\nSMTP_PASS=\n' > functions/.secret.local      # vacío = los mails se muestran en la consola
printf 'VITE_USE_EMULATORS=true\nVITE_FIREBASE_PROJECT_ID=demo-picaditos\n' > .env.local
npx firebase-tools emulators:start --only auth,firestore,functions --project demo-picaditos
node scripts/seed-demo.mjs          # grupo de ejemplo en http://localhost:5173/g/demo
npm run dev
```

Pruebas:

```bash
npm test                                                     # estadísticas y horarios
EMU_LOG=<log de los emuladores> node scripts/emulator-test.mjs  # 58 chequeos de reglas, votación y recordatorios
```
