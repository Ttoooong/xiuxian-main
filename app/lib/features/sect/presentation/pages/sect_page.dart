import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

import '../../../../core/di/injection.dart' show getIt;
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/online_avatar.dart';
import '../../../../core/network/ws_client.dart';
import '../../data/services/sect_api_service.dart';
import '../../../chat/data/services/chat_api_service.dart';
import '../../../chat/presentation/pages/chat_page.dart';
import '../bloc/sect_bloc.dart';
import '../bloc/sect_event.dart';
import '../bloc/sect_state.dart';
import '../widgets/join_request_submit_sheet.dart';
import '../pages/my_join_requests_page.dart';
import '../pages/pending_join_requests_page.dart';
import '../../../../l10n/translations.dart';


/// 宗门页面
class SectPage extends StatelessWidget {
  const SectPage({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider.value(
      value: GetIt.instance<SectBloc>()..add(const LoadMySect()),
      child: const _SectView(),
    );
  }
}

class _SectView extends StatefulWidget {
  const _SectView();

  @override
  State<_SectView> createState() => _SectViewState();
}

class _SectViewState extends State<_SectView>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocConsumer<SectBloc, SectState>(
      listener: (context, state) {
        if (state is SectError) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(state.message), backgroundColor: Colors.red),
          );
        }
        if (state is SectActionSuccess) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(state.message)),
          );
        }
      },
      builder: (context, state) {
        final mySect = _getMySect(state);
        final sectList = _getSectList(state);

        return Scaffold(
          appBar: AppBar(
            title: Text('宗门'),
            bottom: TabBar(
              controller: _tabController,
              tabs:  [
                Tab(text: '${t('home.tab_profile')} 宗门'),
                Tab(text: '宗门榜'),
              ],
            ),
            actions: [
              IconButton(
                icon: const Icon(Icons.search),
                onPressed: () => _showSearchDialog(context),
              ),
              // Plan 2 T4.3：宗门加入申请入口
              if (mySect != null)
                IconButton(
                  tooltip: '待审批申请',
                  icon: const Icon(Icons.inbox_outlined),
                  onPressed: () {
                    Navigator.of(context).push(MaterialPageRoute(
                      builder: (_) => PendingJoinRequestsPage(sectId: mySect.id, sectName: mySect.name),
                    ));
                  },
                ),
              IconButton(
                tooltip: '我的加入申请',
                icon: const Icon(Icons.assignment_outlined),
                onPressed: () {
                  Navigator.of(context).push(MaterialPageRoute(
                    builder: (_) => const MyJoinRequestsPage(),
                  ));
                },
              ),
            ],
          ),
          body: (state is SectLoading)
              ? const Center(child: CircularProgressIndicator())
              : TabBarView(
                  controller: _tabController,
                  children: [
                    _buildMySectTab(context, state, mySect),
                    _buildSectListTab(context, sectList),
                  ],
                ),
          floatingActionButton: FloatingActionButton.extended(
            onPressed: () => _showCreateSectDialog(context),
            icon: const Icon(Icons.add),
            label: Text(t('sect.create')),
          ),
        );
      },
    );
  }

  Sect? _getMySect(SectState state) {
    if (state is MySectLoaded) return state.mySect;
    if (state is SectActionSuccess) return state.mySect;
    return null;
  }

  List<Sect> _getSectList(SectState state) {
    if (state is MySectLoaded) return state.sectList;
    if (state is SectListLoaded) return state.sects;
    if (state is SectActionSuccess && state.sectList != null) {
      return state.sectList!;
    }
    return [];
  }

  /// 我的宗门 Tab
  Widget _buildMySectTab(
      BuildContext context, SectState state, Sect? mySect) {
    if (state is SectError && mySect == null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text('加载失败: ${state.message}'),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: () =>
                  context.read<SectBloc>().add(const LoadMySect()),
              child: Text(t('common.retry')),
            ),
          ],
        ),
      );
    }

    if (mySect == null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.group_add, size: 80, color: Colors.grey.shade400),
            const SizedBox(height: 16),
            Text(
              '你还没有 ${t('sect.join')}',
              style: TextStyle(fontSize: 18, color: Colors.grey.shade600),
            ),
            const SizedBox(height: 8),
            Text(
              '创建或加入一个宗门吧',
              style: TextStyle(color: Colors.grey.shade500),
            ),
          ],
        ),
      );
    }

    // 显示我的宗门信息
    return RefreshIndicator(
      onRefresh: () async {
        context.read<SectBloc>().add(const LoadMySect());
      },
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            _buildSectCard(mySect),
            const SizedBox(height: 24),
            _buildSectStats(mySect),
            const SizedBox(height: 24),
            _buildSectActions(context, mySect),
          ],
        ),
      ),
    );
  }

  Widget _buildSectCard(Sect sect) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            // 宗门图标
            Container(
              width: 80,
              height: 80,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    AppTheme.sectColor,
                    AppTheme.sectColor.withValues(alpha:0.7)
                  ],
                ),
                borderRadius: BorderRadius.circular(20),
              ),
              child: const Icon(Icons.group, color: Colors.white, size: 40),
            ),
            const SizedBox(height: 16),
            Text(
              sect.name,
              style:
                  const TextStyle(fontSize: 24, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            Text(
              sect.description,
              style: TextStyle(color: Colors.grey.shade600),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                _buildInfoChip(Icons.star, 'Lv.${sect.level}'),
                const SizedBox(width: 12),
                _buildInfoChip(Icons.people, '${sect.memberCount}人'),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildInfoChip(IconData icon, String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.grey.shade100,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: Colors.grey.shade600),
          const SizedBox(width: 4),
          Text(label, style: TextStyle(color: Colors.grey.shade700)),
        ],
      ),
    );
  }

  Widget _buildSectStats(Sect sect) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('宗门总战力',
                style: TextStyle(
                    fontSize: 16, fontWeight: FontWeight.w600)),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildStatItem('总 ${t('common.qi')}', '${sect.totalTrueQi}'),
                Container(
                    width: 1, height: 40, color: Colors.grey.shade300),
                _buildStatItem('${t('sect.members')}数', '${sect.memberCount}'),
                Container(
                    width: 1, height: 40, color: Colors.grey.shade300),
                _buildStatItem('等级', '${sect.level}'),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatItem(String label, String value) {
    return Column(
      children: [
        Text(value,
            style: const TextStyle(
                fontSize: 20, fontWeight: FontWeight.bold)),
        const SizedBox(height: 4),
        Text(label,
            style: TextStyle(color: Colors.grey.shade600, fontSize: 12)),
      ],
    );
  }

  Widget _buildSectActions(BuildContext context, Sect sect) {
    return Column(
      children: [
        ListTile(
          leading: const Icon(Icons.chat),
          title: Text('宗门频道'),
          trailing: const Icon(Icons.chevron_right),
          onTap: () async {
            try {
              final chatService = GetIt.I<ChatApiService>();
              final room = await chatService.getSectRoom(sect.id);
              if (context.mounted) {
                Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => ChatDetailPage(
                          roomId: room.id, roomName: '${sect.name}频道'),
                    ));
              }
            } catch (e) {
              if (context.mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                      content: Text('打开频道失败: $e'),
                      backgroundColor: Colors.red),
                );
              }
            }
          },
        ),
        ListTile(
          leading: const Icon(Icons.campaign),
          title: Text('宗门公告'),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => _showSectAnnouncements(context, sect),
        ),
        ListTile(
          leading: const Icon(Icons.list),
          title: Text('宗门${t('sect.members')}'),
          trailing: const Icon(Icons.chevron_right),
          onTap: () {
            _showSectMembers(context, sect);
          },
        ),
        ListTile(
          leading: const Icon(Icons.leaderboard),
          title: Text('宗门排行'),
          trailing: const Icon(Icons.chevron_right),
          onTap: () {
            _tabController.animateTo(1);
          },
        ),
        const Divider(),
        ListTile(
          leading: const Icon(Icons.exit_to_app, color: Colors.red),
          title: Text('离开宗门',
              style: TextStyle(color: Colors.red)),
          onTap: () => _showLeaveConfirm(context, sect),
        ),
        ListTile(
          leading: const Icon(Icons.delete_forever, color: Colors.red),
          title: Text(t('sect.dissolve'),
              style: TextStyle(color: Colors.red)),
          onTap: () => _showDismissConfirm(context, sect),
        ),
      ],
    );
  }

  /// 宗门列表 Tab
  Widget _buildSectListTab(BuildContext context, List<Sect> sectList) {
    if (sectList.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.group_off, size: 80, color: Colors.grey.shade400),
            const SizedBox(height: 16),
            Text('暂无宗门', style: TextStyle(color: Colors.grey.shade600)),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: () async {
        context.read<SectBloc>().add(const LoadMySect());
      },
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        // ignore: deprecated_member_use
        cacheExtent: 200,
        itemCount: sectList.length,
        itemBuilder: (context, index) {
          final sect = sectList[index];
          return _buildSectListItem(context, sect);
        },
      ),
    );
  }

  Widget _buildSectListItem(BuildContext context, Sect sect) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: ListTile(
        leading: Container(
          width: 48,
          height: 48,
          decoration: BoxDecoration(
            gradient: LinearGradient(
              colors: [
                AppTheme.sectColor,
                AppTheme.sectColor.withValues(alpha:0.7)
              ],
            ),
            borderRadius: BorderRadius.circular(12),
          ),
          child: const Icon(Icons.group, color: Colors.white),
        ),
        title: Text(sect.name,
            style: const TextStyle(fontWeight: FontWeight.w600)),
        subtitle: Text('${sect.memberCount}人 · Lv.${sect.level}'),
        trailing: Text(
          '${sect.totalTrueQi}',
          style: const TextStyle(
            color: AppTheme.trueQiColor,
            fontWeight: FontWeight.bold,
          ),
        ),
        onTap: () => _showSectDetail(context, sect),
      ),
    );
  }

  void _showSearchDialog(BuildContext context) async {
    final sect = await showSearch<Sect?>(
      context: context,
      delegate: SectSearchDelegate(GetIt.instance<SectApiService>()),
    );
    if (sect != null && context.mounted) {
      _showSectDetail(context, sect);
    }
  }

  void _showCreateSectDialog(BuildContext context) {
    final nameController = TextEditingController();
    final descController = TextEditingController();

    showDialog(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(t('sect.create')),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameController,
              decoration: const InputDecoration(
                labelText: '宗门名称',
                hintText: '请输入宗门名称',
              ),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: descController,
              decoration: const InputDecoration(
                labelText: '宗门简介',
                hintText: '请输入宗门简介',
              ),
              maxLines: 3,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: Text(t('common.cancel')),
          ),
          ElevatedButton(
            onPressed: () {
              if (nameController.text.isEmpty) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('请输入宗门名称')),
                );
                return;
              }

              Navigator.pop(dialogContext);
              context.read<SectBloc>().add(CreateSect(
                    name: nameController.text,
                    description: descController.text,
                  ));
            },
            child: Text('创建'),
          ),
        ],
      ),
    );
  }

  void _showLeaveConfirm(BuildContext context, Sect sect) {
    showDialog(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text('确认离开'),
        content: Text('${t('common.confirm')} 要离开 ${sect.name} 吗？'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: Text(t('common.cancel')),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            onPressed: () {
              Navigator.pop(dialogContext);
              context.read<SectBloc>().add(LeaveSect(sect.id));
            },
            child: Text('离开'),
          ),
        ],
      ),
    );
  }

  void _showSectDetail(BuildContext context, Sect sect) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (context) => DraggableScrollableSheet(
        initialChildSize: 0.6,
        minChildSize: 0.4,
        maxChildSize: 0.9,
        expand: false,
        builder: (context, scrollController) => Column(
          children: [
            Container(
              margin: const EdgeInsets.only(top: 12),
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: Colors.grey.shade300,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            Expanded(
              child: ListView(
                controller: scrollController,
                padding: const EdgeInsets.all(16),
                children: [
                  _buildSectCard(sect),
                  const SizedBox(height: 16),
                  ElevatedButton.icon(
                    onPressed: () async {
                      // 关闭底部抽屉后再弹出申请表单（保持单 sheet 行为）
                      Navigator.pop(context);
                      await JoinRequestSubmitSheet.show(
                        context,
                        sectId: sect.id,
                        sectName: sect.name,
                      );
                    },
                    icon: const Icon(Icons.group_add),
                    label: Text('${t('sect.applications')} 加入'),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMemberActions(BuildContext context, Sect sect, SectMember member) {
    if (member.role == 'leader') {
      return Text(t('sect.leader'),
          style: TextStyle(color: AppTheme.realmColor, fontSize: 12));
    }

    return PopupMenuButton<String>(
      onSelected: (action) => _handleMemberAction(context, sect, member, action),
      itemBuilder: (ctx) => [
        if (member.role == 'member')
           PopupMenuItem(value: 'set_elder', child: Text('设为${t('sect.elder')}')),
        if (member.role == 'elder')
           PopupMenuItem(value: 'remove_elder', child: Text('${t('common.cancel')}${t('sect.elder')}')),
         PopupMenuItem(value: 'transfer', child: Text('转让${t('sect.leader')}')),
      ],
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        child: Text(
          member.role == 'elder' ? t('sect.elder') : t('sect.members'),
          style: TextStyle(color: Colors.grey.shade600, fontSize: 12),
        ),
      ),
    );
  }

  void _handleMemberAction(
      BuildContext context, Sect sect, SectMember member, String action) {
    switch (action) {
      case 'set_elder':
        _confirmAction(context, '设为${t('sect.elder')}', '${t('common.confirm')} 将 ${member.nickname} 设为${t('sect.elder')}？',
            () async {
          try {
            await GetIt.I<SectApiService>().setElder(sect.id, member.userId);
            if (context.mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('操作成功'), backgroundColor: Colors.green));
              Navigator.pop(context);
              context.read<SectBloc>().add(const LoadMySect());
            }
          } catch (e) {
            if (context.mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('操作失败: $e'), backgroundColor: Colors.red));
            }
          }
        });
        break;
      case 'remove_elder':
        _confirmAction(context, '${t('common.cancel')}${t('sect.elder')}', '${t('common.confirm')} ${t('common.cancel')} ${member.nickname} 的${t('sect.elder')}身份？',
            () async {
          try {
            await GetIt.I<SectApiService>().removeElder(sect.id, member.userId);
            if (context.mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('操作成功'), backgroundColor: Colors.green));
              Navigator.pop(context);
              context.read<SectBloc>().add(const LoadMySect());
            }
          } catch (e) {
            if (context.mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('操作失败: $e'), backgroundColor: Colors.red));
            }
          }
        });
        break;
      case 'transfer':
        _confirmAction(
            context, '转让${t('sect.leader')}', '${t('common.confirm')} 将${t('sect.leader')}转让给 ${member.nickname}？此操作不可撤销！',
            () async {
          try {
            await GetIt.I<SectApiService>().transferLeadership(sect.id, member.userId);
            if (context.mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('${t('sect.leader')} 已转让'), backgroundColor: Colors.green));
              Navigator.pop(context);
              context.read<SectBloc>().add(const LoadMySect());
            }
          } catch (e) {
            if (context.mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('操作失败: $e'), backgroundColor: Colors.red));
            }
          }
        });
        break;
    }
  }

  void _confirmAction(
      BuildContext context, String title, String message, VoidCallback onConfirm) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title),
        content: Text(message),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text(t('common.cancel')),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              onConfirm();
            },
            child: Text(t('common.confirm')),
          ),
        ],
      ),
    );
  }

  void _showDismissConfirm(BuildContext context, Sect sect) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(t('sect.dissolve')),
        content: Text('${t('common.confirm')} 要解散 ${sect.name} 吗？所有${t('sect.members')}将被移除，此操作不可撤销！'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text(t('common.cancel')),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            onPressed: () async {
              Navigator.pop(ctx);
              try {
                await GetIt.I<SectApiService>().dismissSect(sect.id);
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('宗门已解散'), backgroundColor: Colors.green));
                  context.read<SectBloc>().add(const LoadMySect());
                }
              } catch (e) {
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('解散失败: $e'), backgroundColor: Colors.red));
                }
              }
            },
            child: Text('确认解散', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
  }

  void _showSectAnnouncements(BuildContext context, Sect sect) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (context) => DraggableScrollableSheet(
        initialChildSize: 0.7,
        minChildSize: 0.4,
        maxChildSize: 0.9,
        expand: false,
        builder: (context, scrollController) => FutureBuilder<List<dynamic>>(
          future: GetIt.I<ChatApiService>().getSectAnnouncements(sect.id),
          builder: (context, snapshot) {
            return SingleChildScrollView(
              controller: scrollController,
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                      child: Container(
                          width: 40,
                          height: 4,
                          decoration: BoxDecoration(
                              color: Colors.grey.shade300,
                              borderRadius: BorderRadius.circular(2)))),
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('宗门公告',
                          style: TextStyle(
                              fontSize: 20, fontWeight: FontWeight.bold)),
                      TextButton.icon(
                        onPressed: () =>
                            _showCreateAnnouncementDialog(context, sect),
                        icon: const Icon(Icons.add, size: 18),
                        label: Text('发布'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  if (snapshot.connectionState == ConnectionState.waiting)
                    const Center(child: CircularProgressIndicator())
                  else if (!snapshot.hasData || snapshot.data!.isEmpty)
                    Center(
                        child: Text('暂无公告',
                            style: TextStyle(
                                color: Colors.grey.shade600)))
                  else
                    ...snapshot.data!.map((ann) => Card(
                          margin: const EdgeInsets.only(bottom: 8),
                          child: Padding(
                            padding: const EdgeInsets.all(12),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    if (ann.pinned)
                                      const Icon(Icons.push_pin,
                                          size: 16, color: Colors.orange),
                                    Expanded(
                                        child: Text(ann.title,
                                            style: const TextStyle(
                                                fontWeight:
                                                    FontWeight.w600))),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(ann.content,
                                    style: TextStyle(
                                        color: Colors.grey.shade600,
                                        fontSize: 14)),
                                const SizedBox(height: 4),
                                Text(
                                    "ann.authorName ?? \"\${t('common.unknown')}\"} · \${_formatDate(ann.createdAt)}",
                                    style: TextStyle(
                                        color: Colors.grey.shade400,
                                        fontSize: 11)),
                              ],
                            ),
                          ),
                        )),
                ],
              ),
            );
          },
        ),
      ),
    );
  }

  void _showCreateAnnouncementDialog(BuildContext context, Sect sect) {
    final titleController = TextEditingController();
    final contentController = TextEditingController();
    showDialog(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text('发布公告'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
                controller: titleController,
                decoration: const InputDecoration(
                    labelText: '标题', hintText: '公告标题')),
            const SizedBox(height: 12),
            TextField(
                controller: contentController,
                decoration: const InputDecoration(
                    labelText: '内容', hintText: '公告内容'),
                maxLines: 3),
          ],
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: Text(t('common.cancel'))),
          ElevatedButton(
            onPressed: () async {
              if (titleController.text.trim().isEmpty ||
                  contentController.text.trim().isEmpty) {
                return;
              }
              try {
                await GetIt.I<ChatApiService>().createAnnouncement(
                    sect.id,
                    titleController.text.trim(),
                    contentController.text.trim());
                if (context.mounted) {
                  Navigator.pop(dialogContext);
                  Navigator.pop(context);
                  ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('公告发布成功')));
                }
              } catch (e) {
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                      content: Text('发布失败: $e'),
                      backgroundColor: Colors.red));
                }
              }
            },
            child: Text('发布'),
          ),
        ],
      ),
    );
  }

  void _showSectMembers(BuildContext context, Sect sect) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (context) => DraggableScrollableSheet(
        initialChildSize: 0.6,
        minChildSize: 0.3,
        maxChildSize: 0.9,
        expand: false,
        builder: (context, scrollController) => _SectMemberList(
          sect: sect,
          scrollController: scrollController,
          buildMemberActions: _buildMemberActions,
        ),
      ),
    );
  }

  static String _formatDate(String? dateStr) {
    if (dateStr == null) return '';
    final date = DateTime.tryParse(dateStr);
    if (date == null) return '';
    return '${date.month}/${date.day}';
  }
}

