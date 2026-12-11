// Conexión con MyGym (Supabase): cuenta, rutinas y sincronización del historial en los dos sentidos.
// supabase-js se descarga solo cuando hace falta, así la app sigue arrancando sin conexión.
import { MYGYM } from './mygym-config.js';
import * as MAP from './mygym-map.js';

const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.89.0/+esm';
const AUTH_KEY = 'cc-mygym-auth';
let clientP = null;

function client() {
  if (!clientP) {
    clientP = import(SDK)
      .then(({ createClient }) => createClient(MYGYM.url, MYGYM.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: AUTH_KEY },
      }))
      .catch(e => { clientP = null; throw new Error('No se pudo conectar con MyGym (¿sin conexión?)', { cause: e }); });
  }
  return clientP;
}

const fail = (error, what) => { if (error) throw new Error(`${what}: ${error.message}`); };

// ---------- Cuenta ----------

// Sin red no se descarga nada: se lee la sesión guardada para poder pintar "conectado como…"
export function cachedUser() {
  try { return JSON.parse(localStorage.getItem(AUTH_KEY))?.user || null; } catch { return null; }
}

export async function currentUser() {
  const sb = await client();
  const { data } = await sb.auth.getSession();
  return data.session?.user || null;
}

export async function signIn(email, password) {
  const sb = await client();
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos' : error.message);
  return data.user;
}

export async function signOut() {
  const sb = await client();
  await sb.auth.signOut();
}

async function me() {
  const u = await currentUser();
  if (!u) throw new Error('Inicia sesión en MyGym primero');
  return u;
}

// ---------- Rutinas ----------

// scope: 'mine' (mías), 'following' (de la gente que sigo, incluido mi entrenador), 'public'
export async function listWorkouts(scope = 'mine') {
  const sb = await client();
  const u = await me();
  let q = sb.from('workouts')
    .select('id, title, description, difficulty, tags, estimated_time, visibility, updated_at, user_id, user:users!user_id(id, username, name)')
    .order('updated_at', { ascending: false })
    .limit(50);
  if (scope === 'mine') q = q.eq('user_id', u.id);
  else if (scope === 'following') {
    const { data: f, error } = await sb.from('user_follows').select('followed_id').eq('follower_id', u.id).eq('status', 'accepted');
    fail(error, 'Seguidos');
    const ids = (f || []).map(r => r.followed_id);
    if (!ids.length) return [];
    q = q.in('user_id', ids).in('visibility', ['public', 'followers']);
  } else q = q.eq('visibility', 'public').neq('user_id', u.id);
  const { data, error } = await q;
  fail(error, 'Rutinas');
  return data || [];
}

export async function fetchWorkout(id) {
  const sb = await client();
  const { data, error } = await sb.from('workouts').select(`
      id, title, description, difficulty, tags, estimated_time, user_id,
      user:users!user_id(id, username, name),
      workout_sections(order_index, sections(id, name, type,
        section_exercises(id, order_index, type, sets, reps, duration, rest,
          exercises(id, name, description,
            tutorial:exercise_tutorials(steps:exercise_tutorial_steps(order_index, title, description))))))`)
    .eq('id', id).single();
  fail(error, 'Rutina');
  const one = x => (Array.isArray(x) ? x[0] : x);
  return {
    ...data,
    sections: (data.workout_sections || []).sort((a, b) => a.order_index - b.order_index).map(ws => ({
      id: ws.sections.id, name: ws.sections.name, type: ws.sections.type,
      exercises: (ws.sections.section_exercises || []).sort((a, b) => a.order_index - b.order_index).map(se => {
        const tut = one(se.exercises?.tutorial);
        return {
          id: se.exercises?.id, name: se.exercises?.name, description: se.exercises?.description,
          type: se.type || 'reps', sets: se.sets, reps: se.reps, duration: se.duration, rest: se.rest,
          tutorial: tut ? { steps: (tut.steps || []).sort((a, b) => a.order_index - b.order_index) } : null,
        };
      }),
    })),
  };
}

// Publica en MyGym una sesión del coach. Idempotente: la misma sesión siempre da el mismo workout.
export async function publishSession(session, coach) {
  const sb = await client();
  await me();
  const { data, error } = await sb.rpc('upsert_external_workout', {
    p_external_id: MAP.externalWorkoutId(session.id),
    p_workout_data: MAP.sessionToWorkoutInput(session, { coach }),
  });
  fail(error, 'Publicar rutina');
  return data;
}

// ---------- Abrir MyGym ----------

export const WEB_URL = 'https://mygymgigo.vercel.app';
const APP_PACKAGE = 'com.mygym.app';

