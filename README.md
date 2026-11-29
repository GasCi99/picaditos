# ⚽ Picaditos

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

## Estructura

```
src/                 Web (React + Vite + Tailwind)
  lib/stats.ts       Tabla y estadísticas (se calculan siempre desde los partidos)
  lib/schedule.ts    Horarios con zona horaria (cuenta regresiva y recordatorios)
  services/db.ts     Lecturas/escrituras a Firestore
  pages/             Pantallas
functions/src/       Servidor (Cloud Functions): mails, votación, cierre y recordatorios
firestore.rules      Reglas de seguridad (quién puede leer/escribir qué)
scripts/             Prueba de punta a punta y datos de ejemplo para los emuladores
```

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
