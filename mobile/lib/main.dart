import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api_client.dart';
import 'screens/staff/staff_page.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final api = ApiClient();
  await api.loadSavedBaseUrl();
  final prefs = await SharedPreferences.getInstance();
  final isDark = prefs.getBool('dark_mode') ?? false;
  runApp(SGHMobileApp(api: api, initialDarkMode: isDark));
}

class SGHMobileApp extends StatefulWidget {
  const SGHMobileApp({super.key, this.api, this.initialDarkMode = false});

  final ApiClient? api;
  final bool initialDarkMode;

  @override
  State<SGHMobileApp> createState() => _SGHMobileAppState();
}

class _SGHMobileAppState extends State<SGHMobileApp> {
  late bool isDarkMode = widget.initialDarkMode;

  Future<void> toggleTheme() async {
    setState(() => isDarkMode = !isDarkMode);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('dark_mode', isDarkMode);
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'SGH Mobile',
      debugShowCheckedModeBanner: false,
      themeMode: isDarkMode ? ThemeMode.dark : ThemeMode.light,
      theme: ThemeData(
        useMaterial3: true,
        scaffoldBackgroundColor: const Color(0xFFF5EFE8),
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF0A4D2E),
          primary: const Color(0xFF0A4D2E),
          secondary: const Color(0xFF14A45B),
          surface: const Color(0xFFFFFFFF),
        ),
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xFF0A4D2E),
          foregroundColor: Color(0xFFFFFFFF),
          centerTitle: false,
        ),
        cardTheme: CardThemeData(
          color: const Color(0xFFFFFFFF),
          elevation: 1,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: const BorderSide(color: Color(0xFFDDE5DF)),
          ),
        ),
        inputDecorationTheme: InputDecorationTheme(
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
          filled: true,
          fillColor: const Color(0xFFFFFFFF),
        ),
      ),
      darkTheme: ThemeData(
        useMaterial3: true,
        brightness: Brightness.dark,
        scaffoldBackgroundColor: const Color(0xFF0C1410),
        colorScheme: ColorScheme.fromSeed(
          brightness: Brightness.dark,
          seedColor: const Color(0xFF14A45B),
          primary: const Color(0xFF14A45B),
          secondary: const Color(0xFF22C572),
          surface: const Color(0xFF132019),
        ),
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xFF132019),
          foregroundColor: Color(0xFFECF4EE),
          centerTitle: false,
        ),
        cardTheme: CardThemeData(
          color: const Color(0xFF132019),
          elevation: 1,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: const BorderSide(color: Color(0xFF23382C)),
          ),
        ),
        inputDecorationTheme: InputDecorationTheme(
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
          filled: true,
          fillColor: const Color(0xFF0F1A14),
        ),
      ),
      home: MainShell(
        api: widget.api,
        isDarkMode: isDarkMode,
        onToggleTheme: toggleTheme,
      ),
    );
  }
}

class MainShell extends StatelessWidget {
  const MainShell({
    super.key,
    this.api,
    this.isDarkMode = false,
    this.onToggleTheme,
  });

  final ApiClient? api;
  final bool isDarkMode;
  final VoidCallback? onToggleTheme;

  @override
  Widget build(BuildContext context) {
    final resolvedApi = api ?? ApiClient();
    return Scaffold(
      appBar: AppBar(
        title: const Row(
          children: [
            Icon(
              Icons.hotel_class_outlined,
              color: Color(0xFF75D4A0),
              size: 22,
            ),
            SizedBox(width: 8),
            Text(
              'SGH Mobile — Équipe',
              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 18),
            ),
          ],
        ),
        actions: [
          if (onToggleTheme != null)
            IconButton(
              onPressed: onToggleTheme,
              tooltip: isDarkMode ? 'Mode clair' : 'Mode sombre',
              icon: Icon(isDarkMode ? Icons.light_mode : Icons.dark_mode),
            ),
        ],
      ),
      body: StaffPage(api: resolvedApi),
    );
  }
}
