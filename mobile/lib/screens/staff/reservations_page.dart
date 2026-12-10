import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../utils/formatters.dart';
import '../../widgets/common_widgets.dart';

class ReservationsPage extends StatefulWidget {
  const ReservationsPage({
    super.key,
    required this.api,
    required this.establishment,
  });

  final ApiClient api;
  final Map<String, dynamic> establishment;

  @override
  State<ReservationsPage> createState() => _ReservationsPageState();
}

class _ReservationsPageState extends State<ReservationsPage> {
  bool loading = true;
  String? error;
  List<dynamic> reservations = [];
  String statusFilter = '';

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
      final page = await widget.api.reservations(
        estabId,
        status: statusFilter.isEmpty ? null : statusFilter,
      );
      reservations = page['elements'] as List<dynamic>? ?? [];
    } catch (e) {
      error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _transition(
    String reservationId,
    String newStatus, {
    bool askReason = false,
  }) async {
    String? motif;
    if (askReason) {
      final controller = TextEditingController();
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text('Passer à ${statusLabel(newStatus)}'),
          content: TextField(
            controller: controller,
            decoration: const InputDecoration(labelText: 'Motif (optionnel)'),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Valider'),
            ),
          ],
        ),
      );
      if (confirmed != true) return;
      motif = controller.text.trim();
    }

    try {
      await widget.api.transitionReservationStatus(
        estabId,
        reservationId,
        newStatus,
        motif: motif,
      );
      if (mounted) {
        showSuccessSnackBar(
          context,
          'Statut mis à jour : ${statusLabel(newStatus)}',
        );
      }
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _openCreateDialog() async {
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) =>
            _CreateStaffReservationPage(api: widget.api, estabId: estabId),
      ),
    );
    await load();
  }

  Future<void> _openEditDialog(Map<String, dynamic> reservation) async {
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => _CreateStaffReservationPage(
          api: widget.api,
          estabId: estabId,
          reservation: reservation,
        ),
      ),
    );
    await load();
  }

  Future<void> _openDetail(Map<String, dynamic> reservation) async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _ReservationDetailSheet(
        api: widget.api,
        estabId: estabId,
        reservation: reservation,
        onUpdated: load,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: DropdownButtonFormField<String>(
              initialValue: statusFilter,
              decoration: const InputDecoration(
                labelText: 'Filtrer par statut',
              ),
              items: const [
                DropdownMenuItem(value: '', child: Text('Tous les statuts')),
                DropdownMenuItem(
                  value: 'EN_ATTENTE',
                  child: Text('En attente'),
                ),
                DropdownMenuItem(value: 'CONFIRMEE', child: Text('Confirmée')),
                DropdownMenuItem(value: 'EN_COURS', child: Text('En cours')),
                DropdownMenuItem(value: 'TERMINEE', child: Text('Terminée')),
                DropdownMenuItem(value: 'ANNULEE', child: Text('Annulée')),
                DropdownMenuItem(value: 'EXPIREE', child: Text('Expirée')),
                DropdownMenuItem(
                  value: 'NON_PRESENTE',
                  child: Text('Non-présenté'),
                ),
              ],
              onChanged: (v) {
                statusFilter = v ?? '';
                load();
              },
            ),
          ),
          Expanded(
            child: loading
                ? const Center(child: CircularProgressIndicator())
                : error != null
                ? ErrorView(message: error!, onRetry: load)
                : RefreshIndicator(
                    onRefresh: load,
                    child: reservations.isEmpty
                        ? ListView(
                            padding: const EdgeInsets.all(16),
                            children: const [
                              EmptyStateCard(
                                message: 'Aucune réservation trouvée.',
                              ),
                            ],
                          )
                        : ListView.builder(
                            padding: const EdgeInsets.all(16),
                            itemCount: reservations.length,
                            itemBuilder: (_, index) {
                              final r =
                                  reservations[index] as Map<String, dynamic>;
                              final st = r['statut'].toString();
                              return Card(
                                child: InkWell(
                                  onTap: () => _openDetail(r),
                                  borderRadius: BorderRadius.circular(12),
                                  child: Padding(
                                    padding: const EdgeInsets.all(14),
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          mainAxisAlignment:
                                              MainAxisAlignment.spaceBetween,
                                          children: [
                                            Text(
                                              r['reference'].toString(),
                                              style: Theme.of(context)
                                                  .textTheme
                                                  .titleMedium
                                                  ?.copyWith(
                                                    fontWeight: FontWeight.bold,
                                                  ),
                                            ),
                                            StatusBadge(status: st),
                                          ],
                                        ),
                                        const SizedBox(height: 6),
                                        Text(
                                          '${formatDisplayDate(r['date_arrivee'])} → ${formatDisplayDate(r['date_depart'])} • Canal : ${r['canal']}',
                                        ),
                                        Text(
                                          'Total : ${formatHtg(r['montant_total_htg'])}',
                                        ),
                                        if (st == 'EN_ATTENTE' ||
                                            st == 'CONFIRMEE') ...[
                                          const SizedBox(height: 8),
                                          Wrap(
                                            spacing: 8,
                                            children: [
                                              TextButton.icon(
                                                onPressed: () =>
                                                    _openEditDialog(r),
                                                icon: const Icon(
                                                  Icons.edit_outlined,
                                                  size: 18,
                                                ),
                                                label: const Text('Modifier'),
                                              ),
                                              if (st == 'EN_ATTENTE')
                                                FilledButton.tonal(
                                                  onPressed: () => _transition(
                                                    r['id'].toString(),
                                                    'CONFIRMEE',
                                                  ),
                                                  child: const Text(
                                                    'Confirmer',
                                                  ),
                                                ),
                                              OutlinedButton(
                                                onPressed: () => _transition(
                                                  r['id'].toString(),
                                                  'ANNULEE',
                                                  askReason: true,
                                                ),
                                                child: const Text('Annuler'),
                                              ),
                                            ],
                                          ),
                                        ],
                                      ],
                                    ),
                                  ),
                                ),
                              );
                            },
                          ),
                  ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openCreateDialog,
        icon: const Icon(Icons.add),
        label: const Text('Nouvelle'),
      ),
    );
  }
}

