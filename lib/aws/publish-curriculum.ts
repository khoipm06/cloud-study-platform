import { starterCurriculum } from "../starter-curriculum";
import type { PostgresDatabase } from "./postgres";

export async function publishStarterCurriculum(db: PostgresDatabase) {
  return db.transaction(async () => {
    const owner = await db
      .prepare(
        "SELECT id FROM members WHERE blocked=0 AND role='ADMIN' AND id=(SELECT value FROM settings WHERE key='owner')",
      )
      .first<{ id: string }>();
    if (!owner) return 0;

    await db
      .prepare(
        `UPDATE members SET name=CASE id
           WHEN 'demo-admin' THEN 'Quản trị Cloud Study Platform'
           WHEN 'demo-instructor' THEN 'Ban biên soạn Cloud Study Platform'
           WHEN 'demo-learner' THEN 'Tài khoản khởi tạo'
         END, version=version+1
         WHERE (id='demo-admin' AND name='Demo ADMIN')
            OR (id='demo-instructor' AND name='Demo INSTRUCTOR')
            OR (id='demo-learner' AND name='Demo LEARNER')`,
      )
      .run();

    let published = 0;
    for (const course of starterCurriculum) {
      const current = await db
        .prepare(
          "SELECT title,description,version,quiz_revision,quiz FROM courses WHERE id=? FOR UPDATE",
        )
        .bind(course.id)
        .first<{
          title: string;
          description: string;
          version: number;
          quiz_revision: number;
          quiz: string;
        }>();
      const lessons = course.lessons.map((lesson, index) => ({
        ...lesson,
        id:
          index === 0
            ? course.id + "-lesson"
            : course.id + "-lesson-" + (index + 1),
      }));
      const questions = JSON.stringify(
        lessons.map((lesson, index) => ({
          id: course.id + "-q" + (index + 1),
          prompt: lesson.question,
          options: lesson.options,
          correct: lesson.correct,
          explanation: lesson.explanation,
          lesson_id: lesson.id,
        })),
      );
      const now = new Date().toISOString();

      if (current) {
        const storedLessons = (
          await db
            .prepare(
              "SELECT id,title,content,version FROM lessons WHERE course_id=? FOR UPDATE",
            )
            .bind(course.id)
            .all<{
              id: string;
              title: string;
              content: string;
              version: number;
            }>()
        ).results;
        const first = storedLessons[0];
        if (
          current.title !== course.previousTitle ||
          current.version !== 1 ||
          current.description !==
            "A small sample course for deployment checks." ||
          storedLessons.length !== 1 ||
          first.id !== lessons[0].id ||
          first.title !== "First steps" ||
          first.version !== 1 ||
          first.content !==
            "Learn by reading examples, practicing, and reviewing your answers."
        )
          continue;
        await db
          .prepare(
            "INSERT OR IGNORE INTO quiz_revisions(course_id,revision,questions,created_at) VALUES(?,?,?,?)",
          )
          .bind(course.id, current.quiz_revision, current.quiz, now)
          .run();
        await db
          .prepare(
            "UPDATE courses SET title=?,description=?,category='Công nghệ',level='Nhập môn',version=version+1,quiz_revision=quiz_revision+1,quiz=? WHERE id=?",
          )
          .bind(course.title, course.description, questions, course.id)
          .run();
        await db
          .prepare(
            "UPDATE lessons SET title=?,content=?,minutes=?,version=version+1 WHERE id=?",
          )
          .bind(
            lessons[0].title,
            lessons[0].content,
            lessons[0].minutes,
            lessons[0].id,
          )
          .run();
      } else {
        await db
          .prepare(
            "INSERT INTO courses(id,owner_id,title,description,category,level,color,status,quiz,created_at) VALUES(?,?,?,?,'Công nghệ','Nhập môn','mint','PUBLISHED',?,?)",
          )
          .bind(
            course.id,
            owner.id,
            course.title,
            course.description,
            questions,
            now,
          )
          .run();
      }
      for (const [index, lesson] of lessons.entries()) {
        if (current && index === 0) continue;
        await db
          .prepare(
            "INSERT INTO lessons(id,course_id,title,content,position,minutes) VALUES(?,?,?,?,?,?)",
          )
          .bind(
            lesson.id,
            course.id,
            lesson.title,
            lesson.content,
            index + 1,
            lesson.minutes,
          )
          .run();
      }
      const revision = current ? current.quiz_revision + 1 : 1;
      await db
        .prepare(
          "INSERT OR IGNORE INTO quiz_revisions(course_id,revision,questions,created_at) VALUES(?,?,?,?)",
        )
        .bind(course.id, revision, questions, now)
        .run();
      published++;
    }
    return published;
  }, "starter-curriculum");
}
