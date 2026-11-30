# ⚡ Setup rápido: Supabase + Vercel

Guía corta. Para el detalle, abre `Docs/GUIA_CONFIGURACION_SUPABASE.md` y `Docs/DESPLIEGO_VERCEL.md`.

---

## 1. Supabase (una vez)

1. Abre tu proyecto en <https://supabase.com>.
2. **SQL Editor** → pega `Backend/db/migrations/001_init.sql` → **Run**.
3. **Authentication → Users → Add user**: email + contraseña, con **Auto Confirm User** activado. Copia el **UID**.
4. **SQL Editor**:

   ```sql
   update public.profiles set role = 'admin' where id = 'PEGAR-AQUI-EL-UID';
   ```

5. **Project Settings → API**: copia Project URL, anon key, service_role key y (si existe) JWT Secret.
6. En `Backend/.env`:

   ```env
   RELOADEX_STORAGE=supabase
   SUPABASE_URL=https://TU-PROYECTO.supabase.co
   SUPABASE_ANON_KEY=eyJ...
   SUPABASE_SERVICE_ROLE_KEY=eyJ...
   SUPABASE_JWT_SECRET=...
   ```

7. Carga los datos:

   ```bash
   cd Backend
   pip install -r requirements.txt
   python scripts/seed_supabase.py
   python scripts/seed_supabase.py --verify-only
   ```

   El seed no pisa tus ediciones; `--force` sí las sobrescribe con los JSON originales.

---

## 2. Vercel (una vez)

1. Sube `main` a GitHub.
2. Vercel → importa `nelsonjpr/Reloadex`. `vercel.json` ya trae frontend + FastAPI.
3. Environment Variables: las mismas del paso 6, más `VITE_API_URL=/` y `API_CORS_ORIGINS=https://TU-DOMINIO.vercel.app`.
4. Deploy.
5. Comprueba `https://TU-DOMINIO.vercel.app/api/health` → `"storage": "supabase"`.

---

## 3. Uso diario

- Entra desde cualquier navegador: paleta `/` o `Ctrl+K` → **administración** → email y contraseña del paso 3.
- Edita con los lápices dentro de la Pokédex; al guardar, la app se actualiza sola.
- Otros dispositivos abiertos reciben el cambio en menos de 15 s.
- Si haces cambios de código, un push a `main` redepliega automáticamente.

---

## Script de ayuda

```powershell
.\setup-supabase.ps1
```

Sirve para crear los `.env`, comprobar la conexión, sembrar/verificar datos y arrancar backend o frontend en local.
