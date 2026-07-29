"""Debug what's in the file."""
import re

with open(r'f:\myself\xiuxian-main\app\lib\features\home\presentation\pages\home_page.dart', 'rb') as f:
    raw = f.read()

# Find \${t( in bytes
positions = []
i = 0
while i < len(raw):
    if raw[i:i+5] == b'\\${t(':
        positions.append(i)
        i += 5
    else:
        i += 1

print(f"Found {len(positions)} positions of \\${{t( in raw bytes")
print("First 3:")
for p in positions[:3]:
    # Show surrounding bytes
    start = max(0, p - 30)
    end = min(len(raw), p + 80)
    chunk = raw[start:end]
    print(f"  pos {p}: {chunk!r}")
