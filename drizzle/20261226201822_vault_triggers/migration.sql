CREATE TRIGGER IF NOT EXISTS immutable_snippet_security BEFORE UPDATE OF secret,userId,id ON snippets
 WHEN NEW.secret <> OLD.secret OR NEW.userId <> OLD.userId OR NEW.id <> OLD.id
 BEGIN SELECT RAISE(ABORT,'Immutable snippet identity'); END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS secret_target BEFORE INSERT ON snippet_secrets
 WHEN NOT EXISTS (SELECT 1 FROM snippets WHERE id=NEW.snippetId AND userId=NEW.userId AND secret=1)
 BEGIN SELECT RAISE(ABORT,'Invalid secret target'); END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS immutable_secret_target BEFORE UPDATE OF snippetId,userId ON snippet_secrets
 BEGIN SELECT RAISE(ABORT,'Immutable secret target'); END;
