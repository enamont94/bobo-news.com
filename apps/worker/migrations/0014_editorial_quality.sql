ALTER TABLE articles ADD COLUMN editorial_qa_status TEXT;
ALTER TABLE articles ADD COLUMN editorial_qa_reasons_json TEXT;
ALTER TABLE article_drafts ADD COLUMN editorial_qa_status TEXT;
ALTER TABLE article_drafts ADD COLUMN editorial_qa_reasons_json TEXT;
