const express = require('express');
const { requireRole } = require('../middleware/auth');
const { addDays, parseDate } = require('../dates');

const AREA_ORDER = ['language', 'motor_skills', 'social_emotional', 'cognitive', 'self_care'];

// Pure function computing total and per-development-area completion rates (FR-M7-01…03).
function completionStats(tasks) {
  if (!Array.isArray(tasks) || tasks.length === 0) {
    return { total: 0, completed: 0, rate: null, empty: true, byArea: [] };
  }

  let completed = 0;
  const counts = new Map();
  for (const task of tasks) {
    const area = task.developmentArea ?? task.development_area;
    const isDone = task.status === 'done';
    if (isDone) {
      completed += 1;
    }
    const current = counts.get(area) || { total: 0, completed: 0 };
    current.total += 1;
    if (isDone) {
      current.completed += 1;
    }
    counts.set(area, current);
  }

  const areas = [...counts.keys()].sort((a, b) => {
    const ia = AREA_ORDER.indexOf(a);
    const ib = AREA_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  const byArea = areas.map((area) => {
    const c = counts.get(area);
    return {
      area,
      total: c.total,
      completed: c.completed,
      rate: Math.round((c.completed / c.total) * 100),
    };
  });

  return {
    total: tasks.length,
    completed,
    rate: Math.round((completed / tasks.length) * 100),
    empty: false,
    byArea,
  };
}

function statisticsRoutes(db, requireAuth, requireChildAccess) {
  const router = express.Router({ mergeParams: true });
  const findWeekTasks = db.prepare(
    'SELECT development_area AS developmentArea, status FROM tasks WHERE child_id = ? AND due_date BETWEEN ? AND ?'
  );

  // Only parent and linked specialists may view weekly statistics.
  router.use(requireAuth, requireRole('parent', 'specialist'), requireChildAccess);

  router.get('/', (req, res) => {
    const monday = req.query.week;
    if (parseDate(monday)?.getUTCDay() !== 1) {
      return res.status(400).json({ error: 'week must be a Monday as YYYY-MM-DD' });
    }
    const tasks = findWeekTasks.all(Number(req.params.childId), monday, addDays(monday, 6));
    res.json({ week: monday, ...completionStats(tasks) });
  });

  return router;
}

module.exports = { completionStats, statisticsRoutes };
