-- Bo sung thong tin lien ket OAuth (Google, Facebook) cho bang users
ALTER TABLE users
  ADD COLUMN oauth_provider VARCHAR(30) NULL,
  ADD COLUMN oauth_subject VARCHAR(191) NULL;
