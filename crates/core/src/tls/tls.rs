//! TLS support for API Dev Studio
//!
//! Provides self-signed certificate generation and HTTPS server support.

mod cert;

pub use cert::{
    generate_self_signed_cert, get_certs_dir, get_trust_instructions, load_or_generate_cert,
    load_rustls_config, CertificateError, CertificateInfo, TrustInstructions,
};
