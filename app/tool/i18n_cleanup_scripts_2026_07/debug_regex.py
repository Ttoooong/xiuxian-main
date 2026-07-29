"""Debug the regex."""
import re

STRING_RE = re.compile(r"'((?:[^'\\]|\\.)*)'")

# Test case
s = r"const SnackBar(content: Text('加载t(\'achievement.title\')失败，请t(\'common.retry\')'), backgroundColor: Colors.red),"

print('Source:', s)
for m in STRING_RE.finditer(s):
    inner = m.group(1)
    has_cn = bool(re.search(r'[一-鿿]', inner))
    has_t = "t('" in inner
    print(f'Match: {inner!r}  cn={has_cn} t={has_t}')
