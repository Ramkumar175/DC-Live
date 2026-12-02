import 'package:go_router/go_router.dart';
import '../features/admin/admin_dashboard_screen.dart';
import '../features/authentication/login_screen.dart';
import '../features/authentication/register_screen.dart';
import '../features/authentication/splash_screen.dart';
import '../features/broadcaster/broadcaster_studio_screen.dart';
import '../features/home/home_screen.dart';
import '../features/live_tv/live_tv_screen.dart';
import '../features/meeting/meeting_room_screen.dart';
import '../features/profile/profile_screen.dart';
import '../features/programmes/programmes_screen.dart';
import '../features/radio/radio_player_screen.dart';

final appRouter = GoRouter(
  initialLocation: '/',
  routes: [
    GoRoute(path: '/splash', builder: (_, __) => const SplashScreen()),
    GoRoute(path: '/', builder: (_, __) => const HomeScreen()),
    GoRoute(path: '/login', builder: (_, __) => const LoginScreen()),
    GoRoute(path: '/register', builder: (_, __) => const RegisterScreen()),
    GoRoute(path: '/radio', builder: (_, __) => const RadioPlayerScreen()),
    GoRoute(path: '/live-tv', builder: (_, __) => const LiveTvScreen()),
    GoRoute(path: '/broadcaster', builder: (_, __) => const BroadcasterStudioScreen()),
    GoRoute(path: '/meeting', builder: (_, __) => const MeetingRoomScreen()),
    GoRoute(path: '/programmes', builder: (_, __) => const ProgrammesScreen()),
    GoRoute(path: '/admin', builder: (_, __) => const AdminDashboardScreen()),
    GoRoute(path: '/profile', builder: (_, __) => const ProfileScreen()),
    GoRoute(path: '/settings', builder: (_, __) => const ProfileScreen()),
  ],
);
