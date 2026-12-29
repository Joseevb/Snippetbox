use crate::session::{LockedStore, Session};
use crate::{Error, Result, api::Client, args::Args};
use oauth2::{
    AuthType, AuthUrl, AuthorizationCode, ClientId, CsrfToken, PkceCodeChallenge, RedirectUrl,
    TokenUrl, basic::BasicClient,
};
use reqwest::{Url, blocking};
use std::{
    io::{self, BufRead, BufReader, Read, Write},
    net::TcpListener,
    time::{Duration, Instant},
};

fn callback(line: &str, expected: &str) -> Option<std::result::Result<AuthorizationCode, ()>> {
    let target = line.strip_prefix("GET /callback?")?.split_once(' ')?.0;
    let params = url_pairs(target);
    let one = |key: &str| {
        let mut values = params.iter().filter(|(k, _)| k == key);
        let (_, v) = values.next()?;
        values.next().is_none().then_some(v)
    };
    if one("state")? != expected {
        return None;
    }
    if one("error").is_some() {
        return Some(Err(()));
    }
    let code = one("code")?;
    if code.is_empty() {
        return None;
    }
    Some(Ok(AuthorizationCode::new(code.clone())))
}
fn url_pairs(query: &str) -> Vec<(String, String)> {
    let mut url = Url::parse("http://127.0.0.1/").expect("constant loopback URL");
    url.set_query(Some(query));
    url.query_pairs().into_owned().collect()
}
fn wait(listener: TcpListener, state: &str, deadline: Instant) -> Result<AuthorizationCode> {
    listener.set_nonblocking(true)?;
    while Instant::now() < deadline {
        let mut stream = match listener.accept() {
            Ok((stream, _)) => stream,
            Err(err) if err.kind() == io::ErrorKind::WouldBlock => {
                std::thread::sleep(Duration::from_millis(50));
                continue;
            }
            Err(e) => return Err(e.into()),
        };
        stream.set_read_timeout(Some(Duration::from_secs(2)))?;
        stream.set_write_timeout(Some(Duration::from_secs(2)))?;
        let mut line = String::new();
        if BufReader::new((&stream).take(4096))
            .read_line(&mut line)
            .is_err()
        {
            continue;
        }
        let Some(answer) = callback(&line, state) else {
            let _ = stream.write_all(
                b"HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\nInvalid callback",
            );
            continue;
        };
        let _=stream.write_all(b"HTTP/1.1 200 OK\r\nCache-Control: no-store\r\nContent-Type: text/plain\r\nConnection: close\r\n\r\nReturn to your terminal to check the result.");
        return answer.map_err(|()| Error::Auth("Approval denied".into()));
    }
    Err(Error::Auth("Login timed out".into()))
}
#[cfg(unix)]
fn launch_browser(url: &Url) {
    use std::process::{Command, Stdio};
    #[cfg(target_os = "macos")]
    let opener = "/usr/bin/open";
    #[cfg(not(target_os = "macos"))]
    let opener = "/usr/bin/xdg-open";
    if let Ok(mut child) = Command::new(opener)
        .arg(url.as_str())
        .current_dir("/")
        .env_remove("SNIPPETBOX_TOKEN")
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
    {
        std::thread::spawn(move || child.wait());
    }
}

