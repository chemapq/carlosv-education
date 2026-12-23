# Desplegar el evaluador (sin Docker)

La app es un Next.js normal: se compila con `npm run build` y se arranca con `npm start` (Node), con
Nginx delante para el HTTPS. Necesita una base de datos (PostgreSQL, o PGlite en QA) y una carpeta para
los ficheros (audios, voz y documentos de grupos).

```
Alumno / Zoho ──HTTPS──▶ Nginx :443 ──▶ app 127.0.0.1:3018 ──▶ PostgreSQL (o PGlite en disco)
                                            │
                                            ├──▶ Zoho CRM (accounts.zoho.eu, sandbox.zohoapis.eu / www.zohoapis.eu)
                                            ├──▶ Stripe, PayPal, Anthropic, ElevenLabs
                                            └──▶ disco: /var/lib/carlosv-education (audios, voz, grupos)
```

## Requisitos del servidor

- **Node 22 o 24** (`node -v`), npm y git.
- **PostgreSQL** 14 o superior (vale uno que ya exista). Para un QA basta PGlite, sin instalar nada.
- **Nginx** (u otro proxy) con certificado para el dominio.
- **Salida a internet** hacia Zoho, Stripe, PayPal, Anthropic y ElevenLabs. Entrada solo por el 443:
  el puerto de la app no se abre (escucha en `127.0.0.1`).
- Unos 512 MB de memoria para la app y 1–2 GB libres para compilar.

## 1. Base de datos y carpeta de datos

Con PostgreSQL, una base vacía y un usuario propietario. Las tablas las crea la app al arrancar.

```sql
CREATE ROLE carlosv LOGIN PASSWORD '…';
CREATE DATABASE carlosv_education OWNER carlosv;
```

`DATABASE_URL=postgres://carlosv:…@localhost:5432/carlosv_education`
(si la contraseña lleva símbolos, van codificados: `@` → `%40`, `/` → `%2F`…).

La carpeta de datos, fuera del código para que sobreviva a las actualizaciones:

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin carlosv
sudo mkdir -p /var/lib/carlosv-education && sudo chown carlosv: /var/lib/carlosv-education && sudo chmod 700 /var/lib/carlosv-education
```

## 2. Código y compilación

```bash
sudo mkdir -p /srv/carlosv-education && sudo chown carlosv: /srv/carlosv-education
sudo -u carlosv git clone https://github.com/chemapq/carlosv-education.git /srv/carlosv-education
cd /srv/carlosv-education
sudo -u carlosv npm ci
# antes de compilar, el .env.local del paso 3
sudo -u carlosv npm run build
```

## 3. Variables de entorno

En `/srv/carlosv-education/.env.local`, del usuario `carlosv` y **con permisos 600**
(`chmod 600 .env.local`). Next.js lo lee solo al compilar y al arrancar. No se sube nunca al repo
(`.gitignore`). La plantilla con todas las variables y explicaciones es [`.env.example`](../.env.example);
la tabla completa, en el [README](../README.md). Los secretos se pasan por un canal seguro.

Lo mínimo:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | la del paso 1. En QA, en su lugar, `PGLITE_DIR=/var/lib/carlosv-education/pg` |
| `URL_PUBLICA` | el dominio con `https://` |
| `AUTH_SECRET` | aleatoria (`openssl rand -hex 32`) |
| `SUPERADMIN_PASSWORD` | la del superadmin (`SUPERADMIN_EMAIL`, por defecto `super@carlosv.education`) |
| `ZOHO_CRM_CLIENT_ID`, `ZOHO_CRM_CLIENT_SECRET`, `ZOHO_CRM_REFRESH_TOKEN` | del Self Client de Zoho |
| `ZOHO_CRM_API_URL` | `https://sandbox.zohoapis.eu` en QA, `https://www.zohoapis.eu` en producción |
| `GRUPOS_ACTIVO` | `1` para que funcione el enlace de grupo del test (`/test-adaptativo?grupo=…`). Las pantallas del gestor siguen ocultas sin `NEXT_PUBLIC_GESTOR_GRUPOS=1` |

Para cobrar, IA y voz: `STRIPE_SECRET_KEY`, `PAYPAL_*` (`PAYPAL_ENV=live` en producción),
`ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`. Para que Zoho llame a la app: `ZOHO_API_KEY`.

