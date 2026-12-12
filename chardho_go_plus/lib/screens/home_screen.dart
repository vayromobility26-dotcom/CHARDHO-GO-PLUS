import 'dart:math';

import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../app_config.dart';
import '../app_theme.dart';
import '../models/ride_data.dart';
import '../services/location_service.dart';
import '../services/supabase_repository.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({
    super.key,
    required this.repository,
    required this.user,
  });

  final SupabaseRepository repository;
  final User user;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final _locationService = LocationService();
  final _random = Random.secure();
  RideDestination? _destination = RideDestination.options.first;
  VehiclePlan _vehicle = VehiclePlan.options[1];
  Coordinates? _pickup;
  bool _loadingLocation = false;
  bool _profileSaved = false;
  String? _profileError;
  String? _locationError;
  late Future<List<String>> _vehicleTypes;

  @override
  void initState() {
    super.initState();
    _refreshVehicles();
    _saveProfile();
  }

  void _refreshVehicles() {
    _vehicleTypes = widget.repository.getVehicleTypes();
  }

  Future<void> _saveProfile() async {
    try {
      await widget.repository.saveCustomerProfile(widget.user);
      if (mounted) setState(() => _profileSaved = true);
    } catch (error) {
      if (mounted) {
        setState(() => _profileError = _friendlyBackendError(error));
      }
    }
  }

  String _friendlyBackendError(Object error) {
    if (error is PostgrestException) {
      return 'Profile save was blocked by the profiles table permissions. '
          'Check that authenticated users can access their row: ${error.message}';
    }
    return error.toString().replaceFirst('Exception: ', '');
  }

  Future<void> _getPickup() async {
    setState(() {
      _loadingLocation = true;
      _locationError = null;
    });
    try {
      final pickup = await _locationService.currentPosition();
      if (mounted) setState(() => _pickup = pickup);
    } catch (error) {
      if (mounted) setState(() => _locationError = error.toString());
    } finally {
      if (mounted) setState(() => _loadingLocation = false);
    }
  }

  RideEstimate? get _estimate {
    final pickup = _pickup;
    final destination = _destination;
    if (pickup == null || destination == null) return null;
    final distance = RideEstimator.distanceInKm(
      pickup,
      Coordinates(destination.latitude, destination.longitude),
    );
    if (distance > 45) return null;
    return RideEstimator.estimate(
      from: pickup,
      to: destination,
      vehicle: _vehicle,
    );
  }

  Future<void> _showRidePreview() async {
    final estimate = _estimate;
    final destination = _destination;
    if (_pickup == null) {
      setState(() => _locationError = 'Detect your pickup location to continue.');
      return;
    }
    if (destination == null || estimate == null) {
      setState(() => _locationError =
          'Choose a destination within the current Hindupur preview area.');
      return;
    }
    final reference = 'CG-${_random.nextInt(0xFFFFFF).toRadixString(16).padLeft(6, '0').toUpperCase()}';
    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Ride estimate'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _detailRow('Reference', reference),
            _detailRow('From', _coordinateLabel(_pickup!)),
            _detailRow('To', destination.name),
            _detailRow('Vehicle', _vehicle.label),
            _detailRow('Distance', '${estimate.distanceKm.toStringAsFixed(1)} km (straight line)'),
            _detailRow('Estimated time', 'About ${estimate.travelMinutes} min'),
            _detailRow('Estimated fare', '₹${estimate.fare}'),
            const SizedBox(height: 12),
            const Text(
              'Preview only. No ride request was submitted because this workspace does not include the FastAPI backend or its booking API contract.',
              style: TextStyle(color: AppTheme.muted, fontSize: 12),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Done'),
          ),
        ],
      ),
    );
  }

  String _coordinateLabel(Coordinates point) =>
      '${point.latitude.toStringAsFixed(5)}, ${point.longitude.toStringAsFixed(5)}';

  @override
  Widget build(BuildContext context) {
    final name = (widget.user.userMetadata?['full_name'] ??
            widget.user.userMetadata?['name'] ??
            widget.user.email?.split('@').first ??
            'Rider')
        .toString();
    final width = MediaQuery.sizeOf(context).width;
    final horizontalPadding = width < 380 ? 16.0 : 22.0;

    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.canvas,
        titleSpacing: horizontalPadding,
        title: const _BrandMark(),
        actions: [
          PopupMenuButton<String>(
            tooltip: 'Account',
            onSelected: (value) async {
              if (value == 'logout') {
                try {
                  await Supabase.instance.client.auth.signOut();
                } catch (error) {
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Could not log out: $error')),
                    );
                  }
                }
              }
            },
            itemBuilder: (context) => [
              PopupMenuItem(
                enabled: false,
                child: Text(widget.user.email ?? name),
              ),
              const PopupMenuItem(
                value: 'logout',
                child: Text('Log out'),
              ),
            ],
            child: Padding(
              padding: EdgeInsets.only(right: horizontalPadding),
              child: CircleAvatar(
                backgroundColor: const Color(0xFFFFE6A1),
                child: Text(
                  name.isEmpty ? 'R' : name[0].toUpperCase(),
                  style: const TextStyle(
                    color: AppTheme.ink,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
      body: SafeArea(
        top: false,
        child: ListView(
          padding: EdgeInsets.fromLTRB(horizontalPadding, 8, horizontalPadding, 28),
          children: [
            _welcomeCard(name),
            const SizedBox(height: 22),
            if (_profileError != null)
              _StatusBanner(
                message: _profileError!,
                isError: true,
                onRetry: _saveProfile,
              ),
            FutureBuilder<List<String>>(
              future: _vehicleTypes,
              builder: (context, snapshot) {
                if (snapshot.hasError) {
                  return _StatusBanner(
                    message: 'Could not load vehicles from Supabase: ${_friendlyBackendError(snapshot.error!)}',
                    isError: true,
                    onRetry: () => setState(_refreshVehicles),
                  );
                }
                if (snapshot.hasData && snapshot.data!.isEmpty) {
                  return const _StatusBanner(
                    message: 'No vehicles are currently visible to this customer account. Sample fare cards are shown for preview.',
                  );
                }
                return const SizedBox.shrink();
              },
            ),
            if (AppConfig.fastApiBaseUrl.isEmpty)
              const _StatusBanner(
                message: 'Ride booking is preview-only until the existing FastAPI URL and booking route are provided.',
              ),
            Text(
              'Book a local ride',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 6),
            const Text(
              'Choose a destination and ride type to see an indicative fare.',
              style: TextStyle(color: AppTheme.muted),
            ),
            const SizedBox(height: 16),
            _pickupCard(),
            const SizedBox(height: 14),
            DropdownButtonFormField<RideDestination>(
              initialValue: _destination,
              decoration: const InputDecoration(
                labelText: 'Destination',
                prefixIcon: Icon(Icons.location_on_outlined),
              ),
              items: RideDestination.options
                  .map(
                    (place) => DropdownMenuItem(
                      value: place,
                      child: Text(
                        place.name,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  )
                  .toList(),
              onChanged: (place) => setState(() => _destination = place),
            ),
            const SizedBox(height: 22),
            Text('Choose your ride', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 12),
            LayoutBuilder(
              builder: (context, constraints) {
                final cardWidth = (constraints.maxWidth - 20) / 3;
                return Row(
                  children: VehiclePlan.options
                      .map(
                        (plan) => Padding(
                          padding: EdgeInsets.only(
                            right: plan == VehiclePlan.options.last ? 0 : 10,
                          ),
                          child: SizedBox(
                            width: cardWidth,
                            child: _VehicleCard(
                              plan: plan,
                              selected: plan.key == _vehicle.key,
                              onTap: () => setState(() => _vehicle = plan),
                            ),
                          ),
                        ),
                      )
                      .toList(),
                );
              },
            ),
            const SizedBox(height: 20),
            _estimateCard(),
            if (_locationError != null) ...[
              const SizedBox(height: 10),
              Text(
                _locationError!,
                style: TextStyle(
                  color: Theme.of(context).colorScheme.error,
                  fontSize: 13,
                ),
              ),
            ],
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: _showRidePreview,
              icon: const Icon(Icons.arrow_forward),
              label: const Text('Review ride estimate'),
              style: FilledButton.styleFrom(
                backgroundColor: AppTheme.marigold,
                foregroundColor: AppTheme.ink,
                minimumSize: const Size.fromHeight(54),
                textStyle: const TextStyle(fontWeight: FontWeight.w800),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(13),
                ),
              ),
            ),
            const SizedBox(height: 12),
            Text(
              _profileSaved
                  ? 'Profile synced securely with Supabase.'
                  : _profileError == null
                  ? 'Connecting your customer profile…'
                  : 'Profile sync needs attention.',
              textAlign: TextAlign.center,
              style: const TextStyle(color: AppTheme.muted, fontSize: 12),
            ),
          ],
        ),
      ),
    );
  }

  Widget _welcomeCard(String name) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        gradient: const LinearGradient(
          colors: [Color(0xFF15244A), AppTheme.ink],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'HINDUPUR · ANDHRA PRADESH',
                  style: TextStyle(
                    color: AppTheme.marigold,
                    fontSize: 10,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.2,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  'Hello, $name',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 24,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 5),
                const Text(
                  'Your next ride starts here.',
                  style: TextStyle(color: Colors.white70),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          const Icon(Icons.local_taxi, size: 52, color: AppTheme.marigold),
        ],
      ),
    );
  }

  Widget _pickupCard() {
    return InkWell(
      onTap: _loadingLocation ? null : _getPickup,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(15),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFDFE4ED)),
        ),
        child: Row(
          children: [
            const Icon(Icons.my_location, color: AppTheme.leaf),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Pickup location',
                    style: TextStyle(
                      fontSize: 12,
                      color: AppTheme.muted,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    _pickup == null
                        ? 'Tap to detect your current location'
                        : 'GPS: ${_coordinateLabel(_pickup!)}',
                    maxLines: 2,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                ],
              ),
            ),
            if (_loadingLocation)
              const SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            else
              const Icon(Icons.chevron_right, color: AppTheme.muted),
          ],
        ),
      ),
    );
  }

  Widget _estimateCard() {
    final estimate = _estimate;
    return Container(
      padding: const EdgeInsets.all(17),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(15),
        border: Border.all(color: const Color(0xFFE7EAF0)),
      ),
      child: estimate == null
          ? const Text(
              'Detect pickup within Hindupur to preview distance, time and fare.',
              style: TextStyle(color: AppTheme.muted),
            )
          : Row(
              children: [
                Expanded(
                  child: _estimateValue(
                    'ESTIMATED FARE',
                    '₹${estimate.fare}',
                    Icons.currency_rupee,
                  ),
                ),
                Expanded(
                  child: _estimateValue(
                    'DISTANCE',
                    '${estimate.distanceKm.toStringAsFixed(1)} km',
                    Icons.route,
                  ),
                ),
                Expanded(
                  child: _estimateValue(
                    'TIME',
                    '~${estimate.travelMinutes} min',
                    Icons.schedule,
                  ),
                ),
              ],
            ),
    );
  }

  Widget _estimateValue(String label, String value, IconData icon) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 16, color: AppTheme.leaf),
        const SizedBox(height: 6),
        Text(
          label,
          style: const TextStyle(
            color: AppTheme.muted,
            fontSize: 9,
            fontWeight: FontWeight.w800,
            letterSpacing: 0.4,
          ),
        ),
        const SizedBox(height: 3),
        FittedBox(
          fit: BoxFit.scaleDown,
          alignment: Alignment.centerLeft,
          child: Text(
            value,
            style: const TextStyle(
              color: AppTheme.ink,
              fontSize: 16,
              fontWeight: FontWeight.w800,
            ),
          ),
        ),
      ],
    );
  }

  Widget _detailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 105,
            child: Text(label, style: const TextStyle(color: AppTheme.muted)),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }
}

