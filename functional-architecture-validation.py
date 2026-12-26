"""Static regression test. Python standard library only; no network, no audio jobs."""
from pathlib import Path
from collections import Counter
from html.parser import HTMLParser
import hashlib, json, re

ROOT = Path(__file__).resolve().parents[1]
BASELINE = json.loads((ROOT / "navigation" / "source-inventory.json").read_text())
source = (ROOT / "index.html").read_bytes()
original = source.replace(b'<link rel="stylesheet" href="./navigation/functional-architecture.css">\n', b'', 1).replace(
    b'<script src="./navigation/functional-architecture.js" defer></script>\n', b'', 1)
assert hashlib.sha256(original).hexdigest() == BASELINE["original_index_sha256"], "Original HTML changed"
for path, digest in BASELINE["original_other_files_sha256"].items():
    assert hashlib.sha256((ROOT / path).read_bytes()).hexdigest() == digest, f"Original file changed: {path}"

class Inventory(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.counts, self.ids = Counter(), Counter()
        self.controls = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids[a["id"]] += 1
        if tag in {"button","input","select","textarea","audio","video","canvas","summary"} or (tag=="a" and "href" in a) or (tag=="label" and "for" in a) or a.get("role")=="button":
            self.counts[tag] += 1
            self.controls.append([tag, attrs])
    handle_startendtag = handle_starttag

a, b = Inventory(), Inventory()
a.feed(original.decode()); b.feed(source.decode())
assert a.controls == b.controls, "Existing controls differ"
assert dict(a.counts) == BASELINE["static_controls"], "Baseline control counts changed"
assert all(v == 1 for v in b.ids.values()), "Duplicate source IDs"
navigation = (ROOT / "navigation" / "functional-architecture.js").read_text()
mapped = [i for block in re.findall(r"nodes:\[([^\]]*)\]", navigation) for i in re.findall(r"'([^']+)'", block)]
assert len(mapped) == len(set(mapped)), "Duplicate panel assignment"
assert all(i in b.ids or i.startswith("@") for i in mapped), "Unresolved panel ID"
print("PASS: original HTML byte-for-byte preserved after removing the two navigation includes.")
print("PASS: all original non-HTML files unchanged; every existing static control preserved.")
print("PASS:", sum(a.counts.values()), "static controls:", dict(a.counts))
print("PASS:", len(mapped), "unique panel assignments; no duplicate source IDs.")