**Con PostgreSQL, fija también las carpetas de ficheros** (si no, irían a `.data/` dentro del código):
`AUDIO_DIR=/var/lib/carlosv-education/audios`, `VOZ_DIR=/var/lib/carlosv-education/voz`,
`GRUPOS_DIR=/var/lib/carlosv-education/grupos`. Con `PGLITE_DIR` ya van junto a la base.

En producción, sin `DATABASE_URL` ni `PGLITE_DIR` la app no arranca: lo dice en el registro.

## 4. Arrancarla como servicio

Tiene que arrancar sola con el servidor y reiniciarse si se cae. **Una sola instancia**, sin modo
clúster: la app tiene tareas periódicas (reintentos de Zoho y cola del gestor cada minuto, purga de datos
personales cada día) y con dos copias se harían dos veces. Escucha en `127.0.0.1:3018`.

Prueba a mano primero (`Ctrl+C` para parar):

```bash
cd /srv/carlosv-education && sudo -u carlosv npm start
curl http://127.0.0.1:3018/api/salud      # {"ok":true}
```

**Con PM2** (`/srv/carlosv-education/ecosystem.config.cjs`, no está en el repo):

```js
module.exports = {
  apps: [{
    name: 'carlosv-education',
    cwd: '/srv/carlosv-education',
    script: 'node_modules/next/dist/bin/next',
    args: 'start -H 127.0.0.1 -p 3018',
    instances: 1,
    exec_mode: 'fork',
    max_memory_restart: '600M',
  }],
};
```

```bash
pm2 start ecosystem.config.cjs && pm2 save   # pm2 startup, una vez, para que arranque con el servidor
pm2 logs carlosv-education
```

**O con systemd** (`/etc/systemd/system/carlosv-education.service`):

```ini
[Unit]
Description=Evaluador Carlos V Education
After=network-online.target postgresql.service

[Service]
User=carlosv
WorkingDirectory=/srv/carlosv-education
Environment=NODE_ENV=production
ExecStart=/usr/bin/node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3018
Restart=always
RestartSec=5
MemoryMax=768M

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now carlosv-education
journalctl -u carlosv-education -f
```

## 5. HTTPS con Nginx

La app tiene que ir **en la raíz de un dominio o subdominio propio** (Next.js no funciona bajo una subruta).

```nginx
server {
    listen 443 ssl;
    server_name evaluador.ejemplo.es;
    # ssl_certificate / ssl_certificate_key: los del dominio (p. ej. con certbot)

    client_max_body_size 15m;   # audios de la fase 2 (12 MB) y documentos de grupos (10 MB)

    location / {
        proxy_pass http://127.0.0.1:3018;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;   # corrección con IA y locuciones
    }
}

server {
    listen 80;
    server_name evaluador.ejemplo.es;
    return 301 https://$host$request_uri;
}
```

## 6. Comprobar

- `https://<dominio>/api/salud` → `{"ok":true}` (la app y la base responden).
- Entrar en `/admin` con el superadmin.
- Hacer el test en `/test-adaptativo` con un nombre que lleve «PRUEBA» y ver el lead en Zoho
  (en QA, el sandbox). Si no llega, el registro dice por qué: `pm2 logs` o `journalctl`, líneas `[zoho]`.

## Actualizar

```bash
cd /srv/carlosv-education
sudo -u carlosv git pull
sudo -u carlosv npm ci
sudo -u carlosv npm run build
pm2 restart carlosv-education          # o: sudo systemctl restart carlosv-education
```

Los cambios de esquema se aplican solos al arrancar (solo añaden). Los envíos pendientes a Zoho no se
pierden al reiniciar: las colas están en la base. Para volver a una versión anterior: `git checkout <commit>`
y los mismos pasos.

## Seguridad y copias

- `.env.local` con permisos 600; el puerto 3018 cerrado hacia fuera (escucha en `127.0.0.1`).
- `/var/lib/carlosv-education` con permisos 700: guarda audios de alumnos y documentos de los grupos.
- Copias de seguridad: la base (PostgreSQL, o la carpeta de PGlite con la app parada) y
  `/var/lib/carlosv-education/grupos`. La voz se regenera sola y los audios se borran al año (`AUDIO_RETENCION_DIAS`, 365).
- Los registros llevan emails de alumnos: no enviarlos a servicios de terceros.
