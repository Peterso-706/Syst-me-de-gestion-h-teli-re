import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../widgets/common_widgets.dart';
import 'audit_page.dart';
import 'admin_page.dart';
import 'clients_page.dart';
import 'dashboard_page.dart';
import 'finances_page.dart';
import 'hotel_page.dart';
import 'lodging_settings_page.dart';
import 'operations_page.dart';
import 'reception_page.dart';
import 'reports_page.dart';
import 'reservations_page.dart';
import 'rooms_page.dart';
import 'users_page.dart';

const _staffModules =
    <({int index, String label, IconData icon, List<String> permissions})>[
      (
        index: 0,
        label: 'Tableau',
        icon: Icons.dashboard_outlined,
        permissions: ['rapport.hotel'],
      ),
      (
        index: 1,
        label: 'Hôtel',
        icon: Icons.hotel_outlined,
        permissions: [
          'etablissement.lire',
          'etablissement.gerer',
          'etablissement.parametres',
        ],
      ),
      (
        index: 2,
        label: 'Réservations',
        icon: Icons.book_online_outlined,
        permissions: ['reservation.lire'],
      ),
      (
        index: 3,
        label: 'Réception',
        icon: Icons.room_service_outlined,
        permissions: ['reception.lire'],
      ),
      (
        index: 4,
        label: 'Chambres',
        icon: Icons.meeting_room_outlined,
        permissions: ['chambre.lire'],
      ),
      (
        index: 5,
        label: 'Tarifs',
        icon: Icons.price_change_outlined,
        permissions: ['chambre.gerer'],
      ),
      (
        index: 6,
        label: 'Clients',
        icon: Icons.people_outlined,
        permissions: ['client.lire'],
      ),
      (
        index: 7,
        label: 'Finances',
        icon: Icons.account_balance_wallet_outlined,
        permissions: [
          'facture.lire',
          'facture.emettre',
          'paiement.lire',
          'paiement.encaisser',
          'paiement.rembourser',
          'caisse.lire',
          'caisse.gerer',
          'caisse.cloturer',
          'caisse.valider_cloture',
          'depense.lire',
          'depense.gerer',
          'fiscalite.gerer',
        ],
      ),
      (
        index: 8,
        label: 'Opérations',
        icon: Icons.restaurant_outlined,
        permissions: [
          'stock.lire',
          'stock.gerer',
          'entretien.lire',
          'entretien.gerer',
          'personnel.lire',
          'personnel.gerer',
          'restauration.lire',
          'restauration.gerer',
        ],
      ),
      (
        index: 9,
        label: 'Rapports',
        icon: Icons.bar_chart_outlined,
        permissions: ['rapport.hotel', 'rapport.exporter'],
      ),
      (
        index: 10,
        label: 'Utilisateurs',
        icon: Icons.manage_accounts_outlined,
        permissions: ['utilisateur.lire'],
      ),
      (
        index: 11,
        label: 'Audit',
        icon: Icons.verified_user_outlined,
        permissions: ['audit.lire'],
      ),
      (
        index: 12,
        label: 'Profil',
        icon: Icons.account_circle_outlined,
        permissions: [],
      ),
    ];

class StaffPage extends StatefulWidget {
  const StaffPage({super.key, required this.api});
  final ApiClient api;

  @override
  State<StaffPage> createState() => _StaffPageState();
}

class _StaffPageState extends State<StaffPage> {
  final emailCtrl = TextEditingController();
  final passwordCtrl = TextEditingController();
  final mfaCtrl = TextEditingController();

  bool loading = true;
  bool loggedIn = false;
  bool showMfaField = false;
  String? error;

  Map<String, dynamic>? profile;
  Map<String, dynamic>? establishment;
  int moduleIndex = 0;

  @override
  void initState() {
    super.initState();
    restore();
  }

  @override
  void dispose() {
    emailCtrl.dispose();
    passwordCtrl.dispose();
    mfaCtrl.dispose();
    super.dispose();
  }

