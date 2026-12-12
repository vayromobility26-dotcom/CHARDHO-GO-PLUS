import 'dart:math' as math;

class RideDestination {
  const RideDestination(this.name, this.latitude, this.longitude);

  final String name;
  final double latitude;
  final double longitude;

  static const options = [
    RideDestination('Hindupur Bus Stand', 13.8277, 77.4930),
    RideDestination('Hindupur Railway Station', 13.8203, 77.4885),
    RideDestination('Clock Tower Circle', 13.8286, 77.4950),
    RideDestination('Government Hospital, Hindupur', 13.8318, 77.4987),
    RideDestination('Lepakshi Temple', 13.8035, 77.6082),
    RideDestination('Penukonda Fort', 14.0833, 77.5960),
  ];
}

class VehiclePlan {
  const VehiclePlan({
    required this.key,
    required this.label,
    required this.baseFare,
    required this.perKm,
    required this.minimumFare,
    required this.seats,
    required this.etaMinutes,
    required this.speedKmh,
    required this.icon,
  });

  final String key;
  final String label;
  final int baseFare;
  final int perKm;
  final int minimumFare;
  final int seats;
  final int etaMinutes;
  final int speedKmh;
  final String icon;

  static const options = [
    VehiclePlan(
      key: 'bike',
      label: 'Bike',
      baseFare: 20,
      perKm: 7,
      minimumFare: 30,
      seats: 1,
      etaMinutes: 3,
      speedKmh: 24,
      icon: '🏍️',
    ),
    VehiclePlan(
      key: 'auto',
      label: 'Auto',
      baseFare: 30,
      perKm: 11,
      minimumFare: 50,
      seats: 3,
      etaMinutes: 5,
      speedKmh: 20,
      icon: '🛺',
    ),
    VehiclePlan(
      key: 'cab',
      label: 'Cab',
      baseFare: 60,
      perKm: 16,
      minimumFare: 90,
      seats: 4,
      etaMinutes: 8,
      speedKmh: 30,
      icon: '🚕',
    ),
  ];
}

class RideEstimate {
  const RideEstimate({
    required this.distanceKm,
    required this.travelMinutes,
    required this.fare,
  });

  final double distanceKm;
  final int travelMinutes;
  final int fare;
}

class Coordinates {
  const Coordinates(this.latitude, this.longitude);

  final double latitude;
  final double longitude;
}

class RideEstimator {
  static RideEstimate estimate({
    required Coordinates from,
    required RideDestination to,
    required VehiclePlan vehicle,
  }) {
    final distance = distanceInKm(
      from,
      Coordinates(to.latitude, to.longitude),
    );
    return RideEstimate(
      distanceKm: distance,
      travelMinutes: math.max(
        vehicle.etaMinutes,
        (distance / vehicle.speedKmh * 60).round(),
      ).toInt(),
      fare: math.max(
        vehicle.minimumFare,
        (vehicle.baseFare + vehicle.perKm * distance).round(),
      ).toInt(),
    );
  }

  static double distanceInKm(Coordinates from, Coordinates to) {
    double radians(double degrees) => degrees * math.pi / 180;
    final latitudeDifference = radians(to.latitude - from.latitude);
    final longitudeDifference = radians(to.longitude - from.longitude);
    final latitudeFrom = radians(from.latitude);
    final latitudeTo = radians(to.latitude);
    final haversine =
        math.pow(math.sin(latitudeDifference / 2), 2) +
        math.cos(latitudeFrom) *
            math.cos(latitudeTo) *
            math.pow(math.sin(longitudeDifference / 2), 2);
    return 6371 *
        2 *
        math.atan2(math.sqrt(haversine), math.sqrt(1 - haversine));
  }
}
