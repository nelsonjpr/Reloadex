# Guía de Configuración de Supabase para Reloadex

Esta guía te llevará paso a paso en la configuración de Supabase para tu proyecto Reloadex.

---

## Paso 1: Crear Proyecto en Supabase

1. Ve a [https://supabase.com](https://supabase.com)
2. Haz clic en **"Start your project"** o **"Sign In"** si ya tienes cuenta
3. Crea una nueva organización (si no tienes una)
4. Haz clic en **"New Project"**
5. Completa los datos:
   - **Name**: `Reloadex` (o el nombre que prefieras)
   - **Database Password**: Genera una contraseña segura (guárdala bien)
   - **Region**: Selecciona la región más cercana a tus usuarios
   - **Pricing Plan**: Free (suficiente para empezar)
6. Haz clic en **"Create new project"**
7. Espera 2-3 minutos mientras Supabase crea tu base de datos

---

## Paso 2: Obtener las Claves de API

Una vez creado el proyecto:

1. En el dashboard de Supabase, ve a **Settings** (⚙️ en la barra lateral)
2. Haz clic en **API**
3. Copia las siguientes claves (las necesitarás después):
   - **Project URL** (ejemplo: `https://xyzcompany.supabase.co`)
   - **anon public** key (empieza con `eyJ...`)
   - **service_role** key (empieza con `eyJ...`) ⚠️ **NUNCA compartas esta clave**

4. Ve a **Settings** → **API** → **JWT Settings**
5. Copia el **JWT Secret** (necesario para validar tokens)

---

## Paso 3: Ejecutar la Migración SQL

1. En el dashboard de Supabase, ve a **SQL Editor** (icono de base de datos en la barra lateral)
2. Haz clic en **"New Query"**
3. Abre el archivo `Backend/db/migrations/001_init.sql` de tu proyecto
4. Copia **todo el contenido** del archivo
5. Pégalo en el editor SQL de Supabase
6. Haz clic en **"Run"** (o presiona Ctrl+Enter)
7. Verifica que se ejecutó sin errores (deberías ver "Success. No rows returned")

Esto creará:
- ✅ Tablas: `profiles`, `pokemon`, `abilities`, `moves`, `items`, `quests`, `datasets`, `app_meta`, `audit_log`
- ✅ Políticas RLS (Row Level Security)
- ✅ Triggers automáticos
- ✅ Funciones auxiliares

---

## Paso 4: Configurar Variables de Entorno en el Backend

1. En tu proyecto, ve a la carpeta `Backend/`
2. Copia el archivo `.env.example` y renómbralo a `.env`:
   ```bash
   cp .env.example .env
   ```

3. Abre el archivo `.env` y completa con tus claves de Supabase:

```env
# Storage: cambiar a "supabase" para usar Supabase
RELOADEX_STORAGE=supabase

# Supabase - Pegar las claves que copiaste en el Paso 2
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_JWT_SECRET=tu-jwt-secret

# API (puedes dejar los valores por defecto)
API_HOST=0.0.0.0
API_PORT=8000
API_CORS_ORIGINS=http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173
LOG_LEVEL=INFO

# Solo modo local (ya no necesarios con Supabase, pero puedes dejarlos)
DEV_ADMIN_TOKEN=dev-admin
DEV_ADMIN_EMAIL=admin@local
DEV_ADMIN_PASSWORD=dev-admin
```

4. **¡IMPORTANTE!** Verifica que el archivo `.env` está en tu `.gitignore` para no subir tus claves al repositorio

---

## Paso 5: Configurar Variables de Entorno en el Frontend

1. Ve a la carpeta `Frontend/`
2. Copia el archivo `.env.example` y renómbralo a `.env`:
   ```bash
   cp .env.example .env
   ```

3. Abre el archivo `.env` y completa:

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
VITE_API_URL=http://localhost:8000
```

**⚠️ NOTA**: Solo usa la `ANON_KEY` en el frontend, NUNCA la `SERVICE_ROLE_KEY`

---

## Paso 6: Crear Usuario Administrador en Supabase

1. En el dashboard de Supabase, ve a **Authentication** → **Users**
2. Haz clic en **"Add user"** → **"Create new user"**
3. Completa:
   - **Email**: tu email (ejemplo: `admin@reloadex.com`)
   - **Password**: una contraseña segura
   - **Auto Confirm User**: ✅ activado (para no tener que confirmar email)
4. Haz clic en **"Create user"**
5. Copia el **User UID** que aparece en la lista de usuarios

6. Ve a **SQL Editor** y ejecuta este query para darle rol de admin:

```sql
UPDATE public.profiles 
SET role = 'admin' 
WHERE id = 'PEGAR-AQUI-EL-USER-UID';
```

7. Verifica que se actualizó correctamente:

```sql
SELECT id, role, display_name 
FROM public.profiles 
WHERE role = 'admin';
```

---

## Paso 7: Poblar la Base de Datos (Seed)

Ahora vamos a cargar todos los datos de Pokémon, habilidades, movimientos, etc.

1. Asegúrate de tener Python instalado y las dependencias:
   ```bash
   cd Backend
   pip install -r requirements.txt
   ```

2. Ejecuta el script de seed:
   ```bash
   python scripts/seed_supabase.py
   ```

3. Este script:
   - Lee todos los archivos JSON de `Backend/data/`
   - Carga los datos en las tablas de Supabase
   - Muestra el progreso en la consola
   - Debería tomar 2-5 minutos dependiendo de tu conexión

4. Verifica que los datos se cargaron:
   - Ve a **Table Editor** en Supabase
   - Deberías ver:
     - `pokemon`: ~1,561 registros
     - `abilities`: ~314 registros
     - `moves`: ~866 registros
     - `items`: ~821 registros
     - `quests`: ~144 registros
     - `datasets`: ~17 documentos

---

## Paso 8: Probar la Conexión

1. Inicia el backend:
   ```bash
   cd Backend
   uvicorn app.main:app --reload
   ```

2. Verifica el health check:
   ```bash
   curl http://localhost:8000/api/v1/health
   ```

   Deberías ver algo como:
   ```json
   {
     "status": "ok",
     "storage": "supabase",
     "counts": {
       "pokemon": 1561,
       "abilities": 314,
       "moves": 866,
       ...
     }
   }
   ```

3. Inicia el frontend:
   ```bash
   cd Frontend
   npm install
   npm run dev
   ```

4. Abre tu navegador en `http://localhost:5173`

5. Intenta hacer login con el usuario admin que creaste en el Paso 6

---

## Paso 9: Verificar Funcionalidad

Prueba las siguientes funcionalidades:

- ✅ Login con usuario admin
- ✅ Ver listado de Pokémon
- ✅ Ver detalle de un Pokémon
- ✅ Editar información de un Pokémon (solo admin)
- ✅ Ver movimientos y habilidades
- ✅ Búsqueda y filtros

---

## Troubleshooting (Solución de Problemas)

### Error: "Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY"
- Verifica que tu archivo `.env` en `Backend/` tiene todas las claves correctas
- Asegúrate de haber cambiado `RELOADEX_STORAGE=supabase`

### Error: "CORS policy blocked"
- Verifica que `API_CORS_ORIGINS` en `.env` incluya la URL de tu frontend
- En Supabase, ve a **Settings** → **API** → **CORS Allowed Origins** y agrega tu dominio

### Error: "JWT verification failed"
- Verifica que `SUPABASE_JWT_SECRET` esté correctamente configurado
- Cierra sesión y vuelve a iniciar sesión

### Los datos no aparecen
- Verifica que el script de seed se ejecutó correctamente
- Revisa en **Table Editor** de Supabase que las tablas tienen datos
- Verifica que RLS está configurado correctamente (políticas de lectura pública)

### No puedo editar como admin
- Verifica que tu usuario tiene `role = 'admin'` en la tabla `profiles`
- Cierra sesión y vuelve a iniciar sesión para refrescar el token

---

## Próximos Pasos

✅ **¡Felicidades!** Tu proyecto Reloadex ahora está conectado a Supabase.

Puedes:
- 📱 Crear más usuarios para pruebas
- 🎨 Personalizar la UI del admin
- 🚀 Desplegar a producción (ver `Docs/DEPLOY.md` cuando esté listo)
- 📊 Monitorear uso en el dashboard de Supabase

---

## Recursos Adicionales

- [Documentación de Supabase](https://supabase.com/docs)
- [API Reference de Supabase](https://supabase.com/docs/reference/javascript/introduction)
- [Guía de RLS (Row Level Security)](https://supabase.com/docs/guides/auth/row-level-security)
- [Schema del proyecto](./SCHEMA_SUPABASE.md)
- [Decisiones de migración](./DECISIONES_MIGRACION.md)
