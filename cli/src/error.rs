use std::{fmt, io};

pub type Result<T> = std::result::Result<T, Error>;

#[derive(Debug)]
pub enum Error {
    Io(io::Error),
    Usage(String),
    Auth(String),
    Unavailable(String),
    Blocked(String),
    Transport(String),
}

impl Error {
    pub fn exit_code(&self) -> u8 {
        match self {
            Self::Io(_) => 1,
            Self::Usage(_) => 2,
            Self::Auth(_) => 3,
            Self::Unavailable(_) => 4,
            Self::Blocked(_) => 5,
            Self::Transport(_) => 6,
        }
    }
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Io(err) => err.fmt(f),
            Self::Usage(msg)
            | Self::Auth(msg)
            | Self::Unavailable(msg)
            | Self::Blocked(msg)
            | Self::Transport(msg) => f.write_str(msg),
        }
    }
}
impl std::error::Error for Error {}
impl From<io::Error> for Error {
    fn from(err: io::Error) -> Self {
        Self::Io(err)
    }
}
#[cfg(unix)]
impl From<rustix::io::Errno> for Error {
    fn from(err: rustix::io::Errno) -> Self {
        blocked(err.to_string())
    }
}
pub fn blocked(reason: impl Into<String>) -> Error {
    Error::Blocked(reason.into())
}
