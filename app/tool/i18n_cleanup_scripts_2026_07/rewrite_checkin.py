"""Replace _showCheckinDialog function via line-based replacement."""
path = 'lib/features/home/presentation/pages/home_page.dart'

with open(path, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Find function start
start_idx = None
end_idx = None
for i, line in enumerate(lines):
    if '_showCheckinDialog(BuildContext context) async {' in line:
        start_idx = i
        break

if start_idx is None:
    print('Function not found')
    raise SystemExit(1)

# Find matching closing brace at end (function ends with `  }\n`)
depth = 0
i = start_idx
while i < len(lines):
    for ch in lines[i]:
        if ch == '{':
            depth += 1
        elif ch == '}':
            depth -= 1
            if depth == 0:
                end_idx = i
                break
    if end_idx is not None:
        break
    i += 1

new_func = '''  void _showCheckinDialog(BuildContext context) {
    final state = context.read<HomeBloc>().state;
    final alreadyCheckedIn = state is HomeLoaded && state.checkedIn;

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('每日${t(\\'home.check_in\\')}'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              alreadyCheckedIn ? Icons.check_circle : Icons.card_giftcard,
              size: 64,
              color: alreadyCheckedIn ? Colors.green : Colors.amber,
            ),
            const SizedBox(height: 16),
            Text(
              alreadyCheckedIn
                  ? '今日已${t(\\'home.check_in\\')}'
                  : '${t(\\'home.check_in\\')}可获得${t(\\'common.copper\\')}奖励',
              style: const TextStyle(fontSize: 16),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text(t(\\'common.close\\')),
          ),
          if (!alreadyCheckedIn)
            ElevatedButton(
              onPressed: () {
                Navigator.pop(ctx);
                context.read<HomeBloc>().add(const DoCheckIn());
              },
              child: Text(t(\\'home.check_in\\')),
            ),
        ],
      ),
    );
  }
'''

# Replace lines [start_idx..end_idx] inclusive
lines[start_idx:end_idx + 1] = [new_func]

with open(path, 'w', encoding='utf-8') as f:
    f.writelines(lines)

print(f'Replaced lines {start_idx}-{end_idx}')
