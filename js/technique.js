// Informes de técnica: se guardan completos para poder volver a abrirlos tal cual. El vídeo no se guarda.
const r = (v, d) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);
export const MAX_CHARTS = 120; // los informes más antiguos pierden solo la gráfica, para no llenar el almacenamiento

export function makeAnalysis({ id, exId, name, res, now = new Date() }) {
  const { chart: ch } = res;
  return {
    id, date: now.toISOString(), exId, name, score: res.score, reps: res.repCount, hold: res.hold,
    // resumen de fallos: lo usan la memoria, los avisos y las listas
    issues: res.issues.filter(i => i.level !== 'good').map(i => ({ level: i.level, title: i.title, fix: i.fix })),
    report: {
      view: res.view, notes: res.notes || [], issues: res.issues,
      reps: res.reps.map(x => ({ i: x.i, t0: r(x.t0, 2), t1: r(x.t1, 2), bottomT: r(x.bottomT, 2), flags: x.flags })),
      chart: ch ? { label: ch.label, unit: ch.unit, ref: ch.ref, pts: ch.series.map(p => [r(p.t, 2), r(p.v, 1)]) } : null,
    },
  };
}

export function addAnalysis(st, a) {
  st.analyses = st.analyses || [];
  st.analyses.push(a);
  st.analyses.slice(0, -MAX_CHARTS).forEach(x => { if (x.report) x.report.chart = null; });
}

// Análisis guardado → la misma forma que devuelve P.analyze, lista para pintar
export function expand(a) {
  const base = { score: a.score, repCount: a.reps || 0, hold: a.hold || null };
  if (!a.report) return { ...base, legacy: true, view: null, notes: [], reps: [], chart: null, issues: (a.issues || []).map(i => ({ detail: '', reps: [], ...i })) };
  const { chart, ...rep } = a.report;
  return { ...base, ...rep, chart: chart ? { label: chart.label, unit: chart.unit, ref: chart.ref, series: chart.pts.map(([t, v]) => ({ t, v })) } : null };
}

export const VIEW_NAMES = { side: 'lateral', front: 'frontal' };
const doneTxt = a => (a.reps ? `${a.reps} reps` : a.hold ? `${a.hold.duration} s` : '');

export const analysisLine = a => `[${a.id}] ${a.date.slice(0, 10)} · ${a.name}: ${a.score}/100${doneTxt(a) ? `, ${doneTxt(a)}` : ''}; ${a.issues?.length ? a.issues.map(i => i.title).join(', ') : 'sin errores'}`;

// Análisis anterior del mismo ejercicio y qué ha cambiado desde entonces
export function compare(st, a) {
  const same = (st.analyses || []).filter(x => x.exId === a.exId);
  const i = same.findIndex(x => x.id === a.id);
  const prev = i > 0 ? same[i - 1] : null;
  if (!prev) return null;
  const now = new Set(a.issues.map(x => x.title)), before = new Set(prev.issues.map(x => x.title));
  return {
    prev, delta: a.score - prev.score, best: a.score > Math.max(...same.slice(0, i).map(x => x.score)),
    fixed: [...before].filter(t => !now.has(t)), fresh: [...now].filter(t => !before.has(t)), still: [...now].filter(t => before.has(t)),
    trend: same.slice(0, i + 1).slice(-10),
  };
}

// Informe en texto para el entrenador
export function reportText(a) {
  const x = expand(a);
  const vals = (x.chart?.series || []).map(p => p.v).filter(v => v != null);
  return [
    `Informe [${a.id}] de ${a.name}, ${a.date.slice(0, 10)}. Nota ${a.score}/100.${x.view ? ` Vista ${VIEW_NAMES[x.view] || 'diagonal'}.` : ''}`,
    x.repCount ? `${x.repCount} repeticiones detectadas.` : '',
    x.hold ? `Mantenimiento de ${x.hold.duration} s, ${x.hold.goodSecs} s con buena forma (${x.hold.goodPct}%).` : '',
    ...x.notes.map(n => `Aviso: ${n}`),
    ...x.issues.map(i => `- ${{ good: 'BIEN', bad: 'FALLO', warn: 'MEJORABLE' }[i.level] || ''} ${i.title}. ${i.detail} Corrección: ${i.fix}${i.reps.length ? ` (repeticiones ${i.reps.join(', ')})` : ''}`),
    x.reps.length ? `Repeticiones: ${x.reps.map(p => `${p.i} (${r(p.bottomT - p.t0, 1)} s bajando, ${r(p.t1 - p.bottomT, 1)} s subiendo): ${p.flags.length ? p.flags.join(', ') : 'bien'}`).join('; ')}.` : '',
    vals.length ? `${x.chart.label}: entre ${Math.min(...vals)} y ${Math.max(...vals)}${x.chart.unit}${x.chart.ref != null ? ` (referencia ${x.chart.ref}${x.chart.unit})` : ''}.` : '',
    x.legacy ? 'Análisis antiguo: solo se guardó este resumen.' : '',
  ].filter(Boolean).join('\n');
}
