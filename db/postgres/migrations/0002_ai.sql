CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE rag_chunks (
 id text PRIMARY KEY, course_id text NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 lesson_id text NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
 material_id text REFERENCES materials(id) ON DELETE CASCADE,
 lesson_title text NOT NULL, quote text NOT NULL, content_hash text NOT NULL,
 model text NOT NULL, embedding vector(1024) NOT NULL
);
CREATE INDEX rag_course ON rag_chunks(course_id,model);
CREATE INDEX rag_vector ON rag_chunks USING hnsw(embedding vector_cosine_ops);
CREATE TABLE ai_daily_reservations (
 user_id text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 request_id text NOT NULL, day text NOT NULL, expires_at text NOT NULL,
 PRIMARY KEY(user_id,request_id)
);
CREATE TABLE ai_quiz_drafts (
 id text PRIMARY KEY, course_id text NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 lesson_id text NOT NULL REFERENCES lessons(id) ON DELETE CASCADE, created_by text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 data text NOT NULL, status text NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','ACCEPTED','REJECTED')),
 version integer NOT NULL DEFAULT 1, created_at text NOT NULL, accepted_at text
);
CREATE INDEX ai_drafts_course ON ai_quiz_drafts(course_id,status);
