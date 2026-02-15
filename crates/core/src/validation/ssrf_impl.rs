//! SSRF (Server-Side Request Forgery) Protection
//!
//! This module provides utilities to prevent SSRF attacks by blocking
//! requests to private/internal IP addresses and localhost.

use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr, ToSocketAddrs};
use thiserror::Error;

/// Error type for SSRF validation
#[derive(Debug, Error)]
pub enum SsrfError {
    #[error("Cannot fetch from private/internal addresses: {0}")]
    PrivateAddress(String),

    #[error("Cannot fetch from localhost")]
    Localhost,

    #[error("Cannot resolve hostname: {0}")]
    DnsResolutionFailed(String),

    #[error("Invalid URL: {0}")]
    InvalidUrl(String),
}

/// Check if an IPv4 address is in a private range
///
/// Blocked ranges:
/// - 127.0.0.0/8 (loopback)
/// - 10.0.0.0/8 (private)
/// - 172.16.0.0/12 (private)
/// - 192.168.0.0/16 (private)
/// - 169.254.0.0/16 (link-local)
/// - 0.0.0.0/8 (current network)
fn is_private_ipv4(ip: &Ipv4Addr) -> bool {
    let octets = ip.octets();

    // 127.0.0.0/8 - Loopback
    if octets[0] == 127 {
        return true;
    }

    // 10.0.0.0/8 - Private
    if octets[0] == 10 {
        return true;
    }

    // 172.16.0.0/12 - Private (172.16.0.0 - 172.31.255.255)
    if octets[0] == 172 && (16..=31).contains(&octets[1]) {
        return true;
    }

    // 192.168.0.0/16 - Private
    if octets[0] == 192 && octets[1] == 168 {
        return true;
    }

    // 169.254.0.0/16 - Link-local
    if octets[0] == 169 && octets[1] == 254 {
        return true;
    }

    // 0.0.0.0/8 - Current network (this host)
    if octets[0] == 0 {
        return true;
    }

    false
}

/// Check if an IPv6 address is loopback or link-local
fn is_private_ipv6(ip: &Ipv6Addr) -> bool {
    // ::1 - Loopback
    if ip.is_loopback() {
        return true;
    }

    // fe80::/10 - Link-local
    let segments = ip.segments();
    if (segments[0] & 0xffc0) == 0xfe80 {
        return true;
    }

    // ::ffff:0:0/96 - IPv4-mapped addresses (check the mapped IPv4)
    if let Some(ipv4) = ip.to_ipv4_mapped() {
        return is_private_ipv4(&ipv4);
    }

    // fc00::/7 - Unique local addresses
    if (segments[0] & 0xfe00) == 0xfc00 {
        return true;
    }

    false
}

/// Check if an IP address is private/internal
pub fn is_private_ip(ip: &IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => is_private_ipv4(v4),
        IpAddr::V6(v6) => is_private_ipv6(v6),
    }
}

/// Result of SSRF validation containing validated addresses
#[derive(Debug, Clone)]
pub struct ValidatedUrl {
    /// The original URL
    pub url: String,
    /// The hostname extracted from URL
    pub host: String,
    /// The port (explicit or default)
    pub port: u16,
    /// Validated IP addresses that passed SSRF checks
    pub validated_addrs: Vec<SocketAddr>,
}

