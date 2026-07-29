"""Debug is_broken detection."""
import re

line = "    return '${${t('task.claim')}}成功！+${parts.join(\" \")}';"
print('Line:', line)
print('Has ${${t(:', '${${t(' in line)
print('Has ${t(:', '${t(' in line)

# Re-running is_broken logic
if '${${t(' in line:
    print('Match 1')
elif re.search(r"'(?:[^'\\]|\\.)*\$\{[^}]*t\(['\"]", line):
    print('Match 2')
else:
    print('No match')
