use crate::{Error, Result, args::Args, manifest::Manifest};
use reqwest::{Url, blocking, header::HeaderValue, redirect};
use serde::Deserialize;
use std::{
    io::{self, Read},
    time::Duration,
};
use uuid::Uuid;

const MAX_RESPONSE: u64 = 16 * 1024 * 1024;
pub struct Client {
    http: blocking::Client,
    origin: Url,
    auth: HeaderValue,
}

#[derive(Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct Page {
    items: Vec<Item>,
    next_cursor: Option<String>,
}
#[derive(Deserialize, serde::Serialize)]
struct Item {
    id: String,
    title: String,
    language: String,
}

pub fn origin(raw: &str) -> Result<Url> {
    let invalid = || Error(2, "Expected an HTTPS origin or HTTP loopback origin".into());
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
        Error(3,"Supply SNIPPETBOX_TOKEN, --token or --token-stdin. Create a token under Account → CLI access.".into())
    };
    let raw = if args.token_stdin {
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
fn credential(raw: &str) -> Result<HeaderValue> {
    let missing = || Error(3, "Invalid token format".into());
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
        .map_err(|_| Error(6, "Could not initialize HTTPS".into()))?;
    Ok(http)
}
impl Client {
    pub fn new(args: &Args, interactive: bool) -> Result<Self> {
        let origin = origin(&args.server)?;
        let token = if interactive
            && !args.token
            && !args.token_stdin
            && std::env::var_os("SNIPPETBOX_TOKEN").is_none()
        {
            crate::login::stored(&origin)?
        } else {
            input(args, interactive)?
        };
        Self::with_token(origin, transport()?, &token)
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
                Error(
                    6,
                    "Could not confirm revocation. Check Account → CLI access.".into(),
                )
            })
    }
    pub fn with_token(origin: Url, http: blocking::Client, token: &str) -> Result<Self> {
        let auth = credential(token)?;
        Ok(Self { http, origin, auth })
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
        let response = self
            .http
            .get(url)
            .header("Authorization", self.auth.clone())
            .send()
            .map_err(|_| Error(6, "Could not reach Snippetbox".into()))?;
        match response.status().as_u16() {
            200 => {}
            401 | 403 => return Err(Error(3, "Invalid, expired or insufficient token".into())),
            404 | 409 => return Err(Error(4, "Snippet or revision unavailable".into())),
            400 => return Err(Error(2, "Invalid request".into())),
            code => return Err(Error(6, format!("Unexpected HTTP status {code}"))),
        }
        let mut bytes = Vec::new();
        response
            .take(MAX_RESPONSE + 1)
            .read_to_end(&mut bytes)
            .map_err(|_| Error(6, "Incomplete response".into()))?;
        if bytes.len() as u64 > MAX_RESPONSE {
            return Err(Error(6, "Response exceeds limit".into()));
        }
        serde_json::from_slice(&bytes).map_err(|_| Error(6, "Invalid API response".into()))
    }
    pub fn status(&self, json: bool) -> Result<()> {
        let mut me = self.get::<serde_json::Value>("me", &[])?;
        if !me.is_object() {
            return Err(Error(6, "Invalid account response".into()));
        }
        me["origin"] = self.origin.as_str().into();
        print_metadata(&me, json);
        Ok(())
    }
    pub fn inspect(&self, id: Uuid, json: bool) -> Result<()> {
        let info = self.get::<serde_json::Value>(&format!("snippets/{id}"), &[])?;
        print_metadata(&info, json);
        Ok(())
    }
    pub fn list(
        &self,
        search: Option<String>,
        collection: Option<Uuid>,
        cursor: Option<Uuid>,
        json: bool,
    ) -> Result<()> {
        let page = self.get::<Page>(
            "snippets",
            &[
                ("q", search),
                ("collectionId", collection.map(|v| v.to_string())),
                ("cursor", cursor.map(|v| v.to_string())),
            ],
        )?;
        if json {
            println!("{}", serde_json::json!(page))
        } else {
            for item in page.items {
                println!("{:?}  {:?}  {:?}", item.id, item.title, item.language)
            }
            if let Some(cursor) = page.next_cursor {
                eprintln!("Next page: --cursor {cursor:?}")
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
