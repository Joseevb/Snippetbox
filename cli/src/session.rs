//! Single active credential per origin. All keyring reads and mutations take
//! the same lock, including login and logout. The lock file contains no data.
use crate::{Error, Result, api::Client};
use oauth2::{
    AuthType, ClientId, RefreshToken, TokenResponse, TokenUrl,
    basic::{BasicClient, BasicTokenResponse},
};
use reqwest::{Url, blocking};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
#[cfg(unix)]
use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt};
use std::{
    fs::{DirBuilder, File, OpenOptions},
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

// Keep the Linux lock location stable across upgrades and shell environments.
fn lock_file(origin: &Url) -> Result<File> {
    #[cfg(unix)]
    let (base, relative) = ("HOME", ".cache/snippetbox/locks");
    #[cfg(windows)]
    let (base, relative) = ("LOCALAPPDATA", "Snippetbox/locks");
    let dir = std::env::var_os(base)
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .ok_or_else(storage_error)?
        .join(relative);
    let mut builder = DirBuilder::new();
    let mut options = OpenOptions::new();
    #[cfg(unix)]
    {
        builder.mode(0o700);
        options
            .mode(0o600)
            .custom_flags(rustix::fs::OFlags::NOFOLLOW.bits() as i32);
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        use windows_sys::Win32::Storage::FileSystem::{
            FILE_FLAG_OPEN_REPARSE_POINT, FILE_SHARE_READ, FILE_SHARE_WRITE,
        };
        options
            .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT)
            .share_mode(FILE_SHARE_READ | FILE_SHARE_WRITE);
    }
    builder.recursive(true).create(dir.as_path())?;
    let name = format!("{:x}.lock", Sha256::digest(origin.as_str()));
    let file = options
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(dir.join(name))?;
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if file.metadata()?.file_attributes()
            & windows_sys::Win32::Storage::FileSystem::FILE_ATTRIBUTE_REPARSE_POINT
            != 0
        {
            return Err(storage_error());
        }
    }
    Ok(file)
}

pub struct LockedStore {
    _guard: File,
    entry: keyring::Entry,
}
impl LockedStore {
    pub fn open(origin: &Url) -> Result<Self> {
        let file = lock_file(origin)?;
        let deadline = Instant::now() + Duration::from_secs(40);
        loop {
            match file.try_lock() {
                Ok(()) => break,
                Err(std::fs::TryLockError::WouldBlock) if Instant::now() < deadline => {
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

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "requires an unlocked disposable OS credential store"]
    fn native_session_round_trip() {
        let origin = Url::parse(&format!("https://{}.example.org", Uuid::new_v4())).unwrap();
        let mut session = Session::personal(format!("sbx_{}", "a".repeat(43)));
        session.refresh = Some(format!("sbxr_{}", "b".repeat(43)));
        session.expires_at = Some(1234);
        LockedStore::open(&origin).unwrap().save(&session).unwrap();
        let store = LockedStore::open(&origin).unwrap();
        let saved = store.read().unwrap();
        assert_eq!(saved.login_id, session.login_id);
        assert_eq!(saved.refresh, session.refresh);
        assert_eq!(saved.expires_at, session.expires_at);
        session.access = format!("sbx_{}", "c".repeat(43));
        store.save(&session).unwrap();
        assert_eq!(store.read().unwrap().access, session.access);
        store.clear().unwrap();
        assert!(matches!(
            store.entry.get_password(),
            Err(keyring::Error::NoEntry)
        ));
    }

    #[test]
    fn concurrent_logins_exclude_each_other_until_drop() {
        let origin = Url::parse(&format!("https://{}.example.org", Uuid::new_v4())).unwrap();
        let first = lock_file(&origin).unwrap();
        let second = lock_file(&origin).unwrap();
        first.try_lock().unwrap();
        assert!(matches!(
            second.try_lock(),
            Err(std::fs::TryLockError::WouldBlock)
        ));
        drop(first);
        second.try_lock().unwrap();
    }
}
