import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../l10n/translations.dart';
import '../../data/services/story_api_service.dart';
import '../bloc/story_bloc.dart';
import '../bloc/story_event.dart';
import '../bloc/story_state.dart';

/// 剧情页（Phase 3.3）
///
/// 展示 60 章主线目录、章节节点推进与奇遇图鉴。
class StoryPage extends StatefulWidget {
  const StoryPage({super.key});

  @override
  State<StoryPage> createState() => _StoryPageState();
}

class _StoryPageState extends State<StoryPage> {
  String? _selectedChapterId;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => GetIt.I<StoryBloc>()..add(const LoadStoryChapters()),
      child: BlocListener<StoryBloc, StoryState>(
        listener: (context, state) {
          if (state is StoryAdvanced) {
            final result = state.result;
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  result.result.isNotEmpty ? result.result : result.message,
                ),
                backgroundColor:
                    result.success ? Colors.green : Colors.red,
                duration: const Duration(seconds: 3),
              ),
            );
            // 推进后刷新当前章节节点与章节列表
            final chapterId = _selectedChapterId;
            if (chapterId != null) {
              context.read<StoryBloc>().add(LoadStoryNodes(chapterId));
            }
            context.read<StoryBloc>().add(const LoadStoryChapters());
          } else if (state is EncounterResolved) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  state.outcome.result.isNotEmpty
                      ? state.outcome.result
                      : state.outcome.message,
                ),
                backgroundColor:
                    state.outcome.success ? Colors.green : Colors.red,
              ),
            );
          } else if (state is StoryError) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(state.message)),
            );
          }
        },
        child: DefaultTabController(
          length: 2,
          child: Scaffold(
            appBar: AppBar(
              title: Text(t('story.title')),
              bottom: TabBar(
                tabs: [
                  Tab(text: t('story.tab_main')),
                  Tab(text: t('story.tab_encounters')),
                ],
              ),
            ),
            body: const _StoryBody(),
          ),
        ),
      ),
    );
  }
}

class _StoryBody extends StatefulWidget {
  const _StoryBody();

  @override
  State<_StoryBody> createState() => _StoryBodyState();
}

class _StoryBodyState extends State<_StoryBody> {
  @override
  Widget build(BuildContext context) {
    return TabBarView(
      children: [
        _buildMainTab(context),
        const _EncountersTab(),
      ],
    );
  }

  Widget _buildMainTab(BuildContext context) {
    return BlocBuilder<StoryBloc, StoryState>(
      builder: (context, state) {
        if (state is StoryLoading) {
          return const Center(child: CircularProgressIndicator());
        }
        if (state is! StoryChaptersLoaded) {
          return Center(
            child: ElevatedButton(
              onPressed: () =>
                  context.read<StoryBloc>().add(const LoadStoryChapters()),
              child: Text(t('common.retry')),
            ),
          );
        }

        final chapters = state.chapters;

        // 首次进入时自动选中第一个已解锁的章节，避免右侧空白
        _autoSelectChapter(context, chapters);

        return Column(
          children: [
            SizedBox(
              height: 120,
              child: ListView.builder(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.all(12),
                itemCount: chapters.length,
                itemBuilder: (context, index) {
                  return _buildChapterChip(context, chapters[index]);
                },
              ),
            ),
            const Divider(height: 1),
            Expanded(child: _buildNodesArea(context)),
          ],
        );
      },
    );
  }

