import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../widgets/common_widgets.dart';

class HotelPage extends StatefulWidget {
  const HotelPage({super.key, required this.api, required this.establishment});

  final ApiClient api;
  final Map<String, dynamic> establishment;

  @override
  State<HotelPage> createState() => _HotelPageState();
}

class _HotelPageState extends State<HotelPage> {
  late final Map<String, dynamic> hotel = Map<String, dynamic>.from(
    widget.establishment,
  );
  late final TextEditingController nameCtrl = TextEditingController(
    text: hotel['nom']?.toString(),
  );
  late final TextEditingController addressCtrl = TextEditingController(
    text: hotel['adresse']?.toString(),
  );
  late final TextEditingController cityCtrl = TextEditingController(
    text: hotel['ville']?.toString(),
  );
  late final TextEditingController countryCtrl = TextEditingController(
    text: hotel['pays']?.toString(),
  );
  late final TextEditingController phoneCtrl = TextEditingController(
    text: hotel['telephone']?.toString(),
  );
  late final TextEditingController emailCtrl = TextEditingController(
    text: hotel['email']?.toString(),
  );
  late final TextEditingController timezoneCtrl = TextEditingController(
    text: hotel['fuseau_horaire']?.toString() ?? 'America/Port-au-Prince',
  );
  late final TextEditingController arrivalCtrl = TextEditingController(
    text: hotel['heure_arrivee_defaut']?.toString() ?? '15:00',
  );
  late final TextEditingController departureCtrl = TextEditingController(
    text: hotel['heure_depart_defaut']?.toString() ?? '11:00',
  );
  late final TextEditingController policyCtrl = TextEditingController(
    text: hotel['politique_annulation']?.toString() ?? '',
  );
  late final TextEditingController descriptionCtrl = TextEditingController(
    text: hotel['description_publique']?.toString() ?? '',
  );

  bool saving = false;
  bool loadingParameters = true;
  bool published = false;
  List<dynamic> parameters = [];
  String? error;

  String get estabId => hotel['id'].toString();

  @override
  void initState() {
    super.initState();
    published = hotel['publie'] == true;
    loadParameters();
  }

  @override
  void dispose() {
    nameCtrl.dispose();
    addressCtrl.dispose();
    cityCtrl.dispose();
    countryCtrl.dispose();
    phoneCtrl.dispose();
    emailCtrl.dispose();
    timezoneCtrl.dispose();
    arrivalCtrl.dispose();
    departureCtrl.dispose();
    policyCtrl.dispose();
    descriptionCtrl.dispose();
    super.dispose();
  }