// Android abre la app (y si no está instalada, la web) con un intent; iOS, la app con su esquema mygym://
// (sin respaldo automático: la pantalla ofrece también la web); escritorio, la web.
export function workoutLinks(workoutId, ua = typeof navigator !== 'undefined' ? navigator.userAgent : '') {
  const web = `${WEB_URL}/workout/${workoutId}`;
  const android = /Android/i.test(ua);
  const ios = /iPhone|iPad|iPod/i.test(ua);
  return {
    web,
    open: android ? `intent://workout/${workoutId}#Intent;scheme=mygym;package=${APP_PACKAGE};S.browser_fallback_url=${encodeURIComponent(web)};end`
      : ios ? `mygym://workout/${workoutId}` : web,
    app: android || ios,
  };
}

// ---------- Sincronización del historial ----------

async function uploadWorkout(sb, w, coach) {
  // Rutina de MyGym hecha aquí → se registra contra ese workout.
  // Sesión del coach → antes se crea (o reutiliza, si ya se publicó al prepararla) el workout con su rutina.
  let workoutId = w.mgWorkoutId || w.mg?.workoutId || null;
  if (!workoutId) {
    const { data, error } = await sb.rpc('upsert_external_workout', {
      p_external_id: MAP.externalWorkoutId(w.id),
      p_workout_data: MAP.sessionToWorkoutInput(w, { coach }),
    });
    fail(error, 'Crear rutina');
    workoutId = data;
  }
  const { data: logId, error } = await sb.rpc('sync_external_workout_log', {
    p_external_id: MAP.externalLogId(w.id),
    p_workout_id: workoutId,
    p_completed_at: w.date,
    p_duration_seconds: Math.max(1, w.duration || 1) * 60,
    p_xp_earned: w.xp || 0,
    p_details: MAP.logDetails(w),
    p_notes: null,
  });
  fail(error, 'Registrar entreno');
  return { workoutId, logId };
}

async function downloadLogs(sb, userId, since) {
  let q = sb.from('workout_logs')
    .select(`id, workout_id, completed_at, duration_seconds, xp_earned, notes, feeling, source,
      workouts(title, workout_sections(order_index, sections(section_exercises(order_index, type, sets, reps, duration,
        exercises(name, muscle_group)))))`)
    .eq('user_id', userId).eq('source', 'mygym').not('completed_at', 'is', null)
    .order('completed_at', { ascending: true }).limit(500);
  if (since) q = q.gte('completed_at', since);
  const { data, error } = await q;
  fail(error, 'Descargar historial');
  return data || [];
}

// Sube lo pendiente y baja lo nuevo. Modifica `state`; quien llama guarda y repinta.
// onSaved se llama tras cada subida para persistir el progreso aunque luego falle otra.
export async function sync(state, { coach = 'Bruno', onSaved = () => {} } = {}) {
  const sb = await client();
  const u = await me();
  const meta = state.mygym || (state.mygym = {});
  if (meta.userId && meta.userId !== u.id) {
    // Otra cuenta: lo marcado como subido pertenecía a la anterior
    state.workouts.forEach(w => { delete w.mg; });
    meta.lastPull = null;
  }
  meta.userId = u.id;
  // v2: los importados traen sus ejercicios; se repasa todo una vez para completar los antiguos
  if (meta.importV !== 2) { meta.lastPull = null; meta.importV = 2; }

  let up = 0;
  const errors = [];
  for (const w of MAP.pendingUploads(state)) {
    try {
      w.mg = await uploadWorkout(sb, w, coach);
      up++;
      onSaved();
    } catch (e) { errors.push(e.message); break; } // si falla uno (red, permisos) no insistimos con el resto
  }

  // Margen de 2 días por si algún registro llegó con retraso; los repetidos se descartan por id
  let since = meta.lastPull ? new Date(Date.parse(meta.lastPull) - 2 * 864e5).toISOString() : null;
  if (meta.resetAt && (!since || meta.resetAt > since)) since = meta.resetAt; // tras «Reiniciar progreso», nada anterior
  const started = new Date().toISOString();
  let down = [];
  let linked = [];
  try {
    down = MAP.mergeLogs(state, await downloadLogs(sb, u.id, since));
    linked = MAP.linkPlanned(state, down); // sesiones del coach hechas en MyGym
    meta.lastPull = started;
  } catch (e) { errors.push(e.message); }

  meta.lastSync = new Date().toISOString();
  meta.lastError = errors[0] || null;
  return { up, down, linked, pending: MAP.pendingUploads(state).length, error: meta.lastError };
}
