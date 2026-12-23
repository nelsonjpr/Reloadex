# Despliegue en Vercel

## Qué se despliega

`vercel.json` define dos servicios en un mismo proyecto de Vercel:

| Servicio | Root | Framework | Contenido |
|---|---|---|---|
| `backend` | `Backend/` | FastAPI | API `/api/v1/*`, login admin, PATCHes, Supabase |
| `frontend` | `Frontend/` | Vite | React + assets estáticos |

Rewrites públicos:

- `/api/(.*)` → `backend`
- `/health` → `backend`
- `/(.*)` → `frontend`

El frontend llama a la API con `VITE_API_URL=/`, es decir, al mismo dominio. No hay CORS entre servicios y no hace falta exponer una URL separada para el backend.

---

## Pasos

1. **GitHub**: asegúrate de que `main` esté actualizado (`git push origin main`).
2. **Vercel**: *Add New… → Project* → importa `nelsonjpr/Reloadex`. Vercel detecta `vercel.json` y crea ambos servicios. No cambies Build Command ni Output Directory.
3. **Environment Variables** (valores para todos los entornos;Production y Preview):

   ```text
   RELOADEX_STORAGE=supabase
   SUPABASE_URL=https://TU-PROYECTO.supabase.co
   SUPABASE_ANON_KEY=eyJ...
   SUPABASE_SERVICE_ROLE_KEY=eyJ...
   SUPABASE_JWT_SECRET=...
   VITE_API_URL=/
   API_CORS_ORIGINS=https://TU-DOMINIO.vercel.app
   ```

   > `VITE_API_URL` se lee en tiempo de **build**: si lo cambias después, haz un *Redeploy*.

4. **Deploy** y espera a que terminen los dos servicios.
5. **Verificación**:

   ```bash
   curl https://TU-DOMINIO.vercel.app/api/health
   ```

   Debe devolver `"storage": "supabase"` y los conteos (pokemon 1566, abilities 315, moves 866, items 821, quests 144, puzzles 7, faces 372, guide 77).

6. **Admin**: abre la app, pulsa `/` o `Ctrl+K`, escribe `administración`, entra con el usuario de Supabase. En el panel avanzado puedes administrar el reglamento de Conquistas; guarda el borrador y pulsa «Publicar cambios» para guardarlo en Supabase y propagarlo a las apps abiertas.

---

## Caché de datos compartidos

- Los datasets publicados son iguales para todos los usuarios, así que la API publica respuestas cacheables en el CDN de Vercel.
- La app obtiene primero `content_version` y la incluye como `?v=` en las URLs de los datasets. Esas URLs se pueden guardar en el CDN y en el navegador del teléfono durante mucho tiempo; una publicación genera otra versión y, por tanto, URLs nuevas. No hay que purgar caché manualmente.
- Las URLs antiguas sin versión conservan una caché de solo 10 segundos. Las rutas del admin, que llevan borradores o datos privados, no se cachean.
- Esto reduce lecturas y tráfico de respuesta de PostgREST en Supabase. Los cambios de contenido se detectan al volver a la app o, como máximo, en el siguiente chequeo de un minuto.

## Actualización automática

- **Código**: cada push a `main` dispara un deploy de Vercel ( integración Git). No hay que hacer nada más.
- **Contenido**: cada publicación del admin actualiza `app_meta.content_version`. El frontend consulta `/api/v1/meta/version` cada 60 s y al enfocar la pestaña; si la versión cambia, recarga los datasets versionados y sincroniza los módulos de datos sin recargar la página. Quien edita ve el cambio al instante gracias a `refreshDatasetsAfterEdit`.
- **Dataset nuevo**: incluye el documento en `Backend/scripts/seed_supabase.py` y `Frontend/src/api/store.js`. Tras desplegar backend/frontend, ejecuta `python scripts/seed_supabase.py` desde `Backend`; el seed añade la fila que falte sin sobrescribir documentos ya editados. `conquestRules` se sirve desde el JSON empaquetado hasta la primera publicación, que crea su fila en Supabase.

---

## APK / Capacitor

Genera `Frontend/.env.local` apuntando a la URL pública antes de compilar:

```env
VITE_API_URL=https://TU-DOMINIO.vercel.app
```

```bash
cd Frontend
npm run build
npm run apk:release
```

`npm run build` también copia `Backend/data/*.json` a `dist/datasets/`: son los snapshots que permiten abrir la Pokédex sin conexión. En la APK, equipos y favoritos se guardan con Capacitor Preferences (por dispositivo, sin nube) y los datasets se cachean en IndexedDB tras la primera carga con internet. El panel del admin sí requiere red para iniciar sesión y guardar.

El keystore y las contraseñas de firma se quedan solo en local (ignorados por Git). No subirlos a Vercel.

---

## Problemas habituales

- **La web carga pero la API da 404**: revisa los `rewrites` de `vercel.json` y que el servicio `backend` se haya construido (pestaña *Functions* en Vercel).
- **`storage: local` en producción**: falta `RELOADEX_STORAGE=supabase` en las variables de entorno.
- **Login 401**: revisa el JWT (secret o JWKS) y que `profiles.role` sea `admin`.
- **Cambios que no se reflejan**: comprueba `GET /api/v1/meta/version`; si la versión no cambia, el PATCH no terminó correctamente. Si la versión cambia pero la app no recarga, revisa la consola del navegador.
