#![cfg(target_os = "linux")]
//! Run only under an isolated Secret Service (see the Linux CI job).
use serde_json::{Value, json};
use std::{
    io::{BufRead, BufReader, Read, Write},
    net::{TcpListener, TcpStream},
    process::{Command, Stdio},
    thread,
    time::{Duration, Instant},
};
use uuid::Uuid;

fn reply(mut stream: TcpStream, status: &str, body: Value) {
    let body = body.to_string();
    write!(stream,"HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",body.len()).unwrap();
}

fn receive(stream: &TcpStream) -> (String, String) {
    stream
        .set_read_timeout(Some(Duration::from_secs(3)))
        .unwrap();
    let mut input = BufReader::new(stream);
    let mut headers = String::new();
    let mut len = 0;
    loop {
        let mut line = String::new();
        assert!(input.read_line(&mut line).unwrap() > 0);
        if line == "\r\n" {
            break;
        }
        if let Some(size) = line.to_lowercase().strip_prefix("content-length: ") {
            len = size.trim().parse().unwrap();
        }
        headers.push_str(&line);
    }
    let mut body = vec![0; len];
    input.read_exact(&mut body).unwrap();
    (headers, String::from_utf8(body).unwrap())
}

fn race(expired: bool) {
    let server = TcpListener::bind("127.0.0.1:0").unwrap();
    server.set_nonblocking(true).unwrap();
    let origin = format!("http://{}/", server.local_addr().unwrap());
    let key = keyring::Entry::new("snippetbox", &origin).unwrap();
    let old = format!("sbx_{}", "a".repeat(43));
    let new = format!("sbx_{}", "b".repeat(43));
    let refresh = format!("sbxr_{}", "c".repeat(43));
    let rotated = format!("sbxr_{}", "d".repeat(43));
    key.set_password(&json!({"access":old,"refresh":refresh,"login_id":Uuid::new_v4(),"expires_at":if expired{0i64}else{4102444800}}).to_string()).unwrap();
    let start = || {
        Command::new("script")
            .args(["-qefc", "exec \"$CLI\" auth status", "/dev/null"])
            .env("CLI", env!("CARGO_BIN_EXE_snippetbox"))
            .env("SNIPPETBOX_URL", &origin)
            .env_remove("SNIPPETBOX_TOKEN")
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap()
    };
    let processes = [start(), start()];
    let mut stale = vec![];
    let mut calls = 0;
    let mut successes = 0;
    let deadline = Instant::now() + Duration::from_secs(15);
    while successes < 2 {
        assert!(
            Instant::now() < deadline,
            "timed out waiting for both commands"
        );
        let Ok((stream, _)) = server.accept() else {
            thread::sleep(Duration::from_millis(10));
            continue;
        };
        let (headers, body) = receive(&stream);
        if headers.starts_with("POST /api/v1/token ") {
            calls += 1;
            assert_eq!(calls, 1, "refresh token submitted twice");
            assert!(
                body.contains("grant_type=refresh_token")
                    && body.contains("client_id=snippetbox-cli")
                    && body.contains(&refresh)
            );
            // Keep rotation in flight while the second process contends for the lock.
            thread::sleep(Duration::from_millis(300));
            reply(
                stream,
                "200 OK",
                json!({"token_type":"Bearer","access_token":new,"refresh_token":rotated,"expires_in":3600}),
            );
        } else {
            assert!(headers.starts_with("GET /api/v1/me "));
            if headers.contains(&old) {
                assert!(!expired);
                stale.push(stream);
                // Both processes must see a 401 for the exact same stale access token.
                if stale.len() == 2 {
                    for s in stale.drain(..) {
                        reply(s, "401 Unauthorized", json!({}));
                    }
                }
            } else {
                assert!(headers.contains(&new));
                reply(
                    stream,
                    "200 OK",
                    json!({"userId":"test","name":"Test","scope":"library","target":null,"expiresAt":"2030-01-01T00:00:00Z"}),
                );
                successes += 1;
            }
        }
    }
    for process in processes {
        let out = process.wait_with_output().unwrap();
        assert!(out.status.success(), "{out:?}");
        assert!(!String::from_utf8_lossy(&out.stdout).contains("sbx"));
    }
    assert_eq!(calls, 1);
    let saved: Value = serde_json::from_str(&key.get_password().unwrap()).unwrap();
    assert_eq!(saved["refresh"], rotated);
    assert_eq!(saved["access"], new);
    key.delete_credential().unwrap();
}
#[test]
#[ignore = "requires isolated D-Bus keyring"]
fn two_processes_one_expired_token() {
    race(true)
}
#[test]
#[ignore = "requires isolated D-Bus keyring"]
fn two_processes_one_unauthorized_token() {
    race(false)
}
