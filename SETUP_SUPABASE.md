# ⚡ Setup Rápido de Supabase para Reloadex

Esta es una guía resumida para configurar Supabase. Para más detalles, consulta `Docs/GUIA_CONFIGURACION_SUPABASE.md`.

---

## 📋 Prerequisitos

- [ ] Cuenta en [Supabase](https://supabase.com) (gratis)
- [ ] Python 3.8+ instalado
- [ ] Node.js 16+ instalado

---

## 🚀 Pasos Rápidos

### 1️⃣ Crear Proyecto en Supabase

1. Ve a https://supabase.com
2. Crea un nuevo proyecto
3. Guarda la contraseña de la base de datos

### 2️⃣ Obtener Claves

En **Settings** → **API**, copia:
- Project URL
- anon public key
- service_role key

En **Settings** → **API** → **JWT Settings**, copia:
- JWT Secret

### 3️⃣ Ejecutar Migración SQL

1. Ve a **SQL Editor** en Supabase
2. Copia el contenido de `Backend/db/migrations/001_init.sql`
3. Pégalo y ejecuta (Run)

### 4️⃣ Configurar Backend

```bash
cd Backend
cp .env.example .env
# Edita .env con tus claves de Supabase
```

En `Backend/.env`:
```env
RELOADEX_STORAGE=supabase
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
SUPABASE_JWT_SECRET=tu-jwt-secret
```

### 5️⃣ Configurar Frontend

```bash
cd Frontend
cp .env.example .env
# Edita .env
```

En `Frontend/.env`:
```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
VITE_API_URL=http://localhost:8000
```

### 6️⃣ Crear Usuario Admin

En **Authentication** → **Users** de Supabase:
1. Add user → Create new user
2. Email: `admin@reloadex.com` (o el que prefieras)
3. Password: (elige una segura)
4. ✅ Auto Confirm User

Luego en **SQL Editor**:
```sql
UPDATE public.profiles 
SET role = 'admin' 
WHERE id = 'PEGAR-AQUI-EL-USER-UID';
```

### 7️⃣ Cargar Datos

```bash
cd Backend
pip install -r requirements.txt
python scripts/seed_supabase.py
```

Espera 2-5 minutos mientras carga ~1,561 Pokémon y datos relacionados.

### 8️⃣ Iniciar Aplicación

**Backend:**
```bash
cd Backend
uvicorn app.main:app --reload
```

**Frontend:**
```bash
cd Frontend
npm install
npm run dev
```

Abre http://localhost:5173 y haz login con tu usuario admin.

---

## ✅ Verificación

Visita http://localhost:8000/api/v1/health

Deberías ver:
```json
{
  "status": "ok",
  "storage": "supabase",
  "counts": {
    "pokemon": 1561,
    "abilities": 314,
    "moves": 866,
    "items": 821,
    "quests": 144
  }
}
```

---

## 🆘 Problemas Comunes

| Problema | Solución |
|----------|----------|
| Error de CORS | Agrega tu URL del frontend a `API_CORS_ORIGINS` en `.env` |
| "Missing SUPABASE_URL" | Verifica que `.env` existe y tiene las claves correctas |
| No puedo editar | Verifica que tu usuario tiene `role='admin'` en `profiles` |
| JWT verification failed | Verifica `SUPABASE_JWT_SECRET` en `.env` |

---

## 📚 Documentación Completa

Para más detalles, consulta:
- `Docs/GUIA_CONFIGURACION_SUPABASE.md` - Guía paso a paso completa
- `Docs/SCHEMA_SUPABASE.md` - Esquema de base de datos
- `Docs/DECISIONES_MIGRACION.md` - Decisiones técnicas

---

## 🎉 ¡Listo!

Tu proyecto ahora está conectado a Supabase y listo para usar.

**Próximos pasos:**
- Personaliza la UI
- Agrega más usuarios
- Prepara para producción