/// 宗门搜索
class SectSearchDelegate extends SearchDelegate<Sect?> {
  final SectApiService _sectApi;

  SectSearchDelegate(this._sectApi);

  @override
  List<Widget>? buildActions(BuildContext context) {
    return [
      IconButton(
        icon: const Icon(Icons.clear),
        onPressed: () => query = '',
      ),
    ];
  }

  @override
  Widget? buildLeading(BuildContext context) {
    return IconButton(
      icon: const Icon(Icons.arrow_back),
      onPressed: () => close(context, null),
    );
  }

  @override
  Widget buildResults(BuildContext context) {
    return _buildSearchResults();
  }

  @override
  Widget buildSuggestions(BuildContext context) {
    return _buildSearchResults();
  }

  Widget _buildSearchResults() {
    if (query.isEmpty) {
      return Center(child: Text('请输入${t('common.search')}关键词'));
    }

    return FutureBuilder<List<Sect>>(
      future: _sectApi.searchSects(query),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator());
        }

        if (snapshot.hasError) {
          return Center(child: Text('${t('common.search')} 失败: ${snapshot.error}'));
        }

        final results = snapshot.data ?? [];
        if (results.isEmpty) {
          return  Center(child: Text('未找到匹配的宗门'));
        }

        return ListView.builder(
          // ignore: deprecated_member_use
          cacheExtent: 200,
          itemCount: results.length,
          itemBuilder: (context, index) {
            final sect = results[index];
            return ListTile(
              leading: const Icon(Icons.group),
              title: Text(sect.name),
              subtitle: Text('${sect.memberCount}人 · Lv.${sect.level}'),
              trailing: Text('${sect.totalTrueQi}'),
              onTap: () => close(context, sect),
            );
          },
        );
      },
    );
  }
}

