use serde_json::{Value, json};
use std::{
    fs,
    io::{BufRead, BufReader, Write},
    net::TcpListener,
    path::Path,
    process::{Command, Output, Stdio},
    thread,
};
use tempfile::tempdir;
const ID: &str = "6df45c64-2018-4879-bb38-ff3bb2fc9e27";
const BINARY: &str = env!("CARGO_BIN_EXE_snippetbox");
const TREE: &str = include_str!("../../contracts/cli/v1/tree.json");

fn run(root: &Path, fixture: &str, args: &[&str], input: Option<&str>) -> Output {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let origin = format!("http://{}", listener.local_addr().unwrap());
    let body = fixture.to_owned();
    let server = thread::spawn(move || {
        let (mut client, _) = listener.accept().unwrap();
        let mut lines = BufReader::new(&client).lines().map_while(Result::ok);
        assert!(
            lines
                .next()
                .unwrap()
                .starts_with(&format!("GET /api/v1/snippets/{ID}/manifest"))
        );
        assert!(
            lines
                .take_while(|line| !line.is_empty())
                .any(|line| line.starts_with("authorization: Bearer sbx_"))
        );
        write!(client,"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",body.len(),body).unwrap()
    });
    let mut cmd = if input.is_some() {
        // util-linux script supplies a real pseudo-terminal, including EOF semantics.
        let mut command = Command::new("script");
        command
            .args([
                "-qefc",
                "stty rows 2 cols 80; exec \"$CLI\" clone \"$ID\"",
                "/dev/null",
            ])
            .env("TERM", "xterm")
            .env("CLI", BINARY)
            .env("ID", ID);
        command
    } else {
        let mut command = Command::new(BINARY);
        command.args(["clone", ID]).args(args);
        command
    };
    let mut child = cmd
        .current_dir(root)
        .env("SNIPPETBOX_URL", origin)
        .env("SNIPPETBOX_TOKEN", format!("sbx_{}", "a".repeat(43)))
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    if let Some(text) = input {
        child
            .stdin
            .take()
            .unwrap()
            .write_all(text.as_bytes())
            .unwrap()
    }
    let output = child.wait_with_output().unwrap();
    assert!(!String::from_utf8_lossy(&output.stdout).contains("sbx_"));
    server.join().unwrap();
    output
}
fn tree(entries: Value) -> String {
    json!({"id":ID,"revision":"r17","schemaVersion":1,"kind":"tree","entries":entries}).to_string()
}

#[test]
fn exact_paths_empty_entries_and_repeat_clone() {
    let tmp = tempdir().unwrap();
    let root = tmp.path().join("nested");
    fs::create_dir(&root).unwrap();
    let dry = run(&root, TREE, &["--dry-run", "--json"], None);
    assert!(dry.status.success(), "{dry:?}");
    assert_eq!(fs::read_dir(&root).unwrap().count(), 0);
    let file = root.join("src/components/form/index.ts");
    let result = run(
        &root,
        TREE,
        &["--no-input", "--yes", "--revision", "r17"],
        None,
    );
    assert!(result.status.success(), "{result:?}");
    assert_eq!(fs::read(&file).unwrap(), b"export {}\r\n");
    assert!(file.with_file_name("空").is_dir());
    assert_eq!(fs::read(file.with_file_name("empty.ts")).unwrap(), b"");
    let stamp = file.metadata().unwrap().modified().unwrap();
    let repeated = run(&root, TREE, &["--json"], None);
    assert!(repeated.status.success());
    assert_eq!(stamp, file.metadata().unwrap().modified().unwrap());
    let result: Value = serde_json::from_slice(&repeated.stdout).unwrap();
    assert!(
        result["plan"]
            .as_array()
            .unwrap()
            .iter()
            .all(|s| s["action"] == "unchanged")
    );
    assert_eq!(fs::read_dir(tmp.path()).unwrap().count(), 1);
    assert_eq!(fs::read_dir(root).unwrap().count(), 1);
}

