use crate::{Error, Result, args::Args, manifest::Manifest};
use reqwest::{Url, blocking, header::HeaderValue, redirect};
use serde::{Deserialize, Serialize};
use std::{
    io::{self, IsTerminal, Read},
    time::Duration,
};
use uuid::Uuid;

const MAX_RESPONSE: u64 = 16 * 1024 * 1024;
pub struct Client {
    http: blocking::Client,
    origin: Url,
    auth: HeaderValue,
    login_id: Option<Uuid>,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Page {
    pub(crate) items: Vec<Item>,
    pub(crate) next_cursor: Option<Uuid>,
}
#[derive(Deserialize, Serialize)]
pub(crate) struct Item {
    pub(crate) id: Uuid,
    pub(crate) title: String,
    #[serde(default)]
    pub(crate) language: String,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct Identity {
    user_id: String,
    session_id: Option<Uuid>,
    name: String,
    scope: String,
    target: Option<Uuid>,
    expires_at: String,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct Inventory {
    schema_version: u32,
    id: Uuid,
    revision: String,
    title: String,
    kind: String,
    bytes: u64,
    entries: Vec<PathSize>,
}

#[derive(Deserialize, Serialize)]
struct PathSize {
    path: String,
    bytes: Option<u64>,
}

pub fn origin(raw: &str) -> Result<Url> {
    let invalid = || Error::Usage("Expected an HTTPS origin or HTTP loopback origin".into());
    let url = Url::parse(raw).map_err(|_| invalid())?;
    let local = matches!(url.host_str(), Some("127.0.0.1" | "[::1]" | "localhost"));
    if !(url.scheme() == "https" || url.scheme() == "http" && local)
        || url.path() != "/"
        || url.query().is_some()
        || url.fragment().is_some()
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return Err(invalid());
    }
    Ok(url)
}
pub fn input(args: &Args, interactive: bool) -> Result<String> {
    let missing = || {
        Error::Auth("Supply SNIPPETBOX_TOKEN, --token or --token-stdin. Create a token under Account → CLI access.".into())
    };
    let raw = if args.token_stdin {
        if io::stdin().is_terminal() {
            return Err(Error::Usage(
                "Pipe a token into --token-stdin or use --token for a hidden prompt".into(),
            ));
        }
        let mut value = String::new();
        io::stdin().take(128).read_to_string(&mut value)?;
        value
    } else if args.token {
        if !interactive {
            return Err(missing());
        }
        rpassword::prompt_password("Snippetbox token: ")?
    } else {
        std::env::var("SNIPPETBOX_TOKEN").map_err(|_| missing())?
    };
    Ok(raw)
}
pub fn credential(raw: &str) -> Result<HeaderValue> {
    let missing = || Error::Auth("Invalid token format".into());
    let token = raw.trim();
    if !token.starts_with("sbx_")
        || token.len() != 47
        || !token
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'_' | b'-'))
    {
        return Err(missing());
    }
    let mut value = HeaderValue::from_str(&format!("Bearer {token}")).map_err(|_| missing())?;
    value.set_sensitive(true);
    Ok(value)
}
pub fn transport() -> Result<blocking::Client> {
    let http = blocking::Client::builder()
        .redirect(redirect::Policy::none())
        .connect_timeout(Duration::from_secs(5))
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|_| Error::Transport("Could not initialize HTTPS".into()))?;
    Ok(http)
}
impl Client {
    pub fn new(args: &Args, interactive: bool) -> Result<Self> {
        let origin = origin(&args.server)?;
        let http = transport()?;
        if interactive
            && !args.token
            && !args.token_stdin
            && std::env::var_os("SNIPPETBOX_TOKEN").is_none()
        {
            let session = crate::session::current(&origin, &http, None)?;
            let mut client = Self::with_token(origin, http, &session.access)?;
            client.login_id = Some(session.login_id);
            Ok(client)
        } else {
            Self::with_token(origin, http, &input(args, interactive)?)
        }
    }
    pub fn revoke(&self) -> Result<()> {
        self.http
            .post(format!("{}api/v1/revoke", self.origin))
            .header("Authorization", self.auth.clone())
            .send()
            .ok()
            .filter(|r| r.status() == 204)
            .map(|_| ())
            .ok_or_else(|| {
                Error::Transport("Could not confirm revocation. Check Account → CLI access.".into())
            })
    }
    pub fn with_token(origin: Url, http: blocking::Client, token: &str) -> Result<Self> {
        let auth = credential(token)?;
        Ok(Self {
            http,
            origin,
            auth,
            login_id: None,
        })
    }
    fn get<T: serde::de::DeserializeOwned>(
        &self,
        path: &str,
        query: &[(&str, Option<String>)],
    ) -> Result<T> {
        let mut url = self.origin.clone();
        url.set_path(&format!("/api/v1/{path}"));
        for (key, value) in query {
            if let Some(value) = value {
                url.query_pairs_mut().append_pair(key, value);
            }
        }
        let send = |auth: HeaderValue| {
            self.http
                .get(url.clone())
                .header("Authorization", auth)
                .send()
                .map_err(|_| Error::Transport("Could not reach Snippetbox".into()))
        };
        let mut response = send(self.auth.clone())?;
        if response.status() == 401
            && let Some(id) = self.login_id
        {
            let updated =
                crate::session::current(&self.origin, &self.http, Some((id, &self.auth)))?;
            response = send(credential(&updated.access)?)?;
        }
        match response.status().as_u16() {
            200 => {}
            401 | 403 => return Err(Error::Auth("Invalid, expired or insufficient token".into())),
            404 | 409 => return Err(Error::Unavailable("Snippet or revision unavailable".into())),
            400 => return Err(Error::Usage("Invalid request".into())),
            code => return Err(Error::Transport(format!("Unexpected HTTP status {code}"))),
        }
        let mut bytes = Vec::new();
        response
            .take(MAX_RESPONSE + 1)
            .read_to_end(&mut bytes)
            .map_err(|_| Error::Transport("Incomplete response".into()))?;
        if bytes.len() as u64 > MAX_RESPONSE {
            return Err(Error::Transport("Response exceeds limit".into()));
        }
        serde_json::from_slice(&bytes).map_err(|_| Error::Transport("Invalid API response".into()))
    }
    pub fn status(&self, json: bool) -> Result<()> {
        let identity: Identity = self.get("me", &[])?;
        let mut me = serde_json::json!(identity);
        if identity.user_id.is_empty() {
            return Err(Error::Transport("Invalid account response".into()));
        }
        me["origin"] = self.origin.as_str().into();
        if !json && std::io::stdout().is_terminal() {
            println!(
                "{}  {}",
                console::style("Signed in").green().bold(),
                self.origin
            );
            println!("  Account    {:?}", identity.name);
            println!("  Access     {:?}", identity.scope);
            if let Some(target) = identity.target {
                println!("  Target     {target}");
            }
            if let Some(session) = identity.session_id {
                println!("  Session    {session}");
            }
            println!("  Access token expires    {:?}", identity.expires_at);
        } else {
            print_metadata(&me, json);
        }
        Ok(())
    }
    pub fn inspect(&self, id: Uuid, json: bool) -> Result<()> {
        let info = self.get::<Inventory>(&format!("snippets/{id}"), &[])?;
        if info.id != id || info.schema_version != 1 {
            return Err(Error::Unavailable(
                "Unexpected inventory version or identity".into(),
            ));
        }
        print_metadata(&serde_json::json!(info), json);
        Ok(())
    }
    pub fn collections(&self, search: Option<String>, cursor: Option<Uuid>) -> Result<Page> {
        self.get(
            "collections",
            &[("q", search), ("cursor", cursor.map(|id| id.to_string()))],
        )
    }
    pub fn page(
        &self,
        search: Option<String>,
        collection: Option<Uuid>,
        cursor: Option<Uuid>,
    ) -> Result<Page> {
        self.get(
            "snippets",
            &[
                ("q", search),
                ("collectionId", collection.map(|v| v.to_string())),
                ("cursor", cursor.map(|v| v.to_string())),
            ],
        )
    }
    pub fn list(
        &self,
        search: Option<String>,
        collection: Option<Uuid>,
        cursor: Option<Uuid>,
        json: bool,
    ) -> Result<()> {
        let page = self.page(search, collection, cursor)?;
        if json {
            println!("{}", serde_json::json!(page))
        } else {
            for item in page.items {
                println!(
                    "{}  {}  {}",
                    console::style(item.id).dim(),
                    console::style(format!("{:?}", item.title)).bold(),
                    console::style(format!("{:?}", item.language)).cyan()
                )
            }
            if let Some(cursor) = page.next_cursor {
                eprintln!("Next page: --cursor {cursor}")
            }
        }
        Ok(())
    }
    pub fn download(&self, id: Uuid, revision: Option<&str>) -> Result<Manifest> {
        self.get(
            &format!("snippets/{id}/manifest"),
            &[("revision", revision.map(str::to_owned))],
        )
    }
}
fn print_metadata(value: &serde_json::Value, json: bool) {
    if json {
        println!("{value}")
    } else {
        println!("{value:#}")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_insecure_or_ambiguous_origins() {
        for url in [
            "http://example.org",
            "https://user@example.com",
            "https://example.com/api",
            "https://a.com?token=bad",
            "https://a.com#test",
            "file:///tmp",
        ] {
            assert!(origin(url).is_err());
        }
        for url in [
            "http://127.0.0.1:3100",
            "https://example.org",
            "http://[::1]:8080",
        ] {
            assert!(origin(url).is_ok());
        }
    }
    #[test]
    fn never_follows_a_redirect() {
        use std::io::Write;
        use std::net::TcpListener;
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = origin(&format!("http://{}", listener.local_addr().unwrap())).unwrap();
        let thread = std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut buffer = [0; 4096];
            let n = stream.read(&mut buffer).unwrap();
            assert!(n > 0);
            stream.write_all(b"HTTP/1.1 302 Found\r\nLocation: http://127.0.0.1:1/\r\nContent-Length: 0\r\n\r\n").unwrap();
        });
        let client = Client::with_token(
            url,
            transport().unwrap(),
            &format!("sbx_{}", "x".repeat(43)),
        )
        .unwrap();
        let error = client.status(true).unwrap_err();
        assert_eq!(error.to_string(), "Unexpected HTTP status 302");
        thread.join().unwrap();
    }
}
