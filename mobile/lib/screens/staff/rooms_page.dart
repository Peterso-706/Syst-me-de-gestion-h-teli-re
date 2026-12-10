import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../widgets/common_widgets.dart';

class RoomsPage extends StatefulWidget {
  const RoomsPage({super.key, required this.api, required this.establishment});

  final ApiClient api;
  final Map<String, dynamic> establishment;

  @override
  State<RoomsPage> createState() => _RoomsPageState();
}

class _RoomsPageState extends State<RoomsPage> {
  bool loading = true;
  String? error;
  List<dynamic> roomsList = [];
  List<dynamic> categoriesList = [];
  List<dynamic> housekeepingList = [];
  List<dynamic> maintenanceList = [];

  String get estabId => widget.establishment['id'].toString();

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final results = await Future.wait([
        widget.api.rooms(estabId),
        widget.api.categories(estabId),
        widget.api.housekeepingTasks(estabId).catchError((_) => <dynamic>[]),
        widget.api.maintenanceRequests(estabId).catchError((_) => <dynamic>[]),
      ]);
      roomsList = results[0];
      categoriesList = results[1];
      housekeepingList = results[2];
      maintenanceList = results[3];
    } catch (e) {
      error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  String _categoryName(String? catId) {
    for (final raw in categoriesList) {
      final c = raw as Map<String, dynamic>;
      if (c['id'] == catId) return c['nom'].toString();
    }
    return 'Catégorie';
  }

  Future<void> _createRoom() async {
    if (categoriesList.isEmpty) {
      showErrorSnackBar(
        context,
        'Créez une catégorie de chambre avant d’ajouter une chambre.',
      );
      return;
    }
    String categoryId = categoriesList.first['id'].toString();
    final floorCtrl = TextEditingController();
    final notesCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Nouvelle chambre'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: categoryId,
                decoration: const InputDecoration(labelText: 'Catégorie'),
                items: categoriesList
                    .map(
                      (raw) => DropdownMenuItem(
                        value: raw['id'].toString(),
                        child: Text(raw['nom'].toString()),
                      ),
                    )
                    .toList(),
                onChanged: (value) =>
                    setDialogState(() => categoryId = value ?? categoryId),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: floorCtrl,
                decoration: const InputDecoration(labelText: 'Étage'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: notesCtrl,
                decoration: const InputDecoration(labelText: 'Notes'),
                maxLines: 2,
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Créer'),
            ),
          ],
        ),
      ),
    );
    if (ok != true) return;
    try {
      await widget.api.createRoom(estabId, {
        'id_categorie': categoryId,
        if (floorCtrl.text.trim().isNotEmpty) 'etage': floorCtrl.text.trim(),
        if (notesCtrl.text.trim().isNotEmpty) 'notes': notesCtrl.text.trim(),
      });
      if (mounted) showSuccessSnackBar(context, 'Chambre créée.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _editRoom(Map<String, dynamic> room) async {
    if (categoriesList.isEmpty) return;
    String categoryId = room['id_categorie'].toString();
    final floor = TextEditingController(text: room['etage']?.toString() ?? '');
    final notes = TextEditingController(text: room['notes']?.toString() ?? '');
    bool active = room['actif'] != false;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Modifier la chambre ${room['numero']}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: categoryId,
                decoration: const InputDecoration(labelText: 'Catégorie'),
                items: categoriesList
                    .map(
                      (raw) => DropdownMenuItem(
                        value: raw['id'].toString(),
                        child: Text(raw['nom'].toString()),
                      ),
                    )
                    .toList(),
                onChanged: (value) =>
                    setDialogState(() => categoryId = value ?? categoryId),
              ),
              TextField(
                controller: floor,
                decoration: const InputDecoration(labelText: 'Étage'),
              ),
              TextField(
                controller: notes,
                decoration: const InputDecoration(labelText: 'Notes'),
                maxLines: 2,
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Chambre active'),
                value: active,
                onChanged: (value) => setDialogState(() => active = value),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Enregistrer'),
            ),
          ],
        ),
      ),
    );
    if (!mounted || ok != true) return;
    try {
      await widget.api.updateRoom(estabId, room['id'].toString(), {
        'id_categorie': categoryId,
        'etage': floor.text.trim().isEmpty ? null : floor.text.trim(),
        'notes': notes.text.trim().isEmpty ? null : notes.text.trim(),
        'actif': active,
      });
      if (!mounted) return;
      showSuccessSnackBar(context, 'Chambre mise à jour.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _changeRoomState(Map<String, dynamic> room) async {
    String opState = room['etat_operationnel'].toString();
    String comState = room['statut_commercial'].toString();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Chambre ${room['numero']}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: opState,
                decoration: const InputDecoration(
                  labelText: 'État opérationnel',
                ),
                items: const [
                  DropdownMenuItem(value: 'PROPRE', child: Text('Propre')),
                  DropdownMenuItem(
                    value: 'A_NETTOYER',
                    child: Text('À nettoyer'),
                  ),
                  DropdownMenuItem(
                    value: 'EN_NETTOYAGE',
                    child: Text('En nettoyage'),
                  ),
                  DropdownMenuItem(
                    value: 'EN_INSPECTION',
                    child: Text('En inspection'),
                  ),
                  DropdownMenuItem(value: 'OCCUPEE', child: Text('Occupée')),
                  DropdownMenuItem(
                    value: 'MAINTENANCE',
                    child: Text('Maintenance'),
                  ),
                ],
                onChanged: (v) => setDialogState(() => opState = v ?? opState),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: comState,
                decoration: const InputDecoration(
                  labelText: 'Statut commercial',
                ),
                items: const [
                  DropdownMenuItem(
                    value: 'DISPONIBLE',
                    child: Text('Disponible'),
                  ),
                  DropdownMenuItem(value: 'BLOQUEE', child: Text('Bloquée')),
                  DropdownMenuItem(
                    value: 'HORS_SERVICE',
                    child: Text('Hors service'),
                  ),
                ],
                onChanged: (v) =>
                    setDialogState(() => comState = v ?? comState),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Mettre à jour'),
            ),
          ],
        ),
      ),
    );
    if (ok != true) return;
    try {
      await widget.api.changeRoomStatus(estabId, room['id'].toString(), {
        'etat_operationnel': opState,
        'statut_commercial': comState,
      });
      if (mounted) {
        showSuccessSnackBar(context, 'Statut de la chambre mis à jour.');
      }
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _createHousekeepingTask() async {
    if (roomsList.isEmpty) return;
    String selectedRoomId = roomsList.first['id'].toString();
    final titleCtrl = TextEditingController();
    String priority = 'NORMALE';
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Nouvelle tâche d\'entretien'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: selectedRoomId,
                decoration: const InputDecoration(labelText: 'Chambre'),
                items: roomsList
                    .map(
                      (r) => DropdownMenuItem(
                        value: r['id'].toString(),
                        child: Text('Ch. ${r['numero']}'),
                      ),
                    )
                    .toList(),
                onChanged: (v) =>
                    setDialogState(() => selectedRoomId = v ?? selectedRoomId),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: titleCtrl,
                decoration: const InputDecoration(labelText: 'Titre'),
              ),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                initialValue: priority,
                decoration: const InputDecoration(labelText: 'Priorité'),
                items: const [
                  DropdownMenuItem(value: 'BASSE', child: Text('Basse')),
                  DropdownMenuItem(value: 'NORMALE', child: Text('Normale')),
                  DropdownMenuItem(value: 'HAUTE', child: Text('Haute')),
                  DropdownMenuItem(value: 'URGENTE', child: Text('Urgente')),
                ],
                onChanged: (v) =>
                    setDialogState(() => priority = v ?? 'NORMALE'),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Créer'),
            ),
          ],
        ),
      ),
    );
    if (ok != true || titleCtrl.text.trim().isEmpty) return;
    try {
      await widget.api.createHousekeepingTask(estabId, {
        'id_chambre': selectedRoomId,
        'titre': titleCtrl.text.trim(),
        'priorite': priority,
      });
      if (mounted) showSuccessSnackBar(context, 'Tâche créée.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _createMaintenanceRequest() async {
    String? selectedRoomId = roomsList.isNotEmpty
        ? roomsList.first['id'].toString()
        : null;
    final titleCtrl = TextEditingController();
    final descCtrl = TextEditingController();
    String priority = 'NORMALE';
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Demande de maintenance'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String?>(
                initialValue: selectedRoomId,
                decoration: const InputDecoration(
                  labelText: 'Chambre (optionnel)',
                ),
                items: [
                  const DropdownMenuItem(
                    value: null,
                    child: Text('Aucune / Général'),
                  ),
                  ...roomsList.map(
                    (r) => DropdownMenuItem(
                      value: r['id'].toString(),
                      child: Text('Ch. ${r['numero']}'),
                    ),
                  ),
                ],
                onChanged: (v) => setDialogState(() => selectedRoomId = v),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: titleCtrl,
                decoration: const InputDecoration(labelText: 'Titre'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: descCtrl,
                decoration: const InputDecoration(labelText: 'Description'),
                maxLines: 2,
              ),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                initialValue: priority,
                decoration: const InputDecoration(labelText: 'Priorité'),
                items: const [
                  DropdownMenuItem(value: 'BASSE', child: Text('Basse')),
                  DropdownMenuItem(value: 'NORMALE', child: Text('Normale')),
                  DropdownMenuItem(value: 'HAUTE', child: Text('Haute')),
                  DropdownMenuItem(value: 'URGENTE', child: Text('Urgente')),
                ],
                onChanged: (v) =>
                    setDialogState(() => priority = v ?? 'NORMALE'),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Créer'),
            ),
          ],
        ),
      ),
    );
    if (ok != true ||
        titleCtrl.text.trim().isEmpty ||
        descCtrl.text.trim().isEmpty) {
      return;
    }
    try {
      await widget.api.createMaintenanceRequest(estabId, {
        'id_chambre': ?selectedRoomId,
        'titre': titleCtrl.text.trim(),
        'description': descCtrl.text.trim(),
        'priorite': priority,
      });
      if (mounted) showSuccessSnackBar(context, 'Demande créée.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 3,
      child: Column(
        children: [
          TabBar(
            tabs: [
              Tab(text: 'Chambres (${roomsList.length})'),
              Tab(text: 'Entretien (${housekeepingList.length})'),
              Tab(text: 'Maintenance (${maintenanceList.length})'),
            ],
          ),
          Expanded(
            child: loading
                ? const Center(child: CircularProgressIndicator())
                : error != null
                ? ErrorView(message: error!, onRetry: load)
                : TabBarView(
                    children: [
                      Scaffold(
                        body: RefreshIndicator(
                          onRefresh: load,
                          child: roomsList.isEmpty
                              ? ListView(
                                  padding: const EdgeInsets.all(16),
                                  children: const [
                                    EmptyStateCard(
                                      message: 'Aucune chambre enregistrée.',
                                    ),
                                  ],
                                )
                              : ListView.builder(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: roomsList.length,
                                  itemBuilder: (_, i) {
                                    final r =
                                        roomsList[i] as Map<String, dynamic>;
                                    return Card(
                                      child: ListTile(
                                        title: Text(
                                          'Chambre ${r['numero']} — ${_categoryName(r['id_categorie']?.toString())}',
                                        ),
                                        subtitle: Text(
                                          'Étage : ${r['etage'] ?? '-'}',
                                        ),
                                        trailing: Wrap(
                                          spacing: 6,
                                          children: [
                                            StatusBadge(
                                              status: r['etat_operationnel']
                                                  .toString(),
                                            ),
                                            StatusBadge(
                                              status: r['statut_commercial']
                                                  .toString(),
                                            ),
                                            PopupMenuButton<String>(
                                              onSelected: (action) {
                                                if (action == 'edit') {
                                                  _editRoom(r);
                                                }
                                              },
                                              itemBuilder: (_) => const [
                                                PopupMenuItem(
                                                  value: 'edit',
                                                  child: Text(
                                                    'Modifier la chambre',
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ],
                                        ),
                                        onTap: () => _changeRoomState(r),
                                      ),
                                    );
                                  },
                                ),
                        ),
                        floatingActionButton: FloatingActionButton.extended(
                          heroTag: 'room_fab',
                          onPressed: _createRoom,
                          icon: const Icon(Icons.add),
                          label: const Text('Chambre'),
                        ),
                      ),
                      Scaffold(
                        body: RefreshIndicator(
                          onRefresh: load,
                          child: housekeepingList.isEmpty
                              ? ListView(
                                  padding: const EdgeInsets.all(16),
                                  children: const [
                                    EmptyStateCard(
                                      message: 'Aucune tâche d\'entretien.',
                                    ),
                                  ],
                                )
                              : ListView.builder(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: housekeepingList.length,
                                  itemBuilder: (_, i) {
                                    final t =
                                        housekeepingList[i]
                                            as Map<String, dynamic>;
                                    final st = t['statut'].toString();
                                    return Card(
                                      child: ListTile(
                                        title: Text(t['titre'].toString()),
                                        subtitle: Text(
                                          'Priorité : ${t['priorite']}',
                                        ),
                                        trailing: PopupMenuButton<String>(
                                          onSelected: (newSt) async {
                                            try {
                                              await widget.api
                                                  .updateHousekeepingTask(
                                                    estabId,
                                                    t['id'].toString(),
                                                    newSt,
                                                  );
                                              await load();
                                            } catch (e) {
                                              if (context.mounted) {
                                                showErrorSnackBar(context, e);
                                              }
                                            }
                                          },
                                          itemBuilder: (_) => const [
                                            PopupMenuItem(
                                              value: 'A_FAIRE',
                                              child: Text('À faire'),
                                            ),
                                            PopupMenuItem(
                                              value: 'EN_COURS',
                                              child: Text('En cours'),
                                            ),
                                            PopupMenuItem(
                                              value: 'TERMINEE',
                                              child: Text('Terminée'),
                                            ),
                                            PopupMenuItem(
                                              value: 'VERIFIEE',
                                              child: Text('Vérifiée'),
                                            ),
                                          ],
                                          child: StatusBadge(status: st),
                                        ),
                                      ),
                                    );
                                  },
                                ),
                        ),
                        floatingActionButton: FloatingActionButton(
                          heroTag: 'hk_fab',
                          onPressed: _createHousekeepingTask,
                          child: const Icon(Icons.add),
                        ),
                      ),
                      Scaffold(
                        body: RefreshIndicator(
                          onRefresh: load,
                          child: maintenanceList.isEmpty
                              ? ListView(
                                  padding: const EdgeInsets.all(16),
                                  children: const [
                                    EmptyStateCard(
                                      message: 'Aucune demande de maintenance.',
                                    ),
                                  ],
                                )
                              : ListView.builder(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: maintenanceList.length,
                                  itemBuilder: (_, i) {
                                    final m =
                                        maintenanceList[i]
                                            as Map<String, dynamic>;
                                    final st = m['statut'].toString();
                                    return Card(
                                      child: ListTile(
                                        title: Text(m['titre'].toString()),
                                        subtitle: Text(
                                          '${m['description']} • Priorité : ${m['priorite']}',
                                        ),
                                        trailing: PopupMenuButton<String>(
                                          onSelected: (newSt) async {
                                            try {
                                              await widget.api
                                                  .updateMaintenanceRequest(
                                                    estabId,
                                                    m['id'].toString(),
                                                    newSt,
                                                  );
                                              await load();
                                            } catch (e) {
                                              if (context.mounted) {
                                                showErrorSnackBar(context, e);
                                              }
                                            }
                                          },
                                          itemBuilder: (_) => const [
                                            PopupMenuItem(
                                              value: 'OUVERTE',
                                              child: Text('Ouverte'),
                                            ),
                                            PopupMenuItem(
                                              value: 'EN_COURS',
                                              child: Text('En cours'),
                                            ),
                                            PopupMenuItem(
                                              value: 'RESOLUE',
                                              child: Text('Résolue'),
                                            ),
                                            PopupMenuItem(
                                              value: 'CLOTUREE',
                                              child: Text('Clôturée'),
                                            ),
                                          ],
                                          child: StatusBadge(status: st),
                                        ),
                                      ),
                                    );
                                  },
                                ),
                        ),
                        floatingActionButton: FloatingActionButton(
                          heroTag: 'maint_fab',
                          onPressed: _createMaintenanceRequest,
                          child: const Icon(Icons.add),
                        ),
                      ),
                    ],
                  ),
          ),
        ],
      ),
    );
  }
}
