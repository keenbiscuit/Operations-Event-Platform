-- OIDC owns authentication credentials; local user rows only map a trusted subject.
-- Keep any legacy hashes intact while allowing newly provisioned OIDC users to omit them.
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
