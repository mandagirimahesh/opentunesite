"""Check the static site and the built player before publishing to Netlify."""
import argparse
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urldefrag, urljoin, urlsplit
from xml.etree import ElementTree


SITE = Path(__file__).resolve().parents[1] / "site"
ORIGIN = "https://playmorefree.netlify.app/"


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.links = []
        self.canonicals = []
        self.meta = {}
        self.titles = []
        self.in_title = False
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "title":
            self.in_title = True
            self.titles.append("")
        elif tag == "link" and attrs.get("rel") == "canonical":
            self.canonicals.append(attrs["href"])
        elif tag == "meta" and "name" in attrs:
            self.meta[attrs["name"]] = attrs.get("content", "")
        elif tag == "a" and "href" in attrs:
            self.links.append(attrs["href"])

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.titles[-1] += data


def check(player_dir):
    sitemap = ElementTree.parse(SITE / "sitemap.xml")
    urls = [item.text for item in sitemap.findall("{*}url/{*}loc")]
    assert len(urls) == len(set(urls)), "Duplicate URL in sitemap"
    assert ORIGIN in urls and ORIGIN + "player/" in urls, "Missing homepage or player"
    assert "Sitemap: " + ORIGIN + "sitemap.xml" in (SITE / "robots.txt").read_text()
    links = {}
    titles = set()
    for url in urls:
        assert url.startswith(ORIGIN) and url.endswith("/") and "?" not in url and "#" not in url, url
        path = urlsplit(url).path.lstrip("/")
        directory = player_dir if path == "player/" else SITE / path
        page = Page((directory / "index.html").read_text(encoding="utf-8"))
        assert page.canonicals == [url], f"Expected self-canonical for {url}, got {page.canonicals}"
        assert len(page.titles) == 1 and page.titles[0].strip(), f"Invalid title on {url}"
        assert page.titles[0] not in titles, f"Duplicate title on {url}"
        titles.add(page.titles[0])
        assert page.meta.get("description", "").strip(), f"Missing description on {url}"
        assert "noindex" not in page.meta.get("robots", "").lower(), url
        links[url] = {urldefrag(urljoin(url, href)).url for href in page.links}

    pending = [ORIGIN]
    reached = set()
    while pending:
        url = pending.pop()
        if url not in reached:
            reached.add(url)
            pending.extend(links[url].intersection(links))
    assert reached == set(urls), f"No link path from the homepage to {set(urls) - reached}"
    print(f"Verified {len(urls)} sitemap pages, titles, descriptions, canonicals and link paths.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--player-dir", type=Path, default=SITE / "player", help="Built player directory")
    check(parser.parse_args().player_dir)