/// Validate that a URL does not point to a private/internal address.
///
/// This function:
/// 1. Parses the URL to extract the hostname
/// 2. Checks for localhost explicitly
/// 3. Resolves the hostname to IP addresses via DNS
/// 4. Verifies none of the resolved IPs are private
///
/// Returns ValidatedUrl with resolved IPs that callers should use with reqwest's
/// `resolve()` to prevent DNS rebinding TOCTOU attacks.
pub fn validate_url_not_private(url: &str) -> Result<ValidatedUrl, SsrfError> {
    let parsed = url::Url::parse(url).map_err(|e| SsrfError::InvalidUrl(e.to_string()))?;

    let host = parsed
        .host_str()
        .ok_or_else(|| SsrfError::InvalidUrl("No host in URL".to_string()))?
        .to_string();

    // Check for localhost explicitly (case-insensitive)
    let host_lower = host.to_lowercase();
    if host_lower == "localhost" || host_lower.ends_with(".localhost") {
        return Err(SsrfError::Localhost);
    }

    // Get port (default based on scheme)
    let port = parsed.port().unwrap_or_else(|| match parsed.scheme() {
        "https" => 443,
        _ => 80,
    });

    // Try to parse as IP address first
    if let Ok(ip) = host.parse::<IpAddr>() {
        if is_private_ip(&ip) {
            return Err(SsrfError::PrivateAddress(ip.to_string()));
        }
        return Ok(ValidatedUrl {
            url: url.to_string(),
            host,
            port,
            validated_addrs: vec![SocketAddr::new(ip, port)],
        });
    }

    // Resolve hostname to IP addresses
    let addr_string = format!("{}:{}", host, port);
    let addrs: Vec<SocketAddr> = addr_string
        .to_socket_addrs()
        .map_err(|e| SsrfError::DnsResolutionFailed(format!("{}: {}", host, e)))?
        .collect();

    if addrs.is_empty() {
        return Err(SsrfError::DnsResolutionFailed(format!(
            "{}: no addresses found",
            host
        )));
    }

    // Check all resolved addresses
    for addr in &addrs {
        if is_private_ip(&addr.ip()) {
            return Err(SsrfError::PrivateAddress(format!(
                "{} resolves to private IP {}",
                host,
                addr.ip()
            )));
        }
    }

    Ok(ValidatedUrl {
        url: url.to_string(),
        host,
        port,
        validated_addrs: addrs,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_is_private_ipv4_loopback() {
        assert!(is_private_ipv4(&Ipv4Addr::new(127, 0, 0, 1)));
        assert!(is_private_ipv4(&Ipv4Addr::new(127, 255, 255, 255)));
    }

    #[test]
    fn test_is_private_ipv4_private_ranges() {
        // 10.0.0.0/8
        assert!(is_private_ipv4(&Ipv4Addr::new(10, 0, 0, 1)));
        assert!(is_private_ipv4(&Ipv4Addr::new(10, 255, 255, 255)));

        // 172.16.0.0/12
        assert!(is_private_ipv4(&Ipv4Addr::new(172, 16, 0, 1)));
        assert!(is_private_ipv4(&Ipv4Addr::new(172, 31, 255, 255)));
        assert!(!is_private_ipv4(&Ipv4Addr::new(172, 15, 0, 1)));
        assert!(!is_private_ipv4(&Ipv4Addr::new(172, 32, 0, 1)));

        // 192.168.0.0/16
        assert!(is_private_ipv4(&Ipv4Addr::new(192, 168, 0, 1)));
        assert!(is_private_ipv4(&Ipv4Addr::new(192, 168, 255, 255)));
    }

    #[test]
    fn test_is_private_ipv4_link_local() {
        assert!(is_private_ipv4(&Ipv4Addr::new(169, 254, 0, 1)));
        assert!(is_private_ipv4(&Ipv4Addr::new(169, 254, 255, 255)));
    }

    #[test]
    fn test_is_private_ipv4_public() {
        assert!(!is_private_ipv4(&Ipv4Addr::new(8, 8, 8, 8)));
        assert!(!is_private_ipv4(&Ipv4Addr::new(1, 1, 1, 1)));
        assert!(!is_private_ipv4(&Ipv4Addr::new(93, 184, 216, 34)));
    }

    #[test]
    fn test_is_private_ipv6_loopback() {
        assert!(is_private_ipv6(&Ipv6Addr::LOCALHOST));
    }

    #[test]
    fn test_validate_url_localhost() {
        let result = validate_url_not_private("http://localhost:8080/api");
        assert!(matches!(result, Err(SsrfError::Localhost)));

        let result = validate_url_not_private("http://LOCALHOST/api");
        assert!(matches!(result, Err(SsrfError::Localhost)));

        let result = validate_url_not_private("http://test.localhost/api");
        assert!(matches!(result, Err(SsrfError::Localhost)));
    }

    #[test]
    fn test_validate_url_loopback_ip() {
        let result = validate_url_not_private("http://127.0.0.1/api");
        assert!(matches!(result, Err(SsrfError::PrivateAddress(_))));

        let result = validate_url_not_private("http://127.1.2.3:8080/api");
        assert!(matches!(result, Err(SsrfError::PrivateAddress(_))));
    }

    #[test]
    fn test_validate_url_private_ip() {
        let result = validate_url_not_private("http://10.0.0.1/api");
        assert!(matches!(result, Err(SsrfError::PrivateAddress(_))));

        let result = validate_url_not_private("http://192.168.1.1/api");
        assert!(matches!(result, Err(SsrfError::PrivateAddress(_))));

        let result = validate_url_not_private("http://172.16.0.1/api");
        assert!(matches!(result, Err(SsrfError::PrivateAddress(_))));
    }

    #[test]
    fn test_validate_url_public() {
        // These should pass (assuming they resolve to public IPs)
        // Note: These tests may fail if DNS is unavailable
        let _result = validate_url_not_private("https://example.com/api");
        // Can't assert Ok because it depends on DNS resolution in test environment
        // Just verify it doesn't error with PrivateAddress for direct IP
        let result = validate_url_not_private("http://8.8.8.8/test");
        assert!(result.is_ok());
    }

    #[test]
    fn test_validate_url_ipv6_loopback() {
        let result = validate_url_not_private("http://[::1]/api");
        assert!(matches!(result, Err(SsrfError::PrivateAddress(_))));
    }

    #[test]
    fn test_validate_url_invalid() {
        let result = validate_url_not_private("not-a-url");
        assert!(matches!(result, Err(SsrfError::InvalidUrl(_))));
    }
}
