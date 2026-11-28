CREATE TABLE mcp_token_uses(id text PRIMARY KEY,expires_at text NOT NULL);
CREATE INDEX mcp_expiry ON mcp_token_uses(expires_at);
CREATE TABLE remedial_requests (
 id text PRIMARY KEY, user_id text NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 session_id text REFERENCES study_sessions(id) ON DELETE CASCADE
);
