import {
  documentExtensions,
  DocumentConverterBusy,
  readDocumentText,
} from "./document-text";

type Document = { id: string; name: string; content: string };

const deleteDocumentTurns = `DELETE FROM tutor_messages messages USING tutor_deletions deletion
  WHERE deletion.kind='DOCUMENT' AND messages.thread_id=deletion.thread_id AND (
    EXISTS(SELECT 1 FROM jsonb_array_elements(messages.citations::jsonb) citation WHERE citation->>'document_id'=deletion.id)
    OR (messages.mode='RAG' AND NOT EXISTS(SELECT 1 FROM tutor_message_sources WHERE message_id=messages.id))
    OR EXISTS(SELECT 1 FROM tutor_message_sources WHERE message_id=messages.id AND document_ids::jsonb @> jsonb_build_array(deletion.id))
  )`;

export const tutorDocuments = {
  async list(
    s: any,
    thread: { id: string },
  ): Promise<{ id: string; name: string }[]> {
    return s.all(
      "SELECT id,name FROM tutor_documents WHERE thread_id=? ORDER BY created_at,id",
      thread.id,
    );
  },

  async sources(
    s: any,
    thread: { id: string },
    user: { id: string },
  ): Promise<Document[]> {
    return s.all(
      "SELECT d.id,d.name,d.content FROM tutor_documents d JOIN tutor_threads t ON t.id=d.thread_id WHERE t.id=? AND t.user_id=? ORDER BY d.created_at,d.id",
      thread.id,
      user.id,
    );
  },

  async upload(
    s: any,
    thread: { id: string },
    user: { id: string },
    form: FormData,
  ) {
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0)
      return s.fail(422, "Hãy chọn một tệp.");
    if (file.size > 2 * 1024 * 1024)
      return s.fail(413, "Tài liệu tối đa 2 MB.");
    const extension = file.name.split(".").at(-1)?.toLowerCase() ?? "";
    if (!documentExtensions.some((supported) => supported === extension))
      return s.fail(
        422,
        "Chọn PDF, TXT, Markdown, DOCX, XLSX, PPTX, PNG, JPEG hoặc WebP.",
      );
    const count = await s.one(
      "SELECT count(*) n FROM tutor_documents WHERE thread_id=?",
      thread.id,
    );
    if (count.n >= 5)
      return s.fail(409, "Mỗi cuộc trò chuyện chứa tối đa 5 tài liệu.");
    let content: string;
    try {
      content = await readDocumentText(
        extension,
        new Uint8Array(await file.arrayBuffer()),
      );
    } catch (error) {
      if (error instanceof DocumentConverterBusy)
        return s.fail(
          503,
          "Hệ thống đang đọc tài liệu khác. Hãy thử lại sau vài giây.",
        );
      return s.fail(
        422,
        "Không đọc được văn bản trong tài liệu. Hãy kiểm tra định dạng và thử lại.",
      );
    }
    if (
      content.length < 10 ||
      content.length > 60000 ||
      content.includes("\x00")
    ) {
      return s.fail(
        422,
        "Tài liệu phải có từ 10 đến 60.000 ký tự văn bản đọc được.",
      );
    }
    const saved = await s.run(
      `INSERT INTO tutor_documents(id,thread_id,name,content,created_at)
       SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM tutor_threads WHERE id=? AND user_id=?)
       AND (SELECT count(*) FROM tutor_documents WHERE thread_id=?) < 5`,
      s.uid(),
      thread.id,
      file.name.slice(0, 255),
      content,
      s.now(),
      thread.id,
      user.id,
      thread.id,
    );
    if (!saved.meta.changes)
      return s.fail(409, "Mỗi cuộc trò chuyện chứa tối đa 5 tài liệu.");
  },

  restoreCleanup(s: any) {
    return [
      s.statement(
        "DELETE FROM tutor_threads WHERE id IN (SELECT id FROM tutor_deletions WHERE kind='THREAD')",
      ),
      s.statement(
        "DELETE FROM tutor_documents WHERE id IN (SELECT id FROM tutor_deletions WHERE kind='DOCUMENT')",
      ),
      s.statement(deleteDocumentTurns),
    ];
  },

  async removeThread(
    s: any,
    threadId: string,
    userId: string,
    version: number,
  ) {
    return s.db().transaction(async () => {
      const result = await s.run(
        "DELETE FROM tutor_threads WHERE id=? AND user_id=? AND version=?",
        threadId,
        userId,
        version,
      );
      if (result.meta.changes)
        await s.run(
          "INSERT OR IGNORE INTO tutor_deletions(kind,id,thread_id) VALUES('THREAD',?,?)",
          threadId,
          threadId,
        );
      return result;
    });
  },

  async remove(
    s: any,
    thread: { id: string },
    user: { id: string },
    id: string,
  ) {
    await s.db().transaction(async () => {
      await s.run(
        "UPDATE tutor_threads SET version=version+1 WHERE id=?",
        thread.id,
      );
      const removed = await s.run(
        "DELETE FROM tutor_documents WHERE id=? AND thread_id=? AND EXISTS(SELECT 1 FROM tutor_threads WHERE id=? AND user_id=?)",
        id,
        thread.id,
        thread.id,
        user.id,
      );
      if (!removed.meta.changes) return s.fail(404, "Không tìm thấy tài liệu.");
      await s.run(
        "INSERT OR IGNORE INTO tutor_deletions(kind,id,thread_id) VALUES('DOCUMENT',?,?)",
        id,
        thread.id,
      );
      await s.run(`${deleteDocumentTurns} AND deletion.id=?`, id);
    });
  },
};
