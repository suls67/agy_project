import os
import time
import feedparser
from bs4 import BeautifulSoup
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

# Cache structure
feed_cache = {
    "data": None,
    "last_fetched": 0
}
CACHE_DURATION = 300  # 5 minutes in seconds

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed(force_refresh=False):
    global feed_cache
    now = time.time()
    
    if not force_refresh and feed_cache["data"] and (now - feed_cache["last_fetched"] < CACHE_DURATION):
        return feed_cache["data"], False  # False means loaded from cache
        
    try:
        # Fetch the feed
        feed = feedparser.parse(FEED_URL)
        if feed.get("bozo", 0) == 1 and not feed.entries:
            raise Exception(f"Failed to parse feed: {feed.get('bozo_exception', 'Unknown error')}")
            
        parsed_entries = []
        
        for entry in feed.entries:
            entry_title = entry.get("title", "No Title")
            entry_date = entry.get("updated", "") or entry.get("published", "")
            entry_link = entry.get("link", "https://cloud.google.com/bigquery/docs/release-notes")
            
            # The summary or content holds the HTML with h3/p release notes
            summary_html = entry.get("summary", "") or (entry.get("content", [{}])[0].get("value", "") if entry.get("content") else "")
            
            notes = []
            if summary_html:
                soup = BeautifulSoup(summary_html, "html.parser")
                headers = soup.find_all("h3")
                
                if not headers:
                    # Treat entire summary as one update if no h3 tags
                    notes.append({
                        "id": f"{entry.get('id', 'id')}-0",
                        "type": "Update",
                        "html": summary_html,
                        "text": soup.get_text().strip(),
                        "share_url": entry_link
                    })
                else:
                    for idx, h3 in enumerate(headers):
                        note_type = h3.get_text().strip()
                        sibling = h3.next_sibling
                        content_parts = []
                        
                        while sibling and sibling.name != "h3":
                            content_parts.append(sibling)
                            sibling = sibling.next_sibling
                            
                        html_str = "".join(str(s) for s in content_parts).strip()
                        
                        # Parse out standard text for copying or sharing
                        temp_soup = BeautifulSoup(html_str, "html.parser")
                        text_str = temp_soup.get_text().strip()
                        
                        # Generate a clean short summary for tweeting
                        short_text = text_str[:150] + "..." if len(text_str) > 150 else text_str
                        
                        notes.append({
                            "id": f"{entry.get('id', 'id')}-{idx}",
                            "type": note_type,
                            "html": html_str,
                            "text": text_str,
                            "short_text": short_text,
                            "share_url": entry_link
                        })
            
            parsed_entries.append({
                "title": entry_title,
                "date": entry_date,
                "link": entry_link,
                "notes": notes
            })
            
        feed_cache["data"] = parsed_entries
        feed_cache["last_fetched"] = now
        return parsed_entries, True  # True means fetched from source
        
    except Exception as e:
        # If fetch fails, fallback to cache if available
        if feed_cache["data"]:
            return feed_cache["data"], False
        raise e

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/releases")
def get_releases():
    force_refresh = request.args.get("refresh", "false").lower() == "true"
    try:
        releases, refetched = fetch_and_parse_feed(force_refresh)
        return jsonify({
            "success": True,
            "refetched": refetched,
            "last_updated": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(feed_cache["last_fetched"])),
            "releases": releases
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

if __name__ == "__main__":
    app.run(debug=True, port=8080)