fn browser(origin: &Url, http: &blocking::Client, device: Option<&str>) -> Result<Session> {
    let listener = TcpListener::bind(("127.0.0.1", 0))?;
    let redirect = format!("http://{}/callback", listener.local_addr()?);
    let invalid = |_| Error::Usage("Invalid authorization URL".into());
    let oauth = BasicClient::new(ClientId::new("snippetbox-cli".into()))
        .set_auth_uri(AuthUrl::new(format!("{origin}cli")).map_err(invalid)?)
        .set_token_uri(TokenUrl::new(format!("{origin}api/v1/token")).map_err(invalid)?)
        .set_redirect_uri(RedirectUrl::new(redirect).map_err(invalid)?)
        .set_auth_type(AuthType::RequestBody);
    let (challenge, verifier) = PkceCodeChallenge::new_random_sha256();
    let (url, state) = oauth
        .authorize_url(CsrfToken::new_random)
        .set_pkce_challenge(challenge)
        .url();
    crate::ui::heading("Approve access in your browser on this machine");
    eprintln!("{url}");
    #[cfg(windows)]
    let _ = webbrowser::open(url.as_str());
    #[cfg(unix)]
    launch_browser(&url);
    let code = wait(
        listener,
        state.secret(),
        Instant::now() + Duration::from_secs(180),
    )?;
    let mut exchange = oauth.exchange_code(code).set_pkce_verifier(verifier);
    if let Some(name) = device {
        exchange = exchange.add_extra_param("device_name", name);
    }
    let response = exchange
        .request(http)
        .map_err(|_| Error::Auth("Authorization failed or expired".into()))?;
    Session::browser(response)
}
pub fn login(args: &Args, interactive: bool, device: Option<&str>) -> Result<()> {
    let origin = crate::api::origin(&args.server)?;
    let http = crate::api::transport()?;
    let session = if args.token || args.token_stdin {
        Session::personal(crate::api::input(args, interactive)?)
    } else {
        if !interactive {
            return Err(Error::Usage(
                "Browser login requires an interactive terminal".into(),
            ));
        }
        if let Some(name) = device
            && (name.trim().is_empty()
                || name.encode_utf16().count() > 64
                || name.chars().any(char::is_control))
        {
            return Err(Error::Usage(
                "Use a device name of 1–64 printable characters.".into(),
            ));
        }
        browser(&origin, &http, device)?
    };
    let client = Client::with_token(origin.clone(), http, &session.access)?;
    client.status(args.json)?;
    if args.token_stdin {
        eprintln!(
            "Token verified for this command only. Pipe it to each command with --token-stdin."
        );
        return Ok(());
    }
    if let Err(error) = LockedStore::open(&origin).and_then(|store| store.save(&session)) {
        if !args.token {
            let _ = client.revoke();
        }
        return Err(error);
    }
    crate::ui::success(&format!(
        "Saved in the system credential store for {origin}"
    ));
    Ok(())
}
pub fn logout(args: &Args, interactive: bool) -> Result<()> {
    if !interactive
        || args.token
        || args.token_stdin
        || std::env::var_os("SNIPPETBOX_TOKEN").is_some()
    {
        return Err(Error::Auth("Unset SNIPPETBOX_TOKEN and run interactively to remove a saved login. Revoke external tokens in Account.".into()));
    }
    let origin = crate::api::origin(&args.server)?;
    let store = LockedStore::open(&origin)?;
    let session = store.read()?;
    let client = Client::with_token(origin.clone(), crate::api::transport()?, &session.access)?;
    let result = client.revoke();
    store.clear()?;
    result?;
    crate::ui::success(&format!("Logged out of {origin}"));
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn callbacks_require_exact_path_and_state() {
        for invalid in [
            "GET /callback?state=x&code=c HTTP/1.1",
            "GET /other?state=y&code=c HTTP/1.1",
            "GET /callback?state=y&state=x&code=c HTTP/1.1",
        ] {
            assert!(callback(invalid, "y").is_none());
        }
        assert!(matches!(
            callback("GET /callback?state=y&error=access_denied HTTP/1.1", "y"),
            Some(Err(()))
        ));
        assert!(matches!(
            callback("GET /callback?state=y&code=c HTTP/1.1", "y"),
            Some(Ok(_))
        ));
    }
    #[test]
    fn timeout_closes_listener() {
        let socket = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = socket.local_addr().unwrap();
        assert!(wait(socket, "x", Instant::now()).is_err());
        assert!(TcpListener::bind(addr).is_ok());
    }
}
