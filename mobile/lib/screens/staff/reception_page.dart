import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../utils/formatters.dart';
import '../../widgets/common_widgets.dart';

class ReceptionPage extends StatefulWidget {
  const ReceptionPage({
    super.key,
    required this.api,
    required this.establishment,
  });

  final ApiClient api;
  final Map<String, dynamic> establishment;

  @override
  State<ReceptionPage> createState() => _ReceptionPageState();
}

class _ReceptionPageState extends State<ReceptionPage> {
  bool loading = true;
  String? error;
  List<dynamic> arrivals = [];
  List<dynamic> activeStays = [];
  List<dynamic> pastStays = [];
  List<dynamic> roomsList = [];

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
        widget.api.expectedArrivals(estabId),
        widget.api.stays(estabId, status: 'EN_COURS'),
        widget.api.stays(estabId, status: 'TERMINE'),
        widget.api.rooms(estabId),
      ]);
      arrivals = results[0];
      activeStays = results[1];
      pastStays = results[2];
      roomsList = results[3];
    } catch (e) {
      error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  String _roomLabel(String? roomId) {
    if (roomId == null) return '-';
    for (final raw in roomsList) {
      final r = raw as Map<String, dynamic>;
      if (r['id'] == roomId) return 'Ch. ${r['numero']}';
    }
    return roomId.substring(0, 8);
  }

  Future<void> _doCheckIn(Map<String, dynamic> reservation) async {
    final obsCtrl = TextEditingController();
    final depositCtrl = TextEditingController();
    bool collectDeposit = false;
    String paymentMethod = 'ESPECES';
    List<dynamic> occupants;
    try {
      occupants = await widget.api.reservationOccupants(
        estabId,
        reservation['id'].toString(),
      );
    } catch (e) {
      obsCtrl.dispose();
      depositCtrl.dispose();
      if (mounted) showErrorSnackBar(context, e);
      return;
    }
    if (!mounted) {
      obsCtrl.dispose();
      depositCtrl.dispose();
      return;
    }

    final pieceTypes = <String, TextEditingController>{};
    final pieceNumbers = <String, TextEditingController>{};
    for (final raw in occupants) {
      final occupant = raw as Map<String, dynamic>;
      final id = occupant['id'].toString();
      pieceTypes[id] = TextEditingController(
        text: occupant['type_piece']?.toString() ?? 'PASSEPORT',
      );
      pieceNumbers[id] = TextEditingController(
        text: occupant['numero_piece']?.toString() ?? '',
      );
    }
    final verifying = <String>{};
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          final allVerified = occupants.every(
            (raw) => (raw as Map<String, dynamic>)['identite_verifiee'] == true,
          );
          return AlertDialog(
            title: Text('Arrivée — ${reservation['reference']}'),
            content: SizedBox(
              width: 420,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    for (final raw in occupants)
                      Builder(
                        builder: (ctx) {
                          final occupant = raw as Map<String, dynamic>;
                          final occupantId = occupant['id'].toString();
                          final verified =
                              occupant['identite_verifiee'] == true;
                          return Card(
                            child: Padding(
                              padding: const EdgeInsets.all(12),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '${occupant['prenom'] ?? ''} ${occupant['nom'] ?? ''}',
                                    style: Theme.of(ctx).textTheme.titleSmall,
                                  ),
                                  if (verified)
                                    const ListTile(
                                      contentPadding: EdgeInsets.zero,
                                      leading: Icon(
                                        Icons.verified,
                                        color: Colors.green,
                                      ),
                                      title: Text('Pièce vérifiée'),
                                    )
                                  else ...[
                                    TextField(
                                      controller: pieceTypes[occupantId],
                                      decoration: const InputDecoration(
                                        labelText: 'Type de pièce',
                                      ),
                                    ),
                                    TextField(
                                      controller: pieceNumbers[occupantId],
                                      decoration: const InputDecoration(
                                        labelText: 'Numéro de pièce',
                                      ),
                                    ),
                                    Align(
                                      alignment: Alignment.centerRight,
                                      child: TextButton(
                                        onPressed:
                                            verifying.contains(occupantId)
                                            ? null
                                            : () async {
                                                final number =
                                                    pieceNumbers[occupantId]!
                                                        .text
                                                        .trim();
                                                final type =
                                                    pieceTypes[occupantId]!.text
                                                        .trim();
                                                if (number.isEmpty ||
                                                    type.isEmpty) {
                                                  showErrorSnackBar(
                                                    context,
                                                    'Renseignez le type et le numéro de pièce.',
                                                  );
                                                  return;
                                                }
                                                setDialogState(
                                                  () =>
                                                      verifying.add(occupantId),
                                                );
                                                try {
                                                  final updated = await widget
                                                      .api
                                                      .verifyReservationOccupant(
                                                        estabId,
                                                        reservation['id']
                                                            .toString(),
                                                        occupantId,
                                                        {
                                                          'type_piece': type,
                                                          'numero_piece':
                                                              number,
                                                          'identite_verifiee':
                                                              true,
                                                        },
                                                      );
                                                  setDialogState(() {
                                                    occupant.addAll(updated);
                                                    verifying.remove(
                                                      occupantId,
                                                    );
                                                  });
                                                } catch (e) {
                                                  setDialogState(
                                                    () => verifying.remove(
                                                      occupantId,
                                                    ),
                                                  );
                                                  if (mounted) {
                                                    showErrorSnackBar(
                                                      context,
                                                      e,
                                                    );
                                                  }
                                                }
                                              },
                                        child: Text(
                                          verifying.contains(occupantId)
                                              ? 'Vérification…'
                                              : 'Confirmer la pièce',
                                        ),
                                      ),
                                    ),
                                  ],
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: obsCtrl,
                      decoration: const InputDecoration(
                        labelText: 'Observations (optionnel)',
                      ),
                      maxLines: 2,
                    ),
                    const SizedBox(height: 8),
                    CheckboxListTile(
                      contentPadding: EdgeInsets.zero,
                      value: collectDeposit,
                      onChanged: (value) =>
                          setDialogState(() => collectDeposit = value ?? false),
                      title: const Text('Enregistrer un acompte maintenant'),
                    ),
                    if (collectDeposit) ...[
                      TextField(
                        controller: depositCtrl,
                        onChanged: (_) => setDialogState(() {}),
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        decoration: const InputDecoration(
                          labelText: 'Montant de l’acompte (HTG)',
                        ),
                      ),
                      const SizedBox(height: 8),
                      DropdownButtonFormField<String>(
                        initialValue: paymentMethod,
                        decoration: const InputDecoration(
                          labelText: 'Moyen de paiement',
                        ),
                        items: const [
                          DropdownMenuItem(
                            value: 'ESPECES',
                            child: Text('Espèces'),
                          ),
                          DropdownMenuItem(
                            value: 'CARTE',
                            child: Text('Carte'),
                          ),
                          DropdownMenuItem(
                            value: 'MOBILE_MONEY',
                            child: Text('Mobile Money'),
                          ),
                          DropdownMenuItem(
                            value: 'VIREMENT',
                            child: Text('Virement'),
                          ),
                          DropdownMenuItem(
                            value: 'CHEQUE',
                            child: Text('Chèque'),
                          ),
                        ],
                        onChanged: (value) => setDialogState(
                          () => paymentMethod = value ?? 'ESPECES',
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(ctx, false),
                child: const Text('Annuler'),
              ),
              FilledButton(
                onPressed:
                    allVerified &&
                        (!collectDeposit ||
                            (double.tryParse(depositCtrl.text.trim()) ?? 0) > 0)
                    ? () => Navigator.pop(ctx, true)
                    : null,
                child: const Text('Enregistrer l\'arrivée'),
              ),
            ],
          );
        },
      ),
    );
    for (final controller in [...pieceTypes.values, ...pieceNumbers.values]) {
      controller.dispose();
    }
    obsCtrl.dispose();
    depositCtrl.dispose();
    if (ok != true) return;
    try {
      await widget.api.checkIn(estabId, {
        'id_reservation': reservation['id'],
        if (obsCtrl.text.trim().isNotEmpty) 'observations': obsCtrl.text.trim(),
      });
      if (collectDeposit) {
        try {
          final amount = double.parse(depositCtrl.text.trim());
          final invoices = await widget.api.invoices(estabId);
          final existingInvoice = invoices
              .cast<Map<String, dynamic>>()
              .where(
                (invoice) =>
                    invoice['id_reservation']?.toString() ==
                    reservation['id'].toString(),
              )
              .firstOrNull;
          final invoice =
              existingInvoice ??
              await widget.api.createInvoice(estabId, {
                'id_client': reservation['id_client'],
                'id_reservation': reservation['id'],
                'lignes': [
                  {
                    'description':
                        'Hébergement — réservation ${reservation['reference']}',
                    'quantite': '1.00',
                    'prix_unitaire_htg': reservation['montant_total_htg'],
                  },
                ],
              });
          await widget.api.createPayment(
            estabId,
            {
              'id_facture': invoice['id'],
              'moyen': paymentMethod,
              'montant_htg': amount,
              'statut': 'CONFIRME',
              'notes': 'Acompte à l’arrivée — ${reservation['reference']}',
            },
            idempotencyKey:
                'ARRIVEE-${reservation['id']}-${DateTime.now().microsecondsSinceEpoch}',
          );
          if (mounted) {
            showSuccessSnackBar(
              context,
              'Arrivée enregistrée et acompte encaissé.',
            );
          }
        } catch (e) {
          if (mounted) {
            showErrorSnackBar(
              context,
              'Arrivée enregistrée, mais l’acompte n’a pas pu être encaissé : $e',
            );
          }
        }
      } else if (mounted) {
        showSuccessSnackBar(context, 'Arrivée enregistrée.');
      }
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _addService(Map<String, dynamic> stay) async {
    final labelCtrl = TextEditingController();
    final qtyCtrl = TextEditingController(text: '1');
    final priceCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(
          'Prestation — ${_roomLabel(stay['id_chambre_actuelle']?.toString())}',
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: labelCtrl,
              decoration: const InputDecoration(labelText: 'Libellé'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: qtyCtrl,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: const InputDecoration(labelText: 'Quantité'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: priceCtrl,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: const InputDecoration(
                labelText: 'Prix unitaire (HTG)',
              ),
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
    if (ok != true) return;
    try {
      await widget.api.addStayService(estabId, stay['id'].toString(), {
        'libelle': labelCtrl.text.trim(),
        'quantite': double.tryParse(qtyCtrl.text.trim()) ?? 1,
        'prix_unitaire_htg': double.tryParse(priceCtrl.text.trim()) ?? 0,
      });
      if (mounted) showSuccessSnackBar(context, 'Prestation ajoutée.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _changeRoom(Map<String, dynamic> stay) async {
    final cleanRooms = roomsList
        .cast<Map<String, dynamic>>()
        .where(
          (r) =>
              r['id'] != stay['id_chambre_actuelle'] &&
              r['statut_commercial'] == 'DISPONIBLE',
        )
        .toList();
    if (cleanRooms.isEmpty) {
      showErrorSnackBar(context, 'Aucune autre chambre disponible.');
      return;
    }
    String selectedRoomId = cleanRooms.first['id'].toString();
    final motifCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Changement de chambre'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: selectedRoomId,
                decoration: const InputDecoration(
                  labelText: 'Nouvelle chambre',
                ),
                items: cleanRooms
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
                controller: motifCtrl,
                decoration: const InputDecoration(labelText: 'Motif'),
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
              child: const Text('Changer'),
            ),
          ],
        ),
      ),
    );
    if (ok != true) return;
    try {
      await widget.api.changeRoom(estabId, stay['id'].toString(), {
        'id_nouvelle_chambre': selectedRoomId,
        'motif': motifCtrl.text.trim().isEmpty
            ? 'Changement demandé'
            : motifCtrl.text.trim(),
      });
      if (mounted) showSuccessSnackBar(context, 'Chambre modifiée.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _doCheckOut(Map<String, dynamic> stay) async {
    bool allowOpenBalance = false;
    final obsCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text(
            'Départ — ${_roomLabel(stay['id_chambre_actuelle']?.toString())}',
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: obsCtrl,
                decoration: const InputDecoration(
                  labelText: 'Observations (optionnel)',
                ),
              ),
              CheckboxListTile(
                value: allowOpenBalance,
                onChanged: (v) =>
                    setDialogState(() => allowOpenBalance = v ?? false),
                title: const Text('Autoriser un solde ouvert'),
                contentPadding: EdgeInsets.zero,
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
              child: const Text('Valider le départ'),
            ),
          ],
        ),
      ),
    );
    if (ok != true) return;
    try {
      final res = await widget.api.checkOut(estabId, stay['id'].toString(), {
        if (obsCtrl.text.trim().isNotEmpty) 'observations': obsCtrl.text.trim(),
        'autoriser_solde_ouvert': allowOpenBalance,
      });
      if (mounted) {
        showSuccessSnackBar(
          context,
          'Départ enregistré. Solde restant : ${formatHtg(res['solde_restant_htg'])}',
        );
      }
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
              Tab(text: 'Arrivées (${arrivals.length})'),
              Tab(text: 'En cours (${activeStays.length})'),
              Tab(text: 'Terminés (${pastStays.length})'),
            ],
          ),
          Expanded(
            child: loading
                ? const Center(child: CircularProgressIndicator())
                : error != null
                ? ErrorView(message: error!, onRetry: load)
                : TabBarView(
                    children: [
                      RefreshIndicator(
                        onRefresh: load,
                        child: arrivals.isEmpty
                            ? ListView(
                                padding: const EdgeInsets.all(16),
                                children: const [
                                  EmptyStateCard(
                                    message: 'Aucune arrivée attendue.',
                                  ),
                                ],
                              )
                            : ListView.builder(
                                padding: const EdgeInsets.all(16),
                                itemCount: arrivals.length,
                                itemBuilder: (_, i) {
                                  final r = arrivals[i] as Map<String, dynamic>;
                                  return Card(
                                    child: ListTile(
                                      title: Text(r['reference'].toString()),
                                      subtitle: Text(
                                        '${formatDisplayDate(r['date_arrivee'])} → ${formatDisplayDate(r['date_depart'])}\nTotal : ${formatHtg(r['montant_total_htg'])}',
                                      ),
                                      trailing: FilledButton(
                                        onPressed: () => _doCheckIn(r),
                                        child: const Text('Arrivée'),
                                      ),
                                    ),
                                  );
                                },
                              ),
                      ),
                      RefreshIndicator(
                        onRefresh: load,
                        child: activeStays.isEmpty
                            ? ListView(
                                padding: const EdgeInsets.all(16),
                                children: const [
                                  EmptyStateCard(
                                    message: 'Aucun séjour en cours.',
                                  ),
                                ],
                              )
                            : ListView.builder(
                                padding: const EdgeInsets.all(16),
                                itemCount: activeStays.length,
                                itemBuilder: (_, i) {
                                  final s =
                                      activeStays[i] as Map<String, dynamic>;
                                  return Card(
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
                                                _roomLabel(
                                                  s['id_chambre_actuelle']
                                                      ?.toString(),
                                                ),
                                                style: Theme.of(context)
                                                    .textTheme
                                                    .titleMedium
                                                    ?.copyWith(
                                                      fontWeight:
                                                          FontWeight.bold,
                                                    ),
                                              ),
                                              StatusBadge(
                                                status: s['statut'].toString(),
                                              ),
                                            ],
                                          ),
                                          const SizedBox(height: 4),
                                          Text(
                                            'Arrivée : ${formatDisplayDateTime(s['date_arrivee_reelle'])}',
                                          ),
                                          Text(
                                            'Départ prévu : ${formatDisplayDate(s['date_depart_prevue'])}',
                                          ),
                                          const SizedBox(height: 10),
                                          Wrap(
                                            spacing: 8,
                                            runSpacing: 6,
                                            children: [
                                              OutlinedButton.icon(
                                                onPressed: () => _addService(s),
                                                icon: const Icon(
                                                  Icons.add_shopping_cart,
                                                  size: 16,
                                                ),
                                                label: const Text('Prestation'),
                                              ),
                                              OutlinedButton.icon(
                                                onPressed: () => _changeRoom(s),
                                                icon: const Icon(
                                                  Icons.swap_horiz,
                                                  size: 16,
                                                ),
                                                label: const Text(
                                                  'Changer ch.',
                                                ),
                                              ),
                                              FilledButton.icon(
                                                onPressed: () => _doCheckOut(s),
                                                icon: const Icon(
                                                  Icons.logout,
                                                  size: 16,
                                                ),
                                                label: const Text('Départ'),
                                              ),
                                            ],
                                          ),
                                        ],
                                      ),
                                    ),
                                  );
                                },
                              ),
                      ),
                      RefreshIndicator(
                        onRefresh: load,
                        child: pastStays.isEmpty
                            ? ListView(
                                padding: const EdgeInsets.all(16),
                                children: const [
                                  EmptyStateCard(
                                    message: 'Aucun séjour terminé.',
                                  ),
                                ],
                              )
                            : ListView.builder(
                                padding: const EdgeInsets.all(16),
                                itemCount: pastStays.length,
                                itemBuilder: (_, i) {
                                  final s =
                                      pastStays[i] as Map<String, dynamic>;
                                  return Card(
                                    child: ListTile(
                                      title: Text(
                                        _roomLabel(
                                          s['id_chambre_actuelle']?.toString(),
                                        ),
                                      ),
                                      subtitle: Text(
                                        'Arrivée : ${formatDisplayDateTime(s['date_arrivee_reelle'])}\nDépart : ${formatDisplayDateTime(s['date_depart_reelle'])}',
                                      ),
                                      trailing: StatusBadge(
                                        status: s['statut'].toString(),
                                      ),
                                    ),
                                  );
                                },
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