/// 宗门成员列表 - 订阅 WsClient 维护在线状态
class _SectMemberList extends StatefulWidget {
  final Sect sect;
  final ScrollController scrollController;
  final Widget Function(BuildContext, Sect, SectMember) buildMemberActions;

  const _SectMemberList({
    required this.sect,
    required this.scrollController,
    required this.buildMemberActions,
  });

  @override
  State<_SectMemberList> createState() => _SectMemberListState();
}

class _SectMemberListState extends State<_SectMemberList> {
  StreamSubscription<WsEvent>? _wsSub;
  final Map<String, bool> _online = <String, bool>{};

  @override
  void initState() {
    super.initState();
    _wsSub = GetIt.I<WsClient>().events.listen((event) {
      if (event is PresenceChanged) {
        if (!mounted) return;
        setState(() {
          _online[event.userId] = event.online;
        });
      }
    });
  }

  @override
  void dispose() {
    _wsSub?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<SectMember>>(
      future: GetIt.instance<SectApiService>().getSectMembers(widget.sect.id),
      builder: (context, snapshot) {
        return SingleChildScrollView(
          controller: widget.scrollController,
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: Colors.grey.shade300,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                '宗门${t('sect.members')} (${snapshot.data?.length ?? 0})',
                style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 16),
              if (snapshot.connectionState == ConnectionState.waiting)
                const Center(child: CircularProgressIndicator())
              else if (!snapshot.hasData || snapshot.data!.isEmpty)
                Center(
                  child: Text(
                    '暂无${t('sect.members')}',
                    style: TextStyle(color: Colors.grey.shade600),
                  ),
                )
              else
                ...snapshot.data!.map((member) {
                  final isOnline = _online[member.userId] ?? false;
                  return ListTile(
                    leading: OnlineAvatar(
                      online: isOnline,
                      child: CircleAvatar(
                        backgroundColor: member.role == 'leader'
                            ? AppTheme.realmColor.withValues(alpha: 0.1)
                            : Colors.grey.shade100,
                        child: Icon(
                          member.role == 'leader' ? Icons.star : Icons.person,
                          color: member.role == 'leader'
                              ? AppTheme.realmColor
                              : Colors.grey,
                        ),
                      ),
                    ),
                    title: Text(member.nickname ?? t('common.unknown')),
                    subtitle: Text(member.role == 'leader'
                        ? t('sect.leader')
                        : member.role == 'elder'
                            ? t('sect.elder')
                            : t('sect.members')),
                    trailing: widget.buildMemberActions(context, widget.sect, member),
                  );
                }),
            ],
          ),
        );
      },
    );
  }
}
