CREATE TABLE upload_intents (
 id text PRIMARY KEY, user_id text NOT NULL REFERENCES members(id) ON DELETE CASCADE, kind text NOT NULL,
 course_id text NOT NULL REFERENCES courses(id) ON DELETE CASCADE, lesson_id text, post_id text, message_id text,
 object_key text NOT NULL, name text NOT NULL, mime text NOT NULL, size integer NOT NULL,
 checksum text NOT NULL, expires_at text NOT NULL, status text NOT NULL DEFAULT 'PENDING'
);
CREATE INDEX upload_expiry ON upload_intents(expires_at);
