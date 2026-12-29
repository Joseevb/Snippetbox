//! Single active credential per origin. All keyring reads and mutations take
//! the same lock, including login and logout. The lock file contains no data.
use crate::{Error, Result, api::Client};
use oauth2::{
    AuthType, ClientId, RefreshToken, TokenResponse, TokenUrl,
    basic::{BasicClient, BasicTokenResponse},
};
use reqwest::{Url, blocking};
use rustix::fs::{FlockOperation, flock};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    fs::{DirBuilder, File, OpenOptions},
    os::unix::fs::{DirBuilderExt, OpenOptionsExt},
    path::PathBuf,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use uuid::Uuid;

fn storage_error() -> Error {
    Error::Auth(
        "Secure storage unavailable. Use --token-stdin or SNIPPETBOX_TOKEN for one command.".into(),
    )
}
fn sign_in() -> Error {
    Error::Auth("Session expired or revoked. Run snippetbox auth login.".into())
}
fn now() -> Result<u64> {
    Ok(SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| Error::Auth("Check the system clock".into()))?
        .as_secs())
}

#[derive(Serialize, Deserialize)]
pub struct Session {
    pub access: String,
    refresh: Option<String>,
    expires_at: Option<u64>,
    // Local identifier prevents retrying a command under a different login.
    pub login_id: Uuid,
}
impl Session {
    pub fn personal(token: String) -> Self {
        Self {
            access: token.trim().to_owned(),
            refresh: None,
            expires_at: None,
            login_id: Uuid::new_v4(),
        }
    }
    pub fn browser(response: BasicTokenResponse) -> Result<Self> {
        let ttl = response.expires_in().ok_or_else(sign_in)?;
        let refresh = response
            .refresh_token()
            .ok_or_else(sign_in)?
            .secret()
            .clone();
        Ok(Self {
            access: response.access_token().secret().clone(),
            refresh: Some(refresh),
            expires_at: Some(now()?.saturating_add(ttl.as_secs())),
            login_id: Uuid::new_v4(),
        })
    }
    fn rotate(&self, origin: &Url, http: &blocking::Client) -> Result<Self> {
        let refresh = RefreshToken::new(self.refresh.clone().ok_or_else(sign_in)?);
        let endpoint = TokenUrl::new(format!("{origin}api/v1/token"))
            .map_err(|_| Error::Usage("Invalid server".into()))?;
        let client = BasicClient::new(ClientId::new("snippetbox-cli".into()))
            .set_token_uri(endpoint)
            .set_auth_type(AuthType::RequestBody);
        let response = client.exchange_refresh_token(&refresh).request(http)
            .map_err(|err| match err {
                oauth2::RequestTokenError::ServerResponse(_) => sign_in(),
                _ => Error::Transport(
                    "Refresh could not be confirmed. Check connectivity and sign in again if needed."
                        .into(),
                ),
            })?;
        let mut next = Self::browser(response)?;
        next.login_id = self.login_id;
        Ok(next)
    }
}

pub struct LockedStore {
    _guard: File,
    entry: keyring::Entry,
}
impl LockedStore {
    pub fn open(origin: &Url) -> Result<Self> {
        // Use one stable path across shells even if XDG_RUNTIME_DIR differs.
        let home = std::env::var_os("HOME")
            .map(PathBuf::from)
            .filter(|p| p.is_absolute())
            .ok_or_else(storage_error)?;
        let dir = home.join(".cache/snippetbox/locks");
        DirBuilder::new().recursive(true).mode(0o700).create(&dir)?;
        let name = format!("{:x}.lock", Sha256::digest(origin.as_str()));
        let file = OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(false)
            .mode(0o600)
            .custom_flags(rustix::fs::OFlags::NOFOLLOW.bits() as i32)
            .open(dir.join(name))?;
        let deadline = Instant::now() + Duration::from_secs(40);
        loop {
            match flock(&file, FlockOperation::NonBlockingLockExclusive) {
                Ok(()) => break,
                Err(rustix::io::Errno::WOULDBLOCK) if Instant::now() < deadline => {
                    std::thread::sleep(Duration::from_millis(50))
                }
                Err(_) => {
                    return Err(Error::Auth(
                        "Could not lock CLI credentials. Retry after the other command finishes."
                            .into(),
                    ));
                }
            }
        }
        let entry =
            keyring::Entry::new("snippetbox", origin.as_str()).map_err(|_| storage_error())?;
        Ok(Self {
            _guard: file,
            entry,
        })
    }
    pub fn read(&self) -> Result<Session> {
        let raw = self.entry.get_password().map_err(|err| match err {
            keyring::Error::NoEntry => sign_in(),
            _ => storage_error(),
        })?;
        // Older clients wrote a single token without a refresh credential.
        if raw.starts_with("sbx_") {
            return Ok(Session::personal(raw));
        }
        serde_json::from_str(&raw).map_err(|_| sign_in())
    }
    pub fn save(&self, session: &Session) -> Result<()> {
        let raw = serde_json::to_string(session).map_err(|_| storage_error())?;
        self.entry.set_password(&raw).map_err(|_| storage_error())
    }
    pub fn clear(&self) -> Result<()> {
        self.entry.delete_credential().map_err(|_| storage_error())
    }
}

pub fn current(
    origin: &Url,
    http: &blocking::Client,
    rejected: Option<(Uuid, &reqwest::header::HeaderValue)>,
) -> Result<Session> {
    let store = LockedStore::open(origin)?;
    let saved = store.read()?;
    let force = if let Some((id, header)) = rejected {
        if id != saved.login_id {
            return Err(sign_in());
        }
        // Another process may already have rotated while this request was in flight.
        crate::api::credential(&saved.access)? == *header
    } else {
        false
    };
    if saved.refresh.is_none() {
        return if force { Err(sign_in()) } else { Ok(saved) };
    }
    if !force && saved.expires_at.unwrap_or_default() > now()? + 60 {
        return Ok(saved);
    }
    let next = saved.rotate(origin, http)?;
    let client = Client::with_token(origin.clone(), http.clone(), &next.access)?;
    if let Err(error) = store.save(&next) {
        let _ = client.revoke();
        return Err(error);
    }
    Ok(next)
}