class _ReservationDetailSheet extends StatefulWidget {
  const _ReservationDetailSheet({
    required this.api,
    required this.estabId,
    required this.reservation,
    required this.onUpdated,
  });

  final ApiClient api;
  final String estabId;
  final Map<String, dynamic> reservation;
  final Future<void> Function() onUpdated;

  @override
  State<_ReservationDetailSheet> createState() =>
      _ReservationDetailSheetState();
}

class _ReservationDetailSheetState extends State<_ReservationDetailSheet> {
  List<dynamic> occupants = [];
  bool loading = true;

  @override
  void initState() {
    super.initState();
    _loadOccupants();
  }

  Future<void> _loadOccupants() async {
    try {
      occupants = await widget.api.reservationOccupants(
        widget.estabId,
        widget.reservation['id'].toString(),
      );
    } catch (_) {}
    if (mounted) setState(() => loading = false);
  }

  Future<void> _addOccupant() async {
    final nom = TextEditingController();
    final prenom = TextEditingController();
    final tel = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Ajouter un occupant'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nom,
              decoration: const InputDecoration(labelText: 'Nom'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: prenom,
              decoration: const InputDecoration(labelText: 'Prénom'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: tel,
              decoration: const InputDecoration(labelText: 'Téléphone'),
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
            child: const Text('Ajouter'),
          ),
        ],
      ),
    );
    if (ok == true &&
        nom.text.trim().isNotEmpty &&
        prenom.text.trim().isNotEmpty) {
      try {
        await widget.api.addReservationOccupants(
          widget.estabId,
          widget.reservation['id'].toString(),
          [
            {
              'nom': nom.text.trim(),
              'prenom': prenom.text.trim(),
              if (tel.text.trim().isNotEmpty) 'telephone': tel.text.trim(),
              'est_principal': occupants.isEmpty,
            },
          ],
        );
        await _loadOccupants();
      } catch (e) {
        if (mounted) showErrorSnackBar(context, e);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final r = widget.reservation;
    final rooms = r['chambres_reservees'] as List<dynamic>? ?? [];
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.65,
      builder: (_, controller) => ListView(
        controller: controller,
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                r['reference'].toString(),
                style: Theme.of(context).textTheme.titleLarge,
              ),
              StatusBadge(status: r['statut'].toString()),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'Séjour : ${formatDisplayDate(r['date_arrivee'])} → ${formatDisplayDate(r['date_depart'])}',
          ),
          Text('Adultes : ${r['nb_adultes']} • Enfants : ${r['nb_enfants']}'),
          Text(
            'HT : ${formatHtg(r['montant_ht_htg'])} • Taxes : ${formatHtg(r['montant_taxes_htg'])}',
          ),
          Text(
            'Remise : ${formatHtg(r['montant_remise_htg'])} • Total : ${formatHtg(r['montant_total_htg'])}',
          ),
          if (r['notes_client'] != null)
            Text('Notes client : ${r['notes_client']}'),
          const Divider(height: 24),
          Text(
            'Chambres (${rooms.length})',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          ...rooms.map((raw) {
            final c = raw as Map<String, dynamic>;
            return ListTile(
              dense: true,
              title: Text('Chambre ID: ${c['id_chambre']}'),
              subtitle: Text(
                '${c['nb_nuits']} nuit(s) • ${formatHtg(c['sous_total_htg'])}',
              ),
            );
          }),
          const Divider(height: 24),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Occupants (${occupants.length})',
                style: Theme.of(context).textTheme.titleMedium,
              ),
              TextButton.icon(
                onPressed: _addOccupant,
                icon: const Icon(Icons.person_add, size: 18),
                label: const Text('Ajouter'),
              ),
            ],
          ),
          if (loading)
            const LinearProgressIndicator()
          else if (occupants.isEmpty)
            const Text('Aucun occupant enregistré.')
          else
            ...occupants.map((raw) {
              final o = raw as Map<String, dynamic>;
              return ListTile(
                dense: true,
                leading: const Icon(Icons.person_outline),
                title: Text('${o['prenom']} ${o['nom']}'),
                subtitle: Text(o['telephone']?.toString() ?? ''),
              );
            }),
        ],
      ),
    );
  }
}

