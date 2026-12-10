import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sgh_mobile/api_client.dart';
import 'package:sgh_mobile/main.dart';

MockClient _buildMockClient({
  bool restrictToReservations = false,
  bool centralAdmin = false,
}) {
  return MockClient((request) async {
    final path = request.url.path;

    if (path == '/api/v1/auth/connexion') {
      return http.Response(
        jsonEncode({
          'jeton_acces': 'access-1',
          'jeton_renouvellement': 'refresh-1',
        }),
        200,
        headers: {'content-type': 'application/json'},
      );
    }
    if (path == '/api/v1/auth/moi') {
      return http.Response(
        jsonEncode({
          'id': 'user-1',
          'email': 'admin@hotel.ht',
          'nom': 'Jean',
          'prenom': 'Marc',
          'mfa_active': false,
          'roles': [if (centralAdmin) 'SUPER_ADMIN' else 'DIRECTEUR_HOTEL'],
          if (restrictToReservations) 'permissions_centrales': <String>[],
          if (restrictToReservations)
            'permissions_par_etablissement': {
              'hotel-1': ['reservation.lire'],
            },
        }),
        200,
        headers: {'content-type': 'application/json'},
      );
    }
    if (path == '/api/v1/admin/etablissements') {
      return http.Response(
        jsonEncode([
          {'id': 'hotel-1', 'nom': 'Hôtel Test'},
        ]),
        200,
        headers: {'content-type': 'application/json'},
      );
    }
    if (path == '/api/v1/admin/utilisateurs') {
      return http.Response(
        jsonEncode({
          'elements': [
            {
              'id': 'user-central-1',
              'email': 'equipe@hotel.ht',
              'nom': 'Équipe',
              'prenom': 'Hôtel',
              'telephone': null,
              'statut': 'ACTIF',
            },
          ],
          'total': 1,
        }),
        200,
        headers: {'content-type': 'application/json'},
      );
    }
    if (path == '/api/v1/admin/utilisateurs/roles') {
      return http.Response(
        jsonEncode([
          {
            'id': 'role-1',
            'code': 'RECEPTIONNISTE',
            'nom': 'Réceptionniste',
            'niveau_central': false,
          },
        ]),
        200,
        headers: {'content-type': 'application/json'},
      );
    }
    if (path == '/api/v1/admin/rapports/etablissements/hotel-1/tableau-bord') {
      return http.Response(
        jsonEncode({
          'total_chambres': 10,
          'chambres_occupees': 4,
          'chambres_hors_service': 0,
          'taux_occupation_pourcent': '40.0',
          'sejours_actifs': 4,
          'total_facture_htg': '60000.00',
          'total_encaisse_htg': '45000.00',
          'total_depenses_htg': '5000.00',
          'alertes_stock': 1,
        }),
        200,
        headers: {'content-type': 'application/json'},
      );
    }
    if (path == '/api/v1/admin/etablissements/hotel-1/reservations') {
      return http.Response(
        jsonEncode({
          'elements': [
            {
              'id': 'res-1',
              'reference': 'RES-123',
              'statut': 'EN_ATTENTE',
              'canal': 'PUBLIC',
              'date_arrivee': '2026-12-10',
              'date_depart': '2026-12-12',
              'nb_adultes': 2,
              'nb_enfants': 0,
              'montant_ht_htg': '28000.00',
              'montant_taxes_htg': '2000.00',
              'montant_remise_htg': '0.00',
              'montant_total_htg': '30000.00',
              'chambres_reservees': [],
            },
          ],
          'total': 1,
        }),
        200,
        headers: {'content-type': 'application/json'},
      );
    }
    if (path.endsWith('/clients') || path.endsWith('/clients/')) {
      return http.Response(
        jsonEncode({'elements': [], 'total': 0}),
        200,
        headers: {'content-type': 'application/json'},
      );
    }
    if (path.endsWith('/audit')) {
      return http.Response(
        jsonEncode({'elements': [], 'total': 0}),
        200,
        headers: {'content-type': 'application/json'},
      );
    }
    return http.Response(
      '[]',
      200,
      headers: {'content-type': 'application/json'},
    );
  });
}