  Future<void> loadParameters() async {
    setState(() {
      loadingParameters = true;
      error = null;
    });
    try {
      parameters = await widget.api.establishmentParameters(estabId);
    } catch (e) {
      error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => loadingParameters = false);
    }
  }

  Future<void> saveHotel() async {
    if (nameCtrl.text.trim().length < 2 ||
        addressCtrl.text.trim().length < 3 ||
        countryCtrl.text.trim().isEmpty) {
      showErrorSnackBar(context, 'Vérifiez le nom, l’adresse et le pays.');
      return;
    }
    setState(() => saving = true);
    try {
      final updated = await widget.api.updateEstablishment(estabId, {
        'nom': nameCtrl.text.trim(),
        'adresse': addressCtrl.text.trim(),
        'ville': cityCtrl.text.trim().isEmpty ? null : cityCtrl.text.trim(),
        'pays': countryCtrl.text.trim(),
        'telephone': phoneCtrl.text.trim().isEmpty
            ? null
            : phoneCtrl.text.trim(),
        'email': emailCtrl.text.trim().isEmpty ? null : emailCtrl.text.trim(),
        'fuseau_horaire': timezoneCtrl.text.trim(),
        'heure_arrivee_defaut': arrivalCtrl.text.trim(),
        'heure_depart_defaut': departureCtrl.text.trim(),
        'description_publique': descriptionCtrl.text.trim().isEmpty
            ? null
            : descriptionCtrl.text.trim(),
        'politique_annulation': policyCtrl.text.trim().isEmpty
            ? null
            : policyCtrl.text.trim(),
        'publie': published,
      });
      hotel.addAll(updated);
      if (mounted) {
        showSuccessSnackBar(context, 'Informations de l’hôtel enregistrées.');
      }
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  Future<void> editParameter([Map<String, dynamic>? existing]) async {
    final keyCtrl = TextEditingController(
      text: existing?['cle']?.toString() ?? '',
    );
    final valueCtrl = TextEditingController(
      text: existing?['valeur']?.toString() ?? '',
    );
    final descriptionCtrl = TextEditingController(
      text: existing?['description']?.toString() ?? '',
    );
    String type = existing?['type_valeur']?.toString() ?? 'CHAINE';
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text(
            existing == null ? 'Ajouter un paramètre' : 'Modifier le paramètre',
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: keyCtrl,
                  enabled: existing == null,
                  decoration: const InputDecoration(labelText: 'Clé'),
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: type,
                  decoration: const InputDecoration(
                    labelText: 'Type de valeur',
                  ),
                  items: const [
                    DropdownMenuItem(value: 'CHAINE', child: Text('Texte')),
                    DropdownMenuItem(value: 'ENTIER', child: Text('Entier')),
                    DropdownMenuItem(value: 'BOOLEEN', child: Text('Booléen')),
                    DropdownMenuItem(value: 'DECIMAL', child: Text('Décimal')),
                    DropdownMenuItem(value: 'JSON', child: Text('JSON')),
                  ],
                  onChanged: (value) =>
                      setDialogState(() => type = value ?? type),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: valueCtrl,
                  decoration: const InputDecoration(labelText: 'Valeur'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: descriptionCtrl,
                  decoration: const InputDecoration(labelText: 'Description'),
                ),
              ],
            ),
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
    if (ok != true ||
        keyCtrl.text.trim().isEmpty ||
        valueCtrl.text.trim().isEmpty) {
      return;
    }
    try {
      await widget.api.setEstablishmentParameter(estabId, {
        'cle': keyCtrl.text.trim(),
        'valeur': valueCtrl.text.trim(),
        'type_valeur': type,
        if (descriptionCtrl.text.trim().isNotEmpty)
          'description': descriptionCtrl.text.trim(),
      });
      await loadParameters();
      if (mounted) showSuccessSnackBar(context, 'Paramètre enregistré.');
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Widget _field(
    String label,
    TextEditingController controller, {
    TextInputType? keyboardType,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: TextField(
        controller: controller,
        keyboardType: keyboardType,
        decoration: InputDecoration(labelText: label),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          color: Theme.of(context).colorScheme.primaryContainer,
          child: ListTile(
            leading: const CircleAvatar(child: Icon(Icons.hotel_outlined)),
            title: Text(hotel['nom']?.toString() ?? 'Établissement'),
            subtitle: Text('${hotel['code'] ?? ''} • ${hotel['statut'] ?? ''}'),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Informations de l’hôtel',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 12),
                _field('Nom *', nameCtrl),
                _field('Adresse *', addressCtrl),
                _field('Ville', cityCtrl),
                _field('Pays *', countryCtrl),
                _field(
                  'Téléphone',
                  phoneCtrl,
                  keyboardType: TextInputType.phone,
                ),
                _field(
                  'Courriel',
                  emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                ),
                _field('Fuseau horaire', timezoneCtrl),
                Row(
                  children: [
                    Expanded(child: _field('Heure d’arrivée', arrivalCtrl)),
                    const SizedBox(width: 8),
                    Expanded(child: _field('Heure de départ', departureCtrl)),
                  ],
                ),
                _field('Description publique', descriptionCtrl),
                _field('Politique d’annulation', policyCtrl),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Hôtel publié sur le portail'),
                  value: published,
                  onChanged: (value) => setState(() => published = value),
                ),
                FilledButton.icon(
                  onPressed: saving ? null : saveHotel,
                  icon: saving
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.save_outlined),
                  label: Text(
                    saving
                        ? 'Enregistrement…'
                        : 'Enregistrer les modifications',
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: Text(
                'Paramètres avancés',
                style: Theme.of(context).textTheme.titleMedium,
              ),
            ),
            IconButton(
              onPressed: () => editParameter(),
              icon: const Icon(Icons.add),
              tooltip: 'Ajouter',
            ),
          ],
        ),
        if (loadingParameters)
          const Center(child: CircularProgressIndicator())
        else if (error != null)
          ErrorView(message: error!, onRetry: loadParameters)
        else if (parameters.isEmpty)
          const EmptyStateCard(message: 'Aucun paramètre personnalisé.')
        else
          ...parameters.map((raw) {
            final item = raw as Map<String, dynamic>;
            return Card(
              child: ListTile(
                title: Text(item['cle'].toString()),
                subtitle: Text('${item['valeur']} • ${item['type_valeur']}'),
                trailing: IconButton(
                  onPressed: () => editParameter(item),
                  icon: const Icon(Icons.edit_outlined),
                ),
              ),
            );
          }),
      ],
    );
  }
}