  /// 首次加载后自动选中第一个已解锁章节，并拉取其节点。
  ///
  /// 放在 post-frame 回调里，避免在 build 期间触发 setState。
  void _autoSelectChapter(BuildContext context, List<StoryChapter> chapters) {
    final parent = context.findAncestorStateOfType<_StoryPageState>();
    if (parent == null || parent._selectedChapterId != null) return;

    StoryChapter? first;
    for (final c in chapters) {
      if (c.unlocked) {
        first = c;
        break;
      }
    }
    if (first == null) return;

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      parent.setState(() {
        parent._selectedChapterId = first.id;
      });
      if (parent.mounted) {
        context.read<StoryBloc>().add(LoadStoryNodes(first.id));
      }
    });
  }

  Widget _buildChapterChip(BuildContext context, StoryChapter chapter) {
    final parent = context.findAncestorStateOfType<_StoryPageState>();
    final selected = parent?._selectedChapterId == chapter.id;

    return Container(
      width: 110,
      margin: const EdgeInsets.only(right: 8),
      child: InkWell(
        borderRadius: BorderRadius.circular(10),
        onTap: chapter.unlocked
            ? () {
                parent?.setState(() {
                  parent._selectedChapterId = chapter.id;
                });
                context
                    .read<StoryBloc>()
                    .add(LoadStoryNodes(chapter.id));
              }
            : null,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          decoration: BoxDecoration(
            color: selected
                ? AppTheme.primaryColor.withValues(alpha: 0.12)
                : Colors.grey.shade100,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(
              color: selected ? AppTheme.primaryColor : Colors.transparent,
              width: 1.5,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                '第${chapter.chapterNo}章',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: chapter.unlocked ? null : Colors.grey,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                chapter.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 10,
                  color: chapter.unlocked
                      ? Colors.grey.shade700
                      : Colors.grey.shade400,
                ),
              ),
              const SizedBox(height: 4),
              ClipRRect(
                borderRadius: BorderRadius.circular(2),
                child: LinearProgressIndicator(
                  value: chapter.progress,
                  minHeight: 3,
                  backgroundColor: Colors.grey.shade200,
                  valueColor: const AlwaysStoppedAnimation(Colors.green),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildNodesArea(BuildContext context) {
    return BlocBuilder<StoryBloc, StoryState>(
      builder: (context, state) {
        if (state is! StoryNodesLoaded) {
          return Center(child: Text(t('story.select_chapter')));
        }

        final nodes = state.nodes;

        if (nodes.isEmpty) {
          return Center(child: Text(t('story.no_nodes')));
        }

        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: nodes.length,
          itemBuilder: (context, index) {
            return _buildNodeCard(context, nodes[index]);
          },
        );
      },
    );
  }

  Widget _buildNodeCard(BuildContext context, StoryNode node) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  node.isBoss
                      ? Icons.whatshot
                      : (node.completed
                          ? Icons.check_circle
                          : Icons.circle_outlined),
                  size: 18,
                  color: node.isBoss
                      ? Colors.red
                      : (node.completed ? Colors.green : Colors.grey),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    node.name,
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                if (node.scene.isNotEmpty)
                  Text(
                    node.scene,
                    style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
                  ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              node.content,
              style: const TextStyle(fontSize: 13, height: 1.5),
            ),
            if (!node.selectable && !node.completed) ...[
              const SizedBox(height: 8),
              Text(
                node.lockedReason ?? t('story.locked'),
                style: const TextStyle(fontSize: 12, color: Colors.orange),
              ),
            ],
            const SizedBox(height: 12),
            ...node.options.map(
              (o) => _buildOptionTile(context, node, o),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildOptionTile(
      BuildContext context, StoryNode node, StoryOption option) {
    final chosen = node.chosenOptionId == option.id;
    final enabled = node.selectable && option.available && !chosen;

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      child: OutlinedButton(
        onPressed: enabled
            ? () => context
                .read<StoryBloc>()
                .add(AdvanceStory(node.id, option.id))
            : null,
        style: OutlinedButton.styleFrom(
          alignment: Alignment.centerLeft,
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
          side: BorderSide(
            color: chosen
                ? Colors.green
                : (option.hidden
                    ? AppTheme.trueQiColor
                    : Colors.grey.shade300),
          ),
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    option.text,
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: chosen ? FontWeight.bold : FontWeight.w500,
                      color: chosen ? Colors.green : null,
                    ),
                  ),
                  if (option.lockedReason != null)
                    Text(
                      option.lockedReason!,
                      style: const TextStyle(
                        fontSize: 11,
                        color: Colors.orange,
                      ),
                    ),
                ],
              ),
            ),
            if (option.hidden)
              const Padding(
                padding: EdgeInsets.only(left: 6),
                child: Icon(Icons.auto_awesome, size: 16, color: Colors.orange),
              ),
            if (chosen)
              const Padding(
                padding: EdgeInsets.only(left: 6),
                child: Icon(Icons.check, size: 16, color: Colors.green),
              ),
          ],
        ),
      ),
    );
  }
}

class _EncountersTab extends StatelessWidget {
  const _EncountersTab();

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<StoryBloc, StoryState>(
      builder: (context, state) {
        if (state is! EncountersLoaded) {
          if (state is StoryLoading) {
            return const Center(child: CircularProgressIndicator());
          }
          return Center(
            child: ElevatedButton(
              onPressed: () =>
                  context.read<StoryBloc>().add(const LoadEncounters()),
              child: Text(t('common.retry')),
            ),
          );
        }

        final encounters = state.encounters;

        if (encounters.isEmpty) {
          return Center(child: Text(t('story.no_encounters')));
        }

        return RefreshIndicator(
          onRefresh: () async {
            context.read<StoryBloc>().add(const LoadEncounters());
          },
          child: ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: encounters.length,
            itemBuilder: (context, index) {
              return _buildEncounterCard(context, encounters[index]);
            },
          ),
        );
      },
    );
  }

  Widget _buildEncounterCard(BuildContext context, EncounterEntry entry) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    entry.name,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                if (entry.isUnique)
                  const Chip(
                    label: Text('唯一', style: TextStyle(fontSize: 10)),
                    visualDensity: VisualDensity.compact,
                  ),
                if (entry.triggered)
                  const Icon(Icons.check_circle, color: Colors.green, size: 18),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              entry.description,
              style: TextStyle(fontSize: 12, color: Colors.grey.shade700),
            ),
            const SizedBox(height: 8),
            Text(
              '${t('story.realm_range')}: ${entry.realmRange} · '
              '${t('story.probability')}: ${(entry.probability * 100).toStringAsFixed(0)}%',
              style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
            ),
            const SizedBox(height: 12),
            ...entry.options.map(
              (o) => Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: OutlinedButton(
                  onPressed: entry.available
                      ? () => context
                          .read<StoryBloc>()
                          .add(ChooseEncounterOption(entry.id, o.id))
                      : null,
                  style: OutlinedButton.styleFrom(
                    alignment: Alignment.centerLeft,
                    visualDensity: VisualDensity.compact,
                  ),
                  child: Text(o.text, style: const TextStyle(fontSize: 12)),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
