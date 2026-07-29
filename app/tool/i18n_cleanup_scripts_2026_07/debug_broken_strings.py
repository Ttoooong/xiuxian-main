"""Debug the string-finding logic."""
import sys
sys.path.insert(0, 'lib/l10n')
from repair_broken_interp import find_broken_strings, T_CALL_RE, has_t_call

test_content = """    return '\${t('task.claim')}成功！+';
    parts.add('\${result.copperReward}\${t('common.copper')}');
"""

# In actual content, the $ is literal (not ${), interpolation syntax uses ${
# Note: in actual file it's ${t(...)} (with $ and { unescaped)
real_content = "    return '${${t('task.claim')}}成功！+';"

print('Test content:')
for start, end, inner in find_broken_strings(test_content):
    print(f'  [{start}:{end}] {inner!r}')

print()
print('Real content:')
for start, end, inner in find_broken_strings(real_content):
    print(f'  [{start}:{end}] {inner!r}')
    print(f'    has_t_call: {has_t_call(inner)}')
