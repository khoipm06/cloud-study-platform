import { learningWrite } from "../learning-services";
import { localToUTC } from "../planning";

async function learner(s: any, u: any, id: string) {
  if (u.role !== "ADMIN")
    s.fail(403, "Only administrators can run adaptive coaching tools");
  const target = await s.one(
    "SELECT * FROM members WHERE id=? AND blocked=0",
    s.str(id),
  );
  if (!target) s.fail(404, "Active learner not found");
  return target;
}

export async function analyzeGaps(s: any, u: any, id: string) {
  const target = await learner(s, u, id);
  const attempts = await s.all(
    "SELECT course_id,snapshot,answers FROM attempts WHERE user_id=? AND status='SUBMITTED' UNION ALL SELECT course_id,snapshot,answers FROM named_quiz_attempts WHERE user_id=? AND status='SUBMITTED'",
    target.id,
    target.id,
  );
  const stats = new Map<
    string,
    { lesson_id: string; course_id: string; total: number; errors: number }
  >();
  for (const attempt of attempts) {
    const questions = JSON.parse(attempt.snapshot),
      answers = JSON.parse(attempt.answers);
    for (const question of questions) {
      if (!question.lesson_id) continue;
      const key = attempt.course_id + ":" + question.lesson_id;
      const stat = stats.get(key) || {
        lesson_id: question.lesson_id,
        course_id: attempt.course_id,
        total: 0,
        errors: 0,
      };
      stat.total++;
      if (answers[question.id] !== question.correct) stat.errors++;
      stats.set(key, stat);
    }
  }
  const result = [];
  for (const stat of stats.values())
    if (stat.errors / stat.total > 0.5) {
      const lesson = await s.one(
        "SELECT l.title FROM lessons l JOIN enrollments e ON e.course_id=l.course_id JOIN courses c ON c.id=l.course_id WHERE l.id=? AND l.course_id=? AND e.user_id=? AND c.hidden=0",
        stat.lesson_id,
        stat.course_id,
        target.id,
      );
      if (lesson)
        result.push({
          ...stat,
          lesson_title: lesson.title,
          error_rate: stat.errors / stat.total,
        });
    }
  return {
    user_id: target.id,
    lessons: result.sort((a, b) => b.error_rate - a.error_rate),
  };
}

export async function scheduleRemedial(s: any, u: any, b: any) {
  const target = await learner(s, u, b.user_id);
  if (
    !Array.isArray(b.lesson_ids) ||
    b.lesson_ids.length < 1 ||
    b.lesson_ids.length > 5 ||
    new Set(b.lesson_ids).size !== b.lesson_ids.length
  )
    s.fail(422, "Choose 1 to 5 unique lessons");
  const preference = await s.one(
    "SELECT timezone FROM learning_preferences WHERE user_id=?",
    target.id,
  );
  const timezone = preference?.timezone || "Asia/Ho_Chi_Minh";
  const day = new Date();
  day.setUTCDate(day.getUTCDate() + 7);
  const date = day.toISOString().slice(0, 10);
  return s.db().transaction(async () => {
    const sessions = [];
    for (const [index, id] of b.lesson_ids.entries()) {
      const lesson = await s.one(
        "SELECT l.*,c.hidden FROM lessons l JOIN courses c ON c.id=l.course_id JOIN enrollments e ON e.course_id=l.course_id WHERE l.id=? AND e.user_id=?",
        s.str(id),
        target.id,
      );
      if (!lesson || lesson.hidden)
        s.fail(403, "The learner cannot access a requested lesson");
      const request = target.id + ":" + date + ":" + lesson.id;
      const old = await s.one(
        "SELECT session_id FROM remedial_requests WHERE id=?",
        request,
      );
      if (old?.session_id) {
        sessions.push({ id: old.session_id });
        continue;
      }
      let goal = await s.one(
        "SELECT * FROM learning_goals WHERE user_id=? AND course_id=? AND status='ACTIVE' ORDER BY created_at LIMIT 1",
        target.id,
        lesson.course_id,
      );
      if (!goal) {
        const response = await learningWrite(s, ["goal-save"], target, {
          course_id: lesson.course_id,
          title: "Review and practice",
          target_date: date,
          weekly_minutes: 30 * b.lesson_ids.length,
          timezone,
        });
        goal = await response.json();
      }
      let response: Response | undefined;
      for (let hour = 18; hour <= 22; hour++) {
        try {
          const starts = localToUTC(
            date +
              "T" +
              String(hour).padStart(2, "0") +
              ":" +
              (index % 2 ? "30" : "00"),
            timezone,
          );
          if (!starts) s.fail(422, "Invalid local study time");
          response = await learningWrite(s, ["session-save"], target, {
            goal_id: goal.id,
            lesson_id: lesson.id,
            title: "Review: " + lesson.title.slice(0, 130),
            starts_at: starts,
            duration_minutes: 30,
            timezone,
            reminder_minutes: 15,
          });
          break;
        } catch (error) {
          if ((error as any).status !== 409 || hour === 22) throw error;
        }
      }
      const session: any = await response!.json();
      sessions.push(session);
      await s.run(
        "INSERT INTO remedial_requests(id,user_id,session_id) VALUES(?,?,?)",
        request,
        target.id,
        session.id,
      );
    }
    await s.log(
      u,
      "COACH_REMEDIAL_SCHEDULE",
      target.id,
      JSON.stringify({ session_ids: sessions.map((session) => session.id) }),
    );
    return {
      user_id: target.id,
      sessions,
      reminder_minutes: 15,
      push_requires_opt_in: true,
    };
  }, "coach:" + target.id);
}

export async function coachRead(s: any, req: Request, path: string[], u: any) {
  if (path[0] !== "coach-gaps") return null;
  return s.json(
    await analyzeGaps(s, u, new URL(req.url).searchParams.get("user_id") || ""),
  );
}
export async function coachWrite(s: any, path: string[], u: any, b: any) {
  if (path[0] !== "coach-schedule") return null;
  return s.json(await scheduleRemedial(s, u, b), 201);
}