Future<void> _openModule(WidgetTester tester, String label) async {
  final chip = find.widgetWithText(ChoiceChip, label);
  final width = tester.getSize(find.byType(MaterialApp)).width;
  for (var attempt = 0; attempt < 6; attempt++) {
    await tester.pump(const Duration(milliseconds: 300));
    if (chip.evaluate().isEmpty) {
      await tester.dragFrom(Offset(width - 24, 82), const Offset(-360, 0));
      continue;
    }
    final rect = tester.getRect(chip);
    if (rect.left >= 0 && rect.right <= width) {
      await tester.tap(chip);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      return;
    }
    if (rect.right > width) {
      await tester.dragFrom(
        Offset(width - 24, rect.center.dy),
        const Offset(-360, 0),
      );
    } else {
      await tester.dragFrom(Offset(24, rect.center.dy), const Offset(360, 0));
    }
  }
  fail('Could not scroll the "$label" module into view.');
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets(
    'staff-only mobile app opens directly on login, shows dashboard and reservations',
    (tester) async {
      SharedPreferences.setMockInitialValues({});
      final api = ApiClient(client: _buildMockClient());

      await tester.pumpWidget(SGHMobileApp(api: api));
      await tester.pumpAndSettle();

      expect(find.text('Connexion équipe'), findsOneWidget);
      expect(find.byType(NavigationBar), findsNothing);

      await tester.enterText(
        find.widgetWithText(TextField, 'Adresse courriel'),
        'admin@hotel.ht',
      );
      await tester.enterText(
        find.widgetWithText(TextField, 'Mot de passe'),
        'secret',
      );
      await tester.tap(find.text('Se connecter'));
      await tester.pumpAndSettle();

      expect(find.text('40.0%'), findsOneWidget);
      await tester.tap(find.widgetWithText(ChoiceChip, 'Réservations'));
      await tester.pumpAndSettle();
      expect(find.text('RES-123'), findsOneWidget);

      await _openModule(tester, 'Hôtel');
      expect(find.text('Informations de l’hôtel'), findsOneWidget);

      await _openModule(tester, 'Tarifs');
      expect(find.text('Catégories'), findsOneWidget);

      await _openModule(tester, 'Rapports');
      expect(find.textContaining('Rapport — Hôtel Test'), findsOneWidget);

      await _openModule(tester, 'Utilisateurs');
      expect(find.text('Nouvel utilisateur'), findsOneWidget);

      await _openModule(tester, 'Audit');
      expect(find.text('Filtrer par action'), findsOneWidget);
    },
  );

  testWidgets('staff modules follow the permissions returned by the API', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    final api = ApiClient(
      client: _buildMockClient(restrictToReservations: true),
    );

    await tester.pumpWidget(SGHMobileApp(api: api));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.widgetWithText(TextField, 'Adresse courriel'),
      'reception@hotel.ht',
    );
    await tester.enterText(
      find.widgetWithText(TextField, 'Mot de passe'),
      'secret',
    );
    await tester.tap(find.text('Se connecter'));
    await tester.pumpAndSettle();

    expect(find.widgetWithText(ChoiceChip, 'Réservations'), findsOneWidget);
    expect(find.widgetWithText(ChoiceChip, 'Hôtel'), findsNothing);
    expect(find.widgetWithText(ChoiceChip, 'Finances'), findsNothing);
  });

  testWidgets('central administrators load and manage central users', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    final api = ApiClient(client: _buildMockClient(centralAdmin: true));

    await tester.pumpWidget(SGHMobileApp(api: api));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.widgetWithText(TextField, 'Adresse courriel'),
      'admin@hotel.ht',
    );
    await tester.enterText(
      find.widgetWithText(TextField, 'Mot de passe'),
      'secret',
    );
    await tester.tap(find.text('Se connecter'));
    await tester.pumpAndSettle();

    await _openModule(tester, 'Utilisateurs');
    expect(find.text('Hôtel Équipe'), findsOneWidget);
    expect(find.textContaining('Statut : ACTIF'), findsOneWidget);

    await tester.tap(find.byType(PopupMenuButton<String>).first);
    await tester.pumpAndSettle();
    expect(find.text('Rôles et affectations'), findsOneWidget);
    expect(find.text('Attribuer un rôle'), findsOneWidget);
    expect(find.text('Suspendre'), findsOneWidget);
  });
}
