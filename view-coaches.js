// Coaching hub: every coach's current recommendations, pending adjustments, and the weekly review.
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays, fmtDate, weekStart } from './util.js';
import { card, chip, seg } from './ui.js';
import { COACHES, planDay, coachBriefing, periodicDue } from './eng-planner.js';
import { weeklyReview } from './eng-goals.js';
import { shootingInsights, levels, nextChallenges } from './eng-hoops.js';
import { newExercisesThisBlock } from './eng-strength.js';
import * as M from './eng-metrics.js';
import { coachMsg, adjCard } from './view-shared.js';
import { SKILLS } from './data-drills.js';
import { go } from './app.js';

export async function render(root, [wk]) {
  const d = today(); const p = planDay(d); const s = st.settings();
  root.append(h('div.topbar', h('div.grow', h('h1', 'Your coaching staff'), h('div.sub', 'Seven rule-based coaches working from your recorded data. Each explains why it changes your plan; you approve or override.'))));
  // upcoming adjustments for the next 7 days
  const adj = []; for (let i = 0; i < 7; i++) { const dd = addDays(d, i); planDay(dd).adjustments.forEach((a) => adj.push([dd, a])); }
  root.append(h('div.grid',
    card('Adjustments this week', '⚙️', adj.length ? h('div.stack', adj.map(([dd, a]) => h('div', h('div.faint', { style: { fontSize: '12px', margin: '4px 0' } }, fmtDate(dd)), adjCard(dd, a)))) : h('div.empty', 'No automatic adjustments right now — your plan runs as designed. Check in each morning so the Recovery Coach can react.'), { span: 'span-6', collapsible: false }),
    card('Briefing', '🧭', h('div', coachBriefing(d).map(coachMsg)), { span: 'span-6', collapsible: false })));

  const ws = wk || weekStart(addDays(d, -7));
  const rv = weeklyReview(ws);
  root.append(h('div.card', { style: { marginTop: '14px' } }, h('div.row.between', h('h2', `Weekly review · ${fmtDate(rv.ws)} – ${fmtDate(rv.we)}`), h('div.row', h('button.icon-btn', { 'aria-label': 'Previous week', onclick: () => go(`coaches/${addDays(ws, -7)}`) }, '‹'), h('button.btn.sm', { onclick: () => go(`coaches/${weekStart(d)}`) }, 'This week'), h('button.icon-btn', { 'aria-label': 'Next week', onclick: () => go(`coaches/${addDays(ws, 7)}`) }, '›'))),
    h('div', rv.lines.map(coachMsg))));

  const lv = levels(); const newEx = newExercisesThisBlock(d, s);
  const per = periodicDue(d);
  const sections = [
    ['strength', [`Phase: ${p.phase.name}, week ${p.phase.week}${p.phase.deload ? ' — deload week' : ''}. ${p.phase.focus}`, newEx.length ? `New this block: ${newEx.join(', ')}.` : 'Exercises rotate every 4-week block.', `${Object.keys(M.prs()).length} exercises with personal records tracked.`, M.trainingWeeks() < 6 ? 'Training age under 6 weeks: big barbell lifts unlock after you build technique on the basics.' : 'Barbell variations unlocked.']],
    ['hoops', [...shootingInsights().map((i) => i.text), `Levels: ${Object.entries(lv).map(([k, v]) => `${SKILLS[k]} ${v}`).join(' · ')}`, nextChallenges().length ? `Next challenge: ${nextChallenges()[0].name}` : 'All challenges complete at this level.']],
    ['care', [`Skincare consistency (30 days): ${M.skinConsistency(addDays(d, -29), d)}%.`, p.care.adapalene.every ? `Retinoid: ${p.care.adapalene.freq}. ${p.care.adapalene.note}` : 'No acne treatment start date set.', per.length ? `Due: ${per.map((x) => x.label).join(', ')}.` : 'Grooming is up to date.', 'Daily 8-min posture & neck routine is scheduled; risky "looksmaxxing" methods never are.']],
    ['nutrition', [p.nutrition.note, `Protein: ${p.nutrition.protein}.`, `Hydration target ~${p.nutrition.water} cups.`]],
    ['academic', [`${M.missing().length} missing · ${M.upcomingTests(d, 14).length} tests/quizzes in 14 days · GPA est. ${M.gpa() ?? '–'}.`, p.study.tasks.length ? `Today: ${p.study.tasks.map((t) => t.title).join(', ')}.` : 'No study sessions needed today.']],
    ['recovery', [`Readiness today: ${p.readiness ?? 'no check-in'}.`, `Sleep avg (7d): ${M.sleepAvg(addDays(d, -6), d) ?? '–'} h. Target 8–10 h.`, `Load ratio: ${M.loadRatio(d) ?? 'not enough history'} (spikes above 1.5 trigger lighter days).`]],
    ['master', [`Mode: ${st.MODES[p.mode].label}. Protected free time: ${Math.round(p.freeMin / 6) / 10} h (minimum ${p.protectMin / 60} h).`, 'Priority order when the day is full: school & sleep → study deadlines → strength → posture → hoops (optional extras drop first).', `Auto-apply adjustments: ${s.autoApply ? 'on' : 'off'} (Settings).`]],
  ];
  root.append(h('div.grid', { style: { marginTop: '14px' } }, sections.map(([k, lines]) => { const c = COACHES[k]; return h('div.card.span-6', { style: { '--cc': c.color } }, h('div.row', h('div.avatar', c.icon), h('h3', c.name)), h('ul.muted', { style: { fontSize: '13.5px' } }, lines.map((l) => h('li', l)))); })));
}