class _CreateStaffReservationPage extends StatefulWidget {
  const _CreateStaffReservationPage({
    required this.api,
    required this.estabId,
    this.reservation,
  });
  final ApiClient api;
  final String estabId;
  final Map<String, dynamic>? reservation;

  @override
  State<_CreateStaffReservationPage> createState() =>
      _CreateStaffReservationPageState();
}

class _CreateStaffReservationPageState
    extends State<_CreateStaffReservationPage> {
  List<dynamic> clientsList = [];
  List<dynamic> availableRooms = [];
  String? selectedClientId;
  final Set<String> selectedRoomIds = {};
  late DateTime arrival;
  late DateTime departure;
  int adults = 1;
  int children = 0;
  List<Map<String, dynamic>> companions = [];
  bool hourly = false;
  TimeOfDay arrivalTime = const TimeOfDay(hour: 15, minute: 0);
  TimeOfDay departureTime = const TimeOfDay(hour: 18, minute: 0);
  String canal = 'RECEPTION';
  String initialStatus = 'CONFIRMEE';
  final notesCtrl = TextEditingController();
  bool loading = true;
  bool saving = false;

  @override
  void initState() {
    super.initState();
    final reservation = widget.reservation;
    hourly = reservation?['mode_sejour'] == 'HEURE';
    arrival = reservation == null
        ? DateTime.now()
        : DateTime.parse(
            (hourly
                    ? reservation['date_heure_arrivee']
                    : reservation['date_arrivee'])
                .toString(),
          ).toLocal();
    departure = reservation == null
        ? DateTime.now().add(const Duration(days: 1))
        : DateTime.parse(
            (hourly
                    ? reservation['date_heure_depart']
                    : reservation['date_depart'])
                .toString(),
          ).toLocal();
    if (hourly) {
      arrivalTime = TimeOfDay.fromDateTime(arrival);
      departureTime = TimeOfDay.fromDateTime(departure);
    }
    adults = reservation?['nb_adultes'] as int? ?? 1;
    children = reservation?['nb_enfants'] as int? ?? 0;
    selectedClientId = reservation?['id_client']?.toString();
    notesCtrl.text = reservation?['notes_client']?.toString() ?? '';
    if (reservation != null) {
      for (final raw
          in reservation['chambres_reservees'] as List<dynamic>? ?? []) {
        final item = raw as Map<String, dynamic>;
        final roomId = item['id_chambre']?.toString();
        if (roomId != null) selectedRoomIds.add(roomId);
      }
    }
    _initData();
  }

  @override
  void dispose() {
    notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _initData() async {
    setState(() => loading = true);
    try {
      final res = await widget.api.clients(widget.estabId);
      clientsList = res['elements'] as List<dynamic>? ?? [];
      if (clientsList.isNotEmpty) {
        selectedClientId ??= clientsList.first['id'].toString();
      }
      await _searchRooms();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _searchRooms() async {
    try {
      final currentSelection = Set<String>.from(selectedRoomIds);
      final available = await widget.api.adminAvailability(
        widget.estabId,
        dateArrivee: formatApiDate(arrival),
        dateDepart: formatApiDate(departure),
        capaciteMin: adults + children,
        modeSejour: hourly ? 'HEURE' : 'JOUR',
        dateHeureArrivee: hourly
            ? DateTime(
                arrival.year,
                arrival.month,
                arrival.day,
                arrivalTime.hour,
                arrivalTime.minute,
              ).toIso8601String()
            : null,
        dateHeureDepart: hourly
            ? DateTime(
                departure.year,
                departure.month,
                departure.day,
                departureTime.hour,
                departureTime.minute,
              ).toIso8601String()
            : null,
      );
      if (widget.reservation != null) {
        final existingRooms =
            widget.reservation!['chambres_reservees'] as List<dynamic>? ?? [];
        final roomIds = existingRooms
            .map(
              (raw) => (raw as Map<String, dynamic>)['id_chambre']?.toString(),
            )
            .whereType<String>()
            .toSet();
        final availableIds = available
            .map(
              (raw) => (raw as Map<String, dynamic>)['id_chambre']?.toString(),
            )
            .whereType<String>()
            .toSet();
        final missingIds = roomIds.difference(availableIds);
        if (missingIds.isNotEmpty) {
          final rooms = await widget.api.rooms(widget.estabId);
          final categories = await widget.api.categories(widget.estabId);
          for (final raw in rooms) {
            final room = raw as Map<String, dynamic>;
            if (!missingIds.contains(room['id'].toString())) continue;
            final category = categories
                .where((item) => item['id'] == room['id_categorie'])
                .firstOrNull;
            available.add({
              'id_chambre': room['id'],
              'numero': room['numero'],
              'nom_categorie': category?['nom'] ?? 'Chambre réservée',
              'montant_total_htg': '0',
              'est_deja_reservee': true,
            });
          }
        }
        selectedRoomIds
          ..clear()
          ..addAll(currentSelection.intersection(roomIds.union(availableIds)));
      } else {
        selectedRoomIds.clear();
      }
      availableRooms = available;
      if (mounted) setState(() {});
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  void _changeGuestCounts(int adultCount, int childCount) {
    setState(() {
      companions = List.generate(
        adultCount + childCount - 1,
        (index) => {
          ...(index < companions.length
              ? companions[index]
              : {'nom': '', 'prenom': ''}),
          'est_enfant': index >= adultCount - 1,
        },
      );
      adults = adultCount;
      children = childCount;
    });
  }

  Future<void> _submit() async {
    if (selectedClientId == null) {
      showErrorSnackBar(context, 'Veuillez sélectionner un client.');
      return;
    }
    if (selectedRoomIds.isEmpty) {
      showErrorSnackBar(context, 'Veuillez sélectionner au moins une chambre.');
      return;
    }
    if (widget.reservation == null &&
        companions.any(
          (guest) =>
              guest['nom'].toString().trim().isEmpty ||
              guest['prenom'].toString().trim().isEmpty,
        )) {
      showErrorSnackBar(
        context,
        'Renseignez le nom et le prénom de chaque voyageur.',
      );
      return;
    }
    setState(() => saving = true);
    try {
      if (widget.reservation == null) {
        final client = clientsList
            .cast<Map<String, dynamic>>()
            .where((item) => item['id'].toString() == selectedClientId)
            .firstOrNull;
        if (client == null) {
          showErrorSnackBar(context, 'Le client sélectionné est introuvable.');
          return;
        }
        await widget.api.createReservation(widget.estabId, {
          'id_client': selectedClientId,
          'ids_chambres': selectedRoomIds.toList(),
          'date_arrivee': formatApiDate(arrival),
          'date_depart': formatApiDate(departure),
          'mode_sejour': hourly ? 'HEURE' : 'JOUR',
          if (hourly)
            'date_heure_arrivee': DateTime(
              arrival.year,
              arrival.month,
              arrival.day,
              arrivalTime.hour,
              arrivalTime.minute,
            ).toIso8601String(),
          if (hourly)
            'date_heure_depart': DateTime(
              departure.year,
              departure.month,
              departure.day,
              departureTime.hour,
              departureTime.minute,
            ).toIso8601String(),
          'nb_adultes': adults,
          'nb_enfants': children,
          'occupants': [
            {
              'nom': client['nom'],
              'prenom': client['prenom'],
              'est_principal': true,
              'est_enfant': false,
            },
            ...companions.map(
              (guest) => {
                'nom': guest['nom'],
                'prenom': guest['prenom'],
                'est_enfant': guest['est_enfant'],
                'est_principal': false,
              },
            ),
          ],
          'canal': canal,
          'statut_initial': initialStatus,
          if (notesCtrl.text.trim().isNotEmpty)
            'notes_client': notesCtrl.text.trim(),
        });
      } else {
        await widget.api.updateReservation(
          widget.estabId,
          widget.reservation!['id'].toString(),
          {
            'ids_chambres': selectedRoomIds.toList(),
            'date_arrivee': formatApiDate(arrival),
            'date_depart': formatApiDate(departure),
            'mode_sejour': hourly ? 'HEURE' : 'JOUR',
            if (hourly)
              'date_heure_arrivee': DateTime(
                arrival.year,
                arrival.month,
                arrival.day,
                arrivalTime.hour,
                arrivalTime.minute,
              ).toIso8601String(),
            if (hourly)
              'date_heure_depart': DateTime(
                departure.year,
                departure.month,
                departure.day,
                departureTime.hour,
                departureTime.minute,
              ).toIso8601String(),
            'nb_adultes': adults,
            'nb_enfants': children,
            'notes_client': notesCtrl.text.trim().isEmpty
                ? null
                : notesCtrl.text.trim(),
          },
        );
      }
      if (mounted) {
        showSuccessSnackBar(
          context,
          widget.reservation == null
              ? 'Réservation créée.'
              : 'Réservation mise à jour.',
        );
        Navigator.pop(context);
      }
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(
          widget.reservation == null
              ? 'Nouvelle réservation'
              : 'Modifier la réservation',
        ),
      ),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                DropdownButtonFormField<bool>(
                  initialValue: hourly,
                  decoration: const InputDecoration(
                    labelText: 'Mode de séjour',
                  ),
                  items: const [
                    DropdownMenuItem(
                      value: false,
                      child: Text('Par jour / nuit'),
                    ),
                    DropdownMenuItem(value: true, child: Text('Par heure')),
                  ],
                  onChanged: (value) {
                    setState(() {
                      hourly = value ?? false;
                      if (hourly) {
                        departure = arrival;
                      } else if (!departure.isAfter(arrival)) {
                        departure = arrival.add(const Duration(days: 1));
                      }
                    });
                    _searchRooms();
                  },
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: selectedClientId,
                  decoration: const InputDecoration(labelText: 'Client'),
                  items: clientsList.map((raw) {
                    final c = raw as Map<String, dynamic>;
                    return DropdownMenuItem(
                      value: c['id'].toString(),
                      child: Text(
                        '${c['prenom']} ${c['nom']} (${c['telephone'] ?? c['email'] ?? ''})',
                      ),
                    );
                  }).toList(),
                  onChanged: (v) => setState(() => selectedClientId = v),
                  enabled: widget.reservation == null,
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () async {
                          final picked = await showDatePicker(
                            context: context,
                            initialDate: arrival,
                            firstDate: widget.reservation == null
                                ? DateTime.now().subtract(
                                    const Duration(days: 1),
                                  )
                                : DateTime(2015),
                            lastDate: DateTime(2100),
                          );
                          if (picked != null) {
                            arrival = picked;
                            if (!hourly && !departure.isAfter(arrival)) {
                              departure = arrival.add(const Duration(days: 1));
                            }
                            if (hourly && departure.isBefore(arrival)) {
                              departure = arrival;
                            }
                            await _searchRooms();
                          }
                        },
                        child: Text('Arr. ${formatDisplayDate(arrival)}'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () async {
                          final picked = await showDatePicker(
                            context: context,
                            initialDate: departure,
                            firstDate: hourly
                                ? arrival
                                : arrival.add(const Duration(days: 1)),
                            lastDate: DateTime(2100),
                          );
                          if (picked != null) {
                            departure = picked;
                            await _searchRooms();
                          }
                        },
                        child: Text('Dép. ${formatDisplayDate(departure)}'),
                      ),
                    ),
                  ],
                ),
                if (hourly) ...[
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: () async {
                            final picked = await showTimePicker(
                              context: context,
                              initialTime: arrivalTime,
                            );
                            if (picked != null) {
                              arrivalTime = picked;
                              await _searchRooms();
                            }
                          },
                          child: Text(
                            'Heure d’arrivée : ${arrivalTime.format(context)}',
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: OutlinedButton(
                          onPressed: () async {
                            final picked = await showTimePicker(
                              context: context,
                              initialTime: departureTime,
                            );
                            if (picked != null) {
                              departureTime = picked;
                              await _searchRooms();
                            }
                          },
                          child: Text(
                            'Heure de départ : ${departureTime.format(context)}',
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<int>(
                        initialValue: adults,
                        decoration: const InputDecoration(labelText: 'Adultes'),
                        items: List.generate(
                          50,
                          (index) => DropdownMenuItem(
                            value: index + 1,
                            child: Text('${index + 1}'),
                          ),
                        ),
                        onChanged: (v) {
                          _changeGuestCounts(v ?? adults, children);
                          _searchRooms();
                        },
                        enabled: widget.reservation == null,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: DropdownButtonFormField<int>(
                        initialValue: children,
                        decoration: const InputDecoration(labelText: 'Enfants'),
                        items: List.generate(
                          51,
                          (index) => DropdownMenuItem(
                            value: index,
                            child: Text('$index'),
                          ),
                        ),
                        onChanged: (v) {
                          _changeGuestCounts(adults, v ?? children);
                          _searchRooms();
                        },
                        enabled: widget.reservation == null,
                      ),
                    ),
                  ],
                ),
                if (widget.reservation == null && companions.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Text(
                    'Autres voyageurs',
                    style: Theme.of(context).textTheme.titleSmall,
                  ),
                  ...companions.asMap().entries.map((entry) {
                    final index = entry.key;
                    final guest = entry.value;
                    final label = guest['est_enfant'] == true
                        ? 'Enfant ${index - adults + 2}'
                        : 'Adulte ${index + 2}';
                    return Card(
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(label),
                            const SizedBox(height: 8),
                            TextFormField(
                              initialValue: guest['nom'].toString(),
                              decoration: const InputDecoration(
                                labelText: 'Nom',
                              ),
                              onChanged: (value) =>
                                  companions[index]['nom'] = value,
                            ),
                            TextFormField(
                              initialValue: guest['prenom'].toString(),
                              decoration: const InputDecoration(
                                labelText: 'Prénom',
                              ),
                              onChanged: (value) =>
                                  companions[index]['prenom'] = value,
                            ),
                          ],
                        ),
                      ),
                    );
                  }),
                ],
                if (widget.reservation == null) ...[
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          initialValue: canal,
                          decoration: const InputDecoration(labelText: 'Canal'),
                          items: const [
                            DropdownMenuItem(
                              value: 'RECEPTION',
                              child: Text('Réception'),
                            ),
                            DropdownMenuItem(
                              value: 'TELEPHONE',
                              child: Text('Téléphone'),
                            ),
                            DropdownMenuItem(
                              value: 'PUBLIC',
                              child: Text('Public'),
                            ),
                          ],
                          onChanged: (v) =>
                              setState(() => canal = v ?? 'RECEPTION'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          initialValue: initialStatus,
                          decoration: const InputDecoration(
                            labelText: 'Statut initial',
                          ),
                          items: const [
                            DropdownMenuItem(
                              value: 'CONFIRMEE',
                              child: Text('Confirmée'),
                            ),
                            DropdownMenuItem(
                              value: 'EN_ATTENTE',
                              child: Text('En attente'),
                            ),
                            DropdownMenuItem(
                              value: 'BROUILLON',
                              child: Text('Brouillon'),
                            ),
                          ],
                          onChanged: (v) =>
                              setState(() => initialStatus = v ?? 'CONFIRMEE'),
                        ),
                      ),
                    ],
                  ),
                ],
                const SizedBox(height: 12),
                Text(
                  widget.reservation == null
                      ? 'Chambres disponibles (${availableRooms.length})'
                      : 'Chambres disponibles et réservées (${availableRooms.length})',
                  style: Theme.of(context).textTheme.titleSmall,
                ),
                ...availableRooms.map((raw) {
                  final r = raw as Map<String, dynamic>;
                  final id = r['id_chambre'].toString();
                  return CheckboxListTile(
                    value: selectedRoomIds.contains(id),
                    onChanged: (v) => setState(() {
                      if (v == true) {
                        selectedRoomIds.add(id);
                      } else {
                        selectedRoomIds.remove(id);
                      }
                    }),
                    title: Text('${r['nom_categorie']} — Ch. ${r['numero']}'),
                    subtitle: Text(
                      r['est_deja_reservee'] == true
                          ? 'Chambre déjà incluse dans cette réservation'
                          : '${formatHtg(r['montant_total_htg'])} ${hourly ? '(${r['nb_heures']} h facturées)' : ''}',
                    ),
                  );
                }),
                const SizedBox(height: 12),
                TextField(
                  controller: notesCtrl,
                  decoration: const InputDecoration(labelText: 'Notes'),
                  maxLines: 2,
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: saving ? null : _submit,
                  child: Text(
                    saving
                        ? 'Enregistrement...'
                        : widget.reservation == null
                        ? 'Créer la réservation'
                        : 'Enregistrer les modifications',
                  ),
                ),
              ],
            ),
    );
  }
}