#[test]
fn refuses_unsafe_or_changed_snapshots_before_writes() {
    let temp = tempdir().unwrap();
    for path in [
        "../escape",
        "/abs",
        "a//b",
        "a/./b",
        "a\\b",
        "C:/file",
        "x/.GIT/hooks/pre-commit",
        "nul.txt",
        "file:stream",
        "C:relative",
        "aux ",
        "LPT¹.txt",
        "a\n",
        "Ａ",
        "a/b",
        "a",
        "CON",
        "com1.foo",
        "\u{202e}foo",
    ] {
        let fixture = tree(json!([{"path":"a","content":"a"},{"path":path,"content":"b"}]));
        let out = run(temp.path(), &fixture, &["--yes"], None);
        assert_eq!(out.status.code(), Some(5), "{path}: {out:?}");
    }
    let wrong = run(temp.path(), TREE, &["--yes", "--revision", "old"], None);
    assert_eq!(wrong.status.code(), Some(4));
    let blocked = run(temp.path(), TREE, &["--file", "x", "--yes"], None);
    assert_eq!(blocked.status.code(), Some(2));
    assert_eq!(fs::read_dir(temp.path()).unwrap().count(), 0);
}

#[test]
fn single_requires_a_filename_and_blocks_symlinks_and_sensitive_targets() {
    let temp = tempdir().unwrap();
    let other = tempdir().unwrap();
    let single=json!({"id":ID,"revision":"r","schemaVersion":1,"kind":"single","code":"data","language":"text"}).to_string();
    #[cfg(unix)]
    std::os::unix::fs::symlink(other.path(), temp.path().join("link")).unwrap();
    #[cfg(windows)]
    junction::create(other.path(), temp.path().join("link")).unwrap();
    let apply = |args: &[&str]| run(temp.path(), &single, args, None).status.code();
    assert_eq!(apply(&["--yes"]), Some(2));
    for path in ["link/file", ".env", ".github/workflows/test.yml"] {
        assert_eq!(apply(&["--file", path, "--yes"]), Some(5));
    }
    assert_eq!(fs::read_dir(other.path()).unwrap().count(), 0);
    let dest = if cfg!(windows) {
        r"src\path"
    } else {
        "src/path"
    };
    assert_eq!(apply(&["--file", dest, "--yes"]), Some(0));
    assert_eq!(fs::read(temp.path().join("src/path")).unwrap(), b"data");
}

#[cfg(target_os = "linux")]
#[test]
fn conflict_choices_are_stable_and_cancel_is_atomic() {
    let temp = tempdir().unwrap();
    let root = temp.path();
    let entries: Vec<_> = ["d", "b", "a", "c"]
        .map(|path| {
            fs::write(root.join(path), "old").unwrap();
            json!({"path":path,"content":"new"})
        })
        .into();
    let fixture = tree(json!(entries));
    assert_eq!(run(root, &fixture, &["--yes"], None).status.code(), Some(5));
    assert_eq!(
        run(root, &fixture, &[], Some("1\nq\n")).status.code(),
        Some(5)
    );
    assert_eq!(fs::read(root.join("a")).unwrap(), b"old");
    let output = run(
        root,
        &fixture,
        &[],
        Some("d\n1\n2\n3\nb\n3\nc.new\n4\nd.old\ny\n"),
    );
    assert!(output.status.success(), "{output:?}");
    for (file, value) in [
        ("a", "new"),
        ("b", "old"),
        ("c", "old"),
        ("c.new", "new"),
        ("d", "new"),
        ("d.old", "old"),
    ] {
        assert_eq!(fs::read_to_string(root.join(file)).unwrap(), value);
    }
    assert_eq!(fs::read_dir(root).unwrap().count(), 6);
}

#[cfg(target_os = "linux")]
#[test]
fn interactive_menu_works_in_short_and_unsized_terminals() {
    for size in ["rows 8 cols 80", "rows 0 cols 0"] {
        let mut child = Command::new("script")
            .args([
                "-qefc",
                &format!("stty {size}; exec \"$CLI\" clone"),
                "/dev/null",
            ])
            .env("CLI", BINARY)
            .env("TERM", "xterm-256color")
            .env("SNIPPETBOX_URL", "http://127.0.0.1:1")
            .env("SNIPPETBOX_TOKEN", format!("sbx_{}", "a".repeat(43)))
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        child.stdin.take().unwrap().write_all(b"q\n").unwrap();
        let output = child.wait_with_output().unwrap();
        let text = String::from_utf8_lossy(&output.stdout);
        assert!(
            text.contains("◆")
                && text.contains("❯")
                && text.contains("Snippet")
                && text.contains("Collection"),
            "{text}"
        );
    }
}