class _VehicleCard extends StatelessWidget {
  const _VehicleCard({
    required this.plan,
    required this.selected,
    required this.onTap,
  });

  final VehiclePlan plan;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 13),
        decoration: BoxDecoration(
          color: selected ? const Color(0xFFEAF7F1) : Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: selected ? AppTheme.leaf : const Color(0xFFDFE4ED),
            width: selected ? 1.5 : 1,
          ),
        ),
        child: Column(
          children: [
            Text(plan.icon, style: const TextStyle(fontSize: 25)),
            const SizedBox(height: 7),
            Text(
              plan.label,
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              '₹${plan.perKm}/km',
              style: const TextStyle(
                color: AppTheme.muted,
                fontSize: 11,
              ),
            ),
            Text(
              '${plan.seats} seat${plan.seats == 1 ? '' : 's'}',
              style: const TextStyle(color: AppTheme.muted, fontSize: 10),
            ),
          ],
        ),
      ),
    );
  }
}

class _StatusBanner extends StatelessWidget {
  const _StatusBanner({
    required this.message,
    this.isError = false,
    this.onRetry,
  });

  final String message;
  final bool isError;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final color = isError ? Theme.of(context).colorScheme.error : AppTheme.ink;
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: isError ? const Color(0xFFFFF0F1) : const Color(0xFFFFF8E6),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            isError ? Icons.error_outline : Icons.info_outline,
            color: color,
            size: 19,
          ),
          const SizedBox(width: 9),
          Expanded(
            child: Text(
              message,
              style: TextStyle(color: color, fontSize: 12, height: 1.4),
            ),
          ),
          if (onRetry != null)
            IconButton(
              onPressed: onRetry,
              tooltip: 'Retry',
              icon: Icon(Icons.refresh, color: color, size: 19),
              visualDensity: VisualDensity.compact,
            ),
        ],
      ),
    );
  }
}

class _BrandMark extends StatelessWidget {
  const _BrandMark();

  @override
  Widget build(BuildContext context) {
    return const Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(Icons.directions_bike, color: AppTheme.leaf, size: 25),
        SizedBox(width: 7),
        Text(
          'CHARDHO ',
          style: TextStyle(
            color: AppTheme.ink,
            fontWeight: FontWeight.w900,
            fontSize: 15,
          ),
        ),
        Text(
          'GO+',
          style: TextStyle(
            color: AppTheme.leaf,
            fontWeight: FontWeight.w900,
            fontSize: 15,
          ),
        ),
      ],
    );
  }
}
