import ipaddress
from urllib.parse import urlparse

SUSPICIOUS_WORDS = [
    "login", "verify", "update", "secure", "account",
    "banking", "password", "free", "signin", "confirm",
    "wallet", "payment"
]

SHORTENING_SERVICES = [
    "bit.ly", "tinyurl.com", "t.co", "goo.gl",
    "shorturl.at", "is.gd", "ow.ly"
]


def extract_features(url):

    url = str(url).strip()

    if not url.startswith(("http://", "https://")):
        url = "https://" + url

    parsed = urlparse(url)
    hostname = parsed.hostname or ""
    full_url = url.lower()

    # Check whether hostname is an IP address
    try:
        ipaddress.ip_address(hostname)
        has_ip = 1
    except ValueError:
        has_ip = 0

    # Count suspicious words
    suspicious_word_count = sum(
        word in full_url for word in SUSPICIOUS_WORDS
    )

    # Check URL shortening services
    is_shortened = int(
        any(service in hostname.lower() for service in SHORTENING_SERVICES)
    )

    # Extract the 10 features used to train our model
    features = {
        "url_length": len(url),
        "https": int(parsed.scheme == "https"),
        "dot_count": hostname.count("."),
        "has_ip": has_ip,
        "suspicious_word_count": suspicious_word_count,
        "has_at_symbol": int("@" in url),
        "hyphen_count": url.count("-"),
        "digit_count": sum(char.isdigit() for char in url),
        "is_shortened": is_shortened,
        "subdomain_count": max(hostname.count(".") - 1, 0)
    }

    # Generate human-readable warning indicators
    indicators = []

    if len(url) > 75:
        indicators.append("The URL is unusually long.")

    if parsed.scheme != "https":
        indicators.append("The URL does not use HTTPS.")

    if has_ip:
        indicators.append(
            "The website uses an IP address instead of a domain name."
        )

    if suspicious_word_count > 0:
        indicators.append(
            "The URL contains words commonly associated with phishing."
        )

    if "@" in url:
        indicators.append("The URL contains an @ symbol.")

    if hostname.count(".") >= 3:
        indicators.append(
            "The URL contains multiple domain/subdomain levels."
        )

    if is_shortened:
        indicators.append(
            "The URL uses a URL-shortening service."
        )

    if not indicators:
        indicators.append(
            "No obvious suspicious URL patterns were detected."
        )

    return features, indicators