  Future<void> restore() async {
    setState(() => loading = true);
    try {
      if (await widget.api.hasSession()) {
        await loadWorkspace();
      }
    } catch (e) {
      await widget.api.clearTokens();
      error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> login() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      await widget.api.login(
        emailCtrl.text.trim(),
        passwordCtrl.text,
        codeMfa: showMfaField ? mfaCtrl.text.trim() : null,
      );
      await loadWorkspace();
    } catch (e) {
      final msg = e.toString().replaceFirst('Exception: ', '');
      if (msg.toLowerCase().contains('mfa')) {
        showMfaField = true;
      }
      error = msg;
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> loadWorkspace() async {
    profile = await widget.api.profile();
    final establishments = await widget.api.establishments();
    if (establishments.isNotEmpty) {
      establishment = establishments.first as Map<String, dynamic>;
    }
    if (establishment != null) {
      moduleIndex = _visibleModules().first.index;
    }
    loggedIn = true;
  }

  bool _hasAnyPermission(List<String> requested) {
    if (requested.isEmpty) return true;
    final p = profile;
    if (p == null ||
        (!p.containsKey('permissions_centrales') &&
            !p.containsKey('permissions_par_etablissement'))) {
      return true;
    }
    final central = (p['permissions_centrales'] as List<dynamic>? ?? [])
        .map((value) => value.toString())
        .toSet();
    final scoped = p['permissions_par_etablissement'];
    final local = scoped is Map
        ? (scoped[establishment?['id']?.toString()] as List<dynamic>? ?? [])
              .map((value) => value.toString())
              .toSet()
        : <String>{};
    return requested.any(
      (permission) =>
          central.contains(permission) || local.contains(permission),
    );
  }

  List<({int index, String label, IconData icon, List<String> permissions})>
  _visibleModules() => _staffModules
      .where((module) => _hasAnyPermission(module.permissions))
      .toList();

  Future<void> logout() async {
    await widget.api.logout();
    setState(() {
      loggedIn = false;
      profile = null;
      establishment = null;
      moduleIndex = 0;
      showMfaField = false;
      mfaCtrl.clear();
    });
  }

  Future<void> _forgotPassword() async {
    final ctrl = TextEditingController(text: emailCtrl.text.trim());
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Récupération mot de passe'),
        content: TextField(
          controller: ctrl,
          keyboardType: TextInputType.emailAddress,
          decoration: const InputDecoration(labelText: 'Adresse courriel'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Annuler'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Envoyer'),
          ),
        ],
      ),
    );
    if (ok == true && ctrl.text.trim().isNotEmpty) {
      try {
        final res = await widget.api.requestPasswordRecovery(ctrl.text.trim());
        if (mounted) {
          showSuccessSnackBar(
            context,
            res['message']?.toString() ?? 'Demande envoyée.',
          );
        }
      } catch (e) {
        if (mounted) showErrorSnackBar(context, e);
      }
    }
  }

  Future<void> _configureServerUrl() async {
    final ctrl = TextEditingController(text: widget.api.baseUrl);
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Serveur API'),
        content: TextField(
          controller: ctrl,
          decoration: const InputDecoration(labelText: 'URL de base'),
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
    );
    if (ok == true && ctrl.text.trim().isNotEmpty) {
      await widget.api.setBaseUrl(ctrl.text.trim());
      if (mounted) showSuccessSnackBar(context, 'URL mise à jour.');
    }
  }

  @override
  Widget build(BuildContext context) {
    if (loading) return const Center(child: CircularProgressIndicator());

    if (!loggedIn) {
      return ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Container(
            height: 190,
            margin: const EdgeInsets.only(bottom: 20),
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(24),
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Color(0xFF0A4D2E),
                  Color(0xFF138B50),
                  Color(0xFF75B68C),
                ],
              ),
            ),
            child: Stack(
              children: [
                Positioned(
                  right: -24,
                  top: -38,
                  child: Icon(
                    Icons.spa_outlined,
                    size: 180,
                    color: Colors.white.withValues(alpha: 0.12),
                  ),
                ),
                Positioned(
                  right: 24,
                  bottom: 12,
                  child: Icon(
                    Icons.apartment_rounded,
                    size: 118,
                    color: Colors.white.withValues(alpha: 0.9),
                  ),
                ),
                const Positioned(
                  left: 20,
                  top: 24,
                  child: Icon(
                    Icons.hotel_class_outlined,
                    color: Color(0xFFB7E5C8),
                    size: 30,
                  ),
                ),
                Positioned(
                  left: 20,
                  bottom: 22,
                  right: 140,
                  child: Text(
                    'Gestion hôtelière\\nsimple et complète',
                    style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                      height: 1.15,
                    ),
                  ),
                ),
              ],
            ),
          ),
          Text(
            'Connexion équipe',
            style: Theme.of(context).textTheme.headlineSmall
                ?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 6),
          Text(
            'Accédez à la gestion complète de l\'établissement.',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          const SizedBox(height: 20),
          TextField(
            controller: emailCtrl,
            keyboardType: TextInputType.emailAddress,
            decoration: const InputDecoration(
              labelText: 'Adresse courriel',
              prefixIcon: Icon(Icons.email_outlined),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: passwordCtrl,
            obscureText: true,
            decoration: const InputDecoration(
              labelText: 'Mot de passe',
              prefixIcon: Icon(Icons.lock_outline),
            ),
          ),
          if (showMfaField) ...[
            const SizedBox(height: 12),
            TextField(
              controller: mfaCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                labelText: 'Code MFA (6 chiffres)',
                prefixIcon: Icon(Icons.security),
              ),
            ),
          ],
          if (error != null)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Text(
                error!,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            ),
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: login,
            icon: const Icon(Icons.login),
            label: const Text('Se connecter'),
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              TextButton(
                onPressed: _forgotPassword,
                child: const Text('Mot de passe oublié ?'),
              ),
              TextButton.icon(
                onPressed: _configureServerUrl,
                icon: const Icon(Icons.settings, size: 16),
                label: const Text('Serveur API'),
              ),
            ],
          ),
        ],
      );
    }

    if (establishment == null) {
      return ErrorView(
        message: 'Aucun établissement actif associé à ce compte.',
        onRetry: restore,
      );
    }

    final modules = _visibleModules();
    final selectedModuleIndex =
        modules.any((module) => module.index == moduleIndex)
        ? moduleIndex
        : modules.first.index;

    Widget currentModule;
    switch (selectedModuleIndex) {
      case 0:
        currentModule = DashboardPage(
          api: widget.api,
          establishment: establishment!,
          visibleModuleIndexes: modules.map((module) => module.index).toSet(),
          onNavigateModule: (idx) {
            if (modules.any((module) => module.index == idx)) {
              setState(() => moduleIndex = idx);
            }
          },
        );
        break;
      case 1:
        currentModule = HotelPage(
          api: widget.api,
          establishment: establishment!,
        );
        break;
      case 2:
        currentModule = ReservationsPage(
          api: widget.api,
          establishment: establishment!,
        );
        break;
      case 3:
        currentModule = ReceptionPage(
          api: widget.api,
          establishment: establishment!,
        );
        break;
      case 4:
        currentModule = RoomsPage(
          api: widget.api,
          establishment: establishment!,
        );
        break;
      case 5:
        currentModule = LodgingSettingsPage(
          api: widget.api,
          establishment: establishment!,
        );
        break;
      case 6:
        currentModule = ClientsPage(
          api: widget.api,
          establishment: establishment!,
        );
        break;
      case 7:
        currentModule = FinancesPage(
          api: widget.api,
          establishment: establishment!,
        );
        break;
      case 8:
        currentModule = OperationsPage(
          api: widget.api,
          establishment: establishment!,
        );
        break;
      case 9:
        currentModule = ReportsPage(
          api: widget.api,
          establishment: establishment!,
        );
        break;
      case 10:
        currentModule = UsersPage(
          api: widget.api,
          establishment: establishment!,
          profile: profile ?? {},
        );
        break;
      case 11:
        currentModule = AuditPage(
          api: widget.api,
          establishment: establishment!,
        );
        break;
      default:
        currentModule = AdminPage(
          api: widget.api,
          profile: profile ?? {},
          establishment: establishment!,
          onLogout: logout,
        );
    }

    return Column(
      children: [
        Container(
          height: 52,
          padding: const EdgeInsets.symmetric(horizontal: 12),
          decoration: BoxDecoration(
            border: Border(
              bottom: BorderSide(
                color: Theme.of(context).dividerColor.withValues(alpha: 0.4),
              ),
            ),
          ),
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: modules.length,
            separatorBuilder: (_, _) => const SizedBox(width: 6),
            itemBuilder: (_, i) {
              final module = modules[i];
              final selected = selectedModuleIndex == module.index;
              return ChoiceChip(
                avatar: Icon(module.icon, size: 16),
                label: Text(module.label),
                selected: selected,
                onSelected: (_) => setState(() => moduleIndex = module.index),
              );
            },
          ),
        ),
        Expanded(child: currentModule),
      ],
    );
  }
}
